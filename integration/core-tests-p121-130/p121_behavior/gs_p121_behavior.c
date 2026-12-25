#include <stdint.h>

static long gs_rt_write(long fd, const void *buf, unsigned long len) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(1L), "D"(fd), "S"(buf), "d"(len) : "rcx", "r11", "memory");
    return r;
}

static int st_len(const char *s) {
    int n = 0;
    while (s[n]) n++;
    return n;
}

static int st_eq(const char *a, const char *b) {
    int i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static void put_s(const char *s) {
    gs_rt_write(1, s, (unsigned long)st_len(s));
}

static void put_e(const char *s) {
    gs_rt_write(2, s, (unsigned long)st_len(s));
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !s[0]) return 0;
    int neg = 0, i = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    if (!s[i]) return 0;
    int64_t v = 0;
    while (s[i]) {
        char c = s[i++];
        if (c < '0' || c > '9') return 0;
        if (v > 900000000000000000LL) return 0;
        v = v * 10 + (c - '0');
    }
    *out = neg ? -v : v;
    return 1;
}

static int is_hex64(const char *s) {
    int n = 0;
    while (s[n]) {
        char c = s[n];
        int ok = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
        if (!ok) return 0;
        n++;
    }
    return n == 64;
}

static int is_all_zero64(const char *s) {
    for (int i = 0; i < 64; i++) if (s[i] != '0') return 0;
    return 1;
}

/* Models verifyBehavior(a,b,oracle,ra,rb) & compare(forged,b) */
static int verify_behavior(
    const char *snap_a, const char *snap_b,
    const char *rec_a, const char *rec_b,
    int64_t before_exp, int64_t before_obs,
    int64_t debit_exp, int64_t debit_obs,
    int64_t preview_exp, int64_t preview_obs,
    int has_debit, int has_preview,
    const char **status_out, const char **fail_out
) {
    if (!is_hex64(snap_a) || !is_hex64(snap_b) || is_all_zero64(snap_a) || is_all_zero64(snap_b)) {
        *status_out = "ERR_FINGERPRINT";
        return 3;
    }
    if (!st_eq(snap_a, rec_a) || !st_eq(snap_b, rec_b)) {
        *status_out = "ERR_SNAPSHOT";
        return 3;
    }
    if (!has_debit && !has_preview) {
        *status_out = "incomplete";
        *fail_out = "none";
        return 0;
    }
    int f_debit = (!has_debit) || (before_exp != before_obs) || (debit_exp != debit_obs);
    int f_prev = (!has_preview) || (preview_exp != preview_obs);
    if (!f_debit && !f_prev) {
        *status_out = "passed";
        *fail_out = "none";
    } else if (f_debit && f_prev) {
        *status_out = "failed";
        *fail_out = "debit-positive,preview-reflects-transfer";
    } else if (f_debit) {
        *status_out = "failed";
        *fail_out = "debit-positive";
    } else {
        *status_out = "failed";
        *fail_out = "preview-reflects-transfer";
    }
    return 0;
}

static int run_selftest(void) {
    const char *H1 = "1111111111111111111111111111111111111111111111111111111111111111";
    const char *H2 = "2222222222222222222222222222222222222222222222222222222222222222";
    const char *Z0 = "0000000000000000000000000000000000000000000000000000000000000000";
    const char *st = 0, *fl = 0;
    int pass = 0;
    if (verify_behavior(H1, H1, H1, H1, 70, 70, 70, 70, 70, 70, 1, 1, &st, &fl) == 0 && st_eq(st, "passed")) pass++;
    if (verify_behavior(H1, H2, H1, H2, 70, 70, 70, 130, 70, 130, 1, 1, &st, &fl) == 0 &&
        st_eq(st, "failed") && st_eq(fl, "debit-positive,preview-reflects-transfer")) pass++;
    if (verify_behavior(H1, H2, H1, H2, 70, 70, 70, 70, 70, 70, 0, 1, &st, &fl) == 0 && st_eq(st, "failed")) pass++;
    if (verify_behavior(H1, H1, H1, H1, 70, 70, 70, 70, 70, 70, 0, 0, &st, &fl) == 0 && st_eq(st, "incomplete")) pass++;
    if (verify_behavior(H1, H2, H1, H1, 70, 70, 70, 70, 70, 70, 1, 1, &st, &fl) == 3 && st_eq(st, "ERR_SNAPSHOT")) pass++;
    if (verify_behavior(Z0, H2, Z0, H2, 70, 70, 70, 70, 70, 70, 1, 1, &st, &fl) == 3 && st_eq(st, "ERR_FINGERPRINT")) pass++;
    if (verify_behavior(H1, H2, H1, H2, 70, 70, 130, 130, 130, 130, 1, 1, &st, &fl) == 0 && st_eq(st, "passed")) pass++;
    if (verify_behavior(H1, H1, H1, H1, 999, 70, 70, 70, 70, 70, 1, 1, &st, &fl) == 0 &&
        st_eq(st, "failed") && st_eq(fl, "debit-positive")) pass++;
    if (pass != 8) { put_e("SELFTEST_FAIL\n"); return 1; }
    put_s("SELFTEST_OK=8\n");
    return 0;
}

int main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc != 14 || !st_eq(argv[1], "verify")) {
        put_e("USAGE: verify snapA snapB recA recB bExp bObs dExp dObs pExp pObs hasD hasP\n");
        return 2;
    }
    int64_t bE, bO, dE, dO, pE, pO, hD, hP;
    if (!parse_i64(argv[6], &bE) || !parse_i64(argv[7], &bO) ||
        !parse_i64(argv[8], &dE) || !parse_i64(argv[9], &dO) ||
        !parse_i64(argv[10], &pE) || !parse_i64(argv[11], &pO) ||
        !parse_i64(argv[12], &hD) || !parse_i64(argv[13], &hP)) {
        put_e("ERR_PARSE\n");
        return 3;
    }
    const char *st = 0, *fl = "none";
    int rc = verify_behavior(argv[2], argv[3], argv[4], argv[5],
                             bE, bO, dE, dO, pE, pO, (int)hD, (int)hP, &st, &fl);
    if (rc != 0) {
        put_e(st); put_e("\n");
        return rc;
    }
    put_s(st); put_s(" "); put_s(fl); put_s("\n");
    return 0;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
