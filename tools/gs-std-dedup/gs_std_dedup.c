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

/* --- Embedded RFC 6234 SHA-256 via gs_gate_common.h --- */
#include "../../selfhost-pure-gs/gates/gs_gate_common.h"

typedef gs_sha256_ctx sha256_ctx_t;

static inline void sha256_init(sha256_ctx_t *c) { gs_sha256_init(c); }
static inline void sha256_update(sha256_ctx_t *c, const uint8_t *data, size_t len) {
    gs_sha256_update(c, data, len);
}
static void sha256_final_hex16(sha256_ctx_t *c, char out16[17]) {
    uint8_t digest[32];
    char hex65[65];
    gs_sha256_final(c, digest);
    gs_bytes_to_hex32(digest, hex65);
    for (int i = 0; i < 16; i++) out16[i] = hex65[i];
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

/* --- Autofix mode: replace duplicate functions with import + forwarder --- */
#define MAX_AUTOFIX_IMPORTS 64
#define MAX_AUTOFIX_OUT     (MAX_SRC_BYTES + 8192)
#define MAX_AUTOFIX_FIXES   128

static char g_autofix_out[MAX_AUTOFIX_OUT];

static int is_ident_char_af(char c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_';
}

static int extract_param_names(const char *params, size_t plen, char *out, size_t out_cap, size_t *out_len) {
    size_t i = 0, w = 0;
    int first = 1;
    while (i < plen) {
        while (i < plen && (params[i] == ' ' || params[i] == '\t' || params[i] == '\n' || params[i] == '\r' || params[i] == ','))
            i++;
        if (i >= plen) break;
        size_t ns = i;
        while (i < plen && is_ident_char_af(params[i])) i++;
        size_t nl = i - ns;
        if (nl == 0) return -1;
        if (!first) {
            if (w + 2 >= out_cap) return -1;
            out[w++] = ',';
            out[w++] = ' ';
        }
        if (w + nl >= out_cap) return -1;
        for (size_t k = 0; k < nl; k++) out[w++] = params[ns + k];
        first = 0;
        while (i < plen && params[i] != ',') i++;
    }
    out[w] = 0;
    *out_len = w;
    return 0;
}

static int has_import_line(const char *buf, size_t n, const char *mod, size_t mlen) {
    size_t i = 0;
    while (i < n) {
        while (i < n && (buf[i] == ' ' || buf[i] == '\t')) i++;
        if (i + 7 + mlen <= n && c_memeq(buf + i, "import ", 7)) {
            size_t p = i + 7;
            while (p < n && (buf[p] == ' ' || buf[p] == '\t')) p++;
            if (p + mlen <= n && c_memeq(buf + p, mod, mlen)) {
                size_t q = p + mlen;
                while (q < n && (buf[q] == ' ' || buf[q] == '\t')) q++;
                if (q < n && buf[q] == ';') return 1;
            }
        }
        while (i < n && buf[i] != '\n') i++;
        if (i < n) i++;
    }
    return 0;
}

static int path_matches_entry(const char *path, const char *efile, size_t eflen) {
    size_t plen = c_strlen(path);
    if (plen == eflen && c_memeq(path, efile, eflen)) return 1;
    if (plen > eflen && path[plen - eflen - 1] == '/' && c_memeq(path + plen - eflen, efile, eflen)) return 1;
    return 0;
}

static int write_file_atomic_af(const char *path, const char *data, size_t len) {
    size_t plen = c_strlen(path);
    if (plen + 16 >= 1024) return -1;
    char tmp[1024];
    for (size_t i = 0; i < plen; i++) tmp[i] = path[i];
    const char *suf = ".gs_autofix";
    for (size_t i = 0; suf[i]; i++) tmp[plen + i] = suf[i];
    tmp[plen + 11] = 0;
    sc1(87 /* 87 */, (long)tmp);
    long fd = sc4(SYS_openat, AT_FDCWD, (long)tmp, 0x241 | 0x20000 | 0x80000, 0644);
    if (fd < 0) return -1;
    if (sys_write_all((int)fd, data, len) < 0) {
        sys_close((int)fd);
        sc1(87, (long)tmp);
        return -1;
    }
    sc1(74 /* SYS_fsync */, fd);
    sys_close((int)fd);
    if (sc3(82 /* SYS_rename */, (long)tmp, (long)path, 0) < 0) {
        sc1(87, (long)tmp);
        return -1;
    }
    return 0;
}

typedef struct {
    size_t start;
    size_t end;
    const index_entry_t *hit;
    char fn_name[128];
    size_t fn_len;
    char fwd_stmt[2048];
    size_t fwd_len;
} autofix_edit_t;

static autofix_edit_t g_af_edits[MAX_AUTOFIX_FIXES];

static int autofix_file(const char *path, int dry_run, int skip_const, uint64_t *checked_out, uint64_t *fixed_out, uint64_t *imports_out, uint64_t *const_skipped_out) {
    long sz = read_entire_file(path, g_src_buf, MAX_SRC_BYTES);
    if (sz < 0) return -1;
    size_t n = (size_t)sz;
    size_t nedits = 0;
    const char *add_mods[MAX_AUTOFIX_IMPORTS];
    size_t add_mlens[MAX_AUTOFIX_IMPORTS];
    size_t n_add = 0;

    size_t i = 0;
    while (i < n) {
        /* skip comments and whitespace */
        if (g_src_buf[i] == '/' && i + 1 < n && g_src_buf[i + 1] == '/') {
            while (i < n && g_src_buf[i] != '\n') i++;
            continue;
        }
        if (g_src_buf[i] == ' ' || g_src_buf[i] == '\t' || g_src_buf[i] == '\r' || g_src_buf[i] == '\n') {
            i++;
            continue;
        }
        /* Match top-level `fn <name>(<params>) -> <ret> = <body>;` */
        if (i + 3 <= n && c_memeq(g_src_buf + i, "fn ", 3) &&
            (i == 0 || g_src_buf[i - 1] == '\n' || g_src_buf[i - 1] == '\r' || g_src_buf[i - 1] == ';')) {
            size_t fn_start = i;
            size_t stmt_end = i;
            while (stmt_end < n && g_src_buf[stmt_end] != ';') {
                if (g_src_buf[stmt_end] == '/' && stmt_end + 1 < n && g_src_buf[stmt_end + 1] == '/') {
                    while (stmt_end < n && g_src_buf[stmt_end] != '\n') stmt_end++;
                } else {
                    stmt_end++;
                }
            }
            if (stmt_end >= n) break;
            size_t raw_len = (stmt_end + 1) - fn_start;
            size_t flen = flatten_source(g_src_buf + fn_start, raw_len, g_flat_buf);
            /* strip trailing ';' */
            while (flen > 0 && (g_flat_buf[flen - 1] == ' ' || g_flat_buf[flen - 1] == ';')) flen--;
            i = stmt_end + 1;

            if (flen < 6 || !c_memeq(g_flat_buf, "fn ", 3)) continue;
            const char *lp = NULL, *rp = NULL, *arrow = NULL, *eq = NULL;
            for (size_t k = 3; k < flen; k++) {
                if (!lp && g_flat_buf[k] == '(') lp = g_flat_buf + k;
                else if (lp && !rp && g_flat_buf[k] == ')') rp = g_flat_buf + k;
                else if (rp && !arrow && k + 1 < flen && g_flat_buf[k] == '-' && g_flat_buf[k + 1] == '>') {
                    arrow = g_flat_buf + k;
                } else if (arrow && !eq && g_flat_buf[k] == '=' &&
                           !(k + 1 < flen && g_flat_buf[k + 1] == '=') &&
                           !(k > 0 && (g_flat_buf[k - 1] == '=' || g_flat_buf[k - 1] == '!' || g_flat_buf[k - 1] == '<' || g_flat_buf[k - 1] == '>'))) {
                    eq = g_flat_buf + k;
                    break;
                }
            }
            if (!lp || !rp || !arrow || !eq) continue;
            const char *fn_n = g_flat_buf + 3;
            while (fn_n < lp && *fn_n == ' ') fn_n++;
            const char *fn_ne = lp;
            while (fn_ne > fn_n && *(fn_ne - 1) == ' ') fn_ne--;
            size_t fn_nl = (size_t)(fn_ne - fn_n);
            const char *p_start = lp + 1;
            size_t p_len = (size_t)(rp - p_start);
            const char *r_start = arrow + 2;
            const char *r_end = eq;
            while (r_start < r_end && *r_start == ' ') r_start++;
            while (r_end > r_start && *(r_end - 1) == ' ') r_end--;
            const char *b_start = eq + 1;
            const char *b_end = g_flat_buf + flen;
            while (b_start < b_end && *b_start == ' ') b_start++;
            while (b_end > b_start && *(b_end - 1) == ' ') b_end--;
            if (fn_nl == 0 || r_start >= r_end || b_start >= b_end) continue;

            if (skip_const && is_const_literal_fn(lp, rp, b_start, b_end)) {
                (*const_skipped_out)++;
                continue;
            }
            (*checked_out)++;

            /* Build canonical signature `(<norm_params>)-><ret>=<body>` */
            size_t sw = 0;
            g_sig_buf[sw++] = '(';
            for (size_t k = 0; k < p_len && sw < MAX_SIG_BYTES - 16; k++) {
                if (p_start[k] != ' ') g_sig_buf[sw++] = p_start[k];
            }
            g_sig_buf[sw++] = ')';
            g_sig_buf[sw++] = '-';
            g_sig_buf[sw++] = '>';
            for (const char *q = r_start; q < r_end && sw < MAX_SIG_BYTES - 16; q++) {
                if (*q != ' ') g_sig_buf[sw++] = *q;
            }
            g_sig_buf[sw++] = '=';
            for (const char *q = b_start; q < b_end && sw < MAX_SIG_BYTES - 1; q++) {
                g_sig_buf[sw++] = *q;
            }
            sha256_ctx_t sctx;
            char sha16[17];
            sha256_init(&sctx);
            sha256_update(&sctx, (const uint8_t *)g_sig_buf, sw);
            sha256_final_hex16(&sctx, sha16);

            const index_entry_t *hit = lookup_sha16(sha16);
            if (!hit) continue;
            if (path_matches_entry(path, hit->file, hit->file_len)) continue;
            if (nedits >= MAX_AUTOFIX_FIXES) continue;

            autofix_edit_t *ed = &g_af_edits[nedits];
            ed->start = fn_start;
            ed->end = stmt_end + 1;
            ed->hit = hit;
            if (fn_nl >= sizeof(ed->fn_name)) fn_nl = sizeof(ed->fn_name) - 1;
            for (size_t k = 0; k < fn_nl; k++) ed->fn_name[k] = fn_n[k];
            ed->fn_name[fn_nl] = 0;
            ed->fn_len = fn_nl;

            char pnames[512];
            size_t pnames_len = 0;
            if (extract_param_names(p_start, p_len, pnames, sizeof(pnames), &pnames_len) != 0) {
                continue;
            }
            /* If same name as canonical std_fn, drop duplicate declaration; else forward to std_fn */
            if (fn_nl == hit->fn_len && c_memeq(fn_n, hit->fn_name, fn_nl)) {
                ed->fwd_len = 0;
                ed->fwd_stmt[0] = 0;
            } else {
                size_t fw = 0;
                const char *hdr = "fn ";
                for (size_t k = 0; hdr[k]; k++) ed->fwd_stmt[fw++] = hdr[k];
                for (size_t k = 0; k < fn_nl && fw < sizeof(ed->fwd_stmt) - 64; k++) ed->fwd_stmt[fw++] = fn_n[k];
                ed->fwd_stmt[fw++] = '(';
                for (size_t k = 0; k < p_len && fw < sizeof(ed->fwd_stmt) - 64; k++) ed->fwd_stmt[fw++] = p_start[k];
                const char *mid = ") -> ";
                for (size_t k = 0; mid[k] && fw < sizeof(ed->fwd_stmt) - 64; k++) ed->fwd_stmt[fw++] = mid[k];
                for (const char *q = r_start; q < r_end && fw < sizeof(ed->fwd_stmt) - 64; q++) ed->fwd_stmt[fw++] = *q;
                const char *eqs = " = ";
                for (size_t k = 0; eqs[k] && fw < sizeof(ed->fwd_stmt) - 64; k++) ed->fwd_stmt[fw++] = eqs[k];
                for (size_t k = 0; k < hit->fn_len && fw < sizeof(ed->fwd_stmt) - 64; k++) ed->fwd_stmt[fw++] = hit->fn_name[k];
                ed->fwd_stmt[fw++] = '(';
                for (size_t k = 0; k < pnames_len && fw < sizeof(ed->fwd_stmt) - 8; k++) ed->fwd_stmt[fw++] = pnames[k];
                ed->fwd_stmt[fw++] = ')';
                ed->fwd_stmt[fw++] = ';';
                ed->fwd_stmt[fw] = 0;
                ed->fwd_len = fw;
            }

            /* Record import if missing */
            if (!has_import_line(g_src_buf, n, hit->mod, hit->mod_len)) {
                int already = 0;
                for (size_t m = 0; m < n_add; m++) {
                    if (add_mlens[m] == hit->mod_len && c_memeq(add_mods[m], hit->mod, hit->mod_len)) {
                        already = 1;
                        break;
                    }
                }
                if (!already && n_add < MAX_AUTOFIX_IMPORTS) {
                    add_mods[n_add] = hit->mod;
                    add_mlens[n_add] = hit->mod_len;
                    n_add++;
                }
            }

            write_str(1, dry_run ? "AUTOFIX_PLAN fn=" : "AUTOFIX_APPLIED fn=");
            sys_write_all(1, ed->fn_name, ed->fn_len);
            write_str(1, " canonical_sha16=");
            sys_write_all(1, sha16, 16);
            write_str(1, " import=");
            sys_write_all(1, hit->mod, hit->mod_len);
            write_str(1, " reuse=");
            sys_write_all(1, hit->fn_name, hit->fn_len);
            write_str(1, " file=");
            write_str(1, path);
            write_str(1, "\n");
            nedits++;
            continue;
        }
        while (i < n && g_src_buf[i] != '\n') i++;
        if (i < n) i++;
    }

    if (nedits == 0) return 0;
    *fixed_out += nedits;
    *imports_out += n_add;
    if (dry_run) return 0;

    /* Assemble rewritten file */
    size_t ow = 0;
    for (size_t m = 0; m < n_add; m++) {
        if (ow + 10 + add_mlens[m] >= MAX_AUTOFIX_OUT) return -1;
        const char *imp = "import ";
        for (size_t k = 0; imp[k]; k++) g_autofix_out[ow++] = imp[k];
        for (size_t k = 0; k < add_mlens[m]; k++) g_autofix_out[ow++] = add_mods[m][k];
        g_autofix_out[ow++] = ';';
        g_autofix_out[ow++] = '\n';
    }
    size_t cur = 0;
    for (size_t e = 0; e < nedits; e++) {
        size_t chunk = g_af_edits[e].start - cur;
        if (ow + chunk + g_af_edits[e].fwd_len >= MAX_AUTOFIX_OUT) return -1;
        for (size_t k = 0; k < chunk; k++) g_autofix_out[ow++] = g_src_buf[cur + k];
        if (g_af_edits[e].fwd_len > 0) {
            for (size_t k = 0; k < g_af_edits[e].fwd_len; k++) g_autofix_out[ow++] = g_af_edits[e].fwd_stmt[k];
        }
        cur = g_af_edits[e].end;
    }
    if (cur < n) {
        size_t rem = n - cur;
        if (ow + rem >= MAX_AUTOFIX_OUT) return -1;
        for (size_t k = 0; k < rem; k++) g_autofix_out[ow++] = g_src_buf[cur + k];
    }
    return write_file_atomic_af(path, g_autofix_out, ow);
}

static int main_c(int argc, char **argv) {
    const char *index_path = "evolution/std-semantic-index.tsv";
    const char *files[MAX_FILES];
    int nfiles = 0;
    int strict = 0;
    int json_mode = 0;
    int emit_index = 0;
    int autofix = 0;
    int dry_run = 0;

    int alpha_dups = 0;

    int skip_const = 0;
    int skip_trivial = 0;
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
        } else if (c_streq(a, "--autofix")) {
            autofix = 1;
        } else if (c_streq(a, "--dry-run")) {
            dry_run = 1;

        } else if (c_streq(a, "--alpha-dups")) {
            alpha_dups = 1;

        } else if (c_streq(a, "--skip-const")) {
            skip_const = 1;
        } else if (c_streq(a, "--skip-trivial")) {
            skip_trivial = 1;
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
            write_str(1, "Usage: gs_std_dedup.elf <file.gs> [file2.gs ...] [--strict] [--index <tsv>] [--json] [--emit-index] [--autofix [--dry-run] [--skip-const]] [--alpha-dups [--skip-const] [--skip-trivial] [--quiet] [--max-dups N]]\n");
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
        return run_alpha_dups_mode(files, nfiles, quiet, skip_const, skip_trivial, strict, has_max_dups, max_dups);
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

    if (autofix) {
        if (load_index(index_path) != 0) {
            write_str(2, "GS_STD_DEDUP_AUTOFIX=FAIL missing_index=");
            write_str(2, index_path);
            write_str(2, "\n");
            return 2;
        }
        uint64_t af_checked = 0, af_fixed = 0, af_imports = 0, af_const_skipped = 0;
        for (int i = 0; i < nfiles; i++) {
            if (autofix_file(files[i], dry_run, skip_const, &af_checked, &af_fixed, &af_imports, &af_const_skipped) != 0) {
                write_str(2, "GS_STD_DEDUP_AUTOFIX=FAIL target=");
                write_str(2, files[i]);
                write_str(2, "\n");
                return 2;
            }
        }
        write_str(1, "GS_STD_DEDUP_AUTOFIX=PASS files=");
        write_u64(1, (uint64_t)nfiles);
        write_str(1, " checked=");
        write_u64(1, af_checked);
        write_str(1, " fixed=");
        write_u64(1, af_fixed);
        write_str(1, " imports_added=");
        write_u64(1, af_imports);
        write_str(1, " dry_run=");
        write_u64(1, (uint64_t)dry_run);
        if (skip_const) {
            write_str(1, " const_skipped=");
            write_u64(1, af_const_skipped);
        }
        write_str(1, " zero_libc=1\n");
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
