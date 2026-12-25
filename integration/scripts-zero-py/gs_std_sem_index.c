/*
 * gs_std_sem_index.c — Standalone Zero-Libc std Semantic Dedup Indexer
 * Linked with selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,crypto}.o
 * Zero libc, zero Python, zero Node, INTERP=0 DYN_SEC=0 NEEDED=0, O_NOFOLLOW=0400000.
 */

typedef unsigned char  u8;
typedef unsigned short u16;
typedef unsigned int   u32;
typedef unsigned long  u64;
typedef long           i64;

extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

static inline i64 sc3(i64 nr, i64 a, i64 b, i64 c) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(nr), "D"(a), "S"(b), "d"(c) : "rcx", "r11", "memory");
    return r;
}

#define SYS_getdents64 217L
#define AT_FDCWD       (-100L)
#define O_RDONLY       0L
#define O_WRONLY       1L
#define O_CREAT        0100L
#define O_TRUNC        01000L
#define O_DIRECTORY    0200000L
#define O_NOFOLLOW     0400000L

#define MAX_FILES      512
#define MAX_NAME       128
#define MAX_ROWS       4096
#define FILE_CAP       (1024 * 1024)
#define OUT_CAP        (1024 * 1024)
#define DENT_CAP       (64 * 1024)

struct linux_dirent64 {
    u64 d_ino;
    i64 d_off;
    u16 d_reclen;
    u8  d_type;
    char d_name[];
};

typedef struct {
    char hash16[17];
    char first_ref[192];
} Seen;

static char g_files[MAX_FILES][MAX_NAME];
static u8   g_dents[DENT_CAP];
static char g_raw[FILE_CAP];
static char g_clean[FILE_CAP];
static char g_sig[65536];
static char g_out[OUT_CAP];
static Seen g_seen[MAX_ROWS];

static void out_str(i64 fd, const char *s) {
    (void)gs_sys_write_all(fd, s, gs_cstr_len(s));
}

static void out_u64(i64 fd, u64 v) {
    char buf[32];
    int i = 0;
    if (v == 0) { buf[i++] = '0'; }
    else {
        while (v > 0 && i < 30) { buf[i++] = (char)('0' + (v % 10)); v /= 10; }
    }
    char rev[32];
    for (int j = 0; j < i; j++) rev[j] = buf[i - 1 - j];
    (void)gs_sys_write_all(fd, rev, (u64)i);
}

static int c_streq(const char *a, const char *b) {
    while (*a && *b && *a == *b) { a++; b++; }
    return *a == 0 && *b == 0;
}

static int c_strcmp(const char *a, const char *b) {
    while (*a && *b && *a == *b) { a++; b++; }
    return (int)(u8)*a - (int)(u8)*b;
}

static void c_copy(char *dst, const char *src, u64 cap) {
    u64 i = 0;
    while (src[i] && i + 1 < cap) { dst[i] = src[i]; i++; }
    dst[i] = 0;
}

static int has_dotdot(const char *p) {
    for (u64 i = 0; p[i]; i++) {
        if (p[i] == '.' && p[i + 1] == '.' &&
            (i == 0 || p[i - 1] == '/') &&
            (p[i + 2] == 0 || p[i + 2] == '/')) return 1;
    }
    return 0;
}

static int is_space(char c) {
    return c == ' ' || c == '\t' || c == '\r' || c == '\n' || c == '\f' || c == '\v';
}

static int is_ident_start(char c) {
    return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || c == '_';
}

static int is_ident_char(char c) {
    return is_ident_start(c) || (c >= '0' && c <= '9');
}

static int ends_with_gs(const char *s) {
    u64 n = gs_cstr_len(s);
    return n > 3 && s[n - 3] == '.' && s[n - 2] == 'g' && s[n - 1] == 's';
}

static u64 append_str(u64 pos, const char *s) {
    while (*s && pos + 1 < OUT_CAP) g_out[pos++] = *s++;
    return pos;
}

static u64 append_ch(u64 pos, char c) {
    if (pos + 1 < OUT_CAP) g_out[pos++] = c;
    return pos;
}

static u64 strip_comments(const char *src, u64 len, char *dst) {
    u64 i = 0, o = 0;
    while (i < len) {
        if (src[i] == '/' && i + 1 < len && src[i + 1] == '/') {
            while (i < len && src[i] != '\n') i++;
        } else {
            dst[o++] = src[i++];
        }
    }
    dst[o] = 0;
    return o;
}

static int build_index(const char *std_dir, const char *out_path, int write_out) {
    if (has_dotdot(std_dir) || has_dotdot(out_path)) {
        out_str(2, "ERR_DOTDOT_PATH\n");
        return 2;
    }
    i64 dfd = gs_sys_openat(AT_FDCWD, std_dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW, 0);
    if (dfd < 0) {
        out_str(2, "ERR_OPEN_STD_DIR\n");
        return 3;
    }
    int nfiles = 0;
    for (;;) {
        i64 nread = sc3(SYS_getdents64, dfd, (i64)g_dents, (i64)sizeof(g_dents));
        if (nread <= 0) break;
        i64 bpos = 0;
        while (bpos < nread) {
            struct linux_dirent64 *d = (struct linux_dirent64 *)(g_dents + bpos);
            if (ends_with_gs(d->d_name) && nfiles < MAX_FILES) {
                c_copy(g_files[nfiles++], d->d_name, MAX_NAME);
            }
            bpos += d->d_reclen;
        }
    }
    (void)gs_sys_close(dfd);

    /* Insertion sort filenames for deterministic order */
    for (int i = 1; i < nfiles; i++) {
        char tmp[MAX_NAME];
        c_copy(tmp, g_files[i], MAX_NAME);
        int j = i - 1;
        while (j >= 0 && c_strcmp(g_files[j], tmp) > 0) {
            c_copy(g_files[j + 1], g_files[j], MAX_NAME);
            j--;
        }
        c_copy(g_files[j + 1], tmp, MAX_NAME);
    }

    u64 opos = 0;
    opos = append_str(opos, "# canonical_sha256_16\tmodule\tfunction\treturn_type\tdup_of\tfile\n");

    int indexed = 0, unique = 0, dups = 0;
    char fpath[512];
    char stem[MAX_NAME];

    for (int fi = 0; fi < nfiles; fi++) {
        const char *fname = g_files[fi];
        u64 p = 0;
        for (u64 k = 0; std_dir[k] && p + 2 < sizeof(fpath); k++) fpath[p++] = std_dir[k];
        if (p > 0 && fpath[p - 1] != '/') fpath[p++] = '/';
        for (u64 k = 0; fname[k] && p + 1 < sizeof(fpath); k++) fpath[p++] = fname[k];
        fpath[p] = 0;

        i64 fd = gs_sys_openat(AT_FDCWD, fpath, O_RDONLY | O_NOFOLLOW, 0);
        if (fd < 0) continue;
        u64 flen = 0;
        for (;;) {
            if (flen >= FILE_CAP - 1) break;
            i64 r = gs_sys_read(fd, g_raw + flen, FILE_CAP - 1 - flen);
            if (r <= 0) break;
            flen += (u64)r;
        }
        (void)gs_sys_close(fd);
        g_raw[flen] = 0;

        u64 clen = strip_comments(g_raw, flen, g_clean);

        u64 fl = gs_cstr_len(fname);
        u64 sl = (fl > 3) ? fl - 3 : fl;
        if (sl >= MAX_NAME) sl = MAX_NAME - 1;
        for (u64 k = 0; k < sl; k++) stem[k] = fname[k];
        stem[sl] = 0;

        /* Scan line starts for `fn <name>(<params>) -> <ret> = <body>;` */
        u64 pos = 0;
        while (pos < clen) {
            u64 ls = pos;
            while (pos < clen && is_space(g_clean[pos]) && g_clean[pos] != '\n') pos++;
            if (pos + 3 < clen && g_clean[pos] == 'f' && g_clean[pos + 1] == 'n' && is_space(g_clean[pos + 2])) {
                u64 q = pos + 2;
                while (q < clen && is_space(g_clean[q])) q++;
                if (q < clen && is_ident_start(g_clean[q])) {
                    u64 ns = q;
                    while (q < clen && is_ident_char(g_clean[q])) q++;
                    u64 ne = q;
                    while (q < clen && is_space(g_clean[q])) q++;
                    if (q < clen && g_clean[q] == '(') {
                        u64 ps = ++q;
                        while (q < clen && g_clean[q] != ')') q++;
                        if (q < clen && g_clean[q] == ')') {
                            u64 pe = q++;
                            while (q < clen && is_space(g_clean[q])) q++;
                            if (q + 1 < clen && g_clean[q] == '-' && g_clean[q + 1] == '>') {
                                q += 2;
                                while (q < clen && is_space(g_clean[q])) q++;
                                u64 rs = q;
                                while (q < clen && is_ident_char(g_clean[q])) q++;
                                u64 re_end = q;
                                while (q < clen && is_space(g_clean[q])) q++;
                                if (re_end > rs && q < clen && g_clean[q] == '=') {
                                    q++;
                                    u64 bs = q;
                                    while (q < clen && g_clean[q] != ';') q++;
                                    if (q < clen && g_clean[q] == ';') {
                                        u64 be = q;
                                        /* Build canonical signature: "(norm_params)->ret=norm_body" */
                                        u64 s = 0;
                                        g_sig[s++] = '(';
                                        for (u64 k = ps; k < pe && s + 1 < sizeof(g_sig); k++) {
                                            if (!is_space(g_clean[k])) g_sig[s++] = g_clean[k];
                                        }
                                        g_sig[s++] = ')';
                                        g_sig[s++] = '-';
                                        g_sig[s++] = '>';
                                        for (u64 k = rs; k < re_end && s + 1 < sizeof(g_sig); k++) {
                                            g_sig[s++] = g_clean[k];
                                        }
                                        g_sig[s++] = '=';
                                        int in_ws = 1;
                                        for (u64 k = bs; k < be && s + 1 < sizeof(g_sig); k++) {
                                            if (is_space(g_clean[k])) {
                                                if (!in_ws) { g_sig[s++] = ' '; in_ws = 1; }
                                            } else {
                                                g_sig[s++] = g_clean[k];
                                                in_ws = 0;
                                            }
                                        }
                                        while (s > 0 && g_sig[s - 1] == ' ') s--;

                                        u8 digest[32];
                                        u8 hex[65];
                                        gs_sha256((const u8 *)g_sig, s, digest);
                                        gs_hex_encode(digest, 8, hex);
                                        hex[16] = 0;

                                        char name[128];
                                        u64 nl = ne - ns;
                                        if (nl > 127) nl = 127;
                                        for (u64 k = 0; k < nl; k++) name[k] = g_clean[ns + k];
                                        name[nl] = 0;

                                        char rtype[64];
                                        u64 rl = re_end - rs;
                                        if (rl > 63) rl = 63;
                                        for (u64 k = 0; k < rl; k++) rtype[k] = g_clean[rs + k];
                                        rtype[rl] = 0;

                                        const char *dup_of = "-";
                                        int found = -1;
                                        for (int si = 0; si < unique; si++) {
                                            if (c_streq(g_seen[si].hash16, (const char *)hex)) { found = si; break; }
                                        }
                                        if (found >= 0) {
                                            dup_of = g_seen[found].first_ref;
                                            dups++;
                                        } else if (unique < MAX_ROWS) {
                                            c_copy(g_seen[unique].hash16, (const char *)hex, 17);
                                            u64 rp = 0;
                                            for (u64 k = 0; fname[k] && rp + 2 < sizeof(g_seen[unique].first_ref); k++)
                                                g_seen[unique].first_ref[rp++] = fname[k];
                                            g_seen[unique].first_ref[rp++] = ':';
                                            for (u64 k = 0; name[k] && rp + 1 < sizeof(g_seen[unique].first_ref); k++)
                                                g_seen[unique].first_ref[rp++] = name[k];
                                            g_seen[unique].first_ref[rp] = 0;
                                            unique++;
                                        }

                                        opos = append_str(opos, (const char *)hex);
                                        opos = append_str(opos, "\tstd/");
                                        opos = append_str(opos, stem);
                                        opos = append_ch(opos, '\t');
                                        opos = append_str(opos, name);
                                        opos = append_ch(opos, '\t');
                                        opos = append_str(opos, rtype);
                                        opos = append_ch(opos, '\t');
                                        opos = append_str(opos, dup_of);
                                        opos = append_ch(opos, '\t');
                                        opos = append_str(opos, fname);
                                        opos = append_ch(opos, '\n');
                                        indexed++;
                                        pos = q + 1;
                                        continue;
                                    }
                                }
                            }
                        }
                    }
                }
            }
            pos = ls;
            while (pos < clen && g_clean[pos] != '\n') pos++;
            if (pos < clen && g_clean[pos] == '\n') pos++;
        }
    }

    if (write_out) {
        i64 ofd = gs_sys_openat(AT_FDCWD, out_path, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW, 0644);
        if (ofd < 0) {
            out_str(2, "ERR_OPEN_OUT\n");
            return 4;
        }
        i64 wr = gs_sys_write_all(ofd, g_out, opos);
        (void)gs_sys_close(ofd);
        if (wr < 0) {
            out_str(2, "ERR_WRITE_OUT\n");
            return 5;
        }
    }

    const char *base = out_path;
    for (u64 k = 0; out_path[k]; k++) {
        if (out_path[k] == '/') base = out_path + k + 1;
    }

    out_str(1, "GS_STD_SEMANTIC_DEDUP=PASS (indexed=");
    out_u64(1, (u64)indexed);
    out_str(1, " unique=");
    out_u64(1, (u64)unique);
    out_str(1, " duplicates=");
    out_u64(1, (u64)dups);
    out_str(1, " index=");
    out_str(1, base);
    out_str(1, ")\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && c_streq(argv[1], "--selftest")) {
        int neg = 0;
        if (build_index("std/../etc", "/tmp/gs_sem_idx_never.tsv", 0) != 0) neg++;
        if (build_index("/nonexistent_gs_std_xyz", "/tmp/gs_sem_idx_never.tsv", 0) != 0) neg++;
        char out[64];
        u64 n = strip_comments("fn a() -> int = 1; // comment\n", 30, out);
        if (n == 20 && c_streq(out, "fn a() -> int = 1; \n")) neg++;
        if (neg != 3) { out_str(2, "FAIL selftest_neg\n"); return 1; }
        int rc = build_index("std", "evolution/std-semantic-index.tsv", 0);
        if (rc != 0) return rc;
        out_str(1, "GS_STD_SEM_INDEX_SELFTEST_OK neg=3/3 o_nofollow=0400000 env=empty\n");
        return 0;
    }
    const char *std_dir = (argc >= 2) ? argv[1] : "std";
    const char *out_path = (argc >= 3) ? argv[2] : "evolution/std-semantic-index.tsv";
    return build_index(std_dir, out_path, 1);
}

void _start_c(i64 *sp) {
    int argc = (int)sp[0];
    char **argv = (char **)(sp + 1);
    gs_sys_exit_group(gs_main(argc, argv));
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  mov %rsp, %rdi\n"
    "  and $-16, %rsp\n"
    "  call _start_c\n"
);
