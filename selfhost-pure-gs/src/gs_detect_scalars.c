/* Zero-libc static x86-64 ELF64 ABI scalar detector (gs_detect_scalars.elf)
 * Replaces the pure-POSIX shell detect_scalars() loop in:
 *   scripts/verify-pure-gs-revolution.sh
 *   scripts/gs-run.sh
 *
 * Usage:
 *   gs_detect_scalars.elf <file.gs>
 *     Outputs: <scalars>\n
 *   gs_detect_scalars.elf --meta <file.gs>
 *     Outputs: <has_sig> <empty> <commas> <pbytes> <hcol> <src_sz> <scalars>\n
 *
 * Syscalls only: read(0), write(1), close(3), fstat(5), exit(60), openat(257).
 */
typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long long u64;
typedef long long i64;

#define AT_FDCWD (-100)
#define O_RDONLY 0
#define O_NOFOLLOW 0400000
#define O_CLOEXEC 02000000

static inline i64 sc1(i64 n, i64 a1) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sc3(i64 n, i64 a1, i64 a2, i64 a3) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sc4(i64 n, i64 a1, i64 a2, i64 a3, i64 a4) {
    i64 r;
    register i64 r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

struct kstat_x86_64 {
    u64 st_dev, st_ino, st_nlink;
    u32 st_mode, st_uid, st_gid, __pad0;
    u64 st_rdev;
    i64 st_size, st_blksize, st_blocks;
    u64 pad[8];
};

static inline i64 sys_read(int fd, void *buf, u64 len) { return sc3(0, fd, (i64)buf, (i64)len); }
static inline i64 sys_write(int fd, const void *buf, u64 len) { return sc3(1, fd, (i64)buf, (i64)len); }
static inline i64 sys_close(int fd) { return sc1(3, fd); }
static inline i64 sys_fstat(int fd, struct kstat_x86_64 *st) { return sc3(5, fd, (i64)st, 0); }
static inline i64 sys_openat(int dfd, const char *p, int fl, int mode) { return sc4(257, dfd, (i64)p, fl, mode); }
static inline void sys_exit(int code) { sc1(60, code); for (;;) {} }

static int str_eq(const char *a, const char *b) {
    while (*a && *a == *b) { a++; b++; }
    return *a == *b;
}

static int is_space(char c) {
    return c == ' ' || c == '\t' || c == '\r' || c == '\n';
}

static u64 write_u64(char *dst, u64 v) {
    char tmp[32];
    u64 n = 0;
    if (v == 0) {
        dst[0] = '0';
        return 1;
    }
    while (v > 0) {
        tmp[n++] = (char)('0' + (v % 10));
        v /= 10;
    }
    for (u64 i = 0; i < n; i++) dst[i] = tmp[n - 1 - i];
    return n;
}

static void write_all(int fd, const char *buf, u64 len) {
    u64 off = 0;
    while (off < len) {
        i64 w = sys_write(fd, buf + off, len - off);
        if (w <= 0) break;
        off += (u64)w;
    }
}

static void fail(const char *msg, u64 len) {
    write_all(2, msg, len);
    sys_exit(1);
}

#define READ_BUF_SZ 65536
#define LINE_BUF_SZ 65536
#define SIG_BUF_SZ  65536

static char g_rbuf[READ_BUF_SZ];
static char g_line[LINE_BUF_SZ];
static char g_fn_buf[SIG_BUF_SZ];
static char g_sig[SIG_BUF_SZ];

static u64 g_fn_len = 0;
static u64 g_sig_len = 0;
static int g_in_fn = 0;

static int has_sig_pattern(const char *s, u64 len) {
    u64 i = 0;
    while (i < len && s[i] != '(') i++;
    if (i >= len) return 0;
    i++;
    while (i < len && s[i] != ')') i++;
    if (i >= len) return 0;
    i++;
    while (i + 1 < len) {
        if (s[i] == '-' && s[i + 1] == '>') return 1;
        i++;
    }
    return 0;
}

static void append_fn_buf(const char *s, u64 len, int add_space) {
    if (add_space && g_fn_len + 1 < SIG_BUF_SZ) {
        g_fn_buf[g_fn_len++] = ' ';
    }
    for (u64 i = 0; i < len && g_fn_len + 1 < SIG_BUF_SZ; i++) {
        g_fn_buf[g_fn_len++] = s[i];
    }
    g_fn_buf[g_fn_len] = '\0';
}

static void process_line(const char *line, u64 len) {
    /* strip trailing \r if present */
    if (len > 0 && line[len - 1] == '\r') len--;
    /* trim leading horizontal/vertical whitespace (matches POSIX [![:space:]]) */
    u64 start = 0;
    while (start < len && is_space(line[start])) start++;
    if (start >= len) return;
    const char *t = line + start;
    u64 tlen = len - start;

    if (tlen >= 2 && t[0] == '/' && t[1] == '/') return;

    if (tlen >= 3 && t[0] == 'f' && t[1] == 'n' && (t[2] == ' ' || t[2] == '\t')) {
        g_in_fn = 1;
        g_fn_len = 0;
        append_fn_buf(t, tlen, 0);
    } else if (g_in_fn) {
        append_fn_buf(t, tlen, 1);
    }

    if (g_in_fn && has_sig_pattern(g_fn_buf, g_fn_len)) {
        for (u64 i = 0; i < g_fn_len; i++) g_sig[i] = g_fn_buf[i];
        g_sig_len = g_fn_len;
        g_sig[g_sig_len] = '\0';
        g_in_fn = 0;
        g_fn_len = 0;
    }
}

static int gs_main(int argc, char **argv) {
    int meta = 0;
    const char *path = 0;

    if (argc == 2) {
        path = argv[1];
    } else if (argc == 3 && str_eq(argv[1], "--meta")) {
        meta = 1;
        path = argv[2];
    } else {
        fail("usage: gs_detect_scalars [--meta] <file.gs>\n", 45);
    }

    i64 fd = sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) {
        fail("ERR: cannot open file\n", 22);
    }

    struct kstat_x86_64 st;
    u64 src_sz = 0;
    if (sys_fstat((int)fd, &st) == 0 && st.st_size >= 0) {
        src_sz = (u64)st.st_size;
    }

    u64 line_len = 0;
    for (;;) {
        i64 n = sys_read((int)fd, g_rbuf, READ_BUF_SZ);
        if (n < 0) {
            sys_close((int)fd);
            fail("ERR: read failed\n", 17);
        }
        if (n == 0) break;
        for (i64 i = 0; i < n; i++) {
            char c = g_rbuf[i];
            if (c == '\n') {
                process_line(g_line, line_len);
                line_len = 0;
            } else {
                if (line_len + 1 < LINE_BUF_SZ) {
                    g_line[line_len++] = c;
                }
            }
        }
    }
    if (line_len > 0) {
        process_line(g_line, line_len);
    }
    sys_close((int)fd);

    u64 has_sig = (g_sig_len > 0) ? 1 : 0;
    u64 commas = 0;
    u64 pbytes = 0;
    u64 hcol = 0;

    if (has_sig) {
        u64 i = 0;
        while (i < g_sig_len && g_sig[i] != '(') i++;
        if (i < g_sig_len) {
            i++;
            while (i < g_sig_len && g_sig[i] != ')') {
                char c = g_sig[i];
                if (!is_space(c)) {
                    pbytes++;
                    if (c == ',') commas++;
                    if (c == ':') hcol = 1;
                }
                i++;
            }
        }
    }

    u64 empty = (pbytes == 0) ? 1 : 0;
    u64 scalars = empty ? 0 : (commas + 1);

    char out[256];
    u64 o = 0;
    if (meta) {
        o += write_u64(out + o, has_sig); out[o++] = ' ';
        o += write_u64(out + o, empty);   out[o++] = ' ';
        o += write_u64(out + o, commas);  out[o++] = ' ';
        o += write_u64(out + o, pbytes);  out[o++] = ' ';
        o += write_u64(out + o, hcol);    out[o++] = ' ';
        o += write_u64(out + o, src_sz);  out[o++] = ' ';
        o += write_u64(out + o, scalars); out[o++] = '\n';
    } else {
        o += write_u64(out + o, scalars); out[o++] = '\n';
    }
    write_all(1, out, o);
    return 0;
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call _gs_entry\n"
    "  mov %rax, %rdi\n"
    "  mov $60, %rax\n"
    "  syscall\n"
);

__attribute__((used))
i64 _gs_entry(i64 argc, char **argv) {
    return gs_main((int)argc, argv);
}
