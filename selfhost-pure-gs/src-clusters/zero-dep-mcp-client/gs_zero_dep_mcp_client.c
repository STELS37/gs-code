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
