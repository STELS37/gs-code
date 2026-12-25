/* Zero-libc static x86-64 ELF64 mktemp helper (gs_mktemp.elf)
 * Interface:
 *   gs_mktemp.elf [-d] [TEMPLATE]
 * Supports trailing run of 'X' (e.g. XXXXXX, min 3). Default: /tmp/tmp.XXXXXX
 * Modes: 0600 (file, O_CREAT|O_EXCL|O_RDWR), 0700 (dir, mkdirat).
 * Syscalls only: write(1), close(3), getpid(39), exit(60),
 *                openat(257), mkdirat(258), getrandom(318).
 */
typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long long u64;
typedef long long i64;

#define AT_FDCWD (-100)
#define O_RDWR   2
#define O_CREAT  64
#define O_EXCL   128
#define EEXIST   (-17)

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

static inline i64 sys_write(int fd, const void *buf, u64 len) { return sc3(1, fd, (i64)buf, (i64)len); }
static inline i64 sys_close(int fd) { return sc1(3, fd); }
static inline i64 sys_getpid(void) { return sc1(39, 0); }
static inline i64 sys_openat(int dfd, const char *p, int fl, int mode) { return sc4(257, dfd, (i64)p, fl, mode); }
static inline i64 sys_mkdirat(int dfd, const char *p, int mode) { return sc3(258, dfd, (i64)p, mode); }
static inline i64 sys_getrandom(void *buf, u64 len, u32 flags) { return sc3(318, (i64)buf, (i64)len, (i64)flags); }

static int str_eq(const char *a, const char *b) {
    while (*a && *a == *b) { a++; b++; }
    return *a == *b;
}

static u64 str_len(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static char path_buf[4096];
static u8 rand_buf[256];

static const char ALPHA[62] =
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

static void fill_rand(u8 *dst, u64 n, u64 seed) {
    i64 r = sys_getrandom(dst, n, 0);
    if (r == (i64)n) return;
    /* Fallback xorshift64* using getpid + stack address */
    u64 s = seed ^ (u64)sys_getpid() ^ ((u64)dst << 13);
    if (s == 0) s = 0x9e3779b97f4a7c15ULL;
    for (u64 i = 0; i < n; i++) {
        s ^= s >> 12;
        s ^= s << 25;
        s ^= s >> 27;
        dst[i] = (u8)((s * 0x2545f4914f6cdd1dULL) >> 56);
    }
}

int gs_main(int argc, char **argv) {
    int is_dir = 0;
    const char *tmpl = 0;

    for (int i = 1; i < argc; i++) {
        if (str_eq(argv[i], "-d")) {
            is_dir = 1;
        } else if (argv[i][0] == '-' && argv[i][1] != 0) {
            return 2;
        } else if (!tmpl) {
            tmpl = argv[i];
        } else {
            return 2;
        }
    }
    if (!tmpl) tmpl = "/tmp/tmp.XXXXXX";

    u64 len = str_len(tmpl);
    if (len < 3 || len >= sizeof(path_buf) - 1) return 2;

    for (u64 i = 0; i < len; i++) path_buf[i] = tmpl[i];
    path_buf[len] = 0;

    /* Find trailing run of 'X' */
    u64 x_end = len;
    u64 x_start = len;
    while (x_start > 0 && path_buf[x_start - 1] == 'X') x_start--;
    u64 x_count = x_end - x_start;
    if (x_count < 3 || x_count > sizeof(rand_buf)) return 2;

    for (int attempt = 0; attempt < 128; attempt++) {
        fill_rand(rand_buf, x_count, (u64)(attempt + 1) * 0x517cc1b727220a95ULL);
        for (u64 i = 0; i < x_count; i++) {
            path_buf[x_start + i] = ALPHA[rand_buf[i] % 62];
        }
        if (is_dir) {
            i64 r = sys_mkdirat(AT_FDCWD, path_buf, 0700);
            if (r == 0) {
                path_buf[len] = '\n';
                sys_write(1, path_buf, len + 1);
                return 0;
            }
            if (r != EEXIST) return 1;
        } else {
            i64 fd = sys_openat(AT_FDCWD, path_buf, O_RDWR | O_CREAT | O_EXCL, 0600);
            if (fd >= 0) {
                sys_close((int)fd);
                path_buf[len] = '\n';
                sys_write(1, path_buf, len + 1);
                return 0;
            }
            if (fd != EEXIST) return 1;
        }
    }
    return 1;
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %eax, %edi\n"
    "  mov $60, %eax\n"
    "  syscall\n"
);
