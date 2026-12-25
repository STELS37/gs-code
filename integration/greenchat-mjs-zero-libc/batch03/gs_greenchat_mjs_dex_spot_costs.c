/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-dex-spot-costs.mjs
 * Canonical GS source: integration/greenchat/dex-spot-costs.gs
 * Oracle: /srv/projects/green_chat/server/src/core/dex_spot_costs.ts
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

static int64_t ceil_fee_bp(int64_t amount, int64_t bp) {
    if (amount <= 0 || amount > 100000000LL || bp <= 0 || bp > 10000) return 0;
    return (amount * bp + 9999LL) / 10000LL;
}

static int64_t ceil_ratio(int64_t val, int64_t num, int64_t den) {
    if (val <= 0 || val > 2100000000000LL || num < 1 || num > 1000000LL || den < 1 || den > 1000000LL) return 0;
    return (val * num + den - 1LL) / den;
}

static int valid_inputs(const int64_t *req, int len) {
    if (len < 20) return 0;
    if (ints_get(req, len, 0, 0) < 1 || ints_get(req, len, 0, 0) > 100000000LL) return 0;
    if (ints_get(req, len, 1, -1) < 0 || ints_get(req, len, 1, -1) > 9999) return 0;
    if (ints_get(req, len, 2, 0) < 1 || ints_get(req, len, 2, 0) > 1000000LL) return 0;
    if (ints_get(req, len, 3, 0) < 1 || ints_get(req, len, 3, 0) > 1000000LL) return 0;
    if (ints_get(req, len, 4, -1) < 0 || ints_get(req, len, 4, -1) > 100000000LL) return 0;
    int64_t ac = ints_get(req, len, 5, -1);
    if (ac < 0 || ac > 2) return 0;
    if (ac >= 1) {
        if (ints_get(req, len, 6, 0) < 1 || ints_get(req, len, 6, 0) > 1000000LL) return 0;
        if (ints_get(req, len, 7, 0) < 1 || ints_get(req, len, 7, 0) > 1000000LL) return 0;
        if (ints_get(req, len, 8, -1) < 0 || ints_get(req, len, 8, -1) > 100000000LL) return 0;
    }
    if (ac >= 2) {
        if (ints_get(req, len, 9, 0) < 1 || ints_get(req, len, 9, 0) > 1000000LL) return 0;
        if (ints_get(req, len, 10, 0) < 1 || ints_get(req, len, 10, 0) > 1000000LL) return 0;
        if (ints_get(req, len, 11, -1) < 0 || ints_get(req, len, 11, -1) > 100000000LL) return 0;
    }
    if (ints_get(req, len, 12, -1) < 0 || ints_get(req, len, 12, -1) > 100000000LL) return 0;
    if (ints_get(req, len, 13, 0) < 1 || ints_get(req, len, 13, 0) > 1000000LL) return 0;
    if (ints_get(req, len, 14, 0) < 1 || ints_get(req, len, 14, 0) > 1000000LL) return 0;
    if (ints_get(req, len, 15, -1) < 0 || ints_get(req, len, 15, -1) > 100000000LL) return 0;
    if (ints_get(req, len, 16, -1) < 0 || ints_get(req, len, 16, -1) > 100000000LL) return 0;
    int64_t pbp = ints_get(req, len, 17, -1);
    int64_t ebp = ints_get(req, len, 18, -1);
    if (pbp < 0 || pbp > 10000 || ebp < 0 || ebp > 10000) return 0;
    if (pbp + ebp > 10000) return 0;
    int64_t fc = ints_get(req, len, 19, -1);
    if (fc < 0 || fc > 3) return 0;
    return 1;
}

static int64_t gcoin_to_fees(int64_t expected_fee) {
    if (expected_fee <= 0 || expected_fee > 100000000LL) return 0;
    return expected_fee - (expected_fee / 6LL);
}

static int64_t compute_earmarked_fee(const int64_t *req, int len) {
    int64_t expected_fee = ceil_fee_bp(ints_get(req, len, 0, 1), ints_get(req, len, 1, 0));
    int64_t canon = (ints_get(req, len, 19, 0) == 1) ? gcoin_to_fees(expected_fee) : 0;
    int64_t alloc = ceil_fee_bp(expected_fee, ints_get(req, len, 18, 0));
    return canon > alloc ? canon : alloc;
}

static int64_t gas_bound(int64_t gas, int64_t max_fee, int64_t extra) {
    if (gas < 1 || gas > 1000000LL || max_fee < 1 || max_fee > 1000000LL || extra < 0 || extra > 100000000LL) return 0;
    return gas * max_fee + extra;
}

static int64_t dex_cost_earmarked_fee(const int64_t *req, int len) {
    if (!valid_inputs(req, len)) return -1;
    return compute_earmarked_fee(req, len);
}

static int64_t dex_cost_total_budget(const int64_t *req, int len) {
    if (!valid_inputs(req, len)) return -1;
    int64_t swap_nat = gas_bound(ints_get(req, len, 2, 1), ints_get(req, len, 3, 1), ints_get(req, len, 4, 0));
    int64_t ac = ints_get(req, len, 5, 0);
    int64_t app0 = ac >= 1 ? gas_bound(ints_get(req, len, 6, 0), ints_get(req, len, 7, 0), ints_get(req, len, 8, 0)) : 0;
    int64_t app1 = ac >= 2 ? gas_bound(ints_get(req, len, 9, 0), ints_get(req, len, 10, 0), ints_get(req, len, 11, 0)) : 0;
    int64_t app_nat = app0 + app1;
    int64_t fail_nat = ints_get(req, len, 12, 0);
    int64_t val_nat = ints_get(req, len, 13, 1);
    int64_t val_buy = ints_get(req, len, 14, 1);
    int64_t net_u = ceil_ratio(swap_nat, val_buy, val_nat);
    int64_t app_u = ceil_ratio(app_nat, val_buy, val_nat);
    int64_t fail_u = ceil_ratio(fail_nat, val_buy, val_nat);
    int64_t infra_u = ints_get(req, len, 15, 0);
    int64_t expected_fee = ceil_fee_bp(ints_get(req, len, 0, 1), ints_get(req, len, 1, 0));
    int64_t partner_u = ints_get(req, len, 16, 0) + ceil_fee_bp(expected_fee, ints_get(req, len, 17, 0));
    int64_t ear_u = compute_earmarked_fee(req, len);
    return net_u + app_u + fail_u + infra_u + partner_u + ear_u;
}

static int run_selftest(void) {
    int ok = 0;
    int64_t gcoin[20] = {15000, 100, 100, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 1, 5, 2, 0, 0, 1};
    /* expected_fee=150, canon=150-25=125, alloc=0 => ear=125 */
    if (dex_cost_earmarked_fee(gcoin, 20) == 125) ok++;
    /* swap_nat=1000, net_u=100, app_u=0, fail_u=0, infra=5, partner=2, ear=125 => 232 */
    if (dex_cost_total_budget(gcoin, 20) == 232) ok++;

    int64_t bad[20];
    for (int i = 0; i < 20; i++) bad[i] = gcoin[i];
    bad[17] = 6000; bad[18] = 5000;
    if (dex_cost_earmarked_fee(bad, 20) == -1) ok++;
    if (dex_cost_total_budget(bad, 20) == -1) ok++;

    if (ok == 4) {
        write_str(1, "SELFTEST_OK=4/4\n");
        return 0;
    }
    write_str(2, "SELFTEST_FAIL\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "usage: --selftest | --total-budget <20 ints> | --earmarked-fee <20 ints>\n");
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

    if (my_streq(argv[1], "--total-budget")) {
        write_i64(1, dex_cost_total_budget(args, n));
        return 0;
    }
    if (my_streq(argv[1], "--earmarked-fee")) {
        write_i64(1, dex_cost_earmarked_fee(args, n));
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
