/*
 * gs_zero_dep_mcp_client.c — Zero-libc ELF64 port of src/zero-dep-mcp-client.mjs core.
 *
 * Implements:
 *   - selftest
 *   - filter-env [path]          (default: stdin; O_NOFOLLOW=0400000 on path)
 *   - frame-init <id> <name> <version>
 *   - frame-initialized
 *   - frame-req <id> <method> [params_json]
 *   - frame-tools-call <id> <name> [args_json]
 *   - validate-msg <json>
 *   - validate-file <path>       (O_NOFOLLOW=0400000 + regular-file fstat)
 *   - validate-stream            (stdin newline-delimited JSON-RPC 2.0)
 *
 * Zero libc, zero libgcc, static -nostdlib, deterministic relink.
 */

#include <stdint.h>

typedef uint8_t  u8;
typedef uint32_t u32;
typedef uint64_t u64;
typedef int64_t  i64;

#define AT_FDCWD       (-100)
#define O_RDONLY       0
#define O_NOFOLLOW     0400000
#define MAX_JSON_DEPTH 32

extern i64 gs_sys_openat(i64 dirfd, const char *path, u64 flags, u64 mode);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);

static inline i64 sc3(i64 nr, i64 a1, i64 a2, i64 a3) {
    i64 r;
    __asm__ volatile("syscall"
                     : "=a"(r)
                     : "a"(nr), "D"(a1), "S"(a2), "d"(a3)
                     : "rcx", "r11", "memory");
    return r;
}

static void write_all(i64 fd, const char *s, u64 n) {
    u64 off = 0;
    while (off < n) {
        i64 r = sc3(1, fd, (i64)(s + off), (i64)(n - off));
        if (r <= 0) break;
        off += (u64)r;
    }
}

static u64 slen(const char *s) {
    u64 n = 0;
    if (!s) return 0;
    while (s[n] != '\0') n++;
    return n;
}

static int seq(const char *a, const char *b) {
    u64 i = 0;
    if (!a || !b) return 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static int sn_eq(const char *a, u64 al, const char *b) {
    u64 bl = slen(b);
    if (al != bl) return 0;
    for (u64 i = 0; i < al; i++) if (a[i] != b[i]) return 0;
    return 1;
}

static int sn_prefix(const char *a, u64 al, const char *p) {
    u64 pl = slen(p);
    if (al < pl) return 0;
    for (u64 i = 0; i < pl; i++) if (a[i] != p[i]) return 0;
    return 1;
}

static void out_s(const char *s) { write_all(1, s, slen(s)); }
static void err_s(const char *s) { write_all(2, s, slen(s)); }

static void out_u64_fd(i64 fd, u64 v) {
    char buf[24];
    u64 n = 0;
    if (v == 0) buf[n++] = '0';
    else {
        char tmp[24];
        u64 t = 0;
        while (v > 0) { tmp[t++] = (char)('0' + (v % 10)); v /= 10; }
        while (t > 0) buf[n++] = tmp[--t];
    }
    write_all(fd, buf, n);
}

static void out_i64_fd(i64 fd, i64 v) {
    if (v < 0) {
        write_all(fd, "-", 1);
        out_u64_fd(fd, (u64)(-(v + 1)) + 1ULL);
    } else {
        out_u64_fd(fd, (u64)v);
    }
}

static void out_json_str_fd(i64 fd, const char *s, u64 n) {
    static const char hx[] = "0123456789abcdef";
    write_all(fd, "\"", 1);
    for (u64 i = 0; i < n; i++) {
        u8 c = (u8)s[i];
        if (c == '"') write_all(fd, "\\\"", 2);
        else if (c == '\\') write_all(fd, "\\\\", 2);
        else if (c == '\n') write_all(fd, "\\n", 2);
        else if (c == '\r') write_all(fd, "\\r", 2);
        else if (c == '\t') write_all(fd, "\\t", 2);
        else if (c < 0x20) {
            char esc[6] = {'\\', 'u', '0', '0', hx[(c >> 4) & 0xf], hx[c & 0xf]};
            write_all(fd, esc, 6);
        } else {
            write_all(fd, (const char *)&c, 1);
        }
    }
    write_all(fd, "\"", 1);
}

static void out_json_cstr_fd(i64 fd, const char *s) {
    out_json_str_fd(fd, s ? s : "", slen(s));
}

static u32 rd32(const u8 *p) {
    return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
}

static u64 rd64(const u8 *p) {
    return (u64)rd32(p) | ((u64)rd32(p + 4) << 32);
}

static int parse_pos_u64(const char *s, u64 *out) {
    if (!s || s[0] == '\0') return 0;
    u64 v = 0;
    for (u64 i = 0; s[i]; i++) {
        u8 c = (u8)s[i];
        if (c < '0' || c > '9') return 0;
        u64 d = (u64)(c - '0');
        if (v > (9007199254740991ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    if (v == 0) return 0;
    *out = v;
    return 1;
}

/* ---------- getDefaultEnvironment ---------- */

static const char *const k_default_env[] = {
    "HOME", "LOGNAME", "PATH", "SHELL", "TERM", "USER", "TMPDIR", "TMP", "TEMP",
    "LANG", "LC_ALL", "LC_CTYPE", "NODE_ENV", "NODE_OPTIONS", "NO_COLOR", "FORCE_COLOR"
};

static int is_allowed_env_key(const char *k, u64 kl) {
    for (u64 i = 0; i < sizeof(k_default_env) / sizeof(k_default_env[0]); i++) {
        if (sn_eq(k, kl, k_default_env[i])) return 1;
    }
    if (sn_prefix(k, kl, "GS_CODE_")) return 1;
    if (sn_prefix(k, kl, "XDG_")) return 1;
    return 0;
}

static int is_safe_env_line(const char *line, u64 len) {
    u64 eq = len;
    for (u64 i = 0; i < len; i++) {
        if (line[i] == '=') { eq = i; break; }
    }
    if (eq == 0 || eq >= len) return 0;
    if (!is_allowed_env_key(line, eq)) return 0;
    const char *val = line + eq + 1;
    u64 vl = len - (eq + 1);
    if (vl >= 2 && val[0] == '(' && val[1] == ')') return 0;
    return 1;
}

/* ---------- Strict JSON scanner & JSON-RPC 2.0 validator ---------- */

typedef struct {
    const char *s;
    u64 len;
    u64 pos;
    const char *err;
} jcur_t;

static void j_skip_ws(jcur_t *c) {
    while (c->pos < c->len) {
        u8 ch = (u8)c->s[c->pos];
        if (ch == ' ' || ch == '\t' || ch == '\r' || ch == '\n') c->pos++;
        else break;
    }
}

static int is_hex(u8 ch) {
    return (ch >= '0' && ch <= '9') || (ch >= 'a' && ch <= 'f') || (ch >= 'A' && ch <= 'F');
}

static int j_parse_string_span(jcur_t *c, u64 *s0, u64 *sl) {
    if (c->pos >= c->len || c->s[c->pos] != '"') { c->err = "expected_string"; return 0; }
    c->pos++;
    *s0 = c->pos;
    while (c->pos < c->len) {
        u8 ch = (u8)c->s[c->pos++];
        if (ch == '"') {
            *sl = (c->pos - 1) - *s0;
            return 1;
        }
        if (ch < 0x20) { c->err = "unescaped_control_char"; return 0; }
        if (ch == '\\') {
            if (c->pos >= c->len) { c->err = "unterminated_escape"; return 0; }
            u8 e = (u8)c->s[c->pos++];
            if (e == '"' || e == '\\' || e == '/' || e == 'b' || e == 'f' || e == 'n' || e == 'r' || e == 't') {
                continue;
            }
            if (e == 'u') {
                if (c->pos + 4 > c->len) { c->err = "bad_unicode_escape"; return 0; }
                for (u64 k = 0; k < 4; k++) {
                    if (!is_hex((u8)c->s[c->pos + k])) { c->err = "bad_unicode_escape"; return 0; }
                }
                c->pos += 4;
                continue;
            }
            c->err = "invalid_escape";
            return 0;
        }
    }
    c->err = "unterminated_string";
    return 0;
}

static int j_parse_number_i64(jcur_t *c, int *is_int, i64 *out_i64) {
    u64 start = c->pos;
    int neg = 0;
    if (c->pos < c->len && c->s[c->pos] == '-') { neg = 1; c->pos++; }
    if (c->pos >= c->len) { c->err = "invalid_number"; return 0; }
    if (c->s[c->pos] == '0') {
        c->pos++;
        if (c->pos < c->len && c->s[c->pos] >= '0' && c->s[c->pos] <= '9') {
            c->err = "leading_zero_number";
            return 0;
        }
    } else if (c->s[c->pos] >= '1' && c->s[c->pos] <= '9') {
        while (c->pos < c->len && c->s[c->pos] >= '0' && c->s[c->pos] <= '9') c->pos++;
    } else {
        c->err = "invalid_number";
        return 0;
    }
    int frac = 0;
    if (c->pos < c->len && c->s[c->pos] == '.') {
        frac = 1;
        c->pos++;
        if (c->pos >= c->len || c->s[c->pos] < '0' || c->s[c->pos] > '9') {
            c->err = "invalid_number_frac";
            return 0;
        }
        while (c->pos < c->len && c->s[c->pos] >= '0' && c->s[c->pos] <= '9') c->pos++;
    }
    if (c->pos < c->len && (c->s[c->pos] == 'e' || c->s[c->pos] == 'E')) {
        frac = 1;
        c->pos++;
        if (c->pos < c->len && (c->s[c->pos] == '+' || c->s[c->pos] == '-')) c->pos++;
        if (c->pos >= c->len || c->s[c->pos] < '0' || c->s[c->pos] > '9') {
            c->err = "invalid_number_exp";
            return 0;
        }
        while (c->pos < c->len && c->s[c->pos] >= '0' && c->s[c->pos] <= '9') c->pos++;
    }
    if (!frac && is_int && out_i64) {
        u64 mag = 0;
        int ov = 0;
        u64 k = start + (neg ? 1 : 0);
        for (; k < c->pos; k++) {
            u64 d = (u64)(c->s[k] - '0');
            if (mag > (9223372036854775807ULL - d) / 10ULL) { ov = 1; break; }
            mag = mag * 10ULL + d;
        }
        if (!ov) {
            *is_int = 1;
            *out_i64 = neg ? -(i64)mag : (i64)mag;
        } else {
            *is_int = 0;
        }
    } else if (is_int) {
        *is_int = 0;
    }
    return 1;
}

static int j_skip_value(jcur_t *c, int depth) {
    if (depth > MAX_JSON_DEPTH) { c->err = "max_depth_exceeded"; return 0; }
    j_skip_ws(c);
    if (c->pos >= c->len) { c->err = "unexpected_eof"; return 0; }
    u8 ch = (u8)c->s[c->pos];
    if (ch == '"') {
        u64 s0, sl;
        return j_parse_string_span(c, &s0, &sl);
    }
    if (ch == '{') {
        c->pos++;
        j_skip_ws(c);
        if (c->pos < c->len && c->s[c->pos] == '}') { c->pos++; return 1; }
        for (;;) {
            j_skip_ws(c);
            u64 k0, kl;
            if (!j_parse_string_span(c, &k0, &kl)) return 0;
            j_skip_ws(c);
            if (c->pos >= c->len || c->s[c->pos] != ':') { c->err = "expected_colon"; return 0; }
            c->pos++;
            if (!j_skip_value(c, depth + 1)) return 0;
            j_skip_ws(c);
            if (c->pos >= c->len) { c->err = "unterminated_object"; return 0; }
            if (c->s[c->pos] == '}') { c->pos++; return 1; }
            if (c->s[c->pos] != ',') { c->err = "expected_comma_or_brace"; return 0; }
            c->pos++;
        }
    }
    if (ch == '[') {
        c->pos++;
        j_skip_ws(c);
        if (c->pos < c->len && c->s[c->pos] == ']') { c->pos++; return 1; }
        for (;;) {
            if (!j_skip_value(c, depth + 1)) return 0;
            j_skip_ws(c);
            if (c->pos >= c->len) { c->err = "unterminated_array"; return 0; }
            if (c->s[c->pos] == ']') { c->pos++; return 1; }
            if (c->s[c->pos] != ',') { c->err = "expected_comma_or_bracket"; return 0; }
            c->pos++;
        }
    }
    if (ch == 't') {
        if (c->pos + 4 <= c->len && sn_eq(c->s + c->pos, 4, "true")) { c->pos += 4; return 1; }
        c->err = "invalid_literal"; return 0;
    }
    if (ch == 'f') {
        if (c->pos + 5 <= c->len && sn_eq(c->s + c->pos, 5, "false")) { c->pos += 5; return 1; }
        c->err = "invalid_literal"; return 0;
    }
    if (ch == 'n') {
        if (c->pos + 4 <= c->len && sn_eq(c->s + c->pos, 4, "null")) { c->pos += 4; return 1; }
        c->err = "invalid_literal"; return 0;
    }
    if (ch == '-' || (ch >= '0' && ch <= '9')) {
        return j_parse_number_i64(c, 0, 0);
    }
    c->err = "unexpected_token";
    return 0;
}

typedef struct {
    int kind; /* 1=result, 2=error, 3=notification, 4=request */
    int id_is_str;
    i64 id_num;
    u64 id_s0, id_sl;
    u64 method_s0, method_sl;
    i64 err_code;
    int err_has_msg;
    const char *err;
} rpc_info_t;

static int parse_error_obj(jcur_t *c, i64 *code_out, int *has_msg) {
    int got_code = 0;
    *has_msg = 0;
    *code_out = 0;
    j_skip_ws(c);
    if (c->pos >= c->len || c->s[c->pos] != '{') { c->err = "error_not_object"; return 0; }
    c->pos++;
    j_skip_ws(c);
    if (c->pos < c->len && c->s[c->pos] == '}') { c->err = "error_missing_code"; return 0; }
    for (;;) {
        j_skip_ws(c);
        u64 k0, kl;
        if (!j_parse_string_span(c, &k0, &kl)) return 0;
        j_skip_ws(c);
        if (c->pos >= c->len || c->s[c->pos] != ':') { c->err = "expected_colon"; return 0; }
        c->pos++;
        j_skip_ws(c);
        if (sn_eq(c->s + k0, kl, "code")) {
            int is_i = 0;
            i64 cv = 0;
            if (c->pos >= c->len || !(c->s[c->pos] == '-' || (c->s[c->pos] >= '0' && c->s[c->pos] <= '9'))) {
                c->err = "error_code_not_int"; return 0;
            }
            if (!j_parse_number_i64(c, &is_i, &cv) || !is_i) {
                c->err = "error_code_not_int"; return 0;
            }
            got_code = 1;
            *code_out = cv;
        } else if (sn_eq(c->s + k0, kl, "message")) {
            u64 m0, ml;
            if (!j_parse_string_span(c, &m0, &ml)) { c->err = "error_message_not_string"; return 0; }
            *has_msg = 1;
        } else {
            if (!j_skip_value(c, 2)) return 0;
        }
        j_skip_ws(c);
        if (c->pos >= c->len) { c->err = "unterminated_object"; return 0; }
        if (c->s[c->pos] == '}') { c->pos++; break; }
        if (c->s[c->pos] != ',') { c->err = "expected_comma_or_brace"; return 0; }
        c->pos++;
    }
    if (!got_code) { c->err = "error_missing_code"; return 0; }
    return 1;
}

static int validate_jsonrpc_line(const char *s, u64 len, rpc_info_t *ri) {
    u8 *z = (u8 *)ri;
    for (u64 i = 0; i < sizeof(*ri); i++) z[i] = 0;

    jcur_t c = {s, len, 0, 0};
    j_skip_ws(&c);
    if (c.pos >= c.len) { ri->err = "empty_message"; return 0; }
    if (c.s[c.pos] != '{') { ri->err = "not_json_object"; return 0; }
    c.pos++;

    int has_jsonrpc = 0, jsonrpc_ok = 0;
    int has_id = 0, has_method = 0, has_result = 0, has_error = 0;

    j_skip_ws(&c);
    if (c.pos < c.len && c.s[c.pos] == '}') { ri->err = "missing_jsonrpc_version"; return 0; }
    for (;;) {
        j_skip_ws(&c);
        u64 k0, kl;
        if (!j_parse_string_span(&c, &k0, &kl)) { ri->err = c.err; return 0; }
        j_skip_ws(&c);
        if (c.pos >= c.len || c.s[c.pos] != ':') { ri->err = "expected_colon"; return 0; }
        c.pos++;
        j_skip_ws(&c);

        if (sn_eq(s + k0, kl, "jsonrpc")) {
            u64 v0, vl;
            if (!j_parse_string_span(&c, &v0, &vl)) { ri->err = "invalid_jsonrpc_version"; return 0; }
            has_jsonrpc = 1;
            jsonrpc_ok = sn_eq(s + v0, vl, "2.0");
        } else if (sn_eq(s + k0, kl, "id")) {
            if (c.pos >= c.len) { ri->err = "invalid_id"; return 0; }
            if (c.s[c.pos] == '"') {
                if (!j_parse_string_span(&c, &ri->id_s0, &ri->id_sl)) { ri->err = c.err; return 0; }
                ri->id_is_str = 1;
                has_id = 1;
            } else if (c.s[c.pos] == '-' || (c.s[c.pos] >= '0' && c.s[c.pos] <= '9')) {
                int is_i = 0;
                if (!j_parse_number_i64(&c, &is_i, &ri->id_num) || !is_i) {
                    ri->err = "invalid_id";
                    return 0;
                }
                ri->id_is_str = 0;
                has_id = 1;
            } else {
                ri->err = "invalid_id";
                return 0;
            }
        } else if (sn_eq(s + k0, kl, "method")) {
            if (!j_parse_string_span(&c, &ri->method_s0, &ri->method_sl) || ri->method_sl == 0) {
                ri->err = "invalid_method";
                return 0;
            }
            has_method = 1;
        } else if (sn_eq(s + k0, kl, "result")) {
            if (!j_skip_value(&c, 1)) { ri->err = c.err; return 0; }
            has_result = 1;
        } else if (sn_eq(s + k0, kl, "error")) {
            if (!parse_error_obj(&c, &ri->err_code, &ri->err_has_msg)) { ri->err = c.err; return 0; }
            has_error = 1;
        } else {
            if (!j_skip_value(&c, 1)) { ri->err = c.err; return 0; }
        }

        j_skip_ws(&c);
        if (c.pos >= c.len) { ri->err = "unterminated_object"; return 0; }
        if (c.s[c.pos] == '}') { c.pos++; break; }
        if (c.s[c.pos] != ',') { ri->err = "expected_comma_or_brace"; return 0; }
        c.pos++;
    }

    j_skip_ws(&c);
    if (c.pos != c.len) { ri->err = "trailing_garbage"; return 0; }
    if (!has_jsonrpc || !jsonrpc_ok) { ri->err = "invalid_jsonrpc_version"; return 0; }
    if (has_result && has_error) { ri->err = "ambiguous_result_and_error"; return 0; }
    if (has_method && (has_result || has_error)) { ri->err = "ambiguous_method_and_response"; return 0; }
    if (has_result) {
        if (!has_id) { ri->err = "response_missing_id"; return 0; }
        ri->kind = 1;
        return 1;
    }
    if (has_error) {
        if (!has_id) { ri->err = "response_missing_id"; return 0; }
        ri->kind = 2;
        return 1;
    }
    if (has_method) {
        ri->kind = has_id ? 4 : 3;
        return 1;
    }
    ri->err = "invalid_envelope";
    return 0;
}

static int validate_raw_json_obj(const char *s) {
    u64 len = slen(s);
    jcur_t c = {s, len, 0, 0};
    j_skip_ws(&c);
    if (c.pos >= c.len || c.s[c.pos] != '{') return 0;
    if (!j_skip_value(&c, 0)) return 0;
    j_skip_ws(&c);
    return c.pos == c.len;
}

static u8 g_fbuf[1024 * 1024];

static i64 read_all_fd(i64 fd, u8 *buf, u64 cap) {
    u64 got = 0;
    while (got < cap) {
        i64 n = gs_sys_read(fd, buf + got, cap - got);
        if (n < 0) return -1;
        if (n == 0) break;
        got += (u64)n;
    }
    return (i64)got;
}

static i64 open_regular_nofollow(const char *path, u64 *size_out) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return -1;
    u8 st[144];
    if (gs_sys_fstat(fd, st) < 0) { (void)gs_sys_close(fd); return -1; }
    u32 st_mode = rd32(st + 24);
    i64 st_size = (i64)rd64(st + 48);
    if ((st_mode & 0170000U) != 0100000U || st_size < 0 || (u64)st_size > sizeof(g_fbuf)) {
        (void)gs_sys_close(fd);
        return -1;
    }
    *size_out = (u64)st_size;
    return fd;
}

static int run_validate_buf(const u8 *buf, u64 len) {
    u64 lines = 0, r_res = 0, r_err = 0, r_not = 0, r_req = 0;
    u64 i = 0;
    while (i < len) {
        u64 ls = i;
        while (i < len && buf[i] != '\n') i++;
        u64 le = i;
        if (i < len) i++;
        while (le > ls && (buf[le - 1] == '\r' || buf[le - 1] == ' ' || buf[le - 1] == '\t')) le--;
        while (ls < le && (buf[ls] == ' ' || buf[ls] == '\t')) ls++;
        if (ls == le) continue;
        lines++;
        rpc_info_t ri;
        if (!validate_jsonrpc_line((const char *)(buf + ls), le - ls, &ri)) {
            err_s("{\"ok\":false,\"line\":");
            out_u64_fd(2, lines);
            err_s(",\"error\":");
            out_json_cstr_fd(2, ri.err ? ri.err : "invalid");
            err_s("}\n");
            return 1;
        }
        if (ri.kind == 1) r_res++;
        else if (ri.kind == 2) r_err++;
        else if (ri.kind == 3) r_not++;
        else if (ri.kind == 4) r_req++;
    }
    out_s("{\"ok\":true,\"lines\":");
    out_u64_fd(1, lines);
    out_s(",\"results\":");
    out_u64_fd(1, r_res);
    out_s(",\"errors\":");
    out_u64_fd(1, r_err);
    out_s(",\"notifications\":");
    out_u64_fd(1, r_not);
    out_s(",\"requests\":");
    out_u64_fd(1, r_req);
    out_s("}\n");
    return 0;
}


/* ---------- Raw Linux x86-64 syscalls for zero-libc stdio MCP sessions ---------- */

#define SYS_READ          0
#define SYS_WRITE         1
#define SYS_CLOSE         3
#define SYS_POLL          7
#define SYS_DUP2         33
#define SYS_FORK         57
#define SYS_EXECVE       59
#define SYS_WAIT4        61
#define SYS_KILL         62
#define SYS_CHDIR        80
#define SYS_CLOCK_GETTIME 228
#define SYS_EXIT_GROUP  231
#define SYS_PIPE2       293

#define CLOCK_MONOTONIC   1
#define POLLIN            0x0001
#define POLLHUP           0x0010
#define POLLERR           0x0008
#define POLLNVAL          0x0020
#define O_CLOEXEC         02000000
#define WNOHANG           1
#define SIGTERM          15
#define SIGKILL           9

struct gs_pollfd {
    int fd;
    short events;
    short revents;
};

struct gs_timespec {
    i64 tv_sec;
    i64 tv_nsec;
};

static inline i64 sc1(i64 nr, i64 a1) {
    i64 r;
    __asm__ volatile("syscall"
                     : "=a"(r)
                     : "a"(nr), "D"(a1)
                     : "rcx", "r11", "memory");
    return r;
}

static inline i64 sc2(i64 nr, i64 a1, i64 a2) {
    i64 r;
    __asm__ volatile("syscall"
                     : "=a"(r)
                     : "a"(nr), "D"(a1), "S"(a2)
                     : "rcx", "r11", "memory");
    return r;
}

static inline i64 sc4(i64 nr, i64 a1, i64 a2, i64 a3, i64 a4) {
    i64 r;
    register i64 r10 __asm__("r10") = a4;
    __asm__ volatile("syscall"
                     : "=a"(r)
                     : "a"(nr), "D"(a1), "S"(a2), "d"(a3), "r"(r10)
                     : "rcx", "r11", "memory");
    return r;
}

static i64 now_ms(void) {
    struct gs_timespec ts;
    ts.tv_sec = 0;
    ts.tv_nsec = 0;
    if (sc2(SYS_CLOCK_GETTIME, CLOCK_MONOTONIC, (i64)&ts) < 0) return 0;
    return ts.tv_sec * 1000LL + ts.tv_nsec / 1000000LL;
}

static int parse_u64_allow_zero(const char *s, u64 *out) {
    if (!s || s[0] == '\0') return 0;
    u64 v = 0;
    for (u64 i = 0; s[i]; i++) {
        u8 c = (u8)s[i];
        if (c < '0' || c > '9') return 0;
        u64 d = (u64)(c - '0');
        if (v > (9007199254740991ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    *out = v;
    return 1;
}

/* ---------- Filtered environment builder via /proc/self/environ ---------- */

#define MAX_ENV_BUF  65536
#define MAX_ENV_PTRS 256
static u8 g_env_raw[MAX_ENV_BUF];
static char *g_env_ptrs[MAX_ENV_PTRS];

static int build_filtered_envp(char **out_ptrs, int max_ptrs) {
    int count = 0;
    i64 fd = gs_sys_openat(AT_FDCWD, "/proc/self/environ", O_RDONLY | O_NOFOLLOW, 0);
    if (fd >= 0) {
        u64 off = 0;
        while (off < MAX_ENV_BUF - 1) {
            i64 r = gs_sys_read(fd, g_env_raw + off, (MAX_ENV_BUF - 1) - off);
            if (r <= 0) break;
            off += (u64)r;
        }
        (void)gs_sys_close(fd);
        g_env_raw[off] = '\0';
        u64 i = 0;
        while (i < off && count < max_ptrs - 1) {
            u64 start = i;
            while (i < off && g_env_raw[i] != '\0') i++;
            u64 len = i - start;
            if (len > 0 && is_safe_env_line((const char *)(g_env_raw + start), len)) {
                out_ptrs[count++] = (char *)(g_env_raw + start);
            }
            if (i < off) i++;
        }
    }
    out_ptrs[count] = 0;
    return count;
}

/* ---------- Buffered line reader with monotonic poll() timeout ---------- */

#define LINE_BUF_CAP 262144
typedef struct {
    i64 fd;
    u8 buf[LINE_BUF_CAP];
    u64 head;
    u64 tail;
    int eof;
} line_reader_t;

static line_reader_t g_child_lr;
static line_reader_t g_stdin_lr;

static void lr_init(line_reader_t *lr, i64 fd) {
    lr->fd = fd;
    lr->head = 0;
    lr->tail = 0;
    lr->eof = 0;
}

/* Returns: 1=got line (null-terminated in out, without trailing \r?\n),
 *          0=EOF, -1=timeout, -2=error/line_too_long */
static int lr_read_line(line_reader_t *lr, char *out, u64 cap, u64 *out_len, i64 deadline_ms) {
    for (;;) {
        for (u64 i = lr->head; i < lr->tail; i++) {
            if (lr->buf[i] == '\n') {
                u64 l = i - lr->head;
                if (l > 0 && lr->buf[i - 1] == '\r') l--;
                if (l >= cap) return -2;
                for (u64 k = 0; k < l; k++) out[k] = (char)lr->buf[lr->head + k];
                out[l] = '\0';
                lr->head = i + 1;
                if (lr->head == lr->tail) { lr->head = 0; lr->tail = 0; }
                *out_len = l;
                return 1;
            }
        }
        if (lr->eof) {
            if (lr->tail > lr->head) {
                u64 l = lr->tail - lr->head;
                if (l > 0 && lr->buf[lr->tail - 1] == '\r') l--;
                if (l >= cap) return -2;
                for (u64 k = 0; k < l; k++) out[k] = (char)lr->buf[lr->head + k];
                out[l] = '\0';
                lr->head = 0; lr->tail = 0;
                *out_len = l;
                return 1;
            }
            return 0;
        }
        if (lr->head > 0) {
            u64 rem = lr->tail - lr->head;
            for (u64 k = 0; k < rem; k++) lr->buf[k] = lr->buf[lr->head + k];
            lr->head = 0;
            lr->tail = rem;
        }
        if (lr->tail >= LINE_BUF_CAP) return -2;

        i64 wait_ms = -1;
        if (deadline_ms > 0) {
            i64 now = now_ms();
            if (now >= deadline_ms) return -1;
            wait_ms = deadline_ms - now;
            if (wait_ms > 60000) wait_ms = 60000;
        }
        struct gs_pollfd pfd;
        pfd.fd = (int)lr->fd;
        pfd.events = POLLIN;
        pfd.revents = 0;
        i64 pr = sc3(SYS_POLL, (i64)&pfd, 1, wait_ms);
        if (pr == 0) continue;
        if (pr < 0) {
            if (pr == -4) continue; /* EINTR */
            return -2;
        }
        i64 r = sc3(SYS_READ, lr->fd, (i64)(lr->buf + lr->tail), (i64)(LINE_BUF_CAP - lr->tail));
        if (r == 0) { lr->eof = 1; continue; }
        if (r < 0) {
            if (r == -4) continue; /* EINTR */
            return -2;
        }
        lr->tail += (u64)r;
    }
}

/* ---------- Child process lifecycle (zero /bin/sh) ---------- */

typedef struct {
    i64 pid;
    i64 to_child;
    i64 from_child;
    int alive;
    int exit_status;
} mcp_child_t;

static int mcp_spawn(mcp_child_t *ch, const char *cwd, char **argv) {
    int in_p[2] = {-1, -1};
    int out_p[2] = {-1, -1};
    ch->pid = -1;
    ch->to_child = -1;
    ch->from_child = -1;
    ch->alive = 0;
    ch->exit_status = -1;

    if (sc2(SYS_PIPE2, (i64)in_p, O_CLOEXEC) < 0) return -1;
    if (sc2(SYS_PIPE2, (i64)out_p, O_CLOEXEC) < 0) {
        (void)sc1(SYS_CLOSE, in_p[0]);
        (void)sc1(SYS_CLOSE, in_p[1]);
        return -1;
    }

    (void)build_filtered_envp(g_env_ptrs, MAX_ENV_PTRS);

    i64 pid = sc1(SYS_FORK, 0);
    if (pid < 0) {
        (void)sc1(SYS_CLOSE, in_p[0]);
        (void)sc1(SYS_CLOSE, in_p[1]);
        (void)sc1(SYS_CLOSE, out_p[0]);
        (void)sc1(SYS_CLOSE, out_p[1]);
        return -1;
    }
    if (pid == 0) {
        /* child: lift pipe fds >= 3 so dup2 onto 0/1 never clobbers the other end */
        (void)sc1(SYS_CLOSE, in_p[1]);
        (void)sc1(SYS_CLOSE, out_p[0]);
        if (in_p[0] < 3) {
            i64 nfd = sc3(72 /* SYS_fcntl */, in_p[0], 1030 /* F_DUPFD_CLOEXEC */, 3);
            if (nfd < 0) (void)sc1(SYS_EXIT_GROUP, 127);
            (void)sc1(SYS_CLOSE, in_p[0]);
            in_p[0] = (int)nfd;
        }
        if (out_p[1] < 3) {
            i64 nfd = sc3(72 /* SYS_fcntl */, out_p[1], 1030 /* F_DUPFD_CLOEXEC */, 3);
            if (nfd < 0) (void)sc1(SYS_EXIT_GROUP, 127);
            (void)sc1(SYS_CLOSE, out_p[1]);
            out_p[1] = (int)nfd;
        }
        if (sc2(SYS_DUP2, in_p[0], 0) < 0) (void)sc1(SYS_EXIT_GROUP, 127);
        if (sc2(SYS_DUP2, out_p[1], 1) < 0) (void)sc1(SYS_EXIT_GROUP, 127);
        (void)sc1(SYS_CLOSE, in_p[0]);
        (void)sc1(SYS_CLOSE, out_p[1]);
        if (cwd && cwd[0] != '\0') {
            if (sc1(SYS_CHDIR, (i64)cwd) < 0) (void)sc1(SYS_EXIT_GROUP, 126);
        }
        (void)sc3(SYS_EXECVE, (i64)argv[0], (i64)argv, (i64)g_env_ptrs);
        (void)sc1(SYS_EXIT_GROUP, 127);
    }

    (void)sc1(SYS_CLOSE, in_p[0]);
    (void)sc1(SYS_CLOSE, out_p[1]);
    ch->pid = pid;
    ch->to_child = in_p[1];
    ch->from_child = out_p[0];
    ch->alive = 1;
    lr_init(&g_child_lr, ch->from_child);
    return 0;
}

static void mcp_close_child(mcp_child_t *ch) {
    if (ch->to_child >= 0) { (void)sc1(SYS_CLOSE, ch->to_child); ch->to_child = -1; }
    if (ch->from_child >= 0) { (void)sc1(SYS_CLOSE, ch->from_child); ch->from_child = -1; }
    if (!ch->alive || ch->pid <= 0) return;

    int status = 0;
    i64 deadline = now_ms() + 1000;
    for (;;) {
        i64 r = sc4(SYS_WAIT4, ch->pid, (i64)&status, WNOHANG, 0);
        if (r == ch->pid || r < 0) {
            ch->alive = 0;
            ch->exit_status = (status & 0x7f) == 0 ? ((status >> 8) & 0xff) : (128 + (status & 0x7f));
            return;
        }
        if (now_ms() >= deadline) break;
        struct gs_pollfd dummy = {-1, 0, 0};
        (void)sc3(SYS_POLL, (i64)&dummy, 0, 10);
    }
    (void)sc2(SYS_KILL, ch->pid, SIGTERM);
    deadline = now_ms() + 500;
    for (;;) {
        i64 r = sc4(SYS_WAIT4, ch->pid, (i64)&status, WNOHANG, 0);
        if (r == ch->pid || r < 0) {
            ch->alive = 0;
            ch->exit_status = (status & 0x7f) == 0 ? ((status >> 8) & 0xff) : (128 + (status & 0x7f));
            return;
        }
        if (now_ms() >= deadline) break;
        struct gs_pollfd dummy = {-1, 0, 0};
        (void)sc3(SYS_POLL, (i64)&dummy, 0, 10);
    }
    (void)sc2(SYS_KILL, ch->pid, SIGKILL);
    (void)sc4(SYS_WAIT4, ch->pid, (i64)&status, 0, 0);
    ch->alive = 0;
    ch->exit_status = (status & 0x7f) == 0 ? ((status >> 8) & 0xff) : (128 + (status & 0x7f));
}

static char g_line_buf[LINE_BUF_CAP];
static char g_req_buf[LINE_BUF_CAP];

static void w_s(i64 fd, const char *s) { write_all(fd, s, slen(s)); }

static void write_json_frame_init(i64 fd, u64 id, const char *name, const char *ver) {
    w_s(fd, "{\"jsonrpc\":\"2.0\",\"id\":");
    out_u64_fd(fd, id);
    w_s(fd, ",\"method\":\"initialize\",\"params\":{\"protocolVersion\":\"2024-11-05\",\"capabilities\":{},\"clientInfo\":{\"name\":");
    out_json_cstr_fd(fd, name);
    w_s(fd, ",\"version\":");
    out_json_cstr_fd(fd, ver);
    w_s(fd, "}}}\n");
}

static void write_json_frame_initialized(i64 fd) {
    w_s(fd, "{\"jsonrpc\":\"2.0\",\"method\":\"notifications/initialized\"}\n");
}

static void write_json_frame_req(i64 fd, u64 id, const char *method, const char *params_json) {
    w_s(fd, "{\"jsonrpc\":\"2.0\",\"id\":");
    out_u64_fd(fd, id);
    w_s(fd, ",\"method\":");
    out_json_cstr_fd(fd, method);
    w_s(fd, ",\"params\":");
    w_s(fd, params_json);
    w_s(fd, "}\n");
}

/* Wait for a JSON-RPC response matching expected_id (numeric), ignoring notifications.
 * Returns: 1=result, 2=error, 0=EOF, -1=timeout, -2=protocol/parse error */
static int wait_for_rpc_response(i64 expected_id, int expected_is_str, const char *expected_str, u64 expected_sl,
                                 char *out, u64 cap, u64 *out_len, u64 timeout_ms, rpc_info_t *ri_out) {
    i64 deadline = (timeout_ms > 0) ? (now_ms() + (i64)timeout_ms) : 0;
    for (;;) {
        u64 l = 0;
        int rc = lr_read_line(&g_child_lr, out, cap, &l, deadline);
        if (rc <= 0) return rc;
        /* trim leading/trailing ws */
        u64 s = 0, e = l;
        while (s < e && (out[s] == ' ' || out[s] == '\t')) s++;
        while (e > s && (out[e - 1] == ' ' || out[e - 1] == '\t' || out[e - 1] == '\r')) e--;
        if (s == e) continue;
        if (s > 0) {
            for (u64 k = 0; k < e - s; k++) out[k] = out[s + k];
        }
        l = e - s;
        out[l] = '\0';

        rpc_info_t ri;
        if (!validate_jsonrpc_line(out, l, &ri)) {
            if (ri_out) *ri_out = ri;
            return -2;
        }
        if (ri.kind == 3 || ri.kind == 4) {
            /* skip async notifications / server requests while awaiting response */
            continue;
        }
        int id_match = 0;
        if (expected_is_str) {
            if (ri.id_is_str && ri.id_sl == expected_sl) {
                id_match = 1;
                for (u64 k = 0; k < expected_sl; k++) {
                    if (out[ri.id_s0 + k] != expected_str[k]) { id_match = 0; break; }
                }
            }
        } else {
            if (!ri.id_is_str && ri.id_num == expected_id) id_match = 1;
        }
        if (!id_match) continue;
        *out_len = l;
        if (ri_out) *ri_out = ri;
        return ri.kind;
    }
}

/* ---------- Built-in zero-libc mock MCP server (--mock-server) ---------- */

static int run_mock_server(void) {
    lr_init(&g_stdin_lr, 0);
    for (;;) {
        u64 l = 0;
        int rc = lr_read_line(&g_stdin_lr, g_line_buf, sizeof(g_line_buf), &l, 0);
        if (rc <= 0) break;
        if (l == 0) continue;
        rpc_info_t ri;
        if (!validate_jsonrpc_line(g_line_buf, l, &ri)) {
            out_s("{\"jsonrpc\":\"2.0\",\"id\":null,\"error\":{\"code\":-32700,\"message\":\"Parse error\"}}\n");
            continue;
        }
        if (ri.kind == 3) {
            /* notifications/initialized or other notification: silent */
            continue;
        }
        if (ri.kind != 4) continue;

        const char *m = g_line_buf + ri.method_s0;
        u64 ml = ri.method_sl;

        out_s("{\"jsonrpc\":\"2.0\",\"id\":");
        if (ri.id_is_str) out_json_str_fd(1, g_line_buf + ri.id_s0, ri.id_sl);
        else out_i64_fd(1, ri.id_num);

        if (sn_eq(m, ml, "initialize")) {
            out_s(",\"result\":{\"protocolVersion\":\"2024-11-05\",\"capabilities\":{\"tools\":{}},\"serverInfo\":{\"name\":\"gs-mock-mcp\",\"version\":\"1.0.0\"},\"instructions\":\"mock server\"}}\n");
        } else if (sn_eq(m, ml, "ping")) {
            out_s(",\"result\":{}}\n");
        } else if (sn_eq(m, ml, "tools/list")) {
            out_s(",\"result\":{\"tools\":[{\"name\":\"echo\",\"description\":\"Echo args\",\"inputSchema\":{\"type\":\"object\"}}]}}\n");
        } else if (sn_eq(m, ml, "tools/call")) {
            out_s(",\"result\":{\"content\":[{\"type\":\"text\",\"text\":\"ok\"}],\"isError\":false}}\n");
        } else {
            out_s(",\"error\":{\"code\":-32601,\"message\":\"Method not found\"}}\n");
        }
    }
    return 0;
}

/* ---------- Live bidirectional session runner (session / run-once) ---------- */

static int run_session_cmd(int argc, char **argv, int is_run_once) {
    u64 timeout_ms = 120000;
    const char *cwd = 0;
    const char *cname = "gs-code-zero-client";
    const char *cver = "0.5.1";
    const char *once_method = 0;
    const char *once_params = "{}";
    int i = 2;

    while (i < argc) {
        if (seq(argv[i], "--")) { i++; break; }
        if (seq(argv[i], "--timeout-ms") && i + 1 < argc) {
            if (!parse_u64_allow_zero(argv[i + 1], &timeout_ms)) {
                err_s("{\"ok\":false,\"error\":\"invalid_timeout_ms\"}\n");
                return 1;
            }
            i += 2;
        } else if (seq(argv[i], "--cwd") && i + 1 < argc) {
            cwd = argv[i + 1];
            i += 2;
        } else if (seq(argv[i], "--client-name") && i + 1 < argc) {
            cname = argv[i + 1];
            i += 2;
        } else if (seq(argv[i], "--client-version") && i + 1 < argc) {
            cver = argv[i + 1];
            i += 2;
        } else if (is_run_once && !once_method) {
            once_method = argv[i++];
        } else if (is_run_once && i < argc && argv[i][0] == '{') {
            once_params = argv[i++];
        } else {
            break;
        }
    }
    if (i >= argc) {
        err_s("{\"ok\":false,\"error\":\"missing_server_command\"}\n");
        return 1;
    }
    if (is_run_once) {
        if (!once_method || slen(once_method) == 0) {
            err_s("{\"ok\":false,\"error\":\"missing_method\"}\n");
            return 1;
        }
        if (!validate_raw_json_obj(once_params)) {
            err_s("{\"ok\":false,\"error\":\"invalid_params_json\"}\n");
            return 1;
        }
    }

    mcp_child_t ch;
    if (mcp_spawn(&ch, cwd, argv + i) < 0) {
        err_s("{\"ok\":false,\"error\":\"spawn_failed\"}\n");
        return 1;
    }

    /* 1. initialize handshake */
    write_json_frame_init(ch.to_child, 1, cname, cver);
    u64 rl = 0;
    rpc_info_t ri;
    int rc = wait_for_rpc_response(1, 0, 0, 0, g_line_buf, sizeof(g_line_buf), &rl, timeout_ms, &ri);
    if (rc != 1) {
        mcp_close_child(&ch);
        err_s("{\"ok\":false,\"error\":\"initialize_failed\"}\n");
        return 1;
    }
    write_json_frame_initialized(ch.to_child);

    if (is_run_once) {
        write_json_frame_req(ch.to_child, 2, once_method, once_params);
        rc = wait_for_rpc_response(2, 0, 0, 0, g_line_buf, sizeof(g_line_buf), &rl, timeout_ms, &ri);
        mcp_close_child(&ch);
        if (rc == 1 || rc == 2) {
            write_all(1, g_line_buf, rl);
            write_all(1, "\n", 1);
            return (rc == 1) ? 0 : 1;
        }
        err_s("{\"ok\":false,\"error\":\"request_failed\"}\n");
        return 1;
    }

    /* emit initialize response line */
    write_all(1, g_line_buf, rl);
    write_all(1, "\n", 1);

    /* 2. bidirectional stdin -> child -> stdout JSON-RPC loop */
    lr_init(&g_stdin_lr, 0);
    int overall_rc = 0;
    for (;;) {
        u64 ql = 0;
        int src = lr_read_line(&g_stdin_lr, g_req_buf, sizeof(g_req_buf), &ql, 0);
        if (src == 0) break; /* EOF */
        if (src < 0) { overall_rc = 1; break; }
        if (ql == 0) continue;

        rpc_info_t qri;
        if (!validate_jsonrpc_line(g_req_buf, ql, &qri)) {
            err_s("{\"ok\":false,\"error\":\"invalid_stdin_jsonrpc\"}\n");
            overall_rc = 1;
            break;
        }
        write_all(ch.to_child, g_req_buf, ql);
        write_all(ch.to_child, "\n", 1);

        if (qri.kind == 3) continue; /* notification: no response expected */
        if (qri.kind == 4) {
            int arc = wait_for_rpc_response(
                qri.id_num, qri.id_is_str,
                g_req_buf + qri.id_s0, qri.id_sl,
                g_line_buf, sizeof(g_line_buf), &rl, timeout_ms, &ri);
            if (arc == 1 || arc == 2) {
                write_all(1, g_line_buf, rl);
                write_all(1, "\n", 1);
            } else {
                err_s("{\"ok\":false,\"error\":");
                out_json_cstr_fd(2, arc == -1 ? "timeout" : "child_closed_or_invalid");
                err_s("}\n");
                overall_rc = 1;
                break;
            }
        }
    }

    mcp_close_child(&ch);
    return overall_rc;
}

static int selftest_stdio_session(void) {
    char *sargv[3] = {"/proc/self/exe", "--mock-server", 0};
    mcp_child_t ch;
    if (mcp_spawn(&ch, 0, sargv) < 0) return 0;

    u64 rl = 0;
    rpc_info_t ri;
    int ok = 1;

    /* 1. initialize */
    write_json_frame_init(ch.to_child, 1, "selftest", "1.0");
    if (wait_for_rpc_response(1, 0, 0, 0, g_line_buf, sizeof(g_line_buf), &rl, 5000, &ri) != 1) ok = 0;
    write_json_frame_initialized(ch.to_child);

    /* 2. ping */
    if (ok) {
        write_json_frame_req(ch.to_child, 2, "ping", "{}");
        if (wait_for_rpc_response(2, 0, 0, 0, g_line_buf, sizeof(g_line_buf), &rl, 5000, &ri) != 1) ok = 0;
    }

    /* 3. tools/list */
    if (ok) {
        write_json_frame_req(ch.to_child, 3, "tools/list", "{}");
        if (wait_for_rpc_response(3, 0, 0, 0, g_line_buf, sizeof(g_line_buf), &rl, 5000, &ri) != 1) ok = 0;
    }

    /* 4. tools/call */
    if (ok) {
        write_json_frame_req(ch.to_child, 4, "tools/call", "{\"name\":\"echo\",\"arguments\":{\"x\":1}}");
        if (wait_for_rpc_response(4, 0, 0, 0, g_line_buf, sizeof(g_line_buf), &rl, 5000, &ri) != 1) ok = 0;
    }

    /* 5. unknown method -> error -32601 */
    if (ok) {
        write_json_frame_req(ch.to_child, 5, "nonexistent/method", "{}");
        if (wait_for_rpc_response(5, 0, 0, 0, g_line_buf, sizeof(g_line_buf), &rl, 5000, &ri) != 2 || ri.err_code != -32601) ok = 0;
    }

    mcp_close_child(&ch);
    if (ch.exit_status != 0) ok = 0;
    return ok;
}

static int run_selftest(void) {
    int ok = 1;
    if (!is_safe_env_line("PATH=/usr/bin", 13)) ok = 0;
    if (!is_safe_env_line("GS_CODE_FOO=bar", 15)) ok = 0;
    if (!is_safe_env_line("XDG_CACHE_HOME=/tmp/c", 21)) ok = 0;
    if (is_safe_env_line("SECRET_TOKEN=xyz", 16)) ok = 0;
    if (is_safe_env_line("HOME=() { :; }; echo pwn", 24)) ok = 0;

    rpc_info_t ri;
    const char *m1 = "{\"jsonrpc\":\"2.0\",\"id\":1,\"result\":{\"ok\":true}}";
    if (!validate_jsonrpc_line(m1, slen(m1), &ri) || ri.kind != 1 || ri.id_num != 1) ok = 0;
    const char *m2 = "{\"jsonrpc\":\"2.0\",\"id\":2,\"error\":{\"code\":-32600,\"message\":\"Invalid\"}}";
    if (!validate_jsonrpc_line(m2, slen(m2), &ri) || ri.kind != 2 || ri.err_code != -32600 || !ri.err_has_msg) ok = 0;
    const char *m3 = "{\"jsonrpc\":\"2.0\",\"method\":\"notifications/initialized\"}";
    if (!validate_jsonrpc_line(m3, slen(m3), &ri) || ri.kind != 3) ok = 0;
    const char *m4 = "{\"jsonrpc\":\"1.0\",\"id\":1,\"result\":{}}";
    if (validate_jsonrpc_line(m4, slen(m4), &ri)) ok = 0;
    const char *m5 = "{\"jsonrpc\":\"2.0\",\"id\":1,\"result\":{},\"error\":{\"code\":-1}}";
    if (validate_jsonrpc_line(m5, slen(m5), &ri)) ok = 0;
    const char *m6 = "{\"jsonrpc\":\"2.0\",\"id\":1,\"result\":{}} trailing";
    if (validate_jsonrpc_line(m6, slen(m6), &ri)) ok = 0;
    const char *m7 = "{\"jsonrpc\":\"2.0\",\"result\":{}}";
    if (validate_jsonrpc_line(m7, slen(m7), &ri)) ok = 0;

    if (ok && !selftest_stdio_session()) ok = 0;

    if (ok) {
        out_s("ZERO_DEP_MCP_CLIENT_SELFTEST_OK\n");
        return 0;
    }
    err_s("ZERO_DEP_MCP_CLIENT_SELFTEST_FAIL\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2 || !argv[1]) {
        err_s("{\"ok\":false,\"error\":\"missing_subcommand\"}\n");
        return 1;
    }
    const char *sub = argv[1];
    if (seq(sub, "selftest") || seq(sub, "--selftest")) return run_selftest();
    if (seq(sub, "--mock-server") || seq(sub, "mock-server")) return run_mock_server();
    if (seq(sub, "session")) return run_session_cmd(argc, argv, 0);
    if (seq(sub, "run-once")) return run_session_cmd(argc, argv, 1);

    if (seq(sub, "filter-env")) {
        i64 n = 0;
        if (argc >= 3) {
            u64 sz = 0;
            i64 fd = open_regular_nofollow(argv[2], &sz);
            if (fd < 0) { err_s("{\"ok\":false,\"error\":\"open_failed_or_symlink\"}\n"); return 1; }
            n = read_all_fd(fd, g_fbuf, sz);
            (void)gs_sys_close(fd);
            if (n < 0 || (u64)n != sz) { err_s("{\"ok\":false,\"error\":\"read_failed\"}\n"); return 1; }
        } else {
            n = read_all_fd(0, g_fbuf, sizeof(g_fbuf));
            if (n < 0) { err_s("{\"ok\":false,\"error\":\"read_failed\"}\n"); return 1; }
        }
        u64 len = (u64)n, i = 0;
        while (i < len) {
            u64 ls = i;
            while (i < len && g_fbuf[i] != '\n') i++;
            u64 le = i;
            if (i < len) i++;
            if (le > ls && g_fbuf[le - 1] == '\r') le--;
            if (is_safe_env_line((const char *)(g_fbuf + ls), le - ls)) {
                write_all(1, (const char *)(g_fbuf + ls), le - ls);
                write_all(1, "\n", 1);
            }
        }
        return 0;
    }

    if (seq(sub, "frame-initialized")) {
        out_s("{\"jsonrpc\":\"2.0\",\"method\":\"notifications/initialized\"}\n");
        return 0;
    }

    if (seq(sub, "frame-init")) {
        if (argc < 5) { err_s("{\"ok\":false,\"error\":\"frame-init requires <id> <name> <version>\"}\n"); return 1; }
        u64 id = 0;
        if (!parse_pos_u64(argv[2], &id) || slen(argv[3]) == 0 || slen(argv[4]) == 0) {
            err_s("{\"ok\":false,\"error\":\"invalid_init_args\"}\n");
            return 1;
        }
        out_s("{\"jsonrpc\":\"2.0\",\"id\":");
        out_u64_fd(1, id);
        out_s(",\"method\":\"initialize\",\"params\":{\"protocolVersion\":\"2024-11-05\",\"capabilities\":{},\"clientInfo\":{\"name\":");
        out_json_cstr_fd(1, argv[3]);
        out_s(",\"version\":");
        out_json_cstr_fd(1, argv[4]);
        out_s("}}}\n");
        return 0;
    }

    if (seq(sub, "frame-req")) {
        if (argc < 4) { err_s("{\"ok\":false,\"error\":\"frame-req requires <id> <method> [params_json]\"}\n"); return 1; }
        u64 id = 0;
        if (!parse_pos_u64(argv[2], &id) || slen(argv[3]) == 0) {
            err_s("{\"ok\":false,\"error\":\"invalid_req_args\"}\n");
            return 1;
        }
        const char *params = (argc >= 5) ? argv[4] : "{}";
        if (!validate_raw_json_obj(params)) {
            err_s("{\"ok\":false,\"error\":\"invalid_params_json\"}\n");
            return 1;
        }
        out_s("{\"jsonrpc\":\"2.0\",\"id\":");
        out_u64_fd(1, id);
        out_s(",\"method\":");
        out_json_cstr_fd(1, argv[3]);
        out_s(",\"params\":");
        out_s(params);
        out_s("}\n");
        return 0;
    }

    if (seq(sub, "frame-tools-call")) {
        if (argc < 4) { err_s("{\"ok\":false,\"error\":\"frame-tools-call requires <id> <name> [args_json]\"}\n"); return 1; }
        u64 id = 0;
        if (!parse_pos_u64(argv[2], &id) || slen(argv[3]) == 0) {
            err_s("{\"ok\":false,\"error\":\"invalid_tools_call_args\"}\n");
            return 1;
        }
        const char *args = (argc >= 5) ? argv[4] : "{}";
        if (!validate_raw_json_obj(args)) {
            err_s("{\"ok\":false,\"error\":\"invalid_args_json\"}\n");
            return 1;
        }
        out_s("{\"jsonrpc\":\"2.0\",\"id\":");
        out_u64_fd(1, id);
        out_s(",\"method\":\"tools/call\",\"params\":{\"name\":");
        out_json_cstr_fd(1, argv[3]);
        out_s(",\"arguments\":");
        out_s(args);
        out_s("}}\n");
        return 0;
    }

    if (seq(sub, "validate-msg")) {
        if (argc < 3) { err_s("{\"ok\":false,\"error\":\"validate-msg requires <json>\"}\n"); return 1; }
        const char *msg = argv[2];
        rpc_info_t ri;
        if (!validate_jsonrpc_line(msg, slen(msg), &ri)) {
            out_s("{\"ok\":false,\"error\":");
            out_json_cstr_fd(1, ri.err ? ri.err : "invalid");
            out_s("}\n");
            return 1;
        }
        out_s("{\"ok\":true,\"kind\":");
        if (ri.kind == 1) out_s("\"result\"");
        else if (ri.kind == 2) out_s("\"error\"");
        else if (ri.kind == 3) out_s("\"notification\"");
        else out_s("\"request\"");
        if (ri.kind != 3) {
            out_s(",\"id\":");
            if (ri.id_is_str) out_json_str_fd(1, msg + ri.id_s0, ri.id_sl);
            else out_i64_fd(1, ri.id_num);
        }
        if (ri.kind == 3 || ri.kind == 4) {
            out_s(",\"method\":");
            out_json_str_fd(1, msg + ri.method_s0, ri.method_sl);
        }
        if (ri.kind == 2) {
            out_s(",\"code\":");
            out_i64_fd(1, ri.err_code);
            out_s(",\"hasMessage\":");
            out_s(ri.err_has_msg ? "true" : "false");
        }
        out_s("}\n");
        return 0;
    }

    if (seq(sub, "validate-file")) {
        if (argc < 3) { err_s("{\"ok\":false,\"error\":\"validate-file requires <path>\"}\n"); return 1; }
        u64 sz = 0;
        i64 fd = open_regular_nofollow(argv[2], &sz);
        if (fd < 0) { err_s("{\"ok\":false,\"error\":\"open_failed_or_symlink\"}\n"); return 1; }
        i64 n = read_all_fd(fd, g_fbuf, sz);
        (void)gs_sys_close(fd);
        if (n < 0 || (u64)n != sz) { err_s("{\"ok\":false,\"error\":\"read_failed\"}\n"); return 1; }
        return run_validate_buf(g_fbuf, sz);
    }

    if (seq(sub, "validate-stream")) {
        i64 n = read_all_fd(0, g_fbuf, sizeof(g_fbuf));
        if (n < 0) { err_s("{\"ok\":false,\"error\":\"read_failed\"}\n"); return 1; }
        return run_validate_buf(g_fbuf, (u64)n);
    }

    err_s("{\"ok\":false,\"error\":\"unknown_subcommand\"}\n");
    return 1;
}
