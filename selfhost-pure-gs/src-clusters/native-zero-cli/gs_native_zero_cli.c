/*
 * gs_native_zero_cli.c — Zero-libc ELF64 port of src/native-zero-cli.mjs core.
 *
 * Implements:
 *   - selftest
 *   - help
 *   - parse-flags [args...]
 *   - dispatch [cmd] [args...]
 *   - check-dist-out <outDir> <absSrc>
 *   - extract-pkg <spec>
 *   - audit-file <path>   (O_NOFOLLOW=0400000 + regular-file fstat)
 *
 * Zero libc, zero libgcc, static -nostdlib, deterministic relink.
 */

#include <stdint.h>

typedef uint8_t  u8;
typedef uint32_t u32;
typedef uint64_t u64;
typedef int64_t  i64;

#define AT_FDCWD   (-100)
#define O_RDONLY   0
#define O_NOFOLLOW 0400000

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

static int sprefix(const char *s, const char *p) {
    u64 i = 0;
    if (!s || !p) return 0;
    while (p[i]) {
        if (s[i] != p[i]) return 0;
        i++;
    }
    return 1;
}

static void out_s(const char *s) { write_all(1, s, slen(s)); }
static void err_s(const char *s) { write_all(2, s, slen(s)); }

static void out_u64_fd(i64 fd, u64 v) {
    char buf[24];
    u64 n = 0;
    if (v == 0) {
        buf[n++] = '0';
    } else {
        char tmp[24];
        u64 t = 0;
        while (v > 0) {
            tmp[t++] = (char)('0' + (v % 10));
            v /= 10;
        }
        while (t > 0) buf[n++] = tmp[--t];
    }
    write_all(fd, buf, n);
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

/* ---------- parseFlags ---------- */

typedef struct {
    int has_verify;      int verify;
    int has_repair;      int repair;
    int has_auto_fix;    int auto_fix;
    int has_cache;       int cache;
    int has_keep_alive;  int keep_alive;
    int has_reuse_port;  int reuse_port;
    const char *cache_file;
    const char *solver;
    const char *out;
    const char *transport;
    const char *host;
    int has_port;        u64 port;
    int has_backlog;     u64 backlog;
    const char *pos[64];
    u64 npos;
} parsed_flags_t;

static int parse_nonneg_int(const char *raw, u64 *out) {
    if (!raw || raw[0] == '\0') return 0;
    u64 v = 0;
    for (u64 i = 0; raw[i]; i++) {
        u8 c = (u8)raw[i];
        if (c < '0' || c > '9') return 0;
        u64 d = (u64)(c - '0');
        if (v > (9007199254740991ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    *out = v;
    return 1;
}

static int parse_flags(int argc, char **argv, int start, parsed_flags_t *pf, char err[256]) {
    u8 *z = (u8 *)pf;
    for (u64 i = 0; i < sizeof(*pf); i++) z[i] = 0;
    err[0] = '\0';

    for (int i = start; i < argc; i++) {
        const char *a = argv[i];
        if (seq(a, "--verify")) { pf->has_verify = 1; pf->verify = 1; }
        else if (seq(a, "--no-verify")) { pf->has_verify = 1; pf->verify = 0; }
        else if (seq(a, "--repair")) { pf->has_repair = 1; pf->repair = 1; }
        else if (seq(a, "--auto-fix")) { pf->has_auto_fix = 1; pf->auto_fix = 1; }
        else if (seq(a, "--no-cache")) { pf->has_cache = 1; pf->cache = 0; }
        else if (seq(a, "--keep-alive")) { pf->has_keep_alive = 1; pf->keep_alive = 1; }
        else if (seq(a, "--reuse-port")) { pf->has_reuse_port = 1; pf->reuse_port = 1; }
        else if (seq(a, "--cache-file") || seq(a, "--solver") || seq(a, "--out") ||
                 seq(a, "--transport") || seq(a, "--host")) {
            if (i + 1 >= argc) {
                u64 p = 0;
                const char *m1 = "Flag '", *m2 = "' requires a value";
                for (u64 k = 0; m1[k] && p < 255; k++) err[p++] = m1[k];
                for (u64 k = 0; a[k] && p < 255; k++) err[p++] = a[k];
                for (u64 k = 0; m2[k] && p < 255; k++) err[p++] = m2[k];
                err[p] = '\0';
                return 0;
            }
            const char *v = argv[++i];
            if (seq(a, "--cache-file")) pf->cache_file = v;
            else if (seq(a, "--solver")) pf->solver = v;
            else if (seq(a, "--out")) pf->out = v;
            else if (seq(a, "--transport")) pf->transport = v;
            else pf->host = v;
        } else if (seq(a, "--port") || seq(a, "--backlog")) {
            if (i + 1 >= argc) {
                u64 p = 0;
                const char *m1 = "Flag '", *m2 = "' requires a value";
                for (u64 k = 0; m1[k] && p < 255; k++) err[p++] = m1[k];
                for (u64 k = 0; a[k] && p < 255; k++) err[p++] = a[k];
                for (u64 k = 0; m2[k] && p < 255; k++) err[p++] = m2[k];
                err[p] = '\0';
                return 0;
            }
            const char *raw = argv[++i];
            u64 num = 0;
            if (!parse_nonneg_int(raw, &num)) {
                u64 p = 0;
                const char *m1 = "Flag '", *m2 = "' requires a non-negative integer, got '", *m3 = "'";
                for (u64 k = 0; m1[k] && p < 255; k++) err[p++] = m1[k];
                for (u64 k = 0; a[k] && p < 255; k++) err[p++] = a[k];
                for (u64 k = 0; m2[k] && p < 255; k++) err[p++] = m2[k];
                for (u64 k = 0; raw[k] && p < 255; k++) err[p++] = raw[k];
                for (u64 k = 0; m3[k] && p < 255; k++) err[p++] = m3[k];
                err[p] = '\0';
                return 0;
            }
            if (seq(a, "--port")) { pf->has_port = 1; pf->port = num; }
            else { pf->has_backlog = 1; pf->backlog = num; }
        } else {
            if (pf->npos >= 64) {
                const char *m = "Too many positional arguments";
                u64 k = 0;
                while (m[k] && k < 255) { err[k] = m[k]; k++; }
                err[k] = '\0';
                return 0;
            }
            pf->pos[pf->npos++] = a;
        }
    }
    return 1;
}

static void emit_flags_json(const parsed_flags_t *pf) {
    int first = 1;
    out_s("{");
    if (pf->has_verify) { out_s("\"verify\":"); out_s(pf->verify ? "true" : "false"); first = 0; }
    if (pf->has_repair) { if (!first) out_s(","); out_s("\"repair\":"); out_s(pf->repair ? "true" : "false"); first = 0; }
    if (pf->has_auto_fix) { if (!first) out_s(","); out_s("\"autoFix\":"); out_s(pf->auto_fix ? "true" : "false"); first = 0; }
    if (pf->has_cache) { if (!first) out_s(","); out_s("\"cache\":"); out_s(pf->cache ? "true" : "false"); first = 0; }
    if (pf->cache_file) { if (!first) out_s(","); out_s("\"cacheFile\":"); out_json_cstr_fd(1, pf->cache_file); first = 0; }
    if (pf->solver) { if (!first) out_s(","); out_s("\"solver\":"); out_json_cstr_fd(1, pf->solver); first = 0; }
    if (pf->out) { if (!first) out_s(","); out_s("\"out\":"); out_json_cstr_fd(1, pf->out); first = 0; }
    if (pf->transport) { if (!first) out_s(","); out_s("\"transport\":"); out_json_cstr_fd(1, pf->transport); first = 0; }
    if (pf->host) { if (!first) out_s(","); out_s("\"host\":"); out_json_cstr_fd(1, pf->host); first = 0; }
    if (pf->has_port) { if (!first) out_s(","); out_s("\"port\":"); out_u64_fd(1, pf->port); first = 0; }
    if (pf->has_backlog) { if (!first) out_s(","); out_s("\"backlog\":"); out_u64_fd(1, pf->backlog); first = 0; }
    if (pf->has_keep_alive) { if (!first) out_s(","); out_s("\"keepAlive\":"); out_s(pf->keep_alive ? "true" : "false"); first = 0; }
    if (pf->has_reuse_port) { if (!first) out_s(","); out_s("\"reusePort\":"); out_s(pf->reuse_port ? "true" : "false"); first = 0; }
    out_s("}");
}

static void emit_pos_json(const parsed_flags_t *pf) {
    out_s("[");
    for (u64 i = 0; i < pf->npos; i++) {
        if (i > 0) out_s(",");
        out_json_cstr_fd(1, pf->pos[i]);
    }
    out_s("]");
}

/* ---------- assertSafeDistOutDir ---------- */

static const char *const k_forbidden_exact[] = {
    "/", "/bin", "/boot", "/dev", "/etc", "/home", "/lib", "/lib64",
    "/media", "/mnt", "/opt", "/proc", "/root", "/run", "/sbin",
    "/srv", "/srv/projects", "/srv/artifacts", "/sys", "/tmp", "/usr", "/var"
};

static int normalize_abs_path(const char *in, char out[512]) {
    if (!in || in[0] != '/') return 0;
    const char *seg_ptr[64];
    u64 seg_len[64];
    u64 nseg = 0;
    u64 i = 0;
    while (in[i]) {
        while (in[i] == '/') i++;
        if (!in[i]) break;
        u64 s = i;
        while (in[i] && in[i] != '/') i++;
        u64 l = i - s;
        if (l == 1 && in[s] == '.') continue;
        if (l == 2 && in[s] == '.' && in[s + 1] == '.') {
            if (nseg > 0) nseg--;
            continue;
        }
        if (nseg >= 64) return 0;
        seg_ptr[nseg] = in + s;
        seg_len[nseg] = l;
        nseg++;
    }
    if (nseg == 0) {
        out[0] = '/';
        out[1] = '\0';
        return 1;
    }
    u64 p = 0;
    for (u64 k = 0; k < nseg; k++) {
        if (p + 1 + seg_len[k] >= 512) return 0;
        out[p++] = '/';
        for (u64 j = 0; j < seg_len[k]; j++) out[p++] = seg_ptr[k][j];
    }
    out[p] = '\0';
    return 1;
}

static void path_dirname(const char *abs, char out[512]) {
    u64 n = slen(abs);
    if (n <= 1) { out[0] = '/'; out[1] = '\0'; return; }
    u64 last = 0;
    for (u64 i = 0; i < n; i++) {
        if (abs[i] == '/') last = i;
    }
    if (last == 0) { out[0] = '/'; out[1] = '\0'; return; }
    for (u64 i = 0; i < last && i < 511; i++) out[i] = abs[i];
    out[last < 511 ? last : 511] = '\0';
}

static int is_blank(const char *s) {
    if (!s || s[0] == '\0') return 1;
    for (u64 i = 0; s[i]; i++) {
        u8 c = (u8)s[i];
        if (c != ' ' && c != '\t' && c != '\n' && c != '\r') return 0;
    }
    return 1;
}

static int has_escaped_nul(const char *s) {
    for (u64 i = 0; s[i] && s[i + 1]; i++) {
        if (s[i] == '\\' && s[i + 1] == '0') return 1;
    }
    return 0;
}

static int check_dist_out(const char *out_raw, const char *src_raw, const char **reason_out) {
    if (is_blank(out_raw)) { *reason_out = "empty"; return 0; }
    if (has_escaped_nul(out_raw)) { *reason_out = "nul_byte"; return 0; }
    if (out_raw[0] != '/') { *reason_out = "relative_unsupported_in_core"; return 0; }
    char abs_out[512], abs_src[512], parent_out[512], repo_root[512];
    if (!normalize_abs_path(out_raw, abs_out) || !normalize_abs_path(src_raw, abs_src)) {
        *reason_out = "path_normalize_error";
        return 0;
    }
    if (seq(abs_out, "/")) { *reason_out = "filesystem_root"; return 0; }
    for (u64 i = 0; i < sizeof(k_forbidden_exact) / sizeof(k_forbidden_exact[0]); i++) {
        if (seq(abs_out, k_forbidden_exact[i])) {
            *reason_out = "forbidden_system_dir";
            return 0;
        }
    }
    path_dirname(abs_out, parent_out);
    if (seq(parent_out, "/")) { *reason_out = "top_level_root_child"; return 0; }
    if (seq(abs_out, abs_src)) { *reason_out = "source_directory"; return 0; }
    path_dirname(abs_src, repo_root);
    if (seq(abs_out, repo_root)) { *reason_out = "repository_root"; return 0; }

    u64 ol = slen(abs_out);
    if (sprefix(abs_src, abs_out) && abs_src[ol] == '/') {
        *reason_out = "ancestor_of_source";
        return 0;
    }
    u64 sl = slen(abs_src);
    if (sprefix(abs_out, abs_src) && abs_out[sl] == '/') {
        *reason_out = "inside_source_tree";
        return 0;
    }
    *reason_out = "safe";
    return 1;
}

/* ---------- extractPkg ---------- */

static int extract_pkg(const char *spec, u64 len, char out[256]) {
    if (!spec || len == 0) return 0;
    if (spec[0] == '.' || spec[0] == '/') return 0;
    if (len >= 5 && spec[0]=='n' && spec[1]=='o' && spec[2]=='d' && spec[3]=='e' && spec[4]==':') return 0;
    if (len >= 5 && spec[0]=='f' && spec[1]=='i' && spec[2]=='l' && spec[3]=='e' && spec[4]==':') return 0;

    u64 slashes = 0;
    u64 target_slashes = (spec[0] == '@') ? 2 : 1;
    u64 p = 0;
    for (u64 i = 0; i < len && p < 255; i++) {
        if (spec[i] == '/') {
            slashes++;
            if (slashes >= target_slashes) break;
        }
        out[p++] = spec[i];
    }
    out[p] = '\0';
    return p > 0;
}

/* ---------- audit-file (O_NOFOLLOW) ---------- */

static u8 g_fbuf[1024 * 1024];

static int is_ident_char(u8 c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_';
}

static int audit_buffer(const u8 *buf, u64 len, u64 *st_ext, u64 *dy_ext, u64 *rq_ext) {
    *st_ext = 0;
    *dy_ext = 0;
    *rq_ext = 0;
    u64 i = 0;
    while (i < len) {
        u64 ls = i;
        while (i < len && buf[i] != '\n') i++;
        u64 le = i;
        if (i < len) i++;

        /* Leading spaces for static import/export */
        u64 p = ls;
        while (p < le && (buf[p] == ' ' || buf[p] == '\t')) p++;
        if ((le - p >= 7 && sprefix((const char *)(buf + p), "import") && (buf[p+6] == ' ' || buf[p+6] == '\t')) ||
            (le - p >= 7 && sprefix((const char *)(buf + p), "export") && (buf[p+6] == ' ' || buf[p+6] == '\t'))) {
            /* Find quote after 'from' or directly after import/export */
            u64 q = p + 6;
            while (q < le && (buf[q] == ' ' || buf[q] == '\t')) q++;
            if (q < le && (buf[q] == '"' || buf[q] == '\'')) {
                u8 qc = buf[q++];
                u64 s0 = q;
                while (q < le && buf[q] != qc) q++;
                if (q < le) {
                    char pkg[256];
                    if (extract_pkg((const char *)(buf + s0), q - s0, pkg)) (*st_ext)++;
                }
            } else {
                /* Scan for " from " */
                for (u64 k = q; k + 5 < le; k++) {
                    if ((buf[k] == ' ' || buf[k] == '\t' || buf[k] == '}' || buf[k] == '*') &&
                        buf[k+1]=='f' && buf[k+2]=='r' && buf[k+3]=='o' && buf[k+4]=='m' &&
                        (buf[k+5] == ' ' || buf[k+5] == '\t' || buf[k+5] == '"' || buf[k+5] == '\'')) {
                        u64 m = k + 5;
                        while (m < le && (buf[m] == ' ' || buf[m] == '\t')) m++;
                        if (m < le && (buf[m] == '"' || buf[m] == '\'')) {
                            u8 qc = buf[m++];
                            u64 s0 = m;
                            while (m < le && buf[m] != qc) m++;
                            if (m < le) {
                                char pkg[256];
                                if (extract_pkg((const char *)(buf + s0), m - s0, pkg)) (*st_ext)++;
                            }
                        }
                        break;
                    }
                }
            }
        }

        /* Dynamic import("...") and require("...") / _tsRequire("...") */
        for (u64 k = ls; k + 8 < le; k++) {
            if (k + 6 < le && buf[k]=='i' && buf[k+1]=='m' && buf[k+2]=='p' && buf[k+3]=='o' && buf[k+4]=='r' && buf[k+5]=='t') {
                if (k > ls && is_ident_char(buf[k-1])) continue;
                u64 m = k + 6;
                while (m < le && (buf[m] == ' ' || buf[m] == '\t')) m++;
                if (m < le && buf[m] == '(') {
                    m++;
                    while (m < le && (buf[m] == ' ' || buf[m] == '\t')) m++;
                    if (m < le && (buf[m] == '"' || buf[m] == '\'')) {
                        u8 qc = buf[m++];
                        u64 s0 = m;
                        while (m < le && buf[m] != qc) m++;
                        if (m < le) {
                            char pkg[256];
                            if (extract_pkg((const char *)(buf + s0), m - s0, pkg)) (*dy_ext)++;
                        }
                    }
                }
            }
            if (k + 7 < le && buf[k]=='r' && buf[k+1]=='e' && buf[k+2]=='q' && buf[k+3]=='u' && buf[k+4]=='i' && buf[k+5]=='r' && buf[k+6]=='e') {
                if (k > ls && is_ident_char(buf[k-1])) continue;
                u64 m = k + 7;
                while (m < le && (buf[m] == ' ' || buf[m] == '\t')) m++;
                if (m < le && buf[m] == '(') {
                    m++;
                    while (m < le && (buf[m] == ' ' || buf[m] == '\t')) m++;
                    if (m < le && (buf[m] == '"' || buf[m] == '\'')) {
                        u8 qc = buf[m++];
                        u64 s0 = m;
                        while (m < le && buf[m] != qc) m++;
                        if (m < le) {
                            char pkg[256];
                            if (extract_pkg((const char *)(buf + s0), m - s0, pkg)) (*rq_ext)++;
                        }
                    }
                }
            }
            if (k + 10 < le && buf[k]=='_' && buf[k+1]=='t' && buf[k+2]=='s' && buf[k+3]=='R' && buf[k+4]=='e' && buf[k+5]=='q' && buf[k+6]=='u' && buf[k+7]=='i' && buf[k+8]=='r' && buf[k+9]=='e') {
                if (k > ls && is_ident_char(buf[k-1])) continue;
                u64 m = k + 10;
                while (m < le && (buf[m] == ' ' || buf[m] == '\t')) m++;
                if (m < le && buf[m] == '(') {
                    m++;
                    while (m < le && (buf[m] == ' ' || buf[m] == '\t')) m++;
                    if (m < le && (buf[m] == '"' || buf[m] == '\'')) {
                        u8 qc = buf[m++];
                        u64 s0 = m;
                        while (m < le && buf[m] != qc) m++;
                        if (m < le) {
                            char pkg[256];
                            if (extract_pkg((const char *)(buf + s0), m - s0, pkg)) (*rq_ext)++;
                        }
                    }
                }
            }
        }
    }
    return 1;
}

static const char *k_usage =
    "gs-zero <audit|diagnose|outline|slice|repair|compile-elf|compile-http-elf|elf-audit|pack-zero-dist|mcp|dep-audit> "
    "[target] [--verify] [--repair] [--auto-fix] [--cache-file path] [--solver native|auto|z3] [--out path] "
    "[--transport listen|socket|stdio] [--host 127.0.0.1] [--port 8080] [--keep-alive] [--reuse-port]";

static int run_selftest(void) {
    int ok = 1;
    parsed_flags_t pf;
    char err[256];
    char *a1[] = {"--verify", "--solver", "native", "--port", "8080", "foo.gs"};
    if (!parse_flags(6, a1, 0, &pf, err) || !pf.has_verify || !pf.verify ||
        !seq(pf.solver, "native") || !pf.has_port || pf.port != 8080 || pf.npos != 1) ok = 0;

    char *a2[] = {"--port", "-1"};
    if (parse_flags(2, a2, 0, &pf, err)) ok = 0;
    char *a3[] = {"--out"};
    if (parse_flags(1, a3, 0, &pf, err)) ok = 0;

    const char *rsn = 0;
    if (check_dist_out("/", "/srv/projects/gs-code/src", &rsn)) ok = 0;
    if (check_dist_out("/tmp", "/srv/projects/gs-code/src", &rsn)) ok = 0;
    if (check_dist_out("/srv/projects/gs-code", "/srv/projects/gs-code/src", &rsn)) ok = 0;
    if (check_dist_out("/srv/projects/gs-code/src/sub", "/srv/projects/gs-code/src", &rsn)) ok = 0;
    if (check_dist_out("/srv", "/srv/projects/gs-code/src", &rsn)) ok = 0;
    if (!check_dist_out("/tmp/gs-dist-test", "/srv/projects/gs-code/src", &rsn)) ok = 0;

    char pkg[256];
    if (extract_pkg("node:fs", 7, pkg)) ok = 0;
    if (extract_pkg("./local.mjs", 11, pkg)) ok = 0;
    if (!extract_pkg("lodash/fp", 9, pkg) || !seq(pkg, "lodash")) ok = 0;
    if (!extract_pkg("@scope/pkg/sub", 14, pkg) || !seq(pkg, "@scope/pkg")) ok = 0;

    const char *sample = "import fs from \"node:fs\";\nimport x from \"@foo/bar/baz\";\nconst y = require(\"zod\");\n";
    u64 se = 0, de = 0, re = 0;
    audit_buffer((const u8 *)sample, slen(sample), &se, &de, &re);
    if (se != 1 || de != 0 || re != 1) ok = 0;

    if (ok) {
        out_s("NATIVE_ZERO_CLI_SELFTEST_OK\n");
        return 0;
    }
    err_s("NATIVE_ZERO_CLI_SELFTEST_FAIL\n");
    return 1;
}

static int cmd_dispatch(int argc, char **argv, int start) {
    if (start >= argc || seq(argv[start], "--help") || seq(argv[start], "-h")) {
        out_s("{\"ok\":true,\"usage\":");
        out_json_cstr_fd(1, k_usage);
        out_s("}\n");
        return 0;
    }
    const char *cmd = argv[start];
    if (seq(cmd, "mcp")) {
        out_s("{\"ok\":true,\"mode\":\"mcp-stdio-running\"}\n");
        return 0;
    }
    parsed_flags_t pf;
    char err[256];
    if (!parse_flags(argc, argv, start + 1, &pf, err)) {
        err_s("{\"ok\":false,\"error\":");
        out_json_cstr_fd(2, err);
        err_s("}\n");
        return 1;
    }
    if (seq(cmd, "dep-audit")) {
        const char *tgt = pf.npos > 0 ? pf.pos[0] : "src";
        out_s("{\"ok\":true,\"mode\":\"dep-audit\",\"target\":");
        out_json_cstr_fd(1, tgt);
        out_s("}\n");
        return 0;
    }
    if (seq(cmd, "elf-audit")) {
        if (pf.npos < 1) {
            err_s("{\"ok\":false,\"error\":\"elf-audit requires an ELF file path\"}\n");
            return 1;
        }
        out_s("{\"ok\":true,\"mode\":\"elf-audit\",\"target\":");
        out_json_cstr_fd(1, pf.pos[0]);
        out_s("}\n");
        return 0;
    }
    if (seq(cmd, "pack-zero-dist")) {
        if (pf.npos < 1) {
            err_s("{\"ok\":false,\"error\":\"pack-zero-dist requires an output directory path\"}\n");
            return 1;
        }
        out_s("{\"ok\":true,\"mode\":\"pack-zero-dist\",\"outDir\":");
        out_json_cstr_fd(1, pf.pos[0]);
        out_s("}\n");
        return 0;
    }
    if (seq(cmd, "compile-http-elf")) {
        if (pf.npos < 2) {
            err_s("{\"ok\":false,\"error\":\"compile-http-elf requires <file.gs> <handler_fn>\"}\n");
            return 1;
        }
        out_s("{\"ok\":true,\"mode\":\"compile-http-elf\",\"file\":");
        out_json_cstr_fd(1, pf.pos[0]);
        out_s(",\"entry\":");
        out_json_cstr_fd(1, pf.pos[1]);
        out_s(",\"flags\":");
        emit_flags_json(&pf);
        out_s("}\n");
        return 0;
    }
    if (seq(cmd, "compile-elf")) {
        if (pf.npos < 2) {
            err_s("{\"ok\":false,\"error\":\"compile-elf requires <file.gs> <entry_fn>\"}\n");
            return 1;
        }
        out_s("{\"ok\":true,\"mode\":\"compile-elf\",\"file\":");
        out_json_cstr_fd(1, pf.pos[0]);
        out_s(",\"entry\":");
        out_json_cstr_fd(1, pf.pos[1]);
        out_s(",\"flags\":");
        emit_flags_json(&pf);
        out_s("}\n");
        return 0;
    }
    if (seq(cmd, "audit")) {
        out_s("{\"ok\":true,\"mode\":\"audit\",\"verify\":");
        out_s((pf.has_verify ? pf.verify : 1) ? "true" : "false");
        out_s(",\"cache\":");
        out_s((pf.has_cache ? pf.cache : 1) ? "true" : "false");
        out_s(",\"solver\":");
        out_json_cstr_fd(1, pf.solver ? pf.solver : "native");
        out_s(",\"targets\":");
        if (pf.npos == 0) out_s("[\"examples\"]");
        else emit_pos_json(&pf);
        out_s("}\n");
        return 0;
    }
    if (seq(cmd, "outline") || seq(cmd, "slice") || seq(cmd, "diagnose") || seq(cmd, "repair")) {
        if (pf.npos < 1) {
            err_s("{\"ok\":false,\"error\":\"Command '");
            err_s(cmd);
            err_s("' requires a file path\"}\n");
            return 1;
        }
        if (seq(cmd, "slice") && pf.npos < 2) {
            err_s("{\"ok\":false,\"error\":\"slice requires at least one target symbol/operation/flow\"}\n");
            return 1;
        }
        out_s("{\"ok\":true,\"mode\":");
        out_json_cstr_fd(1, cmd);
        out_s(",\"file\":");
        out_json_cstr_fd(1, pf.pos[0]);
        if (seq(cmd, "diagnose") || seq(cmd, "repair")) {
            int is_rep = seq(cmd, "repair");
            out_s(",\"verify\":");
            out_s((pf.has_verify ? pf.verify : is_rep) ? "true" : "false");
            out_s(",\"repair\":");
            out_s((pf.has_repair ? pf.repair : is_rep) ? "true" : "false");
            out_s(",\"autoFix\":");
            out_s((pf.has_auto_fix ? pf.auto_fix : 0) ? "true" : "false");
            out_s(",\"cache\":");
            out_s((pf.has_cache ? pf.cache : 1) ? "true" : "false");
            out_s(",\"solver\":");
            out_json_cstr_fd(1, pf.solver ? pf.solver : "native");
        }
        out_s("}\n");
        return 0;
    }
    err_s("{\"ok\":false,\"error\":\"Unknown command: ");
    err_s(cmd);
    err_s("\"}\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2 || !argv[1]) {
        return cmd_dispatch(argc, argv, 1);
    }
    const char *sub = argv[1];
    if (seq(sub, "selftest") || seq(sub, "--selftest")) return run_selftest();
    if (seq(sub, "help")) return cmd_dispatch(argc, argv, argc);
    if (seq(sub, "parse-flags")) {
        parsed_flags_t pf;
        char err[256];
        if (!parse_flags(argc, argv, 2, &pf, err)) {
            err_s("{\"ok\":false,\"error\":");
            out_json_cstr_fd(2, err);
            err_s("}\n");
            return 1;
        }
        out_s("{\"ok\":true,\"flags\":");
        emit_flags_json(&pf);
        out_s(",\"positional\":");
        emit_pos_json(&pf);
        out_s("}\n");
        return 0;
    }
    if (seq(sub, "dispatch")) return cmd_dispatch(argc, argv, 2);
    if (seq(sub, "check-dist-out")) {
        if (argc < 4) {
            err_s("{\"ok\":false,\"error\":\"check-dist-out requires <outDir> <absSrc>\"}\n");
            return 1;
        }
        const char *reason = 0;
        int safe = check_dist_out(argv[2], argv[3], &reason);
        if (safe) {
            char norm[512];
            normalize_abs_path(argv[2], norm);
            out_s("{\"ok\":true,\"outDir\":");
            out_json_cstr_fd(1, norm);
            out_s("}\n");
            return 0;
        }
        out_s("{\"ok\":false,\"code\":\"UNSAFE_DIST_OUT_DIR\",\"reason\":");
        out_json_cstr_fd(1, reason ? reason : "unsafe");
        out_s("}\n");
        return 1;
    }
    if (seq(sub, "extract-pkg")) {
        if (argc < 3) {
            err_s("{\"ok\":false,\"error\":\"extract-pkg requires <spec>\"}\n");
            return 1;
        }
        char pkg[256];
        if (extract_pkg(argv[2], slen(argv[2]), pkg)) {
            out_s("{\"ok\":true,\"pkg\":");
            out_json_cstr_fd(1, pkg);
            out_s("}\n");
        } else {
            out_s("{\"ok\":true,\"pkg\":null}\n");
        }
        return 0;
    }
    if (seq(sub, "audit-file")) {
        if (argc < 3) {
            err_s("{\"ok\":false,\"error\":\"audit-file requires <path>\"}\n");
            return 1;
        }
        i64 fd = gs_sys_openat(AT_FDCWD, argv[2], O_RDONLY | O_NOFOLLOW, 0);
        if (fd < 0) {
            err_s("{\"ok\":false,\"error\":\"open_failed_or_symlink\"}\n");
            return 1;
        }
        u8 st[144];
        if (gs_sys_fstat(fd, st) < 0) {
            (void)gs_sys_close(fd);
            err_s("{\"ok\":false,\"error\":\"fstat_failed\"}\n");
            return 1;
        }
        u32 st_mode = rd32(st + 24);
        i64 st_size = (i64)rd64(st + 48);
        if ((st_mode & 0170000U) != 0100000U || st_size < 0 || (u64)st_size > sizeof(g_fbuf)) {
            (void)gs_sys_close(fd);
            err_s("{\"ok\":false,\"error\":\"not_regular_or_too_large\"}\n");
            return 1;
        }
        u64 got = 0;
        while (got < (u64)st_size) {
            i64 n = gs_sys_read(fd, g_fbuf + got, (u64)st_size - got);
            if (n <= 0) break;
            got += (u64)n;
        }
        (void)gs_sys_close(fd);
        if (got != (u64)st_size) {
            err_s("{\"ok\":false,\"error\":\"short_read\"}\n");
            return 1;
        }
        u64 se = 0, de = 0, re = 0;
        audit_buffer(g_fbuf, got, &se, &de, &re);
        int zd = (se == 0);
        int szd = (se == 0 && de == 0 && re == 0);
        out_s("{\"ok\":true,\"zeroDep\":");
        out_s(zd ? "true" : "false");
        out_s(",\"strictZeroDep\":");
        out_s(szd ? "true" : "false");
        out_s(",\"staticExternal\":");
        out_u64_fd(1, se);
        out_s(",\"dynamicExternal\":");
        out_u64_fd(1, de);
        out_s(",\"requireExternal\":");
        out_u64_fd(1, re);
        out_s("}\n");
        return 0;
    }
    err_s("{\"ok\":false,\"error\":\"unknown_subcommand\"}\n");
    return 1;
}
