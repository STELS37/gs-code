/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-purchase-router.mjs
 * Canonical GS source: integration/greenchat/purchase-router.gs
 * Oracle: /srv/projects/green_chat/server/src/core/purchase_router.ts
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

static int64_t int_clamp(int64_t x, int64_t lo, int64_t hi) {
    return x < lo ? lo : (x > hi ? hi : x);
}

static int64_t implied_slippage_core(int64_t recv, int64_t min_recv) {
    if (recv < 1 || min_recv >= recv) return 0;
    int64_t loss = recv - min_recv;
    return (loss * 10000LL + recv - 1LL) / recv;
}

static int64_t compound_slippage_core(int64_t imp0, int64_t imp1) {
    int64_t c0 = int_clamp(imp0, 0, 10000);
    int64_t c1 = int_clamp(imp1, 0, 10000);
    int64_t ret0 = 10000 - c0;
    int64_t ret1 = (ret0 * (10000 - c1)) / 10000;
    return 10000 - ret1;
}

static int64_t within_economic_window_core(int64_t best_recv, int64_t recv, int64_t window_bp) {
    if (recv >= best_recv) return 1;
    return ((best_recv - recv) * 10000LL <= best_recv * window_bp) ? 1 : 0;
}

static int64_t compare_safety_core(
    int64_t a_risk, int64_t a_conf, int64_t a_liq, int64_t a_eta, int64_t a_slip, int64_t a_steps,
    int64_t b_risk, int64_t b_conf, int64_t b_liq, int64_t b_eta, int64_t b_slip, int64_t b_steps
) {
    if (a_risk < b_risk) return -1;
    if (a_risk > b_risk) return 1;
    if (a_conf > b_conf) return -1;
    if (a_conf < b_conf) return 1;
    if (a_liq > b_liq) return -1;
    if (a_liq < b_liq) return 1;
    if (a_eta < b_eta) return -1;
    if (a_eta > b_eta) return 1;
    if (a_slip < b_slip) return -1;
    if (a_slip > b_slip) return 1;
    if (a_steps < b_steps) return -1;
    if (a_steps > b_steps) return 1;
    return 0;
}

static int64_t ints_get(const int64_t *req, int len, int idx, int64_t defv) {
    if (idx < 0 || idx >= len) return defv;
    return req[idx];
}

static int64_t purchase_route_implied_slippage_bp(const int64_t *req, int len) {
    int64_t recv = ints_get(req, len, 0, -1);
    int64_t min_recv = ints_get(req, len, 1, -1);
    if (recv < 1 || recv > 1000000000LL || min_recv < 1 || min_recv > 1000000000LL) return -1;
    return implied_slippage_core(recv, min_recv);
}

static int64_t purchase_route_min_declared_slippage_bp(const int64_t *req, int len) {
    int64_t steps = ints_get(req, len, 0, -1);
    int64_t r0 = ints_get(req, len, 1, -1);
    int64_t m0 = ints_get(req, len, 2, -1);
    int64_t r1 = ints_get(req, len, 3, -1);
    int64_t m1 = ints_get(req, len, 4, -1);
    if (steps != 1 && steps != 2) return -1;
    if (r0 < 1 || r0 > 1000000000LL || m0 < 1 || m0 > r0) return -1;
    if (steps == 1) return implied_slippage_core(r0, m0);
    if (r1 < 1 || r1 > 1000000000LL || m1 < 1 || m1 > r1) return -1;
    return compound_slippage_core(implied_slippage_core(r0, m0), implied_slippage_core(r1, m1));
}

static int64_t purchase_route_compare_pair(const int64_t *req, int len) {
    int64_t best_recv = ints_get(req, len, 0, -1);
    int64_t window_bp = ints_get(req, len, 1, -1);
    int64_t a_recv = ints_get(req, len, 2, -1);
    int64_t a_risk = ints_get(req, len, 3, -1);
    int64_t a_conf = ints_get(req, len, 4, -1);
    int64_t a_liq = ints_get(req, len, 5, -1);
    int64_t a_eta = ints_get(req, len, 6, -1);
    int64_t a_slip = ints_get(req, len, 7, -1);
    int64_t a_steps = ints_get(req, len, 8, -1);
    int64_t b_recv = ints_get(req, len, 9, -1);
    int64_t b_risk = ints_get(req, len, 10, -1);
    int64_t b_conf = ints_get(req, len, 11, -1);
    int64_t b_liq = ints_get(req, len, 12, -1);
    int64_t b_eta = ints_get(req, len, 13, -1);
    int64_t b_slip = ints_get(req, len, 14, -1);
    int64_t b_steps = ints_get(req, len, 15, -1);

    if (best_recv < 1 || best_recv > 1000000000LL || window_bp < 0 || window_bp > 10000 ||
        a_recv < 1 || a_recv > 1000000000LL || b_recv < 1 || b_recv > 1000000000LL) {
        return -99;
    }
    int64_t near_a = within_economic_window_core(best_recv, a_recv, window_bp);
    int64_t near_b = within_economic_window_core(best_recv, b_recv, window_bp);
    if (near_a != near_b) return near_a == 1 ? -1 : 1;
    if (near_a == 1) {
        int64_t safety = compare_safety_core(a_risk, a_conf, a_liq, a_eta, a_slip, a_steps,
                                             b_risk, b_conf, b_liq, b_eta, b_slip, b_steps);
        if (safety != 0) return safety;
        if (a_recv > b_recv) return -1;
        if (a_recv < b_recv) return 1;
        return 0;
    }
    if (a_recv > b_recv) return -1;
    if (a_recv < b_recv) return 1;
    return compare_safety_core(a_risk, a_conf, a_liq, a_eta, a_slip, a_steps,
                               b_risk, b_conf, b_liq, b_eta, b_slip, b_steps);
}

static int64_t purchase_route_admit_single_hop(const int64_t *req, int len) {
    int64_t available = ints_get(req, len, 0, 0);
    int64_t capability = ints_get(req, len, 1, 0);
    int64_t rail = ints_get(req, len, 2, 0);
    int64_t intent_pay_asset = ints_get(req, len, 3, -1);
    int64_t intent_recv_asset = ints_get(req, len, 4, -1);
    int64_t route_pay_asset = ints_get(req, len, 5, -1);
    int64_t route_recv_asset = ints_get(req, len, 6, -1);
    int64_t intent_pay_amount = ints_get(req, len, 7, -1);
    int64_t route_pay_amount = ints_get(req, len, 8, -1);
    int64_t route_recv_amount = ints_get(req, len, 9, -1);
    int64_t quoted_at = ints_get(req, len, 10, -1);
    int64_t expires_at = ints_get(req, len, 11, -1);
    int64_t eta_sec = ints_get(req, len, 12, -1);
    int64_t conf_bp = ints_get(req, len, 13, -1);
    int64_t liq_bp = ints_get(req, len, 14, -1);
    int64_t risk_bp = ints_get(req, len, 15, -1);
    int64_t slip_bp = ints_get(req, len, 16, -1);
    int64_t now_sec = ints_get(req, len, 17, -1);
    int64_t min_val_sec = ints_get(req, len, 18, -1);
    int64_t intent_min_recv = ints_get(req, len, 19, -1);
    int64_t intent_max_slip = ints_get(req, len, 20, -1);
    int64_t intent_max_risk = ints_get(req, len, 21, -1);
    int64_t intent_min_conf = ints_get(req, len, 22, -1);
    int64_t intent_min_liq = ints_get(req, len, 23, -1);
    int64_t step_rail = ints_get(req, len, 24, 0);
    int64_t step_pay_amount = ints_get(req, len, 25, -1);
    int64_t step_recv_amount = ints_get(req, len, 26, -1);
    int64_t step_min_recv = ints_get(req, len, 27, -1);
    int64_t step_avail = ints_get(req, len, 28, 0);
    int64_t step_cap = ints_get(req, len, 29, 0);
    int64_t step_expires_at = ints_get(req, len, 30, -1);
    int64_t step_replay_safe = ints_get(req, len, 31, 0);

    if (available != 1) return 1;
    if (capability != 1) return 2;
    if (rail != 1 && rail != 2 && rail != 3) return 3;
    if (route_pay_asset != intent_pay_asset || route_recv_asset != intent_recv_asset) return 4;
    if (route_pay_amount != intent_pay_amount || route_pay_amount <= 0) return 5;
    if (route_recv_amount < 1 || route_recv_amount > 1000000000LL ||
        quoted_at < 0 || expires_at < quoted_at || eta_sec < 0 ||
        conf_bp < 0 || conf_bp > 10000 ||
        liq_bp < 0 || liq_bp > 10000 ||
        risk_bp < 0 || risk_bp > 10000 ||
        slip_bp < 0 || slip_bp > 10000) return 6;
    if (quoted_at > now_sec || expires_at <= now_sec) return 7;
    if (expires_at - now_sec < min_val_sec) return 8;
    if (intent_min_recv > 0 && route_recv_amount < intent_min_recv) return 5;
    if (step_rail != rail || step_pay_amount != route_pay_amount ||
        step_recv_amount != route_recv_amount || step_min_recv < 1 ||
        step_min_recv > step_recv_amount) return 9;
    if (intent_min_recv > 0 && step_min_recv < intent_min_recv) return 5;
    if (slip_bp < implied_slippage_core(step_recv_amount, step_min_recv)) return 6;
    if (intent_max_slip >= 0 && slip_bp > intent_max_slip) return 10;
    if (intent_max_risk >= 0 && risk_bp > intent_max_risk) return 11;
    if (intent_min_conf >= 0 && conf_bp < intent_min_conf) return 12;
    if (intent_min_liq >= 0 && liq_bp < intent_min_liq) return 13;
    if (step_avail != 1) return 14;
    if (step_cap != 1) return 15;
    if (step_expires_at < 0) return 9;
    if (step_expires_at <= now_sec || step_expires_at - now_sec < min_val_sec) return 16;
    if (step_expires_at < expires_at) return 9;
    if (step_replay_safe != 1) return 17;
    return 0;
}

static int run_selftest(void) {
    int ok = 0;
    int64_t imp1[2] = {10000, 9950};
    if (purchase_route_implied_slippage_bp(imp1, 2) == 50) ok++;
    int64_t imp2[2] = {1000, 999};
    if (purchase_route_implied_slippage_bp(imp2, 2) == 10) ok++;
    int64_t imp_bad[2] = {0, 100};
    if (purchase_route_implied_slippage_bp(imp_bad, 2) == -1) ok++;

    int64_t md1[5] = {1, 10000, 9900, 0, 0};
    if (purchase_route_min_declared_slippage_bp(md1, 5) == 100) ok++;
    int64_t md2[5] = {2, 10000, 9900, 10000, 9800};
    if (purchase_route_min_declared_slippage_bp(md2, 5) == 298) ok++;
    int64_t md_bad[5] = {3, 10000, 9900, 10000, 9800};
    if (purchase_route_min_declared_slippage_bp(md_bad, 5) == -1) ok++;

    int64_t cmp1[16] = {10000, 100, 9950, 100, 9000, 8000, 30, 50, 1, 10000, 200, 9500, 9000, 10, 10, 1};
    if (purchase_route_compare_pair(cmp1, 16) == -1) ok++;
    int64_t cmp2[16] = {10000, 50, 9900, 100, 9000, 8000, 30, 50, 1, 9960, 500, 5000, 5000, 90, 90, 2};
    if (purchase_route_compare_pair(cmp2, 16) == 1) ok++;

    int64_t adm_ok[32] = {1,1,1, 1,2,1,2, 1000,1000,10000, 100,200, 30,9000,8000,100,50, 120,10, 9900,100,200,8000,7000, 1,1000,10000,9950, 1,1,210,1};
    if (purchase_route_admit_single_hop(adm_ok, 32) == 0) ok++;
    int64_t adm_unavail[32] = {0,1,1, 1,2,1,2, 1000,1000,10000, 100,200, 30,9000,8000,100,50, 120,10, 9900,100,200,8000,7000, 1,1000,10000,9950, 1,1,210,1};
    if (purchase_route_admit_single_hop(adm_unavail, 32) == 1) ok++;
    int64_t adm_replay[32] = {1,1,1, 1,2,1,2, 1000,1000,10000, 100,200, 30,9000,8000,100,50, 120,10, 9900,100,200,8000,7000, 1,1000,10000,9950, 1,1,210,0};
    if (purchase_route_admit_single_hop(adm_replay, 32) == 17) ok++;

    if (ok == 11) {
        write_str(1, "SELFTEST_OK=11/11\n");
        return 0;
    }
    write_str(2, "SELFTEST_FAIL\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "usage: --selftest | --implied-slippage | --min-declared-slippage | --compare-pair | --admit-single-hop\n");
        return 2;
    }
    if (my_streq(argv[1], "--selftest")) return run_selftest();

    int n = argc - 2;
    int64_t args[36];
    if (n > 36) return 2;
    for (int i = 0; i < n; i++) {
        if (!parse_i64(argv[2 + i], &args[i])) {
            write_str(2, "invalid_int\n");
            return 2;
        }
    }

    if (my_streq(argv[1], "--implied-slippage")) {
        write_i64(1, purchase_route_implied_slippage_bp(args, n));
        return 0;
    }
    if (my_streq(argv[1], "--min-declared-slippage")) {
        write_i64(1, purchase_route_min_declared_slippage_bp(args, n));
        return 0;
    }
    if (my_streq(argv[1], "--compare-pair")) {
        write_i64(1, purchase_route_compare_pair(args, n));
        return 0;
    }
    if (my_streq(argv[1], "--admit-single-hop")) {
        write_i64(1, purchase_route_admit_single_hop(args, n));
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
