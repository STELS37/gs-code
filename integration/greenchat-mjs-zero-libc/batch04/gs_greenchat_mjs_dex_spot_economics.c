/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-dex-spot-economics.mjs
 * Canonical GS source: integration/greenchat/dex-spot-economics.gs
 * Oracle: /srv/projects/green_chat/server/src/core/dex_spot_economics.ts
 *
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 * -ffreestanding -nostdlib -nostartfiles -static
 */

#include <stdint.h>
#include <stddef.h>

#define SYS_write   1
#define SYS_exit_g  231

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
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

static void write_str(int fd, const char *s) {
    sc3(SYS_write, fd, (long)s, (long)my_strlen(s));
}

static void write_i64(int fd, int64_t v) {
    char buf[32];
    size_t n = 0;
    uint64_t u;
    if (v < 0) {
        buf[n++] = '-';
        u = (uint64_t)(-(v + 1)) + 1u;
    } else {
        u = (uint64_t)v;
    }
    if (u == 0) {
        buf[n++] = '0';
    } else {
        char tmp[32];
        size_t t = 0;
        while (u > 0) {
            tmp[t++] = (char)('0' + (u % 10u));
            u /= 10u;
        }
        while (t > 0) buf[n++] = tmp[--t];
    }
    buf[n++] = '\n';
    sc3(SYS_write, fd, (long)buf, (long)n);
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') { neg = 1; s++; }
    if (!*s) return 0;
    uint64_t v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (9223372036854775807ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
        s++;
    }
    if (neg) {
        if (v == 9223372036854775808ULL) *out = (-9223372036854775807LL - 1LL);
        else *out = -(int64_t)v;
    } else {
        *out = (int64_t)v;
    }
    return 1;
}

static int64_t ints_get(const int64_t *req, int len, int idx, int64_t defv) {
    if (idx < 0 || idx >= len) return defv;
    return req[idx];
}

static int valid_bool(int64_t v) {
    return v == 0 || v == 1;
}

static int64_t ceil_fee_bp(int64_t amount, int64_t bp) {
    if (amount <= 0 || amount > 100000000LL || bp <= 0 || bp >= 10000) return 0;
    return (amount * bp + 9999LL) / 10000LL;
}

static int valid_budget(const int64_t *req, int len) {
    int64_t has_b = ints_get(req, len, 9, -1);
    if (has_b == 0) return 1;
    if (has_b != 1) return 0;
    if (!valid_bool(ints_get(req, len, 10, -1))) return 0;
    int64_t c_obs = ints_get(req, len, 11, -1);
    int64_t c_exp = ints_get(req, len, 12, -1);
    int64_t now = ints_get(req, len, 4, -1);
    if (c_obs < 0 || c_obs > 100000000LL) return 0;
    if (c_exp < 1 || c_exp > 100000000LL || c_exp <= c_obs) return 0;
    if (c_obs > now) return 0;
    for (int i = 13; i <= 18; i++) {
        int64_t v = ints_get(req, len, i, -1);
        if (v < 0 || v > 100000000LL) return 0;
    }
    return 1;
}

static int valid_inputs(const int64_t *req, int len) {
    if (len < 19) return 0;
    int64_t buy = ints_get(req, len, 0, 0);
    int64_t min_buy = ints_get(req, len, 1, 0);
    int64_t q_obs = ints_get(req, len, 2, -1);
    int64_t q_exp = ints_get(req, len, 3, -1);
    int64_t now = ints_get(req, len, 4, -1);
    if (buy < 1 || buy > 100000000LL) return 0;
    if (min_buy < 1 || min_buy > 100000000LL || min_buy > buy) return 0;
    if (q_obs < 0 || q_obs > 100000000LL) return 0;
    if (q_exp < 1 || q_exp > 100000000LL || q_exp <= q_obs) return 0;
    if (now < 0 || now > 100000000LL || q_obs > now) return 0;
    if (ints_get(req, len, 5, -1) < 0 || ints_get(req, len, 5, -1) > 9999) return 0;
    if (ints_get(req, len, 6, -1) < 0 || ints_get(req, len, 6, -1) > 9999) return 0;
    int64_t has_min_net = ints_get(req, len, 7, -1);
    if (!valid_bool(has_min_net)) return 0;
    if (has_min_net == 1) {
        int64_t mn = ints_get(req, len, 8, 0);
        if (mn < 1 || mn > 100000000LL) return 0;
    }
    return valid_budget(req, len);
}

static int64_t platform_cost_budget(const int64_t *req, int len) {
    int64_t payer = ints_get(req, len, 10, 0);
    int64_t non_native = ints_get(req, len, 16, 0) + ints_get(req, len, 17, 0) + ints_get(req, len, 18, 0);
    if (payer == 1) return non_native;
    return ints_get(req, len, 13, 0) + ints_get(req, len, 14, 0) + ints_get(req, len, 15, 0) + non_native;
}

static int64_t dex_spot_economics_reason(const int64_t *req, int len) {
    if (!valid_inputs(req, len)) return -1;
    int64_t buy = ints_get(req, len, 0, 1);
    int64_t min_buy = ints_get(req, len, 1, 1);
    int64_t q_exp = ints_get(req, len, 3, 1);
    int64_t now = ints_get(req, len, 4, 0);
    int64_t taker_bp = ints_get(req, len, 5, 0);
    int64_t target_bp = ints_get(req, len, 6, 0);
    int64_t min_fee = ceil_fee_bp(min_buy, taker_bp);
    int64_t min_net = min_buy - min_fee;
    int64_t target_contrib = ceil_fee_bp(buy, target_bp);
    if (q_exp <= now) return 1;
    if (min_net <= 0) return 2;
    if (ints_get(req, len, 7, 0) == 1 && min_net < ints_get(req, len, 8, 1)) return 3;
    if (ints_get(req, len, 9, 0) == 0) return 4;
    if (ints_get(req, len, 12, 0) <= now) return 5;
    int64_t contrib = min_fee - platform_cost_budget(req, len);
    if (contrib <= 0 || contrib < target_contrib) return 6;
    return 0;
}

static int64_t dex_spot_min_contribution(const int64_t *req, int len) {
    if (!valid_inputs(req, len) || ints_get(req, len, 9, 0) == 0) return -1000000000LL;
    return ceil_fee_bp(ints_get(req, len, 1, 1), ints_get(req, len, 5, 0)) - platform_cost_budget(req, len);
}

static int run_selftest(void) {
    int ok = 0;
    /* min_buy=10000, taker_bp=100 => min_fee=100; total cost=99 => contrib=1, target=0 => eligible */
    int64_t elig[19] = {10000, 10000, 100, 200, 120, 100, 0, 0, 0, 1, 0, 100, 200, 50, 20, 10, 10, 5, 4};
    if (dex_spot_economics_reason(elig, 19) == 0) ok++;
    if (dex_spot_min_contribution(elig, 19) == 1) ok++;

    /* contrib == 0 with target_bp == 0 => margin_below_target (6) */
    int64_t zero[19];
    for (int i = 0; i < 19; i++) zero[i] = elig[i];
    zero[18] = 5;
    if (dex_spot_economics_reason(zero, 19) == 6) ok++;
    if (dex_spot_min_contribution(zero, 19) == 0) ok++;

    /* hasBudget=0 => costs_unknown (4), sentinel -1000000000 */
    int64_t nobudget[19];
    for (int i = 0; i < 19; i++) nobudget[i] = elig[i];
    nobudget[9] = 0;
    if (dex_spot_economics_reason(nobudget, 19) == 4) ok++;
    if (dex_spot_min_contribution(nobudget, 19) == -1000000000LL) ok++;

    if (ok == 6) {
        write_str(1, "SELFTEST_OK=6/6\n");
        return 0;
    }
    write_str(2, "SELFTEST_FAIL\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "usage: --selftest | --reason <19 ints> | --min-contribution <19 ints>\n");
        return 2;
    }
    if (my_streq(argv[1], "--selftest")) return run_selftest();

    int n = argc - 2;
    int64_t args[24];
    if (n > 24) return 2;
    for (int i = 0; i < n; i++) {
        if (!parse_i64(argv[2 + i], &args[i])) {
            write_str(2, "invalid_int\n");
            return 2;
        }
    }

    if (my_streq(argv[1], "--reason")) {
        write_i64(1, dex_spot_economics_reason(args, n));
        return 0;
    }
    if (my_streq(argv[1], "--min-contribution")) {
        write_i64(1, dex_spot_min_contribution(args, n));
        return 0;
    }
    write_str(2, "invalid_mode\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile (
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %eax, %edi\n"
        "mov $231, %eax\n"
        "syscall\n"
    );
}
