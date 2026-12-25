/*
 * Pure-GS Zero-Libc Symbol Store Core (Shift #3 Full Closure)
 * Freestanding static ELF64 linked with gs_rt_fs.s + gs_rt_arena.s
 * No libc, no malloc, no shell pipelines, no Node/Python.
 */

typedef unsigned char uint8_t;
typedef unsigned short uint16_t;
typedef unsigned int uint32_t;
typedef unsigned long uint64_t;
typedef long int64_t;

#define AT_FDCWD (-100)
#define O_RDONLY 0
#define O_WRONLY 1
#define O_CREAT 0x40
#define O_TRUNC 0x200
#define O_DIRECTORY 0x10000
#define O_NOFOLLOW 0x20000
#define O_CLOEXEC 0x80000

extern int64_t gs_sys_openat(int64_t dirfd, const char *path, int64_t flags, int64_t mode);
extern int64_t gs_sys_openat_safe_create(int64_t dirfd, const char *path, int64_t mode);
extern int64_t gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t gs_sys_write(int64_t fd, const void *buf, uint64_t len);
extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern int64_t gs_sys_close(int64_t fd);
extern int64_t gs_sys_fstat(int64_t fd, void *statbuf);
extern int64_t gs_sys_lstat(const char *path, void *statbuf);
extern int64_t gs_sys_rename(const char *oldpath, const char *newpath);
extern int64_t gs_sys_unlink(const char *path);
extern int64_t gs_sys_fsync(int64_t fd);
extern int64_t gs_sys_getdents64(int64_t fd, void *dirp, uint64_t count);

static inline void sys_exit(int code) {
    __asm__ volatile("syscall" : : "a"(60), "D"((int64_t)code) : "rcx", "r11", "memory");
    __builtin_unreachable();
}

static inline uint32_t sys_getpid(void) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(39) : "rcx", "r11", "memory");
    return (uint32_t)r;
}

/* ---- minimal string/mem helpers ---- */
static uint64_t slen(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static int seq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static int sneq(const char *a, const char *b, uint64_t n) {
    for (uint64_t i = 0; i < n; i++) if (a[i] != b[i]) return 0;
    return 1;
}

static void scopy(char *dst, const char *src, uint64_t cap) {
    uint64_t i = 0;
    while (src[i] && i + 1 < cap) { dst[i] = src[i]; i++; }
    dst[i] = 0;
}

static int is_ident(uint8_t c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
           (c >= '0' && c <= '9') || c == '_';
}

static int is_ident_start(uint8_t c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_';
}

static int valid_sym_name(const char *s) {
    if (!s || !s[0]) return 0;
    for (uint64_t i = 0; s[i]; i++) {
        if (!is_ident((uint8_t)s[i])) return 0;
    }
    return 1;
}

static int is_keyword(const char *name, uint64_t len) {
    static const char *kws[] = {
        "let","if","else","in","fn","requires","ensures","match",
        "return","int","ints","bool","text", 0
    };
    for (int i = 0; kws[i]; i++) {
        if (slen(kws[i]) == len && sneq(kws[i], name, len)) return 1;
    }
    return 0;
}

static int ends_with(const char *s, const char *sfx) {
    uint64_t a = slen(s), b = slen(sfx);
    if (a < b) return 0;
    return sneq(s + a - b, sfx, b);
}

static int is_space(uint8_t c) { return c == ' ' || c == '\t' || c == '\r'; }

/* ---- output buffer ---- */
#define OUT_CAP (1024 * 1024)
static char g_out[OUT_CAP];
static uint64_t g_out_pos = 0;

static void o_reset(void) { g_out_pos = 0; }
static void o_bytes(const char *s, uint64_t n) {
    if (g_out_pos + n > OUT_CAP) n = (OUT_CAP > g_out_pos) ? (OUT_CAP - g_out_pos) : 0;
    for (uint64_t i = 0; i < n; i++) g_out[g_out_pos + i] = s[i];
    g_out_pos += n;
}
static void o_ch(char c) { if (g_out_pos < OUT_CAP) g_out[g_out_pos++] = c; }
static void o_str(const char *s) { o_bytes(s, slen(s)); }
static void o_u64(uint64_t v) {
    char tmp[32]; int i = 0;
    if (v == 0) { o_ch('0'); return; }
    while (v > 0) { tmp[i++] = (char)('0' + (v % 10)); v /= 10; }
    while (i > 0) o_ch(tmp[--i]);
}
static void o_json_str(const char *s, uint64_t n) {
    for (uint64_t i = 0; i < n; i++) {
        uint8_t c = (uint8_t)s[i];
        if (c == '"') o_str("\\\"");
        else if (c == '\\') o_str("\\\\");
        else if (c == '\n') o_str("\\n");
        else if (c == '\r') o_str("\\r");
        else if (c == '\t') o_str("\\t");
        else if (c < 0x20) o_ch(' ');
        else o_ch((char)c);
    }
}
static void o_flush(int fd) {
    if (g_out_pos > 0) (void)gs_sys_write_all(fd, g_out, g_out_pos);
    g_out_pos = 0;
}
static void e_str(const char *s) { (void)gs_sys_write_all(2, s, slen(s)); }

/* ---- FIPS 180-4 SHA-256 ---- */
static const uint32_t K256[64] = {
    0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
    0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
    0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
    0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
    0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
    0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
    0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
    0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffau,0xa4506cebu,0xbef9a3f7u,0xc67178f2u
};

static inline uint32_t ror32(uint32_t x, uint32_t n) { return (x >> n) | (x << (32 - n)); }

static void sha256_transform(uint32_t st[8], const uint8_t blk[64]) {
    uint32_t w[64];
    for (int i = 0; i < 16; i++) {
        w[i] = ((uint32_t)blk[i*4] << 24) | ((uint32_t)blk[i*4+1] << 16) |
               ((uint32_t)blk[i*4+2] << 8) | ((uint32_t)blk[i*4+3]);
    }
    for (int i = 16; i < 64; i++) {
        uint32_t s0 = ror32(w[i-15],7) ^ ror32(w[i-15],18) ^ (w[i-15] >> 3);
        uint32_t s1 = ror32(w[i-2],17) ^ ror32(w[i-2],19) ^ (w[i-2] >> 10);
        w[i] = w[i-16] + s0 + w[i-7] + s1;
    }
    uint32_t a=st[0],b=st[1],c=st[2],d=st[3],e=st[4],f=st[5],g=st[6],h=st[7];
    for (int i = 0; i < 64; i++) {
        uint32_t S1 = ror32(e,6) ^ ror32(e,11) ^ ror32(e,25);
        uint32_t ch = (e & f) ^ ((~e) & g);
        uint32_t t1 = h + S1 + ch + K256[i] + w[i];
        uint32_t S0 = ror32(a,2) ^ ror32(a,13) ^ ror32(a,22);
        uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
        uint32_t t2 = S0 + maj;
        h=g; g=f; f=e; e=d+t1; d=c; c=b; b=a; a=t1+t2;
    }
    st[0]+=a; st[1]+=b; st[2]+=c; st[3]+=d; st[4]+=e; st[5]+=f; st[6]+=g; st[7]+=h;
}

static void sha256_hex(const uint8_t *data, uint64_t len, char out[65]) {
    uint32_t st[8] = {
        0x6a09e667u,0xbb67ae85u,0x3c6ef372u,0xa54ff53au,
        0x510e527fu,0x9b05688cu,0x1f83d9abu,0x5be0cd19u
    };
    uint64_t off = 0;
    while (len - off >= 64) {
        sha256_transform(st, data + off);
        off += 64;
    }
    uint8_t pad[128];
    for (int i = 0; i < 128; i++) pad[i] = 0;
    uint64_t rem = len - off;
    for (uint64_t i = 0; i < rem; i++) pad[i] = data[off + i];
    pad[rem] = 0x80;
    uint64_t blocks = (rem + 9 <= 64) ? 1 : 2;
    uint64_t bitlen = len * 8;
    uint64_t end = blocks * 64;
    for (int i = 0; i < 8; i++) pad[end - 1 - i] = (uint8_t)(bitlen >> (i * 8));
    sha256_transform(st, pad);
    if (blocks == 2) sha256_transform(st, pad + 64);

    static const char hx[] = "0123456789abcdef";
    for (int i = 0; i < 8; i++) {
        uint32_t v = st[i];
        out[i*8+0] = hx[(v >> 28) & 15];
        out[i*8+1] = hx[(v >> 24) & 15];
        out[i*8+2] = hx[(v >> 20) & 15];
        out[i*8+3] = hx[(v >> 16) & 15];
        out[i*8+4] = hx[(v >> 12) & 15];
        out[i*8+5] = hx[(v >>  8) & 15];
        out[i*8+6] = hx[(v >>  4) & 15];
        out[i*8+7] = hx[(v >>  0) & 15];
    }
    out[64] = 0;
}

/* ---- filesystem helpers ---- */
#define FILE_CAP (1024 * 1024)
static uint8_t g_fbuf[FILE_CAP];
static uint8_t g_rbuf[256 * 1024];

static int64_t read_file_fd(int64_t fd, uint8_t *buf, uint64_t cap) {
    uint64_t total = 0;
    while (total < cap) {
        int64_t r = gs_sys_read(fd, buf + total, cap - total);
        if (r == -4) continue;
        if (r < 0) return r;
        if (r == 0) break;
        total += (uint64_t)r;
    }
    return (int64_t)total;
}

static int64_t read_file(const char *path, uint8_t *buf, uint64_t cap) {
    uint8_t st[144];
    int64_t fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return fd;
    if (gs_sys_fstat(fd, st) < 0) { gs_sys_close(fd); return -1; }
    uint32_t mode = 0;
    for (int i = 0; i < 4; i++) mode |= ((uint32_t)st[24 + i]) << (i * 8);
    if ((mode & 0170000u) != 0100000u) { gs_sys_close(fd); return -1; }
    int64_t n = read_file_fd(fd, buf, cap);
    gs_sys_close(fd);
    return n;
}

static uint64_t file_size_if_exists(const char *path) {
    uint8_t st[144];
    int64_t fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return 0;
    int64_t rc = gs_sys_fstat(fd, st);
    gs_sys_close(fd);
    if (rc < 0) return 0;
    uint32_t mode = 0;
    for (int i = 0; i < 4; i++) mode |= ((uint32_t)st[24 + i]) << (i * 8);
    if ((mode & 0170000u) != 0100000u) return 0;
    uint64_t sz = 0;
    for (int i = 0; i < 8; i++) sz |= ((uint64_t)st[48 + i]) << (i * 8);
    return sz;
}

/* Check if path is directory using lstat mode (offset 24, uint32_t st_mode) */
static int is_dir(const char *path) {
    uint8_t st[144];
    if (gs_sys_lstat(path, st) < 0) return 0;
    uint32_t mode = 0;
    for (int i = 0; i < 4; i++) mode |= ((uint32_t)st[24 + i]) << (i * 8);
    return ((mode & 0170000u) == 0040000u);
}

static int is_reg_file(const char *path) {
    uint8_t st[144];
    if (gs_sys_lstat(path, st) < 0) return 0;
    uint32_t mode = 0;
    for (int i = 0; i < 4; i++) mode |= ((uint32_t)st[24 + i]) << (i * 8);
    return ((mode & 0170000u) == 0100000u);
}

/* ---- GS top-level fn parser ---- */
typedef struct {
    char name[96];
    uint64_t start_line;
    uint64_t end_line;
    uint64_t start_off;
    uint64_t end_off;
    uint64_t sig_end_off;
    char sha256[65];
    uint32_t file_idx;
} SymRec;

#define MAX_FILES 256
#define MAX_SYMS 2048
#define MAX_PATH 256
static char g_files[MAX_FILES][MAX_PATH];
static char g_file_sha[MAX_FILES][65];
static uint32_t g_nfiles = 0;
static SymRec g_syms[MAX_SYMS];
static uint32_t g_nsyms = 0;

/* Graph edge table (caller sym_idx -> callee sym_idx) */
#define MAX_EDGES 8192
static uint32_t g_edge_from[MAX_EDGES];
static uint32_t g_edge_to[MAX_EDGES];
static uint32_t g_nedges = 0;

static int line_has_fn_decl(const uint8_t *buf, uint64_t n, uint64_t ls, uint64_t le,
                            char *name_out, uint64_t name_cap) {
    if (le - ls < 4) return 0;
    if (!(buf[ls] == 'f' && buf[ls+1] == 'n' && buf[ls+2] == ' ')) return 0;
    uint64_t p = ls + 3;
    if (p >= n || !is_ident_start(buf[p])) return 0;
    uint64_t ns = p;
    while (p < le && is_ident(buf[p])) p++;
    uint64_t nl = p - ns;
    if (nl == 0 || nl + 1 > name_cap) return 0;
    while (p < le && is_space(buf[p])) p++;
    if (p >= le || buf[p] != '(') return 0;
    for (uint64_t i = 0; i < nl; i++) name_out[i] = (char)buf[ns + i];
    name_out[nl] = 0;
    return 1;
}

static int line_ends_with_semi(const uint8_t *buf, uint64_t ls, uint64_t le) {
    /* strip trailing // comment */
    uint64_t eff = le;
    for (uint64_t i = ls; i + 1 < le; i++) {
        if (buf[i] == '/' && buf[i+1] == '/') { eff = i; break; }
    }
    while (eff > ls && (buf[eff-1] == ' ' || buf[eff-1] == '\t' || buf[eff-1] == '\r')) eff--;
    return (eff > ls && buf[eff-1] == ';');
}

static uint64_t find_sig_end(const uint8_t *buf, uint64_t ls, uint64_t le) {
    uint64_t p = ls;
    while (p < le && buf[p] != '=') p++;
    while (p > ls && is_space(buf[p-1])) p--;
    return p;
}

static uint32_t parse_file_syms(const uint8_t *buf, uint64_t n, uint32_t fidx, int append_mode) {
    if (!append_mode) g_nsyms = 0;
    uint32_t added = 0;
    uint64_t pos = 0, line = 1;
    while (pos < n) {
        uint64_t ls = pos;
        while (pos < n && buf[pos] != '\n') pos++;
        uint64_t le = pos;
        if (pos < n && buf[pos] == '\n') pos++;
        char nm[96];
        if (line_has_fn_decl(buf, n, ls, le, nm, sizeof(nm))) {
            uint64_t fn_start_line = line;
            uint64_t fn_start_off = ls;
            uint64_t sig_end = find_sig_end(buf, ls, le);
            uint64_t fn_end_line = line;
            uint64_t fn_end_off = (pos <= n) ? pos : n;
            int found_end = line_ends_with_semi(buf, ls, le);
            while (!found_end && pos < n) {
                uint64_t l2s = pos;
                while (pos < n && buf[pos] != '\n') pos++;
                uint64_t l2e = pos;
                if (pos < n && buf[pos] == '\n') pos++;
                line++;
                fn_end_line = line;
                fn_end_off = pos;
                if (line_ends_with_semi(buf, l2s, l2e)) { found_end = 1; break; }
            }
            if (found_end && g_nsyms < MAX_SYMS) {
                SymRec *r = &g_syms[g_nsyms++];
                scopy(r->name, nm, sizeof(r->name));
                r->start_line = fn_start_line;
                r->end_line = fn_end_line;
                r->start_off = fn_start_off;
                r->end_off = fn_end_off;
                r->sig_end_off = sig_end;
                r->file_idx = fidx;
                sha256_hex(buf + fn_start_off, fn_end_off - fn_start_off, r->sha256);
                added++;
            }
        }
        line++;
    }
    return added;
}

static int find_sym_unique(const char *name, uint32_t *out_idx, uint32_t *out_count) {
    uint32_t cnt = 0, last = 0;
    for (uint32_t i = 0; i < g_nsyms; i++) {
        if (seq(g_syms[i].name, name)) { cnt++; last = i; }
    }
    *out_count = cnt;
    *out_idx = last;
    return (cnt == 1);
}

/* Extract direct call identifiers in [start, end) matching defined symbols */
static uint32_t collect_direct_calls(const uint8_t *buf, const SymRec *src,
                                     uint32_t *callees, uint32_t max_c, uint32_t start_sym, uint32_t end_sym) {
    uint32_t nc = 0;
    uint64_t p = src->start_off;
    while (p < src->end_off) {
        if (is_ident_start(buf[p])) {
            uint64_t is = p;
            while (p < src->end_off && is_ident(buf[p])) p++;
            uint64_t il = p - is;
            uint64_t q = p;
            while (q < src->end_off && is_space(buf[q])) q++;
            if (q < src->end_off && buf[q] == '(' && !is_keyword((const char *)(buf + is), il)) {
                if (!(slen(src->name) == il && sneq(src->name, (const char *)(buf + is), il))) {
                    for (uint32_t i = start_sym; i < end_sym; i++) {
                        if (slen(g_syms[i].name) == il && sneq(g_syms[i].name, (const char *)(buf + is), il)) {
                            int dup = 0;
                            for (uint32_t k = 0; k < nc; k++) if (callees[k] == i) { dup = 1; break; }
                            if (!dup && nc < max_c) callees[nc++] = i;
                            break;
                        }
                    }
                }
            }
        } else {
            p++;
        }
    }
    return nc;
}

/* Recursive directory collector for .gs files */
static void collect_gs_files(const char *path) {
    if (is_reg_file(path)) {
        if (ends_with(path, ".gs") && g_nfiles < MAX_FILES) {
            scopy(g_files[g_nfiles++], path, MAX_PATH);
        }
        return;
    }
    if (!is_dir(path)) return;
    int64_t fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return;
    uint8_t dbuf[8192];
    for (;;) {
        int64_t n = gs_sys_getdents64(fd, dbuf, sizeof(dbuf));
        if (n <= 0) break;
        int64_t off = 0;
        while (off < n) {
            uint16_t reclen = (uint16_t)dbuf[off+16] | ((uint16_t)dbuf[off+17] << 8);
            const char *name = (const char *)(dbuf + off + 19);
            if (!(seq(name, ".") || seq(name, ".."))) {
                char child[MAX_PATH];
                uint64_t pl = slen(path), nl = slen(name);
                if (pl + 1 + nl + 1 < MAX_PATH) {
                    scopy(child, path, MAX_PATH);
                    if (pl > 0 && child[pl-1] != '/') { child[pl] = '/'; child[pl+1] = 0; pl++; }
                    scopy(child + pl, name, MAX_PATH - pl);
                    if (is_dir(child)) collect_gs_files(child);
                    else if (ends_with(name, ".gs") && g_nfiles < MAX_FILES)
                        scopy(g_files[g_nfiles++], child, MAX_PATH);
                }
            }
            off += reclen;
        }
    }
    gs_sys_close(fd);
}

/* Sort g_files lexicographically for determinism */
static int scmp(const char *a, const char *b) {
    while (*a && *b && *a == *b) { a++; b++; }
    return (int)(uint8_t)*a - (int)(uint8_t)*b;
}

static void sort_files(void) {
    for (uint32_t i = 0; i < g_nfiles; i++) {
        for (uint32_t j = i + 1; j < g_nfiles; j++) {
            if (scmp(g_files[i], g_files[j]) > 0) {
                char tmp[MAX_PATH];
                scopy(tmp, g_files[i], MAX_PATH);
                scopy(g_files[i], g_files[j], MAX_PATH);
                scopy(g_files[j], tmp, MAX_PATH);
            }
        }
    }
}

/* Load all .gs files under target and build full cross-file call graph */
static void build_dir_graph(const char *target) {
    g_nfiles = 0; g_nsyms = 0; g_nedges = 0;
    collect_gs_files(target);
    sort_files();
    for (uint32_t f = 0; f < g_nfiles; f++) {
        int64_t n = read_file(g_files[f], g_fbuf, FILE_CAP);
        if (n < 0) continue;
        sha256_hex(g_fbuf, (uint64_t)n, g_file_sha[f]);
        parse_file_syms(g_fbuf, (uint64_t)n, f, 1);
    }
    /* Second pass: extract cross-file call edges */
    for (uint32_t f = 0; f < g_nfiles; f++) {
        int64_t n = read_file(g_files[f], g_fbuf, FILE_CAP);
        if (n < 0) continue;
        for (uint32_t s = 0; s < g_nsyms; s++) {
            if (g_syms[s].file_idx != f) continue;
            uint32_t callees[64];
            uint32_t nc = collect_direct_calls(g_fbuf, &g_syms[s], callees, 64, 0, g_nsyms);
            for (uint32_t k = 0; k < nc; k++) {
                if (g_nedges < MAX_EDGES) {
                    g_edge_from[g_nedges] = s;
                    g_edge_to[g_nedges] = callees[k];
                    g_nedges++;
                }
            }
        }
    }
}

/* Compute transitive reverse invalidation set from symbol name */
static uint32_t compute_invalidation(const char *sym_name, uint8_t *impacted) {
    for (uint32_t i = 0; i < g_nsyms; i++) impacted[i] = 0;
    uint32_t queue[MAX_SYMS];
    uint32_t qh = 0, qt = 0;
    for (uint32_t i = 0; i < g_nsyms; i++) {
        if (seq(g_syms[i].name, sym_name)) {
            impacted[i] = 1;
            queue[qt++] = i;
        }
    }
    while (qh < qt) {
        uint32_t cur = queue[qh++];
        for (uint32_t e = 0; e < g_nedges; e++) {
            if (g_edge_to[e] == cur) {
                uint32_t caller = g_edge_from[e];
                if (!impacted[caller]) {
                    impacted[caller] = 1;
                    if (qt < MAX_SYMS) queue[qt++] = caller;
                }
            }
        }
    }
    return qt;
}

static void emit_usage(void) {
    e_str("Usage: gs-symbol-store.sh <index|query|deps|graph|invalidate|patch> [args...]\n");
}

static int cmd_index(int argc, char **argv) {
    if (argc < 1) { emit_usage(); return 2; }
    const char *target = argv[0];
    const char *out_path = 0;
    for (int i = 1; i < argc; i++) {
        if (seq(argv[i], "--out") && i + 1 < argc) out_path = argv[++i];
        else { e_str("GS_SYMBOL_STORE=FAIL (unknown option)\n"); return 2; }
    }
    if (!is_dir(target) && !is_reg_file(target)) {
        e_str("GS_SYMBOL_STORE=FAIL (target not found)\n");
        return 1;
    }
    build_dir_graph(target);
    o_reset();
    o_str("file\tfile_sha256\tsymbol\tstart_line\tend_line\tsymbol_sha256\tsignature\n");
    for (uint32_t f = 0; f < g_nfiles; f++) {
        int64_t n = read_file(g_files[f], g_fbuf, FILE_CAP);
        if (n < 0) continue;
        for (uint32_t i = 0; i < g_nsyms; i++) {
            if (g_syms[i].file_idx != f) continue;
            SymRec *r = &g_syms[i];
            o_str(g_files[f]); o_ch('\t');
            o_str(g_file_sha[f]); o_ch('\t');
            o_str(r->name); o_ch('\t');
            o_u64(r->start_line); o_ch('\t');
            o_u64(r->end_line); o_ch('\t');
            o_str(r->sha256); o_ch('\t');
            o_bytes((const char *)(g_fbuf + r->start_off), r->sig_end_off - r->start_off);
            o_ch('\n');
        }
    }
    if (out_path) {
        int64_t fd = gs_sys_openat(AT_FDCWD, out_path, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW | O_CLOEXEC, 0644);
        if (fd < 0) { e_str("GS_SYMBOL_STORE=FAIL (cannot write index)\n"); return 1; }
        o_flush((int)fd);
        gs_sys_fsync(fd);
        gs_sys_close(fd);
        o_str("GS_SYMBOL_INDEX=PASS out="); o_str(out_path);
        o_str(" rows="); o_u64(g_nsyms);
        o_str(" files="); o_u64(g_nfiles);
        o_str(" edges="); o_u64(g_nedges);
        o_ch('\n');
        o_flush(1);
    } else {
        o_flush(1);
    }
    return 0;
}

static int cmd_query(const char *kernel_elf, int argc, char **argv) {
    if (argc < 2) { emit_usage(); return 2; }
    const char *file = argv[0];
    const char *sym = argv[1];
    int mode = 0; /* 0=full, 1=raw, 2=stats, 3=deps, 4=json, 5=sha256 */
    for (int i = 2; i < argc; i++) {
        if (seq(argv[i], "--raw")) mode = 1;
        else if (seq(argv[i], "--stats")) mode = 2;
        else if (seq(argv[i], "--deps-only")) mode = 3;
        else if (seq(argv[i], "--json")) mode = 4;
        else if (seq(argv[i], "--sha256")) mode = 5;
        else { e_str("GS_SYMBOL_STORE=FAIL (unknown option)\n"); return 2; }
    }
    int64_t fn = read_file(file, g_fbuf, FILE_CAP);
    if (fn < 0) { e_str("GS_SYMBOL_STORE=FAIL (file not found)\n"); return 1; }
    char fsha[65];
    sha256_hex(g_fbuf, (uint64_t)fn, fsha);
    parse_file_syms(g_fbuf, (uint64_t)fn, 0, 0);

    if (seq(sym, "--list")) {
        o_reset();
        for (uint32_t i = 0; i < g_nsyms; i++) {
            o_str(g_syms[i].name); o_ch('\t');
            o_u64(g_syms[i].start_line); o_ch('\t');
            o_u64(g_syms[i].end_line); o_ch('\t');
            o_str(g_syms[i].sha256); o_ch('\n');
        }
        o_flush(1);
        return 0;
    }

    if (!valid_sym_name(sym)) { e_str("GS_SYMBOL_STORE=FAIL (invalid symbol name)\n"); return 2; }
    uint32_t idx = 0, cnt = 0;
    if (!find_sym_unique(sym, &idx, &cnt)) {
        if (cnt == 0) { e_str("GS_SYMBOL_STORE=FAIL (symbol not found)\n"); return 1; }
        e_str("GS_SYMBOL_STORE=FAIL (ambiguous symbol)\n");
        return 2;
    }

    SymRec *r = &g_syms[idx];
    uint64_t fbytes = (uint64_t)fn;
    uint64_t sbytes = r->end_off - r->start_off;
    uint64_t kbytes = kernel_elf ? file_size_if_exists(kernel_elf) : 0;

    uint32_t callees[64];
    uint32_t dcnt = collect_direct_calls(g_fbuf, r, callees, 64, 0, g_nsyms);
    uint64_t dbytes = 0;
    for (uint32_t k = 0; k < dcnt; k++) {
        dbytes += (g_syms[callees[k]].sig_end_off - g_syms[callees[k]].start_off) + 1;
    }
    uint64_t qbytes = sbytes + dbytes;
    uint64_t saved = (fbytes > qbytes) ? (fbytes - qbytes) : 0;
    uint64_t tenths = (fbytes > 0) ? ((saved * 1000) / fbytes) : 0;

    o_reset();
    if (mode == 1) {
        o_bytes((const char *)(g_fbuf + r->start_off), sbytes);
    } else if (mode == 5) {
        o_str(r->sha256); o_ch('\t'); o_str(fsha); o_ch('\t');
        o_str(r->name); o_ch('\t');
        o_u64(r->start_line); o_ch('-'); o_u64(r->end_line); o_ch('\n');
    } else if (mode == 2) {
        o_str("GS_QUERY=PASS file="); o_str(file);
        o_str(" symbol="); o_str(r->name);
        o_str(" lines="); o_u64(r->start_line); o_ch('-'); o_u64(r->end_line);
        o_str(" file_bytes="); o_u64(fbytes);
        o_str(" target_bytes="); o_u64(sbytes);
        o_str(" symbol_bytes="); o_u64(sbytes);
        o_str(" deps_bytes="); o_u64(dbytes);
        o_str(" query_bytes="); o_u64(qbytes);
        o_str(" saved_bytes="); o_u64(saved);
        o_str(" savings_pct="); o_u64(tenths / 10); o_ch('.'); o_u64(tenths % 10); o_ch('%');
        o_str(" deps="); o_u64(dcnt);
        o_str(" file_sha256="); o_str(fsha);
        o_str(" symbol_sha256="); o_str(r->sha256);
        o_str(" kernel_elf_bytes="); o_u64(kbytes);
        o_ch('\n');
    } else if (mode == 4) {
        o_str("{\"ok\":true,\"file\":\""); o_json_str(file, slen(file));
        o_str("\",\"symbol\":\""); o_str(r->name);
        o_str("\",\"start_line\":"); o_u64(r->start_line);
        o_str(",\"end_line\":"); o_u64(r->end_line);
        o_str(",\"file_bytes\":"); o_u64(fbytes);
        o_str(",\"symbol_bytes\":"); o_u64(sbytes);
        o_str(",\"deps_count\":"); o_u64(dcnt);
        o_str(",\"file_sha256\":\""); o_str(fsha);
        o_str("\",\"symbol_sha256\":\""); o_str(r->sha256);
        o_str("\",\"signature\":\"");
        o_json_str((const char *)(g_fbuf + r->start_off), r->sig_end_off - r->start_off);
        o_str("\",\"zero_libc\":true,\"kernel_elf_bytes\":"); o_u64(kbytes);
        o_str("}\n");
    } else if (mode == 3) {
        if (dcnt > 0) {
            for (uint32_t k = 0; k < dcnt; k++) {
                SymRec *c = &g_syms[callees[k]];
                o_bytes((const char *)(g_fbuf + c->start_off), c->sig_end_off - c->start_off);
                o_ch('\n');
            }
        } else {
            o_bytes((const char *)(g_fbuf + r->start_off), r->sig_end_off - r->start_off);
            o_ch('\n');
        }
    } else {
        o_str("// === SYMBOL: "); o_str(r->name);
        o_str(" ("); o_str(file); o_ch(':'); o_u64(r->start_line); o_ch('-'); o_u64(r->end_line);
        o_str(") sha256="); o_str(r->sha256); o_str(" file_sha256="); o_str(fsha); o_str(" ===\n");
        o_str("// STATS file_bytes="); o_u64(fbytes);
        o_str(" target_bytes="); o_u64(sbytes);
        o_str(" deps_bytes="); o_u64(dbytes);
        o_str(" query_bytes="); o_u64(qbytes);
        o_str(" saved_bytes="); o_u64(saved);
        o_str(" savings_pct="); o_u64(tenths / 10); o_ch('.'); o_u64(tenths % 10); o_ch('%');
        o_str(" deps="); o_u64(dcnt);
        o_str(" kernel_elf_bytes="); o_u64(kbytes);
        o_ch('\n');
        if (dcnt > 0) {
            o_str("// DEPS_SIGNATURES\n");
            for (uint32_t k = 0; k < dcnt; k++) {
                SymRec *c = &g_syms[callees[k]];
                o_bytes((const char *)(g_fbuf + c->start_off), c->sig_end_off - c->start_off);
                o_ch('\n');
            }
        }
        o_str("// TARGET_START\n");
        o_bytes((const char *)(g_fbuf + r->start_off), sbytes);
        o_str("// TARGET_END\n");
    }
    o_flush(1);
    return 0;
}

static int cmd_deps(int argc, char **argv) {
    if (argc < 2) { emit_usage(); return 2; }
    const char *file = argv[0];
    const char *sym = argv[1];
    int rev = 0, json = 0;
    for (int i = 2; i < argc; i++) {
        if (seq(argv[i], "--reverse")) rev = 1;
        else if (seq(argv[i], "--json")) json = 1;
        else { e_str("GS_SYMBOL_STORE=FAIL (unknown option)\n"); return 2; }
    }
    int64_t fn = read_file(file, g_fbuf, FILE_CAP);
    if (fn < 0) { e_str("GS_SYMBOL_STORE=FAIL (file not found)\n"); return 1; }
    parse_file_syms(g_fbuf, (uint64_t)fn, 0, 0);
    uint32_t idx = 0, cnt = 0;
    if (!find_sym_unique(sym, &idx, &cnt)) { e_str("GS_SYMBOL_STORE=FAIL (symbol not found)\n"); return 1; }

    o_reset();
    if (!rev) {
        uint32_t callees[64];
        uint32_t nc = collect_direct_calls(g_fbuf, &g_syms[idx], callees, 64, 0, g_nsyms);
        if (json) {
            o_str("{\"symbol\":\""); o_str(sym); o_str("\",\"direction\":\"forward\",\"deps\":[");
            for (uint32_t k = 0; k < nc; k++) {
                if (k) o_ch(',');
                o_ch('"'); o_str(g_syms[callees[k]].name); o_ch('"');
            }
            o_str("],\"zero_libc\":true}\n");
        } else {
            for (uint32_t k = 0; k < nc; k++) { o_str(g_syms[callees[k]].name); o_ch('\n'); }
        }
    } else {
        uint32_t rc = 0;
        if (json) { o_str("{\"symbol\":\""); o_str(sym); o_str("\",\"direction\":\"reverse\",\"callers\":["); }
        for (uint32_t s = 0; s < g_nsyms; s++) {
            if (s == idx) continue;
            uint32_t callees[64];
            uint32_t nc = collect_direct_calls(g_fbuf, &g_syms[s], callees, 64, 0, g_nsyms);
            int hits = 0;
            for (uint32_t k = 0; k < nc; k++) if (callees[k] == idx) { hits = 1; break; }
            if (hits) {
                if (json) { if (rc) o_ch(','); o_ch('"'); o_str(g_syms[s].name); o_ch('"'); }
                else { o_str(g_syms[s].name); o_ch('\n'); }
                rc++;
            }
        }
        if (json) o_str("],\"zero_libc\":true}\n");
    }
    o_flush(1);
    return 0;
}

static int cmd_graph(int argc, char **argv) {
    if (argc < 1) { emit_usage(); return 2; }
    const char *dir = argv[0];
    const char *from_sym = 0;
    int json = 0;
    for (int i = 1; i < argc; i++) {
        if (seq(argv[i], "--from") && i + 1 < argc) from_sym = argv[++i];
        else if (seq(argv[i], "--json")) json = 1;
        else { e_str("GS_SYMBOL_STORE=FAIL (unknown option)\n"); return 2; }
    }
    build_dir_graph(dir);
    o_reset();
    if (json) {
        o_str("{\"files\":"); o_u64(g_nfiles);
        o_str(",\"symbols\":"); o_u64(g_nsyms);
        o_str(",\"edges\":[");
        uint32_t emitted = 0;
        for (uint32_t e = 0; e < g_nedges; e++) {
            SymRec *a = &g_syms[g_edge_from[e]];
            SymRec *b = &g_syms[g_edge_to[e]];
            if (from_sym && !seq(a->name, from_sym)) continue;
            if (emitted) o_ch(',');
            o_str("{\"from\":\""); o_str(a->name);
            o_str("\",\"from_file\":\""); o_json_str(g_files[a->file_idx], slen(g_files[a->file_idx]));
            o_str("\",\"to\":\""); o_str(b->name);
            o_str("\",\"to_file\":\""); o_json_str(g_files[b->file_idx], slen(g_files[b->file_idx]));
            o_str("\"}");
            emitted++;
        }
        o_str("],\"zero_libc\":true}\n");
    } else {
        o_str("caller_file\tcaller\tcallee_file\tcallee\n");
        for (uint32_t e = 0; e < g_nedges; e++) {
            SymRec *a = &g_syms[g_edge_from[e]];
            SymRec *b = &g_syms[g_edge_to[e]];
            if (from_sym && !seq(a->name, from_sym)) continue;
            o_str(g_files[a->file_idx]); o_ch('\t'); o_str(a->name); o_ch('\t');
            o_str(g_files[b->file_idx]); o_ch('\t'); o_str(b->name); o_ch('\n');
        }
    }
    o_flush(1);
    return 0;
}

static int cmd_invalidate(int argc, char **argv) {
    if (argc < 2) { emit_usage(); return 2; }
    const char *dir = argv[0];
    const char *sym = argv[1];
    int json = 0;
    for (int i = 2; i < argc; i++) {
        if (seq(argv[i], "--json")) json = 1;
        else { e_str("GS_SYMBOL_STORE=FAIL (unknown option)\n"); return 2; }
    }
    build_dir_graph(dir);
    uint8_t impacted[MAX_SYMS];
    uint32_t cnt = compute_invalidation(sym, impacted);
    o_reset();
    if (json) {
        o_str("{\"root\":\""); o_str(sym);
        o_str("\",\"invalidated_count\":"); o_u64(cnt);
        o_str(",\"symbols\":[");
        uint32_t em = 0;
        for (uint32_t i = 0; i < g_nsyms; i++) {
            if (!impacted[i]) continue;
            if (em) o_ch(',');
            o_str("{\"file\":\""); o_json_str(g_files[g_syms[i].file_idx], slen(g_files[g_syms[i].file_idx]));
            o_str("\",\"symbol\":\""); o_str(g_syms[i].name);
            o_str("\",\"symbol_sha256\":\""); o_str(g_syms[i].sha256);
            o_str("\"}");
            em++;
        }
        o_str("],\"zero_libc\":true}\n");
    } else {
        for (uint32_t i = 0; i < g_nsyms; i++) {
            if (!impacted[i]) continue;
            o_str(g_files[g_syms[i].file_idx]); o_ch('\t');
            o_str(g_syms[i].name); o_ch('\t');
            o_str(g_syms[i].sha256); o_ch('\n');
        }
    }
    o_flush(1);
    return 0;
}

static int repl_valid(const uint8_t *buf, uint64_t n, const char *sym) {
    /* Must contain "fn <sym>(" at line start and end with ';' on last non-empty line */
    uint64_t pos = 0;
    int has_fn = 0;
    while (pos < n) {
        uint64_t ls = pos;
        while (pos < n && buf[pos] != '\n') pos++;
        uint64_t le = pos;
        if (pos < n && buf[pos] == '\n') pos++;
        char nm[96];
        if (line_has_fn_decl(buf, n, ls, le, nm, sizeof(nm)) && seq(nm, sym)) has_fn = 1;
    }
    if (!has_fn) return 0;
    /* Check last non-blank line ends with ';' */
    uint64_t end = n;
    while (end > 0 && (buf[end-1] == '\n' || buf[end-1] == '\r' || buf[end-1] == ' ' || buf[end-1] == '\t')) end--;
    if (end == 0) return 0;
    uint64_t ls = end;
    while (ls > 0 && buf[ls-1] != '\n') ls--;
    return line_ends_with_semi(buf, ls, end);
}

static int cmd_patch(int argc, char **argv) {
    if (argc < 3) { emit_usage(); return 2; }
    const char *file = argv[0];
    const char *sym = argv[1];
    const char *repl_path = argv[2];
    int dry = 0, backup = 0;
    const char *exp_sym = 0, *exp_file = 0, *inv_dir = 0;
    for (int i = 3; i < argc; i++) {
        if (seq(argv[i], "--dry-run")) dry = 1;
        else if (seq(argv[i], "--backup")) backup = 1;
        else if (seq(argv[i], "--expect-sha256") && i + 1 < argc) exp_sym = argv[++i];
        else if (seq(argv[i], "--expect-file-sha256") && i + 1 < argc) exp_file = argv[++i];
        else if (seq(argv[i], "--invalidate-dir") && i + 1 < argc) inv_dir = argv[++i];
        else { e_str("GS_SYMBOL_STORE=FAIL (unknown option)\n"); return 2; }
    }
    if (!valid_sym_name(sym)) { e_str("GS_SYMBOL_STORE=FAIL (invalid symbol name)\n"); return 2; }

    int64_t fn = read_file(file, g_fbuf, FILE_CAP);
    if (fn < 0) { e_str("GS_SYMBOL_STORE=FAIL (file not found)\n"); return 1; }
    char fsha_before[65];
    sha256_hex(g_fbuf, (uint64_t)fn, fsha_before);
    parse_file_syms(g_fbuf, (uint64_t)fn, 0, 0);
    uint32_t idx = 0, cnt = 0;
    if (!find_sym_unique(sym, &idx, &cnt)) { e_str("GS_SYMBOL_STORE=FAIL (symbol not found)\n"); return 1; }
    SymRec *r = &g_syms[idx];

    if (exp_file && !seq(fsha_before, exp_file)) {
        o_reset();
        o_str("GS_PATCH=REJECT reason=file_sha256_mismatch expected="); o_str(exp_file);
        o_str(" actual="); o_str(fsha_before);
        o_str(" file="); o_str(file); o_ch('\n');
        o_flush(2);
        return 3;
    }
    if (exp_sym && !seq(r->sha256, exp_sym)) {
        o_reset();
        o_str("GS_PATCH=REJECT reason=symbol_sha256_mismatch symbol="); o_str(sym);
        o_str(" expected="); o_str(exp_sym);
        o_str(" actual="); o_str(r->sha256);
        o_str(" file="); o_str(file); o_ch('\n');
        o_flush(2);
        return 3;
    }

    int64_t rn;
    if (seq(repl_path, "-")) rn = read_file_fd(0, g_rbuf, sizeof(g_rbuf));
    else rn = read_file(repl_path, g_rbuf, sizeof(g_rbuf));
    if (rn < 0) { e_str("GS_PATCH=FAIL (replacement not found)\n"); return 1; }
    if (!repl_valid(g_rbuf, (uint64_t)rn, sym)) {
        e_str("GS_PATCH=FAIL (invalid replacement)\n");
        return 1;
    }

    if (dry) {
        o_reset();
        o_str("GS_PATCH=DRY_RUN file="); o_str(file);
        o_str(" symbol="); o_str(sym);
        o_str(" lines="); o_u64(r->start_line); o_ch('-'); o_u64(r->end_line);
        o_str(" symbol_sha_before="); o_str(r->sha256);
        o_str(" file_sha_before="); o_str(fsha_before);
        o_ch('\n');
        o_flush(1);
        return 0;
    }

    if (backup) {
        char bak_path[MAX_PATH + 8];
        uint64_t fl = slen(file);
        if (fl + 5 < sizeof(bak_path)) {
            scopy(bak_path, file, sizeof(bak_path));
            bak_path[fl]='.'; bak_path[fl+1]='b'; bak_path[fl+2]='a'; bak_path[fl+3]='k'; bak_path[fl+4]=0;
            int64_t bfd = gs_sys_openat(AT_FDCWD, bak_path, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW | O_CLOEXEC, 0644);
            if (bfd >= 0) {
                int64_t bw = gs_sys_write_all(bfd, g_fbuf, (uint64_t)fn);
                int64_t bs = (bw >= 0) ? gs_sys_fsync(bfd) : -1;
                int64_t bc = gs_sys_close(bfd);
                if (bw < 0 || bs < 0 || bc < 0) {
                    (void)gs_sys_unlink(bak_path);
                    e_str("GS_PATCH=FAIL (backup write/fsync/close error)\n");
                    return 1;
                }
            }
        }
    }

    /* Atomic stage file in same directory + fsync + rename */
    char tmp_path[MAX_PATH + 32];
    scopy(tmp_path, file, MAX_PATH);
    uint64_t tl = slen(tmp_path);
    tmp_path[tl++] = '.'; tmp_path[tl++] = 'g'; tmp_path[tl++] = 's'; tmp_path[tl++] = 'p';
    tmp_path[tl++] = '.';
    uint32_t pid = sys_getpid();
    char pbuf[16]; int pi = 0;
    if (pid == 0) pbuf[pi++] = '0';
    while (pid > 0) { pbuf[pi++] = (char)('0' + (pid % 10)); pid /= 10; }
    while (pi > 0) tmp_path[tl++] = pbuf[--pi];
    tmp_path[tl] = 0;

    (void)gs_sys_unlink(tmp_path);
    int64_t tfd = gs_sys_openat_safe_create(AT_FDCWD, tmp_path, 0644);
    if (tfd < 0) { e_str("GS_PATCH=FAIL (cannot create stage file)\n"); return 1; }
    int64_t w1 = (r->start_off > 0) ? gs_sys_write_all(tfd, g_fbuf, r->start_off) : 0;
    int64_t w2 = gs_sys_write_all(tfd, g_rbuf, (uint64_t)rn);
    int64_t w3 = (r->end_off < (uint64_t)fn) ? gs_sys_write_all(tfd, g_fbuf + r->end_off, (uint64_t)fn - r->end_off) : 0;
    if (w1 < 0 || w2 < 0 || w3 < 0) {
        gs_sys_close(tfd);
        (void)gs_sys_unlink(tmp_path);
        e_str("GS_PATCH=FAIL (stage write error)\n");
        return 1;
    }
    if (gs_sys_fsync(tfd) < 0) {
        gs_sys_close(tfd);
        (void)gs_sys_unlink(tmp_path);
        e_str("GS_PATCH=FAIL (stage fsync error)\n");
        return 1;
    }
    if (gs_sys_close(tfd) < 0) {
        (void)gs_sys_unlink(tmp_path);
        e_str("GS_PATCH=FAIL (stage close error)\n");
        return 1;
    }
    if (gs_sys_rename(tmp_path, file) < 0) {
        (void)gs_sys_unlink(tmp_path);
        e_str("GS_PATCH=FAIL (rename error)\n");
        return 1;
    }

    char ssha_before[65];
    scopy(ssha_before, r->sha256, 65);
    int64_t an = read_file(file, g_fbuf, FILE_CAP);
    char fsha_after[65];
    sha256_hex(g_fbuf, (uint64_t)an, fsha_after);
    parse_file_syms(g_fbuf, (uint64_t)an, 0, 0);
    uint32_t aidx = 0, acnt = 0;
    find_sym_unique(sym, &aidx, &acnt);

    uint32_t inv_cnt = 0;
    if (inv_dir) {
        build_dir_graph(inv_dir);
        uint8_t impacted[MAX_SYMS];
        inv_cnt = compute_invalidation(sym, impacted);
    }

    o_reset();
    o_str("GS_PATCH=PASS file="); o_str(file);
    o_str(" symbol="); o_str(sym);
    if (acnt == 1) {
        o_str(" lines="); o_u64(g_syms[aidx].start_line); o_ch('-'); o_u64(g_syms[aidx].end_line);
        o_str(" symbol_sha_before="); o_str(ssha_before);
        o_str(" symbol_sha_after="); o_str(g_syms[aidx].sha256);
    }
    o_str(" file_sha_before="); o_str(fsha_before);
    o_str(" file_sha_after="); o_str(fsha_after);
    if (inv_dir) {
        o_str(" invalidated_symbols="); o_u64(inv_cnt);
    }
    o_ch('\n');
    o_flush(1);
    return 0;
}

int main_core(int argc, char **argv) {
    const char *kernel_elf = 0;
    int argi = 1;
    if (argi + 1 < argc && seq(argv[argi], "--kernel")) {
        kernel_elf = argv[argi + 1];
        argi += 2;
    }
    if (argi >= argc) { emit_usage(); return 0; }
    const char *sub = argv[argi++];
    if (seq(sub, "index")) return cmd_index(argc - argi, argv + argi);
    if (seq(sub, "query")) return cmd_query(kernel_elf, argc - argi, argv + argi);
    if (seq(sub, "deps")) return cmd_deps(argc - argi, argv + argi);
    if (seq(sub, "graph")) return cmd_graph(argc - argi, argv + argi);
    if (seq(sub, "invalidate")) return cmd_invalidate(argc - argi, argv + argi);
    if (seq(sub, "patch")) return cmd_patch(argc - argi, argv + argi);
    if (seq(sub, "help") || seq(sub, "-h") || seq(sub, "--help")) { emit_usage(); return 0; }
    e_str("GS_SYMBOL_STORE=FAIL (unknown subcommand)\n");
    return 2;
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  movq (%rsp), %rdi\n"
    "  leaq 8(%rsp), %rsi\n"
    "  andq $-16, %rsp\n"
    "  call main_core\n"
    "  movq %rax, %rdi\n"
    "  movl $60, %eax\n"
    "  syscall\n"
);
