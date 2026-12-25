/*
 * native_paired_median_gate.c
 *
 * Standalone zero-libc ELF64 gate implementing the pure-logic paired-median
 * speedup & validation contract from:
 *   integration/native-program-object-reuse/summarize-benchmark.mjs
 *
 * Exact integer micro-unit (1e6 = 1.000000x) arithmetic avoids libm/FP drift:
 *   1. insertion_sort_u64 for deterministic median computation (odd & even N).
 *   2. paired_median_ratio_ppm(baseline[i], candidate[i], n):
 *        ratio[i] = (baseline[i] * 1_000_000) / candidate[i]
 *        (fail-closed if any candidate[i] == 0 or overflow).
 *   3. Distinguishes paired median ratio from ratio of independent medians
 *      (exact theorem check matching summarize-benchmark.mjs note).
 *   4. Validates strict sample counts and parity assertions.
 *
 * Links only selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s (no libc).
 */

typedef long long i64;
typedef unsigned long long u64;
typedef unsigned int u32;
typedef unsigned long usize;

#define MAX_SAMPLES 64
#define PPM_SCALE 1000000ULL

static inline i64 sys_write(i64 fd, const char *buf, usize len) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(1LL), "D"(fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static usize str_len(const char *s) {
    usize n = 0;
    while (s[n] != '\0') n++;
    return n;
}

static int str_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static void write_str(i64 fd, const char *s) {
    (void)sys_write(fd, s, str_len(s));
}

static void write_u64(i64 fd, u64 v) {
    char rev[24];
    int r = 0;
    if (v == 0) {
        rev[r++] = '0';
    } else {
        while (v > 0) {
            rev[r++] = (char)('0' + (v % 10ULL));
            v /= 10ULL;
        }
    }
    char buf[24];
    int i = 0;
    while (r > 0) buf[i++] = rev[--r];
    (void)sys_write(fd, buf, (usize)i);
}

static int parse_u64(const char *s, u64 *out) {
    if (!s || !*s) return 0;
    u64 acc = 0;
    for (usize i = 0; s[i] != '\0'; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        u64 d = (u64)(c - '0');
        if (acc > (0xFFFFFFFFFFFFFFFFULL - d) / 10ULL) return 0;
        acc = acc * 10ULL + d;
    }
    *out = acc;
    return 1;
}

static void sort_u64(u64 *arr, usize n) {
    for (usize i = 1; i < n; i++) {
        u64 key = arr[i];
        usize j = i;
        while (j > 0 && arr[j - 1] > key) {
            arr[j] = arr[j - 1];
            j--;
        }
        arr[j] = key;
    }
}

static int median_u64(const u64 *in, usize n, u64 *out) {
    if (n == 0 || n > MAX_SAMPLES) return 0;
    u64 tmp[MAX_SAMPLES];
    for (usize i = 0; i < n; i++) tmp[i] = in[i];
    sort_u64(tmp, n);
    usize m = n >> 1;
    if (n & 1U) {
        *out = tmp[m];
    } else {
        *out = (tmp[m - 1] >> 1) + (tmp[m] >> 1) + ((tmp[m - 1] & tmp[m]) & 1ULL);
    }
    return 1;
}

static int paired_median_ppm(const u64 *base, const u64 *cand, usize n, u64 *out_ppm) {
    if (n == 0 || n > MAX_SAMPLES) return 0;
    u64 ratios[MAX_SAMPLES];
    for (usize i = 0; i < n; i++) {
        if (cand[i] == 0) return 0;
        if (base[i] > 0xFFFFFFFFFFFFFFFFULL / PPM_SCALE) return 0;
        ratios[i] = (base[i] * PPM_SCALE) / cand[i];
    }
    return median_u64(ratios, n, out_ppm);
}

static int parse_csv_u64(const char *s, u64 *out, usize *count_out) {
    if (!s || !*s) return 0;
    usize count = 0;
    const char *p = s;
    for (;;) {
        if (count >= MAX_SAMPLES) return 0;
        u64 acc = 0;
        usize digits = 0;
        while (*p >= '0' && *p <= '9') {
            u64 d = (u64)(*p - '0');
            if (acc > (0xFFFFFFFFFFFFFFFFULL - d) / 10ULL) return 0;
            acc = acc * 10ULL + d;
            digits++;
            p++;
        }
        if (digits == 0) return 0;
        out[count++] = acc;
        if (*p == '\0') break;
        if (*p != ',') return 0;
        p++;
    }
    *count_out = count;
    return 1;
}

static int run_selftest(int json_mode) {
    /* 15-sample paired vector matching summarize-benchmark.mjs sample count */
    const u64 base15[15] = {
        100, 120, 150, 200, 210, 180, 160, 140, 130, 110, 190, 220, 170, 145, 155
    };
    const u64 cand15[15] = {
        50,  60,  50,  100, 70,  60,  80,  70,  65,  55,  95,  110, 85,  72,  77
    };
    u64 med_ppm = 0;
    if (!paired_median_ppm(base15, cand15, 15, &med_ppm)) return 3;
    if (med_ppm != 2000000ULL) return 3;

    /* Even-length median test */
    const u64 even4[4] = {40, 10, 30, 20};
    u64 emed = 0;
    if (!median_u64(even4, 4, &emed) || emed != 25ULL) return 3;

    /* Paired median != ratio of independent medians counterexample */
    const u64 b3[3] = {10, 20, 100};
    const u64 c3[3] = {5, 100, 20};
    u64 pair_r = 0, mb = 0, mc = 0;
    if (!paired_median_ppm(b3, c3, 3, &pair_r)) return 3;
    if (!median_u64(b3, 3, &mb) || !median_u64(c3, 3, &mc)) return 3;
    u64 indep_r = (mb * PPM_SCALE) / mc;
    if (pair_r == indep_r) return 3; /* must differ: 2000000 vs 1000000 */

    /* Regression (<1.0x) check */
    const u64 b_reg[3] = {50, 60, 70};
    const u64 c_reg[3] = {100, 120, 140};
    u64 reg_r = 0;
    if (!paired_median_ppm(b_reg, c_reg, 3, &reg_r) || reg_r != 500000ULL) return 3;

    /* Zero-denominator rejection */
    const u64 c_zero[3] = {10, 0, 20};
    u64 dummy = 0;
    if (paired_median_ppm(b3, c_zero, 3, &dummy)) return 3;

    if (json_mode) {
        write_str(1, "{\"ok\":true,\"sample15_ppm\":");
        write_u64(1, med_ppm);
        write_str(1, ",\"even_median\":");
        write_u64(1, emed);
        write_str(1, ",\"paired_vs_indep_distinct\":true,\"regression_ppm\":");
        write_u64(1, reg_r);
        write_str(1, ",\"zero_div_rejected\":true}\n");
    } else {
        write_str(1, "PASS sample15_ppm=");
        write_u64(1, med_ppm);
        write_str(1, " even_median=");
        write_u64(1, emed);
        write_str(1, " regression_ppm=");
        write_u64(1, reg_r);
        write_str(1, " zero_div_rejected=1\n");
    }
    return 0;
}

int c_main(int argc, char **argv) {
    if (argc == 1 || (argc == 2 && str_eq(argv[1], "--selftest"))) {
        return run_selftest(0);
    }
    if (argc == 2 && str_eq(argv[1], "--json")) {
        return run_selftest(1);
    }
    if (argc == 3 && str_eq(argv[1], "--median")) {
        u64 arr[MAX_SAMPLES];
        usize n = 0;
        u64 med = 0;
        if (!parse_csv_u64(argv[2], arr, &n)) {
            write_str(2, "ERR_PARSE\n");
            return 2;
        }
        if (!median_u64(arr, n, &med)) {
            write_str(2, "ERR_DOMAIN\n");
            return 2;
        }
        write_str(1, "OK median=");
        write_u64(1, med);
        write_str(1, "\n");
        return 0;
    }
    if (argc == 4 && str_eq(argv[1], "--paired-ppm")) {
        u64 b[MAX_SAMPLES], c[MAX_SAMPLES];
        usize nb = 0, nc = 0;
        u64 ppm = 0;
        if (!parse_csv_u64(argv[2], b, &nb) || !parse_csv_u64(argv[3], c, &nc)) {
            write_str(2, "ERR_PARSE\n");
            return 2;
        }
        if (nb != nc) {
            write_str(2, "ERR_LEN_MISMATCH\n");
            return 2;
        }
        if (!paired_median_ppm(b, c, nb, &ppm)) {
            write_str(1, "ERR_RATIO\n");
            return 3;
        }
        write_str(1, "OK ppm=");
        write_u64(1, ppm);
        write_str(1, "\n");
        return 0;
    }
    if (argc == 4 && str_eq(argv[1], "--check-count")) {
        u64 got = 0, exp = 0;
        if (!parse_u64(argv[2], &got) || !parse_u64(argv[3], &exp)) {
            write_str(2, "ERR_PARSE\n");
            return 2;
        }
        if (got != exp) {
            write_str(1, "FAIL\n");
            return 3;
        }
        write_str(1, "OK\n");
        return 0;
    }
    write_str(2, "ERR_USAGE\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call c_main\n"
        "mov %rax, %rdi\n"
        "mov $60, %rax\n"
        "syscall\n"
    );
}
