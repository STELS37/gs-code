/*
 * gs_std_dedup.c — Standalone Zero-Libc Native P5 Stdlib Semantic Deduplication Checker
 *
 * Replaces per-function shell/sed/tr/grep/sha256 forks in `scripts/gs-std-dedup-check.sh`
 * with a single <1 ms zero-libc x86_64 ELF64 binary using direct Linux syscalls
 * (openat with O_NOFOLLOW, read, write, close, exit_group) and embedded SHA-256.
 *
 * Usage:
 *   gs_std_dedup.elf <file.gs> [file2.gs ...] [--strict] [--index <tsv>] [--json]
 *
 * Build (deterministic, zero-libc):
 *   gcc -ffreestanding -nostdlib -static -fno-stack-protector -fno-pie -no-pie \
 *       -fno-asynchronous-unwind-tables -O2 -Wl,--build-id=none -Wl,-z,noexecstack \
 *       tools/gs-std-dedup/gs_std_dedup.c -o tools/gs-std-dedup/gs_std_dedup.elf
 */

#include <stdint.h>
#include <stddef.h>

#define SYS_read       0
#define SYS_write      1
#define SYS_close      3
#define SYS_exit_group 231
#define SYS_openat     257

#define AT_FDCWD   (-100)
#define O_RDONLY   0
#define O_NOFOLLOW 0x20000

static inline long sc1(long n, long a1) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}

static inline long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}

static inline long sc4(long n, long a1, long a2, long a3, long a4) {
    long r;
    register long r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static void sys_exit(int code) {
    sc1(SYS_exit_group, code);
    for (;;) {}
}

static long sys_open_ro(const char *path) {
    return sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW, 0);
}

static long sys_read(int fd, void *buf, size_t n) {
    return sc3(SYS_read, fd, (long)buf, (long)n);
}

static long sys_write_all(int fd, const char *buf, size_t n) {
    size_t off = 0;
    while (off < n) {
        long w = sc3(SYS_write, fd, (long)(buf + off), (long)(n - off));
        if (w <= 0) return -1;
        off += (size_t)w;
    }
    return (long)off;
}

static void sys_close(int fd) {
    sc1(SYS_close, fd);
}

static size_t c_strlen(const char *s) {
    size_t n = 0;
    while (s[n]) n++;
    return n;
}

static int c_streq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == 0 && *b == 0;
}

static int c_memeq(const char *a, const char *b, size_t n) {
    for (size_t i = 0; i < n; i++) {
        if (a[i] != b[i]) return 0;
    }
    return 1;
}

static void write_str(int fd, const char *s) {
    sys_write_all(fd, s, c_strlen(s));
}

static void write_u64(int fd, uint64_t v) {
    char tmp[32];
    int i = 0;
    if (v == 0) {
        tmp[i++] = '0';
    } else {
        while (v > 0) {
            tmp[i++] = (char)('0' + (v % 10));
            v /= 10;
        }
    }
    char out[32];
    for (int j = 0; j < i; j++) out[j] = tmp[i - 1 - j];
    sys_write_all(fd, out, (size_t)i);
}

static void write_json_escaped(int fd, const char *s, size_t n) {
    sys_write_all(fd, "\"", 1);
    for (size_t i = 0; i < n; i++) {
        char c = s[i];
        if (c == '"' || c == '\\') {
            char esc[2] = {'\\', c};
            sys_write_all(fd, esc, 2);
        } else if ((unsigned char)c >= 0x20) {
            sys_write_all(fd, &c, 1);
        }
    }
    sys_write_all(fd, "\"", 1);
}

/* --- Embedded RFC 6234 SHA-256 --- */
static const uint32_t SHA256_K[64] = {
    0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
    0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
    0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
    0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
    0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
    0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
    0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
    0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffa,0xa4506cebu,0xbef9a3f7u,0xc67178f2u
};

static inline uint32_t rotr32(uint32_t x, uint32_t n) {
    return (x >> n) | (x << (32u - n));
}

typedef struct {
    uint32_t st[8];
    uint64_t total_len;
    uint8_t buf[64];
    size_t buf_len;
} sha256_ctx_t;

static void sha256_compress(sha256_ctx_t *c, const uint8_t blk[64]) {
    uint32_t w[64];
    for (int i = 0; i < 16; i++) {
        w[i] = ((uint32_t)blk[i * 4] << 24) | ((uint32_t)blk[i * 4 + 1] << 16) |
               ((uint32_t)blk[i * 4 + 2] << 8) | ((uint32_t)blk[i * 4 + 3]);
    }
    for (int i = 16; i < 64; i++) {
        uint32_t s0 = rotr32(w[i - 15], 7) ^ rotr32(w[i - 15], 18) ^ (w[i - 15] >> 3);
        uint32_t s1 = rotr32(w[i - 2], 17) ^ rotr32(w[i - 2], 19) ^ (w[i - 2] >> 10);
        w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    uint32_t a = c->st[0], b = c->st[1], cc = c->st[2], d = c->st[3];
    uint32_t e = c->st[4], f = c->st[5], g = c->st[6], h = c->st[7];
    for (int i = 0; i < 64; i++) {
        uint32_t S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
        uint32_t ch = (e & f) ^ ((~e) & g);
        uint32_t t1 = h + S1 + ch + SHA256_K[i] + w[i];
        uint32_t S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
        uint32_t maj = (a & b) ^ (a & cc) ^ (b & cc);
        uint32_t t2 = S0 + maj;
        h = g; g = f; f = e; e = d + t1;
        d = cc; cc = b; b = a; a = t1 + t2;
    }
    c->st[0] += a; c->st[1] += b; c->st[2] += cc; c->st[3] += d;
    c->st[4] += e; c->st[5] += f; c->st[6] += g; c->st[7] += h;
}

static void sha256_init(sha256_ctx_t *c) {
    c->st[0] = 0x6a09e667u; c->st[1] = 0xbb67ae85u; c->st[2] = 0x3c6ef372u; c->st[3] = 0xa54ff53au;
    c->st[4] = 0x510e527fu; c->st[5] = 0x9b05688cu; c->st[6] = 0x1f83d9abu; c->st[7] = 0x5be0cd19u;
    c->total_len = 0;
    c->buf_len = 0;
}

static void sha256_update(sha256_ctx_t *c, const uint8_t *data, size_t len) {
    c->total_len += len;
    size_t i = 0;
    if (c->buf_len > 0) {
        while (i < len && c->buf_len < 64) {
            c->buf[c->buf_len++] = data[i++];
        }
        if (c->buf_len == 64) {
            sha256_compress(c, c->buf);
            c->buf_len = 0;
        }
    }
    while (i + 64 <= len) {
        sha256_compress(c, data + i);
        i += 64;
    }
    while (i < len) {
        c->buf[c->buf_len++] = data[i++];
    }
}

static void sha256_final_hex16(sha256_ctx_t *c, char out16[17]) {
    uint64_t bits = c->total_len * 8u;
    c->buf[c->buf_len++] = 0x80u;
    if (c->buf_len > 56) {
        while (c->buf_len < 64) c->buf[c->buf_len++] = 0;
        sha256_compress(c, c->buf);
        c->buf_len = 0;
    }
    while (c->buf_len < 56) c->buf[c->buf_len++] = 0;
    for (int i = 0; i < 8; i++) {
        c->buf[56 + i] = (uint8_t)(bits >> (56 - i * 8));
    }
    sha256_compress(c, c->buf);

    static const char HEX[] = "0123456789abcdef";
    for (int w = 0; w < 2; w++) {
        uint32_t v = c->st[w];
        for (int b = 0; b < 4; b++) {
            uint8_t byte = (uint8_t)(v >> (24 - b * 8));
            int pos = (w * 4 + b) * 2;
            out16[pos] = HEX[byte >> 4];
            out16[pos + 1] = HEX[byte & 0xFu];
        }
    }
    out16[16] = 0;
}

/* --- Static BSS Buffers (Zero Heap, Zero RWX) --- */
#define MAX_INDEX_BYTES (512 * 1024)
#define MAX_SRC_BYTES   (1024 * 1024)
#define MAX_ENTRIES     4096
#define MAX_SIG_BYTES   (64 * 1024)
#define MAX_FILES       512

typedef struct {
    char sha16[17];
    const char *mod;
    size_t mod_len;
    const char *fn_name;
    size_t fn_len;
    const char *file;
    size_t file_len;
} index_entry_t;

static char g_index_buf[MAX_INDEX_BYTES + 1];
static index_entry_t g_entries[MAX_ENTRIES];
static size_t g_entry_count = 0;

static char g_src_buf[MAX_SRC_BYTES + 1];
static char g_flat_buf[MAX_SRC_BYTES + 1];
static char g_sig_buf[MAX_SIG_BYTES + 1];

/* Storage for --emit-index mode (zero heap) */
typedef struct {
    char sha16[17];
    char first_ref[160];
} emit_seen_t;

static emit_seen_t g_seen[MAX_ENTRIES];
static size_t g_seen_count = 0;

static const char *find_seen_ref(const char sha16[17]) {
    for (size_t i = 0; i < g_seen_count; i++) {
        if (c_memeq(g_seen[i].sha16, sha16, 16)) {
            return g_seen[i].first_ref;
        }
    }
    return NULL;
}

static void record_seen(const char sha16[17], const char *base, size_t blen, const char *fn, size_t fnlen) {
    if (g_seen_count >= MAX_ENTRIES) return;
    emit_seen_t *e = &g_seen[g_seen_count++];
    for (int k = 0; k < 16; k++) e->sha16[k] = sha16[k];
    e->sha16[16] = 0;
    size_t p = 0;
    for (size_t i = 0; i < blen && p + 2 < sizeof(e->first_ref); i++) e->first_ref[p++] = base[i];
    if (p + 1 < sizeof(e->first_ref)) e->first_ref[p++] = ':';
    for (size_t i = 0; i < fnlen && p + 1 < sizeof(e->first_ref); i++) e->first_ref[p++] = fn[i];
    e->first_ref[p] = 0;
}

static const char *path_basename(const char *path) {
    const char *last = path;
    for (const char *p = path; *p; p++) {
        if (*p == '/') last = p + 1;
    }
    return last;
}

static long read_entire_file(const char *path, char *buf, size_t max_bytes);
static size_t flatten_source(const char *src, size_t n, char *out);
static const char *find_substr(const char *s, size_t len, const char *needle, size_t nlen);

static int emit_index_file(const char *path) {
    long sz = read_entire_file(path, g_src_buf, MAX_SRC_BYTES);
    if (sz < 0) return -1;
    size_t flen = flatten_source(g_src_buf, (size_t)sz, g_flat_buf);

    const char *base = path_basename(path);
    size_t blen = c_strlen(base);
    size_t stem_len = blen;
    if (blen > 3 && base[blen - 3] == '.' && base[blen - 2] == 'g' && base[blen - 1] == 's') {
        stem_len = blen - 3;
    }

    size_t pos = 0;
    while (pos < flen) {
        size_t s_start = pos;
        while (pos < flen && g_flat_buf[pos] != ';') pos++;
        size_t s_end = pos;
        if (pos < flen && g_flat_buf[pos] == ';') pos++;

        while (s_start < s_end && g_flat_buf[s_start] == ' ') s_start++;
        while (s_end > s_start && g_flat_buf[s_end - 1] == ' ') s_end--;
        if (s_end <= s_start) continue;

        const char *stmt = g_flat_buf + s_start;
        size_t slen = s_end - s_start;

        const char *fn_pos = find_substr(stmt, slen, "fn ", 3);
        if (!fn_pos) continue;
        const char *rest = fn_pos + 3;
        size_t rlen = (size_t)((stmt + slen) - rest);

        const char *lp = find_substr(rest, rlen, "(", 1);
        if (!lp) continue;
        const char *rp = find_substr(lp + 1, (size_t)((rest + rlen) - (lp + 1)), ")", 1);
        if (!rp) continue;
        const char *arrow = find_substr(rp + 1, (size_t)((rest + rlen) - (rp + 1)), "->", 2);
        if (!arrow) continue;
        const char *eq = find_substr(arrow + 2, (size_t)((rest + rlen) - (arrow + 2)), "=", 1);
        if (!eq) continue;

        char fn_name[256];
        size_t fn_nlen = 0;
        for (const char *p = rest; p < lp && fn_nlen + 1 < sizeof(fn_name); p++) {
            if (*p != ' ') fn_name[fn_nlen++] = *p;
        }
        fn_name[fn_nlen] = 0;

        char ret_buf[64];
        size_t ret_blen = 0;

        size_t sig_len = 0;
        g_sig_buf[sig_len++] = '(';
        for (const char *p = lp + 1; p < rp && sig_len + 4 < MAX_SIG_BYTES; p++) {
            if (*p != ' ') g_sig_buf[sig_len++] = *p;
        }
        g_sig_buf[sig_len++] = ')';
        g_sig_buf[sig_len++] = '-';
        g_sig_buf[sig_len++] = '>';

        for (const char *p = arrow + 2; p < eq && sig_len + 4 < MAX_SIG_BYTES; p++) {
            if (*p != ' ') {
                g_sig_buf[sig_len++] = *p;
                if (ret_blen + 1 < sizeof(ret_buf)) ret_buf[ret_blen++] = *p;
            }
        }
        ret_buf[ret_blen] = 0;
        g_sig_buf[sig_len++] = '=';

        const char *b_start = eq + 1;
        const char *b_end = rest + rlen;
        while (b_start < b_end && *b_start == ' ') b_start++;
        while (b_end > b_start && *(b_end - 1) == ' ') b_end--;
        size_t body_len = (size_t)(b_end - b_start);

        if (fn_nlen == 0 || ret_blen == 0 || body_len == 0) continue;
        if (sig_len + body_len >= MAX_SIG_BYTES) continue;

        for (size_t k = 0; k < body_len; k++) g_sig_buf[sig_len++] = b_start[k];
        g_sig_buf[sig_len] = 0;

        sha256_ctx_t ctx;
        sha256_init(&ctx);
        sha256_update(&ctx, (const uint8_t *)g_sig_buf, sig_len);
        char sha16[17];
        sha256_final_hex16(&ctx, sha16);

        const char *dup_of = find_seen_ref(sha16);
        if (!dup_of) {
            record_seen(sha16, base, blen, fn_name, fn_nlen);
            dup_of = "-";
        }

        sys_write_all(1, sha16, 16);
        write_str(1, "\tstd/");
        sys_write_all(1, base, stem_len);
        write_str(1, "\t");
        sys_write_all(1, fn_name, fn_nlen);
        write_str(1, "\t");
        sys_write_all(1, ret_buf, ret_blen);
        write_str(1, "\t");
        write_str(1, dup_of);
        write_str(1, "\t");
        sys_write_all(1, base, blen);
        write_str(1, "\n");
    }
    return 0;
}

static long read_entire_file(const char *path, char *buf, size_t max_bytes) {
    long fd = sys_open_ro(path);
    if (fd < 0) return -1;
    size_t total = 0;
    for (;;) {
        if (total >= max_bytes) {
            sys_close((int)fd);
            return -2;
        }
        long n = sys_read((int)fd, buf + total, max_bytes - total);
        if (n < 0) {
            sys_close((int)fd);
            return -1;
        }
        if (n == 0) break;
        total += (size_t)n;
    }
    sys_close((int)fd);
    buf[total] = 0;
    return (long)total;
}

static int load_index(const char *path) {
    long sz = read_entire_file(path, g_index_buf, MAX_INDEX_BYTES);
    if (sz < 0) return -1;
    g_entry_count = 0;
    size_t i = 0;
    size_t n = (size_t)sz;
    while (i < n) {
        size_t line_start = i;
        while (i < n && g_index_buf[i] != '\n') i++;
        size_t line_end = i;
        if (i < n && g_index_buf[i] == '\n') i++;
        if (line_end > line_start && g_index_buf[line_end - 1] == '\r') line_end--;
        if (line_end == line_start) continue;
        if (g_index_buf[line_start] == '#') continue;

        /* Columns: sha16 \t mod \t fn_name \t ret \t dup \t file */
        const char *cols[6];
        size_t clens[6];
        int col = 0;
        size_t p = line_start;
        while (col < 6) {
            size_t cstart = p;
            while (p < line_end && g_index_buf[p] != '\t') p++;
            cols[col] = g_index_buf + cstart;
            clens[col] = p - cstart;
            col++;
            if (p < line_end && g_index_buf[p] == '\t') p++;
            else break;
        }
        if (col >= 6 && clens[0] == 16 && g_entry_count < MAX_ENTRIES) {
            index_entry_t *e = &g_entries[g_entry_count++];
            for (int k = 0; k < 16; k++) e->sha16[k] = cols[0][k];
            e->sha16[16] = 0;
            e->mod = cols[1]; e->mod_len = clens[1];
            e->fn_name = cols[2]; e->fn_len = clens[2];
            e->file = cols[5]; e->file_len = clens[5];
        }
    }
    return 0;
}

static const index_entry_t *lookup_sha16(const char sha16[17]) {
    for (size_t i = 0; i < g_entry_count; i++) {
        if (c_memeq(g_entries[i].sha16, sha16, 16)) {
            return &g_entries[i];
        }
    }
    return NULL;
}

static size_t flatten_source(const char *src, size_t n, char *out) {
    /* Strip // line comments, convert \r\n\t to space, collapse multiple spaces */
    size_t w = 0;
    int prev_sp = 0;
    size_t i = 0;
    while (i < n) {
        if (src[i] == '/' && i + 1 < n && src[i + 1] == '/') {
            i += 2;
            while (i < n && src[i] != '\n') i++;
            continue;
        }
        char c = src[i++];
        if (c == '\r' || c == '\n' || c == '\t' || c == ' ') {
            if (!prev_sp) {
                out[w++] = ' ';
                prev_sp = 1;
            }
        } else {
            out[w++] = c;
            prev_sp = 0;
        }
    }
    out[w] = 0;
    return w;
}

static const char *find_substr(const char *s, size_t len, const char *needle, size_t nlen) {
    if (nlen == 0 || len < nlen) return NULL;
    for (size_t i = 0; i + nlen <= len; i++) {
        if (c_memeq(s + i, needle, nlen)) return s + i;
    }
    return NULL;
}

static int process_file(const char *path, int json_mode, uint64_t *checked_total, uint64_t *hints_total) {
    long sz = read_entire_file(path, g_src_buf, MAX_SRC_BYTES);
    if (sz < 0) return -1;
    size_t flen = flatten_source(g_src_buf, (size_t)sz, g_flat_buf);

    size_t pos = 0;
    while (pos < flen) {
        size_t s_start = pos;
        while (pos < flen && g_flat_buf[pos] != ';') pos++;
        size_t s_end = pos;
        if (pos < flen && g_flat_buf[pos] == ';') pos++;

        /* Trim leading/trailing spaces */
        while (s_start < s_end && g_flat_buf[s_start] == ' ') s_start++;
        while (s_end > s_start && g_flat_buf[s_end - 1] == ' ') s_end--;
        if (s_end <= s_start) continue;

        const char *stmt = g_flat_buf + s_start;
        size_t slen = s_end - s_start;

        /* Find `fn ` */
        const char *fn_pos = find_substr(stmt, slen, "fn ", 3);
        if (!fn_pos) continue;
        const char *rest = fn_pos + 3;
        size_t rlen = (size_t)((stmt + slen) - rest);

        /* Find `(`, `)`, `->`, `=` */
        const char *lp = find_substr(rest, rlen, "(", 1);
        if (!lp) continue;
        const char *rp = find_substr(lp + 1, (size_t)((rest + rlen) - (lp + 1)), ")", 1);
        if (!rp) continue;
        const char *arrow = find_substr(rp + 1, (size_t)((rest + rlen) - (rp + 1)), "->", 2);
        if (!arrow) continue;
        const char *eq = find_substr(arrow + 2, (size_t)((rest + rlen) - (arrow + 2)), "=", 1);
        if (!eq) continue;

        /* Extract fn_name (strip spaces) */
        char fn_name[256];
        size_t fn_nlen = 0;
        for (const char *p = rest; p < lp && fn_nlen + 1 < sizeof(fn_name); p++) {
            if (*p != ' ') fn_name[fn_nlen++] = *p;
        }
        fn_name[fn_nlen] = 0;

        /* Build normalized signature: (<norm_params>)->ret=<norm_body> */
        size_t sig_len = 0;
        g_sig_buf[sig_len++] = '(';
        for (const char *p = lp + 1; p < rp && sig_len + 4 < MAX_SIG_BYTES; p++) {
            if (*p != ' ') g_sig_buf[sig_len++] = *p;
        }
        g_sig_buf[sig_len++] = ')';
        g_sig_buf[sig_len++] = '-';
        g_sig_buf[sig_len++] = '>';

        size_t ret_start = sig_len;
        for (const char *p = arrow + 2; p < eq && sig_len + 4 < MAX_SIG_BYTES; p++) {
            if (*p != ' ') g_sig_buf[sig_len++] = *p;
        }
        size_t ret_len = sig_len - ret_start;
        g_sig_buf[sig_len++] = '=';

        /* Body: trim leading/trailing spaces (already collapsed) */
        const char *b_start = eq + 1;
        const char *b_end = rest + rlen;
        while (b_start < b_end && *b_start == ' ') b_start++;
        while (b_end > b_start && *(b_end - 1) == ' ') b_end--;
        size_t body_len = (size_t)(b_end - b_start);

        if (fn_nlen == 0 || ret_len == 0 || body_len == 0) continue;
        if (sig_len + body_len >= MAX_SIG_BYTES) continue;

        for (size_t k = 0; k < body_len; k++) {
            g_sig_buf[sig_len++] = b_start[k];
        }
        g_sig_buf[sig_len] = 0;

        (*checked_total)++;

        sha256_ctx_t ctx;
        sha256_init(&ctx);
        sha256_update(&ctx, (const uint8_t *)g_sig_buf, sig_len);
        char sha16[17];
        sha256_final_hex16(&ctx, sha16);

        const index_entry_t *hit = lookup_sha16(sha16);
        if (hit) {
            if (json_mode) {
                if (*hints_total > 0) write_str(1, ",");
                write_str(1, "{\"fn\":");
                write_json_escaped(1, fn_name, fn_nlen);
                write_str(1, ",\"canonical_sha16\":\"");
                sys_write_all(1, sha16, 16);
                write_str(1, "\",\"reuse_module\":");
                write_json_escaped(1, hit->mod, hit->mod_len);
                write_str(1, ",\"reuse_fn\":");
                write_json_escaped(1, hit->fn_name, hit->fn_len);
                write_str(1, ",\"file\":");
                write_json_escaped(1, hit->file, hit->file_len);
                write_str(1, "}");
            } else {
                write_str(1, "STD_DEDUP_HINT fn=");
                sys_write_all(1, fn_name, fn_nlen);
                write_str(1, " canonical_sha16=");
                sys_write_all(1, sha16, 16);
                write_str(1, " reuse=");
                sys_write_all(1, hit->mod, hit->mod_len);
                write_str(1, ":");
                sys_write_all(1, hit->fn_name, hit->fn_len);
                write_str(1, " file=");
                sys_write_all(1, hit->file, hit->file_len);
                write_str(1, "\n");
            }
            (*hints_total)++;
        }
    }
    return 0;
}

#include "gs_alpha_dedup.h"
static int main_c(int argc, char **argv) {
    const char *index_path = "evolution/std-semantic-index.tsv";
    const char *files[MAX_FILES];
    int nfiles = 0;
    int strict = 0;
    int json_mode = 0;
    int emit_index = 0;

    int alpha_dups = 0;

    int skip_const = 0;
    int quiet = 0;
    int has_max_dups = 0;
    uint64_t max_dups = 0;

    for (int i = 1; i < argc; i++) {
        const char *a = argv[i];
        if (c_streq(a, "--strict")) {
            strict = 1;
        } else if (c_streq(a, "--json")) {
            json_mode = 1;
        } else if (c_streq(a, "--emit-index")) {
            emit_index = 1;

        } else if (c_streq(a, "--alpha-dups")) {
            alpha_dups = 1;

        } else if (c_streq(a, "--skip-const")) {
            skip_const = 1;
        } else if (c_streq(a, "--quiet")) {
            quiet = 1;
        } else if (c_streq(a, "--max-dups")) {
            if (i + 1 >= argc || parse_u64_arg(argv[++i], &max_dups) != 0) {
                write_str(2, "GS_STD_DEDUP_CHECK=FAIL bad_max_dups_arg\n");
                return 2;
            }
            has_max_dups = 1;
        } else if (c_streq(a, "--index")) {
            if (i + 1 >= argc) {
                write_str(2, "GS_STD_DEDUP_CHECK=FAIL missing_index_arg\n");
                return 2;
            }
            index_path = argv[++i];
        } else if (c_streq(a, "-h") || c_streq(a, "--help")) {
            write_str(1, "Usage: gs_std_dedup.elf <file.gs> [file2.gs ...] [--strict] [--index <tsv>] [--json] [--emit-index]\n");
            return 0;
        } else if (a[0] == '-') {
            write_str(2, "GS_STD_DEDUP_CHECK=FAIL unknown_flag=");
            write_str(2, a);
            write_str(2, "\n");
            return 2;
        } else {
            if (nfiles < MAX_FILES) files[nfiles++] = a;
        }
    }

    if (nfiles == 0) {
        write_str(2, "GS_STD_DEDUP_CHECK=FAIL missing_target\n");
        return 2;
    }

    if (alpha_dups) {
        return run_alpha_dups_mode(files, nfiles, quiet, skip_const, strict, has_max_dups, max_dups);
    }
    if (emit_index) {
        write_str(1, "# canonical_sha256_16\tmodule\tfunction\treturn_type\tdup_of\tfile\n");
        for (int i = 0; i < nfiles; i++) {
            if (emit_index_file(files[i]) != 0) {
                write_str(2, "GS_STD_DEDUP_CHECK=FAIL missing_target=");
                write_str(2, files[i]);
                write_str(2, "\n");
                return 2;
            }
        }
        return 0;
    }

    if (load_index(index_path) != 0) {
        write_str(2, "GS_STD_DEDUP_CHECK=FAIL missing_index=");
        write_str(2, index_path);
        write_str(2, "\n");
        return 2;
    }

    uint64_t checked = 0;
    uint64_t hints = 0;

    if (json_mode) {
        write_str(1, "{\"hints\":[");
    }

    for (int i = 0; i < nfiles; i++) {
        if (process_file(files[i], json_mode, &checked, &hints) != 0) {
            if (json_mode) write_str(1, "]}\n");
            write_str(2, "GS_STD_DEDUP_CHECK=FAIL missing_target=");
            write_str(2, files[i]);
            write_str(2, "\n");
            return 2;
        }
    }

    int failed = (strict && hints > 0) ? 1 : 0;

    if (json_mode) {
        write_str(1, "],\"status\":\"");
        write_str(1, failed ? "FAIL" : "PASS");
        write_str(1, "\",\"checked\":");
        write_u64(1, checked);
        write_str(1, ",\"hint_count\":");
        write_u64(1, hints);
        write_str(1, ",\"index_entries\":");
        write_u64(1, g_entry_count);
        write_str(1, ",\"zero_libc\":1}\n");
        return failed ? 1 : 0;
    }

    if (failed) {
        write_str(2, "GS_STD_DEDUP_CHECK=FAIL reason=duplicate_std_found checked=");
        write_u64(2, checked);
        write_str(2, " hints=");
        write_u64(2, hints);
        write_str(2, " index_entries=");
        write_u64(2, g_entry_count);
        write_str(2, " zero_libc=1\n");
        return 1;
    }

    write_str(1, "GS_STD_DEDUP_CHECK=PASS checked=");
    write_u64(1, checked);
    write_str(1, " hints=");
    write_u64(1, hints);
    write_str(1, " index_entries=");
    write_u64(1, g_entry_count);
    write_str(1, " zero_libc=1\n");
    return 0;
}

__attribute__((used))
static void start_c(long *sp) {
    int argc = (int)sp[0];
    char **argv = (char **)(sp + 1);
    sys_exit(main_c(argc, argv));
}

__attribute__((naked))
void _start(void) {
    __asm__ volatile(
        "mov %rsp, %rdi\n"
        "and $-16, %rsp\n"
        "call start_c\n"
    );
}
