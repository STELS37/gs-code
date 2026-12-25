/*
 * Standalone zero-libc ELF64 paired-benchmark median & speedup verifier for
 * integration/native-program-object-reuse/summarize-benchmark.mjs
 *
 * Modes:
 *   --paired-speedup <file|-> [--expect-samples N] [--assert-median X] [--tol T]
 *       Reads "<baseline>\t<candidate>" positive decimal pairs, computes exact
 *       paired ratios (baseline / candidate), sorts ascending, computes median
 *       (exact middle for odd N, average of two middle elements for even N),
 *       and verifies optional sample count and expected median.
 *       NOTE: uses hardware SSE2 double; zero libc, zero libm.
 *   --median <file|-> [--expect-samples N] [--assert-median X] [--tol T]
 *       Reads positive decimal values (one per line), sorts, computes median.
 *
 * Freestanding x86_64 Linux (-ffreestanding -nostdlib -nostartfiles).
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,json,crypto}.s
 */

#include <stdint.h>
#include <stddef.h>

#define SYS_read    0
#define SYS_write   1
#define SYS_close   3
#define SYS_fstat   5
#define SYS_openat  257

#define AT_FDCWD   (-100)
#define O_RDONLY   0
#define O_NOFOLLOW 0400000
#define O_CLOEXEC  02000000
#define S_IFMT     0170000
#define S_IFREG    0100000

static int has_dotdot_seg(const char *p) {
    if (!p || !p[0]) return 1;
    for (size_t i = 0; p[i]; i++) {
        if ((i == 0 || p[i - 1] == '/') && p[i] == '.' && p[i + 1] == '.' &&
            (p[i + 2] == '/' || p[i + 2] == '\0')) {
            return 1;
        }
    }
    return 0;
}

#define MAX_INPUT_BYTES (1024 * 1024)
#define MAX_SAMPLES     16384

static uint8_t g_buf[MAX_INPUT_BYTES];
static double  g_vals[MAX_SAMPLES];

static long sc1(long n, long a1) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}
static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static long sc4(long n, long a1, long a2, long a3, long a4) {
    long r;
    register long r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static size_t my_strlen(const char *s) {
    size_t n = 0;
    while (s[n]) n++;
    return n;
}

static int my_streq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static void write_bytes(int fd, const char *s, size_t n) {
    if (n > 0) sc3(SYS_write, fd, (long)s, (long)n);
}

static void write_str(int fd, const char *s) {
    write_bytes(fd, s, my_strlen(s));
}

static void write_u64(int fd, uint64_t v) {
    char buf[24];
    size_t n = 0;
    if (v == 0) {
        buf[n++] = '0';
    } else {
        char tmp[24];
        size_t t = 0;
        while (v > 0) {
            tmp[t++] = (char)('0' + (v % 10));
            v /= 10;
        }
        while (t > 0) buf[n++] = tmp[--t];
    }
    write_bytes(fd, buf, n);
}

static void write_double_9(int fd, double x) {
    if (x < 0.0) {
        write_str(fd, "-");
        x = -x;
    }
    /* Scale to 9 decimal places with rounding */
    uint64_t ip = (uint64_t)x;
    double frac = x - (double)ip;
    uint64_t fp = (uint64_t)(frac * 1000000000.0 + 0.5);
    if (fp >= 1000000000ULL) {
        ip += 1;
        fp -= 1000000000ULL;
    }
    write_u64(fd, ip);
    write_str(fd, ".");
    char fbuf[9];
    for (int i = 8; i >= 0; i--) {
        fbuf[i] = (char)('0' + (fp % 10));
        fp /= 10;
    }
    write_bytes(fd, fbuf, 9);
}

static int parse_u64_str(const char *s, uint64_t *out) {
    if (!s[0]) return 0;
    uint64_t v = 0;
    for (size_t i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        uint64_t d = (uint64_t)(s[i] - '0');
        if (v > (UINT64_MAX - d) / 10) return 0;
        v = v * 10 + d;
    }
    *out = v;
    return 1;
}

/* Parse decimal floating-point number (optional leading '-', optional fraction, optional e/E exponent) */
static int parse_double(const char *s, size_t len, double *out) {
    if (len == 0) return 0;
    size_t i = 0;
    int neg = 0;
    if (s[i] == '-') {
        neg = 1;
        i++;
        if (i >= len) return 0;
    }
    double val = 0.0;
    int digits = 0;
    while (i < len && s[i] >= '0' && s[i] <= '9') {
        val = val * 10.0 + (double)(s[i] - '0');
        i++;
        digits++;
    }
    if (i < len && s[i] == '.') {
        i++;
        double scale = 0.1;
        while (i < len && s[i] >= '0' && s[i] <= '9') {
            val += (double)(s[i] - '0') * scale;
            scale *= 0.1;
            i++;
            digits++;
        }
    }
    if (digits == 0) return 0;
    if (i < len && (s[i] == 'e' || s[i] == 'E')) {
        i++;
        int eneg = 0;
        if (i < len && (s[i] == '+' || s[i] == '-')) {
            eneg = (s[i] == '-');
            i++;
        }
        int exp = 0;
        int edig = 0;
        while (i < len && s[i] >= '0' && s[i] <= '9') {
            if (exp < 308) exp = exp * 10 + (s[i] - '0');
            i++;
            edig++;
        }
        if (edig == 0) return 0;
        double mult = 1.0;
        double base = eneg ? 0.1 : 10.0;
        while (exp > 0) {
            if (exp & 1) mult *= base;
            base *= base;
            exp >>= 1;
        }
        val *= mult;
    }
    if (i != len) return 0;
    if (neg) val = -val;
    /* Reject NaN / Inf via self-inequality and finite bound */
    if (val != val || val > 1e300 || val < -1e300) return 0;
    *out = val;
    return 1;
}

static int read_all(const char *path, uint8_t *buf, size_t cap, size_t *out_len) {
    long fd;
    int close_it = 0;
    if (my_streq(path, "-")) {
        fd = 0;
    } else {
        if (has_dotdot_seg(path)) return 0;
        fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
        if (fd < 0) return 0;
        uint8_t stbuf[144];
        for (int i = 0; i < 144; i++) stbuf[i] = 0;
        if (sc3(SYS_fstat, fd, (long)stbuf, 0) < 0) { sc1(SYS_close, fd); return 0; }
        uint32_t st_mode = (uint32_t)stbuf[24] | ((uint32_t)stbuf[25] << 8) | ((uint32_t)stbuf[26] << 16) | ((uint32_t)stbuf[27] << 24);
        if ((st_mode & S_IFMT) != S_IFREG) { sc1(SYS_close, fd); return 0; }
        close_it = 1;
    }
    size_t total = 0;
    for (;;) {
        if (total >= cap) {
            if (close_it) sc1(SYS_close, fd);
            return 0;
        }
        long n = sc3(SYS_read, fd, (long)(buf + total), (long)(cap - total));
        if (n < 0) {
            if (close_it) sc1(SYS_close, fd);
            return 0;
        }
        if (n == 0) break;
        total += (size_t)n;
    }
    if (close_it) sc1(SYS_close, fd);
    *out_len = total;
    return 1;
}

/* Simple in-place shell sort (deterministic, zero recursion, zero stack blowup) */
static void sort_doubles(double *a, size_t n) {
    for (size_t gap = n / 2; gap > 0; gap /= 2) {
        for (size_t i = gap; i < n; i++) {
            double tmp = a[i];
            size_t j = i;
            while (j >= gap && a[j - gap] > tmp) {
                a[j] = a[j - gap];
                j -= gap;
            }
            a[j] = tmp;
        }
    }
}

__attribute__((used)) static int c_main(int argc, char **argv) {
    int paired = -1;
    const char *path = NULL;
    int has_exp_n = 0;
    uint64_t exp_n = 0;
    int has_assert_med = 0;
    double assert_med = 0.0;
    double tol = 1e-6;

    if (argc < 3) {
        write_str(2, "ERR usage: native_bench_ratio_checker.elf --paired-speedup|--median <file|-> [flags]\n");
        return 1;
    }
    if (my_streq(argv[1], "--paired-speedup")) {
        paired = 1;
    } else if (my_streq(argv[1], "--median")) {
        paired = 0;
    } else {
        write_str(2, "ERR unknown mode\n");
        return 1;
    }
    path = argv[2];

    for (int i = 3; i < argc; i++) {
        if (my_streq(argv[i], "--expect-samples")) {
            if (++i >= argc || !parse_u64_str(argv[i], &exp_n)) {
                write_str(2, "ERR bad --expect-samples\n");
                return 1;
            }
            has_exp_n = 1;
        } else if (my_streq(argv[i], "--assert-median")) {
            if (++i >= argc || !parse_double(argv[i], my_strlen(argv[i]), &assert_med)) {
                write_str(2, "ERR bad --assert-median\n");
                return 1;
            }
            has_assert_med = 1;
        } else if (my_streq(argv[i], "--tol")) {
            if (++i >= argc || !parse_double(argv[i], my_strlen(argv[i]), &tol) || tol < 0.0) {
                write_str(2, "ERR bad --tol\n");
                return 1;
            }
        } else {
            write_str(2, "ERR unknown flag\n");
            return 1;
        }
    }

    size_t len = 0;
    if (!read_all(path, g_buf, MAX_INPUT_BYTES, &len)) {
        write_str(2, "ERR read failed\n");
        return 1;
    }

    size_t count = 0;
    size_t pos = 0;
    while (pos < len) {
        size_t eol = pos;
        while (eol < len && g_buf[eol] != '\n') eol++;
        size_t llen = eol - pos;
        const char *line = (const char *)(g_buf + pos);
        pos = (eol < len) ? (eol + 1) : len;
        if (llen == 0) continue;

        if (count >= MAX_SAMPLES) {
            write_str(2, "ERR too many samples\n");
            return 2;
        }

        if (paired) {
            size_t tab = llen;
            for (size_t i = 0; i < llen; i++) {
                if (line[i] == '\t') {
                    tab = i;
                    break;
                }
            }
            if (tab == llen || tab == 0 || tab + 1 >= llen) {
                write_str(2, "ERR malformed pair line\n");
                return 2;
            }
            double b = 0.0, c = 0.0;
            if (!parse_double(line, tab, &b) || !parse_double(line + tab + 1, llen - tab - 1, &c)) {
                write_str(2, "ERR invalid number in pair\n");
                return 2;
            }
            if (b <= 0.0 || c <= 0.0) {
                write_str(2, "ERR non-positive timing in pair\n");
                return 2;
            }
            g_vals[count++] = b / c;
        } else {
            double v = 0.0;
            if (!parse_double(line, llen, &v) || v <= 0.0) {
                write_str(2, "ERR invalid or non-positive sample\n");
                return 2;
            }
            g_vals[count++] = v;
        }
    }

    if (count == 0) {
        write_str(2, "ERR empty sample set\n");
        return 3;
    }
    if (has_exp_n && count != exp_n) {
        write_str(2, "ERR sample count mismatch\n");
        return 4;
    }

    sort_doubles(g_vals, count);
    double med = (count & 1) ? g_vals[count >> 1]
                             : (g_vals[(count >> 1) - 1] + g_vals[count >> 1]) * 0.5;
    double mn = g_vals[0];
    double mx = g_vals[count - 1];

    if (has_assert_med) {
        double diff = med - assert_med;
        if (diff < 0.0) diff = -diff;
        if (diff > tol) {
            write_str(2, "ERR median assertion mismatch\n");
            return 5;
        }
    }

    write_str(1, "{\"status\":\"PASS\",\"mode\":\"");
    write_str(1, paired ? "paired-speedup" : "median");
    write_str(1, "\",\"samples\":");
    write_u64(1, count);
    write_str(1, ",\"median\":");
    write_double_9(1, med);
    write_str(1, ",\"min\":");
    write_double_9(1, mn);
    write_str(1, ",\"max\":");
    write_double_9(1, mx);
    write_str(1, "}\n");
    return 0;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call c_main\n"
        "mov %eax, %edi\n"
        "mov $60, %eax\n"
        "syscall\n"
    );
}
