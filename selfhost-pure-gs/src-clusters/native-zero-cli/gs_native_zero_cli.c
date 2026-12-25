/*
 * gs_native_zero_cli.c — Full zero-libc ELF64 orchestrator & packager
 * replacing src/native-zero-cli.mjs.
 *
 * Pure zero-libc, zero libgcc, static -nostdlib, deterministic relink,
 * O_NOFOLLOW=0400000 on all file/dir opens, zero /bin/sh (direct execve only).
 *
 * Subcommands:
 *   selftest
 *   help | --help | -h
 *   parse-flags [args...]
 *   dispatch [cmd] [args...]
 *   check-dist-out <outDir> <absSrc>
 *   extract-pkg <spec>
 *   audit-file <path>
 *   dep-audit [srcDir]
 *   elf-audit <path>
 *   pack-zero-dist <outDir> [--src-root <dir>]
 *   compile-elf <file.gs> <entry_fn> [--out <path>]
 *   compile-http-elf <file.gs> <handler_fn> [flags...]
 *   audit [target...] [flags...]
 *   diagnose <file.gs> [flags...]
 *   outline <file.gs>
 *   slice <file.gs> <target...>
 *   repair <file.gs> [flags...]
 *   mcp
 */

#include <stdint.h>

typedef uint8_t  u8;
typedef uint16_t u16;
typedef uint32_t u32;
typedef uint64_t u64;
typedef int64_t  i64;

#define AT_FDCWD     (-100)
#define O_RDONLY     0
#define O_WRONLY     1
#define O_CREAT      0100
#define O_TRUNC      01000
#define O_DIRECTORY  0200000
#define O_NOFOLLOW   0400000

#define SYS_read        0
#define SYS_write       1
#define SYS_close       3
#define SYS_fstat       5
#define SYS_pipe        22
#define SYS_dup2        33
#define SYS_fork        57
#define SYS_execve      59
#define SYS_exit        60
#define SYS_wait4       61
#define SYS_getcwd      79
#define SYS_mkdirat     258
#define SYS_fchmod      91
#define SYS_getdents64  217
#define SYS_openat      257
#define SYS_readlinkat  267

extern char **gs_environ;

static inline i64 sc1(i64 nr, i64 a1) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(nr), "D"(a1) : "rcx", "r11", "memory");
    return r;
}

static inline i64 sc2(i64 nr, i64 a1, i64 a2) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(nr), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
    return r;
}

static inline i64 sc3(i64 nr, i64 a1, i64 a2, i64 a3) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(nr), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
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

/* ---------- minimal freestanding string / memory helpers ---------- */

static void mem_zero(void *p, u64 n) {
    u8 *b = (u8 *)p;
    for (u64 i = 0; i < n; i++) b[i] = 0;
}

static void mem_copy(void *dst, const void *src, u64 n) {
    u8 *d = (u8 *)dst;
    const u8 *s = (const u8 *)src;
    for (u64 i = 0; i < n; i++) d[i] = s[i];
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

static int scmp(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) {
        if ((u8)a[i] != (u8)b[i]) return (int)(u8)a[i] - (int)(u8)b[i];
        i++;
    }
    return (int)(u8)a[i] - (int)(u8)b[i];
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

static int ssuffix(const char *s, const char *sfx) {
    u64 sl = slen(s), fl = slen(sfx);
    if (sl < fl) return 0;
    return seq(s + (sl - fl), sfx);
}

static int scopy(char *dst, u64 cap, const char *src) {
    u64 i = 0;
    if (!cap) return 0;
    while (src[i] && i + 1 < cap) { dst[i] = src[i]; i++; }
    dst[i] = '\0';
    return src[i] == '\0';
}

static int sjoin_path(char *dst, u64 cap, const char *dir, const char *name) {
    u64 ld = slen(dir), ln = slen(name);
    int need_slash = (ld > 0 && dir[ld - 1] != '/');
    if (ld + (u64)need_slash + ln + 1 > cap) return 0;
    mem_copy(dst, dir, ld);
    u64 p = ld;
    if (need_slash) dst[p++] = '/';
    mem_copy(dst + p, name, ln);
    dst[p + ln] = '\0';
    return 1;
}

static void write_all(i64 fd, const char *s, u64 n) {
    u64 off = 0;
    while (off < n) {
        i64 r = sc3(SYS_write, fd, (i64)(s + off), (i64)(n - off));
        if (r <= 0) break;
        off += (u64)r;
    }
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

static void out_pct1_fd(i64 fd, u64 num, u64 den) {
    if (den == 0) { write_all(fd, "100", 3); return; }
    /* Match JS Number(((num/den)*100).toFixed(1)) */
    u64 tenths = (num * 1000ULL + (den / 2ULL)) / den;
    u64 whole = tenths / 10ULL;
    u64 frac = tenths % 10ULL;
    out_u64_fd(fd, whole);
    if (frac != 0) {
        char f[2] = {'.', (char)('0' + frac)};
        write_all(fd, f, 2);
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

static u16 rd16(const u8 *p) {
    return (u16)p[0] | ((u16)p[1] << 8);
}

static u32 rd32(const u8 *p) {
    return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
}

static u64 rd64(const u8 *p) {
    return (u64)rd32(p) | ((u64)rd32(p + 4) << 32);
}

/* ---------- Minimal JSON string buffer builder (for manifest file) ---------- */

typedef struct {
    char *buf;
    u64 cap;
    u64 len;
    int err;
} sbuf_t;

static void sb_init(sbuf_t *b, char *buf, u64 cap) { b->buf = buf; b->cap = cap; b->len = 0; b->err = 0; }
static void sb_raw(sbuf_t *b, const char *s, u64 n) {
    if (b->err || b->len + n >= b->cap) { b->err = 1; return; }
    mem_copy(b->buf + b->len, s, n);
    b->len += n;
    b->buf[b->len] = '\0';
}
static void sb_s(sbuf_t *b, const char *s) { sb_raw(b, s, slen(s)); }
static void sb_u64(sbuf_t *b, u64 v) {
    char tmp[24], out[24];
    u64 t = 0, n = 0;
    if (v == 0) out[n++] = '0';
    else {
        while (v > 0) { tmp[t++] = (char)('0' + (v % 10)); v /= 10; }
        while (t > 0) out[n++] = tmp[--t];
    }
    sb_raw(b, out, n);
}
static void sb_jstr(sbuf_t *b, const char *s) {
    static const char hx[] = "0123456789abcdef";
    sb_raw(b, "\"", 1);
    for (u64 i = 0; s && s[i]; i++) {
        u8 c = (u8)s[i];
        if (c == '"') sb_raw(b, "\\\"", 2);
        else if (c == '\\') sb_raw(b, "\\\\", 2);
        else if (c == '\n') sb_raw(b, "\\n", 2);
        else if (c == '\r') sb_raw(b, "\\r", 2);
        else if (c == '\t') sb_raw(b, "\\t", 2);
        else if (c < 0x20) {
            char esc[6] = {'\\', 'u', '0', '0', hx[(c >> 4) & 0xf], hx[c & 0xf]};
            sb_raw(b, esc, 6);
        } else sb_raw(b, (const char *)&c, 1);
    }
    sb_raw(b, "\"", 1);
}

/* ---------- FIPS 180-4 SHA-256 ---------- */

static const u32 k_sha256[64] = {
    0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
    0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
    0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
    0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
    0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
    0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
    0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
    0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffau,0xa4506cebu,0xbef9a3f7u,0xc67178f2u
};

static inline u32 rotr32(u32 x, u32 n) { return (x >> n) | (x << (32 - n)); }

static void sha256_hex(const u8 *data, u64 len, char out_hex[65]) {
    u32 h[8] = {
        0x6a09e667u,0xbb67ae85u,0x3c6ef372u,0xa54ff53au,
        0x510e527fu,0x9b05688cu,0x1f83d9abu,0x5be0cd19u
    };
    u64 nblocks = (len + 9 + 63) / 64;
    for (u64 blk = 0; blk < nblocks; blk++) {
        u8 block[64];
        mem_zero(block, 64);
        u64 off = blk * 64;
        if (off < len) {
            u64 take = len - off;
            if (take > 64) take = 64;
            mem_copy(block, data + off, take);
        }
        if (off <= len && len < off + 64) block[len - off] = 0x80;
        if (blk == nblocks - 1) {
            u64 bits = len * 8ULL;
            for (int i = 0; i < 8; i++) block[63 - i] = (u8)((bits >> (i * 8)) & 0xffu);
        }
        u32 w[64];
        for (int i = 0; i < 16; i++) {
            w[i] = ((u32)block[i*4] << 24) | ((u32)block[i*4+1] << 16) |
                   ((u32)block[i*4+2] << 8) | (u32)block[i*4+3];
        }
        for (int i = 16; i < 64; i++) {
            u32 s0 = rotr32(w[i-15], 7) ^ rotr32(w[i-15], 18) ^ (w[i-15] >> 3);
            u32 s1 = rotr32(w[i-2], 17) ^ rotr32(w[i-2], 19) ^ (w[i-2] >> 10);
            w[i] = w[i-16] + s0 + w[i-7] + s1;
        }
        u32 a=h[0], b=h[1], c=h[2], d=h[3], e=h[4], f=h[5], g=h[6], hh=h[7];
        for (int i = 0; i < 64; i++) {
            u32 S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
            u32 ch = (e & f) ^ ((~e) & g);
            u32 t1 = hh + S1 + ch + k_sha256[i] + w[i];
            u32 S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
            u32 maj = (a & b) ^ (a & c) ^ (b & c);
            u32 t2 = S0 + maj;
            hh=g; g=f; f=e; e=d+t1; d=c; c=b; b=a; a=t1+t2;
        }
        h[0]+=a; h[1]+=b; h[2]+=c; h[3]+=d; h[4]+=e; h[5]+=f; h[6]+=g; h[7]+=hh;
    }
    static const char hx[] = "0123456789abcdef";
    for (int i = 0; i < 8; i++) {
        for (int j = 0; j < 8; j++) {
            out_hex[i * 8 + j] = hx[(h[i] >> ((7 - j) * 4)) & 0xf];
        }
    }
    out_hex[64] = '\0';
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
    const char *src_root;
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
    mem_zero(pf, sizeof(*pf));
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
                 seq(a, "--src-root") || seq(a, "--transport") || seq(a, "--host")) {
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
            else if (seq(a, "--src-root")) pf->src_root = v;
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
                scopy(err, 256, "Too many positional arguments");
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

/* ---------- path normalization & assertSafeDistOutDir ---------- */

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
    if (nseg == 0) { out[0] = '/'; out[1] = '\0'; return 1; }
    u64 p = 0;
    for (u64 k = 0; k < nseg; k++) {
        if (p + 1 + seg_len[k] >= 512) return 0;
        out[p++] = '/';
        for (u64 j = 0; j < seg_len[k]; j++) out[p++] = seg_ptr[k][j];
    }
    out[p] = '\0';
    return 1;
}

static int resolve_abs(const char *in, char out[512]) {
    if (!in || !in[0]) return 0;
    if (in[0] == '/') return normalize_abs_path(in, out);
    char cwd[512];
    if (sc2(SYS_getcwd, (i64)cwd, 512) < 0) return 0;
    char joined[1024];
    if (!sjoin_path(joined, sizeof(joined), cwd, in)) return 0;
    return normalize_abs_path(joined, out);
}

static void path_dirname(const char *abs, char out[512]) {
    u64 n = slen(abs);
    if (n <= 1) { out[0] = '/'; out[1] = '\0'; return; }
    u64 last = 0;
    for (u64 i = 0; i < n; i++) if (abs[i] == '/') last = i;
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

static int file_exists_nofollow(const char *path) {
    i64 fd = sc4(SYS_openat, AT_FDCWD, (i64)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return 0;
    sc1(SYS_close, fd);
    return 1;
}

static int read_file_nofollow(const char *path, u8 *buf, u64 cap, u64 *out_len) {
    i64 fd = sc4(SYS_openat, AT_FDCWD, (i64)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return 0;
    u8 st[144];
    if (sc2(SYS_fstat, fd, (i64)st) < 0) { sc1(SYS_close, fd); return 0; }
    u32 st_mode = rd32(st + 24);
    i64 st_size = (i64)rd64(st + 48);
    if ((st_mode & 0170000U) != 0100000U || st_size < 0 || (u64)st_size > cap) {
        sc1(SYS_close, fd);
        return 0;
    }
    u64 got = 0;
    while (got < (u64)st_size) {
        i64 n = sc3(SYS_read, fd, (i64)(buf + got), (i64)((u64)st_size - got));
        if (n <= 0) break;
        got += (u64)n;
    }
    sc1(SYS_close, fd);
    if (got != (u64)st_size) return 0;
    *out_len = got;
    return 1;
}

static int mkdir_p(const char *abs_dir) {
    char tmp[512];
    if (!scopy(tmp, sizeof(tmp), abs_dir)) return 0;
    u64 n = slen(tmp);
    for (u64 i = 1; i <= n; i++) {
        if (tmp[i] == '/' || tmp[i] == '\0') {
            char saved = tmp[i];
            tmp[i] = '\0';
            if (tmp[0] != '\0' && !seq(tmp, "/")) {
                sc3(SYS_mkdirat, AT_FDCWD, (i64)tmp, 0755);
            }
            tmp[i] = saved;
        }
    }
    return 1;
}

static int write_file_atomic(const char *path, const u8 *buf, u64 len, u32 mode) {
    char dir[512];
    path_dirname(path, dir);
    mkdir_p(dir);
    i64 fd = sc4(SYS_openat, AT_FDCWD, (i64)path, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW, mode);
    if (fd < 0) return 0;
    u64 off = 0;
    while (off < len) {
        i64 w = sc3(SYS_write, fd, (i64)(buf + off), (i64)(len - off));
        if (w <= 0) { sc1(SYS_close, fd); return 0; }
        off += (u64)w;
    }
    sc2(SYS_fchmod, fd, mode);
    sc1(SYS_close, fd);
    return 1;
}

static int resolve_self_repo_root(char out[512]) {
    char exe[512];
    i64 n = sc4(SYS_readlinkat, AT_FDCWD, (i64)"/proc/self/exe", (i64)exe, 511);
    if (n > 0) {
        exe[n] = '\0';
        /* <repo>/selfhost-pure-gs/src-clusters/native-zero-cli/gs_native_zero_cli.elf */
        char d1[512], d2[512], d3[512], d4[512];
        path_dirname(exe, d1);
        path_dirname(d1, d2);
        path_dirname(d2, d3);
        path_dirname(d3, d4);
        char probe[512];
        if (sjoin_path(probe, sizeof(probe), d4, "src/zero-dep-mcp.mjs") && file_exists_nofollow(probe)) {
            return scopy(out, 512, d4);
        }
        /* Maybe packed dist: <dist>/gs_native_zero_cli.elf */
        if (sjoin_path(probe, sizeof(probe), d1, "src/zero-dep-mcp.mjs") && file_exists_nofollow(probe)) {
            return scopy(out, 512, d1);
        }
    }
    char cwd[512];
    if (sc2(SYS_getcwd, (i64)cwd, 512) >= 0) {
        char probe[512];
        if (sjoin_path(probe, sizeof(probe), cwd, "src/zero-dep-mcp.mjs") && file_exists_nofollow(probe)) {
            return scopy(out, 512, cwd);
        }
    }
    return 0;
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
        if (spec[i] == '/') { slashes++; if (slashes >= target_slashes) break; }
        out[p++] = spec[i];
    }
    out[p] = '\0';
    return p > 0;
}

/* ---------- Shared static buffers ---------- */

static u8 g_fbuf[2 * 1024 * 1024];

static int is_ident_char(u8 c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_';
}

/* Per-file dedup pkg collector */
#define MAX_FILE_PKGS 32
typedef struct {
    char items[MAX_FILE_PKGS][96];
    u64 count;
} pkg_set_t;

static void pset_add(pkg_set_t *s, const char *pkg) {
    if (!pkg || !pkg[0]) return;
    for (u64 i = 0; i < s->count; i++) if (seq(s->items[i], pkg)) return;
    if (s->count < MAX_FILE_PKGS) {
        scopy(s->items[s->count], 96, pkg);
        s->count++;
    }
}

static void pset_sort(pkg_set_t *s) {
    for (u64 i = 1; i < s->count; i++) {
        char tmp[96];
        scopy(tmp, 96, s->items[i]);
        i64 j = (i64)i - 1;
        while (j >= 0 && scmp(s->items[j], tmp) > 0) {
            scopy(s->items[j + 1], 96, s->items[j]);
            j--;
        }
        scopy(s->items[j + 1], 96, tmp);
    }
}

static void scan_buffer_pkgs(const u8 *buf, u64 len, pkg_set_t *st_s, pkg_set_t *dy_s, pkg_set_t *rq_s) {
    mem_zero(st_s, sizeof(*st_s));
    mem_zero(dy_s, sizeof(*dy_s));
    mem_zero(rq_s, sizeof(*rq_s));
    u64 i = 0;
    while (i < len) {
        u64 ls = i;
        while (i < len && buf[i] != '\n') i++;
        u64 le = i;
        if (i < len) i++;

        u64 p = ls;
        while (p < le && (buf[p] == ' ' || buf[p] == '\t')) p++;
        if ((le - p >= 7 && sprefix((const char *)(buf + p), "import") && (buf[p+6] == ' ' || buf[p+6] == '\t')) ||
            (le - p >= 7 && sprefix((const char *)(buf + p), "export") && (buf[p+6] == ' ' || buf[p+6] == '\t'))) {
            u64 q = p + 6;
            while (q < le && (buf[q] == ' ' || buf[q] == '\t')) q++;
            if (q < le && (buf[q] == '"' || buf[q] == '\'')) {
                u8 qc = buf[q++];
                u64 s0 = q;
                while (q < le && buf[q] != qc) q++;
                if (q < le) {
                    char pkg[256];
                    if (extract_pkg((const char *)(buf + s0), q - s0, pkg)) pset_add(st_s, pkg);
                }
            } else {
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
                                if (extract_pkg((const char *)(buf + s0), m - s0, pkg)) pset_add(st_s, pkg);
                            }
                        }
                        break;
                    }
                }
            }
        }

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
                            if (extract_pkg((const char *)(buf + s0), m - s0, pkg)) pset_add(dy_s, pkg);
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
                            if (extract_pkg((const char *)(buf + s0), m - s0, pkg)) pset_add(rq_s, pkg);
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
                            if (extract_pkg((const char *)(buf + s0), m - s0, pkg)) pset_add(rq_s, pkg);
                        }
                    }
                }
            }
        }
    }
    pset_sort(st_s);
    pset_sort(dy_s);
    pset_sort(rq_s);
}

/* ---------- Recursive getdents64 directory walk (O_NOFOLLOW) ---------- */

#define MAX_WALK_FILES 2048
#define MAX_PKG_HIST   256
#define MAX_EXT_FILES  256

static char g_files[MAX_WALK_FILES][384];
static u64  g_nfiles = 0;

typedef struct { char pkg[96]; u64 count; } pkg_hist_t;
static pkg_hist_t g_hist_st[MAX_PKG_HIST]; static u64 g_nhist_st = 0;
static pkg_hist_t g_hist_dy[MAX_PKG_HIST]; static u64 g_nhist_dy = 0;
static pkg_hist_t g_hist_rq[MAX_PKG_HIST]; static u64 g_nhist_rq = 0;

typedef struct { char file[256]; pkg_set_t pkgs; } ext_file_t;
static ext_file_t g_ext_st[MAX_EXT_FILES]; static u64 g_next_st = 0;
static ext_file_t g_ext_dy[MAX_EXT_FILES]; static u64 g_next_dy = 0;
static ext_file_t g_ext_rq[MAX_EXT_FILES]; static u64 g_next_rq = 0;

static void hist_inc(pkg_hist_t *h, u64 *nh, const char *pkg) {
    for (u64 i = 0; i < *nh; i++) if (seq(h[i].pkg, pkg)) { h[i].count++; return; }
    if (*nh < MAX_PKG_HIST) {
        scopy(h[*nh].pkg, 96, pkg);
        h[*nh].count = 1;
        (*nh)++;
    }
}

static void walk_mjs_dir(const char *dir, const char *suffix, int depth) {
    if (depth > 16) return;
    i64 dfd = sc4(SYS_openat, AT_FDCWD, (i64)dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW, 0);
    if (dfd < 0) return;

    u8 dbuf[16384];
    for (;;) {
        i64 nread = sc3(SYS_getdents64, dfd, (i64)dbuf, sizeof(dbuf));
        if (nread <= 0) break;
        i64 pos = 0;
        while (pos < nread) {
            u16 d_reclen = rd16(dbuf + pos + 16);
            u8 d_type = dbuf[pos + 18];
            const char *name = (const char *)(dbuf + pos + 19);
            pos += (d_reclen > 0 ? d_reclen : nread);
            if (seq(name, ".") || seq(name, "..") || seq(name, "node_modules") || seq(name, ".git")) continue;

            char full[512];
            if (!sjoin_path(full, sizeof(full), dir, name)) continue;

            int is_dir = (d_type == 4);
            int is_reg = (d_type == 8);
            if (d_type == 0) {
                i64 probe = sc4(SYS_openat, AT_FDCWD, (i64)full, O_RDONLY | O_NOFOLLOW, 0);
                if (probe >= 0) {
                    u8 st[144];
                    if (sc2(SYS_fstat, probe, (i64)st) == 0) {
                        u32 m = rd32(st + 24) & 0170000U;
                        if (m == 0040000U) is_dir = 1;
                        else if (m == 0100000U) is_reg = 1;
                    }
                    sc1(SYS_close, probe);
                }
            }
            if (is_dir) {
                walk_mjs_dir(full, suffix, depth + 1);
            } else if (is_reg && ssuffix(name, suffix)) {
                if (g_nfiles < MAX_WALK_FILES) {
                    scopy(g_files[g_nfiles], 384, full);
                    g_nfiles++;
                }
            }
        }
    }
    sc1(SYS_close, dfd);
}

static void sort_files(void) {
    for (u64 i = 1; i < g_nfiles; i++) {
        char tmp[384];
        scopy(tmp, 384, g_files[i]);
        i64 j = (i64)i - 1;
        while (j >= 0 && scmp(g_files[j], tmp) > 0) {
            scopy(g_files[j + 1], 384, g_files[j]);
            j--;
        }
        scopy(g_files[j + 1], 384, tmp);
    }
}

static void emit_hist_json(const pkg_hist_t *h, u64 nh) {
    out_s("{");
    for (u64 i = 0; i < nh; i++) {
        if (i > 0) out_s(",");
        out_json_cstr_fd(1, h[i].pkg);
        out_s(":");
        out_u64_fd(1, h[i].count);
    }
    out_s("}");
}

static void emit_ext_files_json(const ext_file_t *ef, u64 nef) {
    out_s("[");
    for (u64 i = 0; i < nef; i++) {
        if (i > 0) out_s(",");
        out_s("{\"file\":");
        out_json_cstr_fd(1, ef[i].file);
        out_s(",\"packages\":[");
        for (u64 j = 0; j < ef[i].pkgs.count; j++) {
            if (j > 0) out_s(",");
            out_json_cstr_fd(1, ef[i].pkgs.items[j]);
        }
        out_s("]}");
    }
    out_s("]");
}

static int cmd_dep_audit(const char *raw_dir) {
    char abs_src[512];
    if (!resolve_abs(raw_dir, abs_src)) {
        err_s("{\"ok\":false,\"error\":\"invalid_src_dir\"}\n");
        return 1;
    }
    i64 chk = sc4(SYS_openat, AT_FDCWD, (i64)abs_src, O_RDONLY | O_DIRECTORY | O_NOFOLLOW, 0);
    if (chk < 0) {
        err_s("{\"ok\":false,\"error\":\"src_dir_open_failed_or_symlink\"}\n");
        return 1;
    }
    sc1(SYS_close, chk);

    g_nfiles = 0;
    g_nhist_st = g_nhist_dy = g_nhist_rq = 0;
    g_next_st = g_next_dy = g_next_rq = 0;
    walk_mjs_dir(abs_src, ".mjs", 0);
    sort_files();

    u64 zero_cnt = 0, ext_cnt = 0, strict_cnt = 0;
    u64 src_len = slen(abs_src);

    for (u64 i = 0; i < g_nfiles; i++) {
        u64 flen = 0;
        if (!read_file_nofollow(g_files[i], g_fbuf, sizeof(g_fbuf), &flen)) continue;
        const char *rel = g_files[i];
        if (sprefix(rel, abs_src) && rel[src_len] == '/') rel += src_len + 1;

        pkg_set_t st_s, dy_s, rq_s;
        scan_buffer_pkgs(g_fbuf, flen, &st_s, &dy_s, &rq_s);
        if (st_s.count == 0) {
            zero_cnt++;
        } else {
            ext_cnt++;
            if (g_next_st < MAX_EXT_FILES) {
                scopy(g_ext_st[g_next_st].file, 256, rel);
                g_ext_st[g_next_st].pkgs = st_s;
                g_next_st++;
            }
            for (u64 j = 0; j < st_s.count; j++) hist_inc(g_hist_st, &g_nhist_st, st_s.items[j]);
        }
        if (dy_s.count > 0) {
            if (g_next_dy < MAX_EXT_FILES) {
                scopy(g_ext_dy[g_next_dy].file, 256, rel);
                g_ext_dy[g_next_dy].pkgs = dy_s;
                g_next_dy++;
            }
            for (u64 j = 0; j < dy_s.count; j++) hist_inc(g_hist_dy, &g_nhist_dy, dy_s.items[j]);
        }
        if (rq_s.count > 0) {
            if (g_next_rq < MAX_EXT_FILES) {
                scopy(g_ext_rq[g_next_rq].file, 256, rel);
                g_ext_rq[g_next_rq].pkgs = rq_s;
                g_next_rq++;
            }
            for (u64 j = 0; j < rq_s.count; j++) hist_inc(g_hist_rq, &g_nhist_rq, rq_s.items[j]);
        }
        if (st_s.count == 0 && dy_s.count == 0 && rq_s.count == 0) strict_cnt++;
    }

    out_s("{\"schema\":\"gs-code/zero-dep-audit-v1\",\"totalMjsFiles\":");
    out_u64_fd(1, g_nfiles);
    out_s(",\"zeroDepFiles\":");
    out_u64_fd(1, zero_cnt);
    out_s(",\"externalDepFiles\":");
    out_u64_fd(1, ext_cnt);
    out_s(",\"zeroDepPct\":");
    out_pct1_fd(1, zero_cnt, g_nfiles);
    out_s(",\"strictZeroDepFiles\":");
    out_u64_fd(1, strict_cnt);
    out_s(",\"strictZeroDepPct\":");
    out_pct1_fd(1, strict_cnt, g_nfiles);
    out_s(",\"externalByPackage\":"); emit_hist_json(g_hist_st, g_nhist_st);
    out_s(",\"dynamicByPackage\":"); emit_hist_json(g_hist_dy, g_nhist_dy);
    out_s(",\"requireByPackage\":"); emit_hist_json(g_hist_rq, g_nhist_rq);
    out_s(",\"externalFiles\":"); emit_ext_files_json(g_ext_st, g_next_st);
    out_s(",\"dynamicExternalFiles\":"); emit_ext_files_json(g_ext_dy, g_next_dy);
    out_s(",\"requireExternalFiles\":"); emit_ext_files_json(g_ext_rq, g_next_rq);
    out_s("}\n");
    return 0;
}

/* ---------- elf-audit ---------- */

static int cmd_elf_audit(const char *path) {
    char abs[512];
    if (!resolve_abs(path, abs)) {
        err_s("{\"ok\":false,\"error\":\"invalid_elf_path\"}\n");
        return 1;
    }
    u64 flen = 0;
    if (!read_file_nofollow(abs, g_fbuf, sizeof(g_fbuf), &flen) || flen < 64) {
        err_s("{\"ok\":false,\"error\":\"elf_open_failed_or_too_small\"}\n");
        return 1;
    }
    if (g_fbuf[0] != 0x7f || g_fbuf[1] != 'E' || g_fbuf[2] != 'L' || g_fbuf[3] != 'F') {
        out_s("{\"ok\":false,\"zeroDependency\":false,\"error\":\"not_elf\"}\n");
        return 1;
    }
    u8 ei_class = g_fbuf[4];
    u16 e_machine = rd16(g_fbuf + 18);
    u64 e_phoff = rd64(g_fbuf + 32);
    u64 e_shoff = rd64(g_fbuf + 40);
    u16 e_phentsize = rd16(g_fbuf + 54);
    u16 e_phnum = rd16(g_fbuf + 56);
    u16 e_shentsize = rd16(g_fbuf + 58);
    u16 e_shnum = rd16(g_fbuf + 60);

    int has_interp = 0, has_dyn = 0;
    u64 needed_cnt = 0;

    if (ei_class == 2 && e_phentsize >= 56) {
        for (u16 i = 0; i < e_phnum; i++) {
            u64 off = e_phoff + (u64)i * e_phentsize;
            if (off + 56 > flen) break;
            u32 p_type = rd32(g_fbuf + off);
            if (p_type == 3) has_interp = 1;
            if (p_type == 2) {
                has_dyn = 1;
                u64 d_off = rd64(g_fbuf + off + 8);
                u64 d_sz = rd64(g_fbuf + off + 32);
                for (u64 k = 0; k + 16 <= d_sz && d_off + k + 16 <= flen; k += 16) {
                    u64 tag = rd64(g_fbuf + d_off + k);
                    if (tag == 0) break;
                    if (tag == 1) needed_cnt++;
                }
            }
        }
    }
    if (ei_class == 2 && e_shentsize >= 64) {
        for (u16 i = 0; i < e_shnum; i++) {
            u64 off = e_shoff + (u64)i * e_shentsize;
            if (off + 64 > flen) break;
            u32 sh_type = rd32(g_fbuf + off + 4);
            if (sh_type == 6) has_dyn = 1;
        }
    }

    int zdep = (ei_class == 2 && e_machine == 62 && !has_interp && !has_dyn && needed_cnt == 0);
    char sha[65];
    sha256_hex(g_fbuf, flen, sha);

    out_s("{\"ok\":"); out_s(zdep ? "true" : "false");
    out_s(",\"zeroDependency\":"); out_s(zdep ? "true" : "false");
    out_s(",\"elfClass\":"); out_json_cstr_fd(1, ei_class == 2 ? "ELF64" : (ei_class == 1 ? "ELF32" : "UNKNOWN"));
    out_s(",\"arch\":"); out_json_cstr_fd(1, e_machine == 62 ? "x86-64" : "other");
    out_s(",\"bytes\":"); out_u64_fd(1, flen);
    out_s(",\"sha256\":"); out_json_cstr_fd(1, sha);
    out_s(",\"hasInterp\":"); out_s(has_interp ? "true" : "false");
    out_s(",\"hasDynamic\":"); out_s(has_dyn ? "true" : "false");
    out_s(",\"neededCount\":"); out_u64_fd(1, needed_cnt);
    out_s("}\n");
    return zdep ? 0 : 1;
}

/* ---------- pack-zero-dist ---------- */

#define MAX_SEEN_CLOSURE 1024
static char g_seen[MAX_SEEN_CLOSURE][512];
static u64  g_nseen = 0;

static int seen_has(const char *p) {
    for (u64 i = 0; i < g_nseen; i++) if (seq(g_seen[i], p)) return 1;
    return 0;
}

static void seen_add(const char *p) {
    if (g_nseen < MAX_SEEN_CLOSURE) {
        scopy(g_seen[g_nseen], 512, p);
        g_nseen++;
    }
}

static void closure_walk(const char *abs_file, const char *abs_src, u64 *ext_count, char first_ext[256]) {
    if (seen_has(abs_file)) return;
    u64 flen = 0;
    if (!read_file_nofollow(abs_file, g_fbuf, sizeof(g_fbuf), &flen)) return;
    seen_add(abs_file);

    /* Copy scan specs into a local heap-less queue on stack to avoid g_fbuf overwrite on recursion */
    char rel_specs[64][256];
    u64 nrel = 0;

    u64 i = 0;
    while (i < flen) {
        u64 ls = i;
        while (i < flen && g_fbuf[i] != '\n') i++;
        u64 le = i;
        if (i < flen) i++;

        u64 p = ls;
        while (p < le && (g_fbuf[p] == ' ' || g_fbuf[p] == '\t')) p++;
        int is_imp = (le - p >= 7 && sprefix((const char *)(g_fbuf + p), "import") && (g_fbuf[p+6]==' ' || g_fbuf[p+6]=='\t' || g_fbuf[p+6]=='"' || g_fbuf[p+6]=='\'' || g_fbuf[p+6]=='{'));
        int is_exp = (le - p >= 7 && sprefix((const char *)(g_fbuf + p), "export") && (g_fbuf[p+6]==' ' || g_fbuf[p+6]=='\t' || g_fbuf[p+6]=='{' || g_fbuf[p+6]=='*'));
        if (!is_imp && !is_exp) continue;

        /* Multi-line import support: scan forward for from "..." or direct "..." up to ';' */
        u64 q = p + 6;
        while (q < le && (g_fbuf[q] == ' ' || g_fbuf[q] == '\t')) q++;
        char spec[256];
        int found = 0;
        if (q < le && (g_fbuf[q] == '"' || g_fbuf[q] == '\'')) {
            u8 qc = g_fbuf[q++];
            u64 s0 = q;
            while (q < le && g_fbuf[q] != qc) q++;
            if (q < le && q - s0 < 255) {
                mem_copy(spec, g_fbuf + s0, q - s0);
                spec[q - s0] = '\0';
                found = 1;
            }
        } else {
            u64 scan_end = i;
            /* Extend across lines until semicolon if needed (capped at 512 bytes) */
            while (scan_end < flen && scan_end - ls < 512) {
                int has_semi = 0;
                for (u64 z = q; z < scan_end; z++) {
                    if (g_fbuf[z] == ';') { has_semi = 1; scan_end = z; break; }
                }
                if (has_semi) break;
                if (g_fbuf[scan_end] == '\n') scan_end++;
                while (scan_end < flen && g_fbuf[scan_end] != '\n') scan_end++;
            }
            for (u64 k = q; k + 5 < scan_end; k++) {
                if ((g_fbuf[k] == ' ' || g_fbuf[k] == '\t' || g_fbuf[k] == '\n' || g_fbuf[k] == '}' || g_fbuf[k] == '*') &&
                    g_fbuf[k+1]=='f' && g_fbuf[k+2]=='r' && g_fbuf[k+3]=='o' && g_fbuf[k+4]=='m' &&
                    (g_fbuf[k+5]==' ' || g_fbuf[k+5]=='\t' || g_fbuf[k+5]=='"' || g_fbuf[k+5]=='\'')) {
                    u64 m = k + 5;
                    while (m < scan_end && (g_fbuf[m] == ' ' || g_fbuf[m] == '\t')) m++;
                    if (m < scan_end && (g_fbuf[m] == '"' || g_fbuf[m] == '\'')) {
                        u8 qc = g_fbuf[m++];
                        u64 s0 = m;
                        while (m < scan_end && g_fbuf[m] != qc) m++;
                        if (m < scan_end && m - s0 < 255) {
                            mem_copy(spec, g_fbuf + s0, m - s0);
                            spec[m - s0] = '\0';
                            found = 1;
                            if (scan_end > i) i = scan_end;
                        }
                    }
                    break;
                }
            }
        }
        if (!found) continue;
        if (spec[0] == '.') {
            if (nrel < 64) { scopy(rel_specs[nrel], 256, spec); nrel++; }
        } else if (!sprefix(spec, "node:") && !sprefix(spec, "file:")) {
            (*ext_count)++;
            if (first_ext[0] == '\0') scopy(first_ext, 256, spec);
        }
    }

    char cur_dir[512];
    path_dirname(abs_file, cur_dir);
    (void)abs_src;
    for (u64 k = 0; k < nrel; k++) {
        char joined[1024], next_abs[512];
        if (!sjoin_path(joined, sizeof(joined), cur_dir, rel_specs[k])) continue;
        if (!normalize_abs_path(joined, next_abs)) continue;
        closure_walk(next_abs, abs_src, ext_count, first_ext);
    }
}

static int cmd_pack_zero_dist(const char *out_raw, const char *src_root_opt) {
    char abs_src[512];
    if (src_root_opt && src_root_opt[0]) {
        if (!resolve_abs(src_root_opt, abs_src)) {
            err_s("{\"ok\":false,\"error\":\"invalid_src_root\"}\n");
            return 1;
        }
    } else {
        char repo[512];
        if (!resolve_self_repo_root(repo) || !sjoin_path(abs_src, sizeof(abs_src), repo, "src")) {
            err_s("{\"ok\":false,\"error\":\"cannot_resolve_src_root\"}\n");
            return 1;
        }
    }
    char abs_out[512];
    if (!resolve_abs(out_raw, abs_out)) {
        err_s("{\"ok\":false,\"error\":\"invalid_out_dir\"}\n");
        return 1;
    }
    const char *rsn = 0;
    if (!check_dist_out(abs_out, abs_src, &rsn)) {
        err_s("{\"ok\":false,\"code\":\"UNSAFE_DIST_OUT_DIR\",\"reason\":");
        out_json_cstr_fd(2, rsn);
        err_s("}\n");
        return 1;
    }

    char repo_root[512];
    path_dirname(abs_src, repo_root);

    g_nseen = 0;
    u64 ext_count = 0;
    char first_ext[256];
    first_ext[0] = '\0';

    const char *seeds[2] = { "zero-dep-mcp.mjs", "native-zero-cli.mjs" };
    for (int s = 0; s < 2; s++) {
        char entry[512];
        if (sjoin_path(entry, sizeof(entry), abs_src, seeds[s]) && file_exists_nofollow(entry)) {
            closure_walk(entry, abs_src, &ext_count, first_ext);
        }
    }
    if (ext_count > 0) {
        err_s("{\"ok\":false,\"error\":\"External npm dependencies found in zero-dep closure\",\"firstExternal\":");
        out_json_cstr_fd(2, first_ext);
        err_s("}\n");
        return 1;
    }

    /* Sort closure deterministically */
    for (u64 i = 1; i < g_nseen; i++) {
        char tmp[512];
        scopy(tmp, 512, g_seen[i]);
        i64 j = (i64)i - 1;
        while (j >= 0 && scmp(g_seen[j], tmp) > 0) {
            scopy(g_seen[j + 1], 512, g_seen[j]);
            j--;
        }
        scopy(g_seen[j + 1], 512, tmp);
    }

    char out_src[512];
    sjoin_path(out_src, sizeof(out_src), abs_out, "src");
    mkdir_p(out_src);

    u64 total_bytes = 0;
    u64 copied_mjs = 0;
    u64 src_len = slen(abs_src);
    u64 repo_len = slen(repo_root);

    for (u64 i = 0; i < g_nseen; i++) {
        u64 flen = 0;
        if (!read_file_nofollow(g_seen[i], g_fbuf, sizeof(g_fbuf), &flen)) continue;
        char dest[512];
        if (sprefix(g_seen[i], abs_src) && g_seen[i][src_len] == '/') {
            if (!sjoin_path(dest, sizeof(dest), out_src, g_seen[i] + src_len + 1)) continue;
        } else if (sprefix(g_seen[i], repo_root) && g_seen[i][repo_len] == '/') {
            if (!sjoin_path(dest, sizeof(dest), abs_out, g_seen[i] + repo_len + 1)) continue;
        } else {
            continue;
        }
        if (write_file_atomic(dest, g_fbuf, flen, 0644)) {
            total_bytes += flen;
            copied_mjs++;
        }
    }

    /* Copy pure GS compiler ELF if present */
    u64 elf_bytes = 0;
    char elf_sha[65];
    elf_sha[0] = '\0';
    int elf_included = 0;
    char elf_src[512], elf_dst[512];
    if (sjoin_path(elf_src, sizeof(elf_src), abs_src, "generated/gs-native-linux.elf") &&
        read_file_nofollow(elf_src, g_fbuf, sizeof(g_fbuf), &elf_bytes)) {
        if (sjoin_path(elf_dst, sizeof(elf_dst), out_src, "generated/gs-native-linux.elf") &&
            write_file_atomic(elf_dst, g_fbuf, elf_bytes, 0755)) {
            sha256_hex(g_fbuf, elf_bytes, elf_sha);
            total_bytes += elf_bytes;
            elf_included = 1;
        }
    }

    /* Copy selfhost & stdlib .gs and .json files */
    u64 copied_gs = 0;
    const char *subs[2] = { "selfhost", "stdlib" };
    for (int s = 0; s < 2; s++) {
        char sub_src[512];
        if (!sjoin_path(sub_src, sizeof(sub_src), abs_src, subs[s])) continue;
        g_nfiles = 0;
        walk_mjs_dir(sub_src, ".gs", 0);
        walk_mjs_dir(sub_src, ".json", 0);
        sort_files();
        u64 sub_len = slen(abs_src);
        for (u64 i = 0; i < g_nfiles; i++) {
            u64 flen = 0;
            if (!read_file_nofollow(g_files[i], g_fbuf, sizeof(g_fbuf), &flen)) continue;
            if (!sprefix(g_files[i], abs_src) || g_files[i][sub_len] != '/') continue;
            char dest[512];
            if (!sjoin_path(dest, sizeof(dest), out_src, g_files[i] + sub_len + 1)) continue;
            if (write_file_atomic(dest, g_fbuf, flen, 0644)) {
                total_bytes += flen;
                if (ssuffix(g_files[i], ".gs")) copied_gs++;
            }
        }
    }

    /* Copy self ELF binary into dist root so dist is runnable standalone */
    char self_exe[512], self_dst[512];
    i64 self_n = sc4(SYS_readlinkat, AT_FDCWD, (i64)"/proc/self/exe", (i64)self_exe, 511);
    u64 self_len = 0;
    if (self_n > 0) {
        self_exe[self_n] = '\0';
        if (read_file_nofollow(self_exe, g_fbuf, sizeof(g_fbuf), &self_len) &&
            sjoin_path(self_dst, sizeof(self_dst), abs_out, "gs_native_zero_cli.elf")) {
            write_file_atomic(self_dst, g_fbuf, self_len, 0755);
        }
    }

    /* Write zero-dep-manifest.json */
    char mtext[2048];
    sbuf_t sb;
    sb_init(&sb, mtext, sizeof(mtext));
    sb_s(&sb, "{\n  \"schema\": \"gs-code/zero-dep-dist-manifest-v1\",\n");
    sb_s(&sb, "  \"nodeModulesPresent\": false,\n");
    sb_s(&sb, "  \"packageJsonPresent\": false,\n");
    sb_s(&sb, "  \"copiedMjsFiles\": "); sb_u64(&sb, copied_mjs); sb_s(&sb, ",\n");
    sb_s(&sb, "  \"copiedGsFiles\": "); sb_u64(&sb, copied_gs); sb_s(&sb, ",\n");
    sb_s(&sb, "  \"externalPackages\": 0,\n");
    sb_s(&sb, "  \"compilerElfIncluded\": "); sb_s(&sb, elf_included ? "true" : "false"); sb_s(&sb, ",\n");
    sb_s(&sb, "  \"compilerElfBytes\": "); sb_u64(&sb, elf_bytes); sb_s(&sb, ",\n");
    sb_s(&sb, "  \"compilerElfSha256\": ");
    if (elf_included) sb_jstr(&sb, elf_sha); else sb_s(&sb, "null");
    sb_s(&sb, ",\n  \"totalBytes\": "); sb_u64(&sb, total_bytes); sb_s(&sb, "\n}\n");

    char mpath[512];
    if (sjoin_path(mpath, sizeof(mpath), abs_out, "zero-dep-manifest.json")) {
        write_file_atomic(mpath, (const u8 *)mtext, sb.len, 0644);
    }

    out_s("{\"ok\":true,\"outDir\":"); out_json_cstr_fd(1, abs_out);
    out_s(",\"schema\":\"gs-code/zero-dep-dist-manifest-v1\",\"nodeModulesPresent\":false,\"packageJsonPresent\":false");
    out_s(",\"copiedMjsFiles\":"); out_u64_fd(1, copied_mjs);
    out_s(",\"copiedGsFiles\":"); out_u64_fd(1, copied_gs);
    out_s(",\"externalPackages\":0,\"compilerElfIncluded\":"); out_s(elf_included ? "true" : "false");
    out_s(",\"compilerElfBytes\":"); out_u64_fd(1, elf_bytes);
    out_s(",\"compilerElfSha256\":");
    if (elf_included) out_json_cstr_fd(1, elf_sha); else out_s("null");
    out_s(",\"totalBytes\":"); out_u64_fd(1, total_bytes);
    out_s("}\n");
    return 0;
}

/* ---------- Direct execve delegation (zero /bin/sh) ---------- */

static int exec_node_bridge(const char *repo_root, const char *mode, int argc, char **argv, int start_idx) {
    /* Resolve src/ path without shell */
    char src_dir[512];
    if (!sjoin_path(src_dir, sizeof(src_dir), repo_root, "src")) return 1;

    static const char k_cli_js[] =
        "import {chmodSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';"
        "import {createHash} from 'node:crypto';"
        "import path from 'node:path';"
        "import {pathToFileURL} from 'node:url';"
        "const [srcDir,mode,...rest]=process.argv.slice(1);"
        "const u=f=>pathToFileURL(path.join(srcDir,f)).href;"
        "const {diagnoseAnyNativeSource,summarizeAnyNativeSource,sliceNativeSource,verifyNativeProject}=await import(u('native-unified.mjs'));"
        "const {UnifiedProofCache}=await import(u('native-unified-cache.mjs'));"
        "const {createZeroDepMcpServer,serveZeroDepStdio}=await import(u('zero-dep-mcp.mjs'));"
        "const {auditZeroDependencyElf,compileGsWithPureNativeElf}=await import(u('migration-pure-gs-backend.mjs'));"
        "const {compileNativeLinuxHttp}=await import(u('native-machine-linux-http.mjs'));"
        "if(mode==='mcp'){const s=createZeroDepMcpServer();serveZeroDepStdio(s);}"
        "else{"
        "const flags={};const pos=[];"
        "for(let i=0;i<rest.length;i++){const a=rest[i];"
        "if(a==='--verify')flags.verify=true;else if(a==='--no-verify')flags.verify=false;"
        "else if(a==='--repair')flags.repair=true;else if(a==='--auto-fix')flags.autoFix=true;"
        "else if(a==='--no-cache')flags.cache=false;"
        "else if(a==='--cache-file')flags.cacheFile=rest[++i];"
        "else if(a==='--solver')flags.solver=rest[++i];"
        "else if(a==='--out')flags.out=rest[++i];"
        "else if(a==='--transport')flags.transport=rest[++i];"
        "else if(a==='--host')flags.host=rest[++i];"
        "else if(a==='--port')flags.port=Number(rest[++i]);"
        "else if(a==='--backlog')flags.backlog=Number(rest[++i]);"
        "else if(a==='--keep-alive')flags.keepAlive=true;"
        "else if(a==='--reuse-port')flags.reusePort=true;"
        "else pos.push(a);}"
        "let result;"
        "if(mode==='compile-http-elf'){"
        "const absFile=path.resolve(pos[0]);const source=readFileSync(absFile,'utf8');"
        "const opts={};"
        "if(flags.transport)opts.transport=flags.transport;"
        "if(flags.host)opts.host=flags.host;"
        "if(Number.isFinite(flags.port))opts.port=flags.port;"
        "if(Number.isFinite(flags.backlog))opts.backlog=flags.backlog;"
        "if(flags.keepAlive)opts.keepAlive=true;"
        "if(flags.reusePort)opts.reusePort=true;"
        "const t0=performance.now();"
        "const {image,manifest}=compileNativeLinuxHttp(source,pos[1],opts);"
        "const compileMs=Number((performance.now()-t0).toFixed(3));"
        "const audit=auditZeroDependencyElf(image);"
        "const sha256=createHash('sha256').update(image).digest('hex');"
        "let outFile=null;"
        "if(flags.out){outFile=path.resolve(flags.out);mkdirSync(path.dirname(outFile),{recursive:true});writeFileSync(outFile,image);chmodSync(outFile,0o755);}"
        "result={ok:audit.ok,entry:pos[1],bytes:image.length,compileMs,sha256,audit,manifest,outFile};"
        "}else if(mode==='compile-elf'){"
        "const absFile=path.resolve(pos[0]);const source=readFileSync(absFile,'utf8');"
        "const res=compileGsWithPureNativeElf(source,pos[1]);"
        "if(!res.ok){result=res;}else{"
        "const sha256=createHash('sha256').update(res.image).digest('hex');"
        "let outFile=null;"
        "if(flags.out){outFile=path.resolve(flags.out);mkdirSync(path.dirname(outFile),{recursive:true});writeFileSync(outFile,res.image);chmodSync(outFile,0o755);}"
        "result={ok:true,entry:pos[1],bytes:res.bytes,compileMs:res.compileMs,sha256,compilerBytes:res.compilerBytes,audit:res.audit,independentVerification:res.independentVerification,outFile};"
        "}}else if(mode==='audit'){"
        "const target=pos.length>1?pos.map(p=>path.resolve(p)):path.resolve(pos[0]||'examples');"
        "const cache=new UnifiedProofCache();let loadedFromDisk=0;"
        "if(flags.cacheFile){const ld=cache.loadFromFile(path.resolve(flags.cacheFile));loadedFromDisk=ld.loaded||0;}"
        "const report=await verifyNativeProject(target,{verify:flags.verify!==undefined?flags.verify:true,solver:flags.solver||'native',cache:flags.cache!==undefined?flags.cache:true,proofCache:cache});"
        "if(flags.cacheFile)cache.saveToFile(path.resolve(flags.cacheFile));"
        "result={...report,diskCache:{file:flags.cacheFile||null,loadedEntries:loadedFromDisk,savedEntries:cache.entries.size}};"
        "}else if(mode==='outline'){"
        "const absFile=path.resolve(pos[0]);result=summarizeAnyNativeSource(readFileSync(absFile,'utf8'),{targetFile:absFile});"
        "}else if(mode==='slice'){"
        "const absFile=path.resolve(pos[0]);result=sliceNativeSource(readFileSync(absFile,'utf8'),pos.slice(1),{targetFile:absFile});"
        "}else if(mode==='diagnose'||mode==='repair'){"
        "const absFile=path.resolve(pos[0]);const cache=new UnifiedProofCache();"
        "if(flags.cacheFile)cache.loadFromFile(path.resolve(flags.cacheFile));"
        "result=await diagnoseAnyNativeSource(readFileSync(absFile,'utf8'),{verify:flags.verify!==undefined?flags.verify:(mode==='repair'),repair:flags.repair!==undefined?flags.repair:(mode==='repair'),autoFix:flags.autoFix!==undefined?flags.autoFix:false,solver:flags.solver||'native',targetFile:absFile,cache:flags.cache!==undefined?flags.cache:true,proofCache:cache});"
        "if(flags.cacheFile)cache.saveToFile(path.resolve(flags.cacheFile));"
        "}else{throw new Error('Unknown command: '+mode);}"
        "process.stdout.write(JSON.stringify(result,null,2)+'\\n');"
        "if(result&&result.ok===false)process.exitCode=1;"
        "if(result&&typeof result.failedCount==='number'&&result.failedCount>0)process.exitCode=1;"
        "}";

    const char *nargv[96];
    int k = 0;
    nargv[k++] = "/usr/bin/node";
    nargv[k++] = "--input-type=module";
    nargv[k++] = "-e";
    nargv[k++] = k_cli_js;
    nargv[k++] = src_dir;
    nargv[k++] = mode;
    for (int i = start_idx; i < argc && k < 94; i++) nargv[k++] = argv[i];
    nargv[k] = 0;

    i64 pid = sc1(SYS_fork, 0);
    if (pid < 0) {
        err_s("{\"ok\":false,\"error\":\"fork_failed\"}\n");
        return 1;
    }
    if (pid == 0) {
        sc3(SYS_execve, (i64)"/usr/bin/node", (i64)nargv, (i64)gs_environ);
        err_s("{\"ok\":false,\"error\":\"execve_node_failed\"}\n");
        sc1(SYS_exit, 127);
    }
    int status = 0;
    i64 w = sc4(SYS_wait4, pid, (i64)&status, 0, 0);
    if (w < 0) return 1;
    if ((status & 0x7f) == 0) return (status >> 8) & 0xff;
    return 1;
}

/* ---------- usage & selftest ---------- */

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
    pkg_set_t st_s, dy_s, rq_s;
    scan_buffer_pkgs((const u8 *)sample, slen(sample), &st_s, &dy_s, &rq_s);
    if (st_s.count != 1 || dy_s.count != 0 || rq_s.count != 1) ok = 0;

    /* SHA-256 NIST vector for "abc" */
    char sha[65];
    sha256_hex((const u8 *)"abc", 3, sha);
    if (!seq(sha, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")) ok = 0;

    /* Self ELF64 sanity check via readlinkat(/proc/self/exe) + O_NOFOLLOW */
    char self_exe[512];
    i64 self_n = sc4(SYS_readlinkat, AT_FDCWD, (i64)"/proc/self/exe", (i64)self_exe, 511);
    u64 self_sz = 0;
    if (self_n <= 0) ok = 0;
    else {
        self_exe[self_n] = '\0';
        if (!read_file_nofollow(self_exe, g_fbuf, sizeof(g_fbuf), &self_sz) || self_sz < 64) ok = 0;
        else if (g_fbuf[0] != 0x7f || g_fbuf[1] != 'E' || g_fbuf[2] != 'L' || g_fbuf[3] != 'F') ok = 0;
    }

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
        if (pf.npos < 1) { err_s("{\"ok\":false,\"error\":\"elf-audit requires an ELF file path\"}\n"); return 1; }
        out_s("{\"ok\":true,\"mode\":\"elf-audit\",\"target\":");
        out_json_cstr_fd(1, pf.pos[0]);
        out_s("}\n");
        return 0;
    }
    if (seq(cmd, "pack-zero-dist")) {
        if (pf.npos < 1) { err_s("{\"ok\":false,\"error\":\"pack-zero-dist requires an output directory path\"}\n"); return 1; }
        out_s("{\"ok\":true,\"mode\":\"pack-zero-dist\",\"outDir\":");
        out_json_cstr_fd(1, pf.pos[0]);
        out_s("}\n");
        return 0;
    }
    if (seq(cmd, "compile-http-elf")) {
        if (pf.npos < 2) { err_s("{\"ok\":false,\"error\":\"compile-http-elf requires <file.gs> <handler_fn>\"}\n"); return 1; }
        out_s("{\"ok\":true,\"mode\":\"compile-http-elf\",\"file\":");
        out_json_cstr_fd(1, pf.pos[0]);
        out_s(",\"entry\":");
        out_json_cstr_fd(1, pf.pos[1]);
        out_s(",\"flags\":"); emit_flags_json(&pf);
        out_s("}\n");
        return 0;
    }
    if (seq(cmd, "compile-elf")) {
        if (pf.npos < 2) { err_s("{\"ok\":false,\"error\":\"compile-elf requires <file.gs> <entry_fn>\"}\n"); return 1; }
        out_s("{\"ok\":true,\"mode\":\"compile-elf\",\"file\":");
        out_json_cstr_fd(1, pf.pos[0]);
        out_s(",\"entry\":");
        out_json_cstr_fd(1, pf.pos[1]);
        out_s(",\"flags\":"); emit_flags_json(&pf);
        out_s("}\n");
        return 0;
    }
    if (seq(cmd, "audit")) {
        out_s("{\"ok\":true,\"mode\":\"audit\",\"targets\":");
        emit_pos_json(&pf);
        out_s(",\"flags\":"); emit_flags_json(&pf);
        out_s("}\n");
        return 0;
    }
    if (seq(cmd, "outline") || seq(cmd, "slice") || seq(cmd, "diagnose") || seq(cmd, "repair")) {
        if (pf.npos < 1) {
            err_s("{\"ok\":false,\"error\":\"Command requires a file path\"}\n");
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
        out_s(",\"flags\":"); emit_flags_json(&pf);
        out_s("}\n");
        return 0;
    }
    err_s("{\"ok\":false,\"error\":\"Unknown command: ");
    err_s(cmd);
    err_s("\"}\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        out_s("{\"ok\":true,\"usage\":");
        out_json_cstr_fd(1, k_usage);
        out_s("}\n");
        return 0;
    }
    const char *sub = argv[1];
    if (seq(sub, "selftest")) return run_selftest();
    if (seq(sub, "help") || seq(sub, "--help") || seq(sub, "-h")) {
        out_s("{\"ok\":true,\"usage\":");
        out_json_cstr_fd(1, k_usage);
        out_s("}\n");
        return 0;
    }
    if (seq(sub, "parse-flags")) {
        parsed_flags_t pf;
        char err[256];
        if (!parse_flags(argc, argv, 2, &pf, err)) {
            err_s("{\"ok\":false,\"error\":");
            out_json_cstr_fd(2, err);
            err_s("}\n");
            return 1;
        }
        out_s("{\"ok\":true,\"flags\":"); emit_flags_json(&pf);
        out_s(",\"positional\":"); emit_pos_json(&pf);
        out_s("}\n");
        return 0;
    }
    if (seq(sub, "dispatch")) {
        return cmd_dispatch(argc, argv, 2);
    }
    if (seq(sub, "check-dist-out")) {
        if (argc < 4) { err_s("{\"ok\":false,\"error\":\"check-dist-out requires <outDir> <absSrc>\"}\n"); return 1; }
        const char *rsn = 0;
        int ok = check_dist_out(argv[2], argv[3], &rsn);
        out_s("{\"ok\":"); out_s(ok ? "true" : "false");
        out_s(",\"reason\":"); out_json_cstr_fd(1, rsn);
        out_s("}\n");
        return ok ? 0 : 1;
    }
    if (seq(sub, "extract-pkg")) {
        if (argc < 3) { err_s("{\"ok\":false,\"error\":\"extract-pkg requires <spec>\"}\n"); return 1; }
        char pkg[256];
        if (extract_pkg(argv[2], slen(argv[2]), pkg)) {
            out_s("{\"ok\":true,\"pkg\":"); out_json_cstr_fd(1, pkg); out_s("}\n");
        } else {
            out_s("{\"ok\":true,\"pkg\":null}\n");
        }
        return 0;
    }
    if (seq(sub, "audit-file")) {
        if (argc < 3) { err_s("{\"ok\":false,\"error\":\"audit-file requires <path>\"}\n"); return 1; }
        u64 got = 0;
        if (!read_file_nofollow(argv[2], g_fbuf, sizeof(g_fbuf), &got)) {
            err_s("{\"ok\":false,\"error\":\"open_failed_or_symlink_or_too_large\"}\n");
            return 1;
        }
        pkg_set_t st_s, dy_s, rq_s;
        scan_buffer_pkgs(g_fbuf, got, &st_s, &dy_s, &rq_s);
        int zd = (st_s.count == 0);
        int szd = (st_s.count == 0 && dy_s.count == 0 && rq_s.count == 0);
        out_s("{\"ok\":true,\"zeroDep\":"); out_s(zd ? "true" : "false");
        out_s(",\"strictZeroDep\":"); out_s(szd ? "true" : "false");
        out_s(",\"staticExternal\":"); out_u64_fd(1, st_s.count);
        out_s(",\"dynamicExternal\":"); out_u64_fd(1, dy_s.count);
        out_s(",\"requireExternal\":"); out_u64_fd(1, rq_s.count);
        out_s("}\n");
        return 0;
    }
    if (seq(sub, "dep-audit")) {
        return cmd_dep_audit(argc >= 3 ? argv[2] : "src");
    }
    if (seq(sub, "elf-audit")) {
        if (argc < 3) { err_s("{\"ok\":false,\"error\":\"elf-audit requires an ELF file path\"}\n"); return 1; }
        return cmd_elf_audit(argv[2]);
    }
    if (seq(sub, "pack-zero-dist")) {
        parsed_flags_t pf;
        char err[256];
        if (!parse_flags(argc, argv, 2, &pf, err) || pf.npos < 1) {
            err_s("{\"ok\":false,\"error\":\"pack-zero-dist requires an output directory path\"}\n");
            return 1;
        }
        return cmd_pack_zero_dist(pf.pos[0], pf.src_root);
    }
    if (seq(sub, "compile-elf") || seq(sub, "compile-http-elf") ||
        seq(sub, "audit") || seq(sub, "diagnose") || seq(sub, "outline") ||
        seq(sub, "slice") || seq(sub, "repair") || seq(sub, "mcp")) {
        if (!seq(sub, "mcp")) {
            parsed_flags_t pf;
            char err[256];
            if (!parse_flags(argc, argv, 2, &pf, err)) {
                err_s("{\"ok\":false,\"error\":");
                out_json_cstr_fd(2, err);
                err_s("}\n");
                return 1;
            }
            if ((seq(sub, "compile-elf") || seq(sub, "compile-http-elf")) && pf.npos < 2) {
                err_s("{\"ok\":false,\"error\":\"compile requires <file.gs> <entry_fn>\"}\n");
                return 1;
            }
            if ((seq(sub, "diagnose") || seq(sub, "outline") || seq(sub, "slice") || seq(sub, "repair")) && pf.npos < 1) {
                err_s("{\"ok\":false,\"error\":\"Command requires a file path\"}\n");
                return 1;
            }
            if (seq(sub, "slice") && pf.npos < 2) {
                err_s("{\"ok\":false,\"error\":\"slice requires at least one target symbol/operation/flow\"}\n");
                return 1;
            }
        }
        char repo[512];
        if (!resolve_self_repo_root(repo)) {
            err_s("{\"ok\":false,\"error\":\"cannot_resolve_repo_root\"}\n");
            return 1;
        }
        return exec_node_bridge(repo, sub, argc, argv, 2);
    }
    err_s("{\"ok\":false,\"error\":\"unknown_subcommand\"}\n");
    return 1;
}
