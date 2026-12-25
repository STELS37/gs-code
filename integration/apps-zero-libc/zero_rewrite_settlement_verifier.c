/*
 * zero_rewrite_settlement_verifier.c — Standalone zero-libc ELF64 replacement
 * for the pure-logic settlement & domain-precondition contracts defined in
 * integration/migration-native-elf/verify-zero-rewrite.mjs.
 *
 * Links selfhost-pure-gs/runtime/gs_rt_fs.s and gs_rt_arena.s.
 * No libc, no dynamic linker, no heap allocations.
 */

typedef unsigned char      u8;
typedef signed long long   i64;
typedef unsigned long long u64;

extern long gs_sys_read(long fd, void *buf, unsigned long count);
extern long gs_sys_write_all(long fd, const void *buf, unsigned long count);
extern void gs_arena_init(void *a, void *buf, unsigned long cap);
extern void gs_arena_append_cstr(void *a, const char *s);
extern void gs_arena_append_u64_dec(void *a, unsigned long val);
extern void gs_arena_append_i64_dec(void *a, long val);

#define IN_CAP  4096
#define OUT_CAP 4096

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} GsArena;

static u8 g_in[IN_CAP];
static u8 g_out[OUT_CAP];

static int cstr_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static i64 i64_min(i64 a, i64 b) { return a < b ? a : b; }
static i64 i64_max(i64 a, i64 b) { return a > b ? a : b; }
static i64 i64_abs(i64 a) { return a < 0 ? -a : a; }

static i64 clamp_i64(i64 v, i64 lo, i64 hi) {
    if (v < lo) return lo;
    if (v > hi) return hi;
    return v;
}

/* 1. py_wallet_payout_net(amount, min_fee, max_res) */
static int fn_py_wallet_payout_net(i64 amount, i64 min_fee, i64 max_res, i64 *out) {
    if (amount < 0 || amount > 100000000LL) return 0;
    if (min_fee < 0 || min_fee > 10000000LL) return 0;
    if (max_res < 0 || max_res > 10000000LL) return 0;
    if (amount < min_fee) return 0;
    if (amount > min_fee + max_res + 1000000LL) return 0;
    i64 avail = amount - min_fee;
    i64 net = i64_min(avail, 1000000LL);
    i64 res = i64_max(0LL, net);
    if (!(res >= 0 && res <= 1000000LL && res <= amount)) return -1;
    *out = res;
    return 1;
}

/* 2. py_risk_delta(expected, actual, buffer) */
static int fn_py_risk_delta(i64 expected, i64 actual, i64 buffer, i64 *out) {
    if (expected < 0 || expected > 50000LL) return 0;
    if (actual < 0 || actual > 50000LL) return 0;
    if (buffer < 0 || buffer > 5000LL) return 0;
    i64 gap = i64_abs(expected - actual);
    i64 adj = gap - buffer;
    i64 res = i64_min(50000LL, i64_max(0LL, adj));
    if (!(res >= 0 && res <= 50000LL)) return -1;
    *out = res;
    return 1;
}

/* 3. py_tiered_withdrawal(vip, requested) */
static int fn_py_tiered_withdrawal(i64 vip, i64 requested, i64 *out) {
    if (vip != 0 && vip != 1) return 0;
    if (requested < 0 || requested > 5000000LL) return 0;
    i64 cap = vip ? 5000000LL : 500000LL;
    i64 res = i64_min(requested, cap);
    if (!(res >= 0 && res <= requested)) return -1;
    *out = res;
    return 1;
}

/* 4. ts_escrow_seller_payout(total, min_seller, max_fee) */
static int fn_ts_escrow_seller_payout(i64 total, i64 min_seller, i64 max_fee, i64 *out) {
    if (total < 0 || total > 100000000LL) return 0;
    if (min_seller < 0 || min_seller > 100000000LL) return 0;
    if (max_fee < 0 || max_fee > 10000000LL) return 0;
    if (total < min_seller) return 0;
    if (total > min_seller + max_fee + 5000000LL) return 0;
    i64 after_fee = total - max_fee;
    i64 base = after_fee > min_seller ? after_fee : min_seller;
    i64 res = clamp_i64(base, min_seller, total);
    if (!(res >= min_seller && res <= total)) return -1;
    *out = res;
    return 1;
}

/* 5. ts_fee_schedule(amount, vip) */
static int fn_ts_fee_schedule(i64 amount, i64 vip, i64 *out) {
    if (vip != 0 && vip != 1) return 0;
    if (amount < 0 || amount > 100000000LL) return 0;
    i64 base = vip ? 50LL : 250LL;
    i64 capped = amount < base ? amount : base;
    i64 res = capped < 0 ? 0 : capped;
    if (!(res >= 0 && res <= amount && res <= 250LL)) return -1;
    *out = res;
    return 1;
}

/* 6. ts_net_balance(deposit, fee, vip) */
static int fn_ts_net_balance(i64 deposit, i64 fee, i64 vip, i64 *out) {
    if (vip != 0 && vip != 1) return 0;
    if (deposit < 0 || deposit > 100000000LL) return 0;
    if (fee < 0 || fee > 10000000LL) return 0;
    i64 bonus = vip ? 100LL : 0LL;
    i64 raw = deposit - fee + bonus;
    i64 res = clamp_i64(raw, 0LL, 100000000LL);
    if (!(res >= 0 && res <= 100000000LL)) return -1;
    *out = res;
    return 1;
}

static int parse_i64(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    } else if (*s == '+') {
        s++;
    }
    if (!*s) return 0;
    u64 v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        u64 d = (u64)(*s - '0');
        if (v > (9223372036854775807ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
        s++;
    }
    *out = neg ? -(i64)v : (i64)v;
    return 1;
}

static void emit_eval(int rc, i64 val, const char *err) {
    GsArena a;
    gs_arena_init(&a, g_out, OUT_CAP);
    if (rc == 1) {
        gs_arena_append_cstr(&a, "{\"status\":\"ok\",\"result\":");
        gs_arena_append_i64_dec(&a, (long)val);
        gs_arena_append_cstr(&a, "}\n");
    } else if (rc == 0) {
        gs_arena_append_cstr(&a, "{\"status\":\"rejected\",\"reason\":\"out_of_domain\"}\n");
    } else {
        gs_arena_append_cstr(&a, "{\"status\":\"error\",\"reason\":\"");
        gs_arena_append_cstr(&a, err ? err : "invalid");
        gs_arena_append_cstr(&a, "\"}\n");
    }
    gs_sys_write_all(1, g_out, a.pos);
}

static int run_self_test(void) {
    i64 out = 0;
    u64 ok_cases = 0, ood_cases = 0;

    /* py_wallet_payout_net */
    i64 w_in[4][4] = {
        {0, 0, 0, 0},
        {1000000, 0, 0, 1000000},
        {1500000, 200000, 500000, 1000000},
        {21000000, 10000000, 10000000, 1000000}
    };
    for (int i = 0; i < 4; i++) {
        if (fn_py_wallet_payout_net(w_in[i][0], w_in[i][1], w_in[i][2], &out) != 1 || out != w_in[i][3]) return 1;
        ok_cases++;
    }
    if (fn_py_wallet_payout_net(2000001, 500000, 500000, &out) != 0) return 1;
    ood_cases++;
    if (fn_py_wallet_payout_net(100, 200, 500, &out) != 0) return 1;
    ood_cases++;

    /* py_risk_delta */
    i64 r_in[4][4] = {
        {1000, 1000, 100, 0},
        {5000, 2000, 500, 2500},
        {2000, 9000, 1000, 6000},
        {0, 50000, 0, 50000}
    };
    for (int i = 0; i < 4; i++) {
        if (fn_py_risk_delta(r_in[i][0], r_in[i][1], r_in[i][2], &out) != 1 || out != r_in[i][3]) return 1;
        ok_cases++;
    }
    if (fn_py_risk_delta(-1, 0, 0, &out) != 0) return 1;
    ood_cases++;
    if (fn_py_risk_delta(50001, 0, 0, &out) != 0) return 1;
    ood_cases++;

    /* py_tiered_withdrawal */
    i64 t_in[6][3] = {
        {0, 0, 0}, {0, 400000, 400000}, {0, 1200000, 500000},
        {1, 0, 0}, {1, 1200000, 1200000}, {1, 5000000, 5000000}
    };
    for (int i = 0; i < 6; i++) {
        if (fn_py_tiered_withdrawal(t_in[i][0], t_in[i][1], &out) != 1 || out != t_in[i][2]) return 1;
        ok_cases++;
    }
    if (fn_py_tiered_withdrawal(0, -1, &out) != 0) return 1;
    ood_cases++;
    if (fn_py_tiered_withdrawal(1, 5000001, &out) != 0) return 1;
    ood_cases++;

    /* ts_escrow_seller_payout */
    i64 e_in[4][4] = {
        {0, 0, 0, 0},
        {10000000, 4000000, 2000000, 8000000},
        {60000000, 50000000, 5000000, 55000000},
        {100000000, 95000000, 5000000, 95000000}
    };
    for (int i = 0; i < 4; i++) {
        if (fn_ts_escrow_seller_payout(e_in[i][0], e_in[i][1], e_in[i][2], &out) != 1 || out != e_in[i][3]) return 1;
        ok_cases++;
    }
    if (fn_ts_escrow_seller_payout(20000000, 10000000, 1000000, &out) != 0) return 1;
    ood_cases++;
    if (fn_ts_escrow_seller_payout(100, 200, 0, &out) != 0) return 1;
    ood_cases++;

    /* ts_fee_schedule */
    i64 f_in[6][3] = {
        {0, 0, 0}, {100, 0, 100}, {500, 0, 250},
        {0, 1, 0}, {25, 1, 25}, {500, 1, 50}
    };
    for (int i = 0; i < 6; i++) {
        if (fn_ts_fee_schedule(f_in[i][0], f_in[i][1], &out) != 1 || out != f_in[i][2]) return 1;
        ok_cases++;
    }
    if (fn_ts_fee_schedule(-1, 0, &out) != 0) return 1;
    ood_cases++;
    if (fn_ts_fee_schedule(100000001, 1, &out) != 0) return 1;
    ood_cases++;

    /* ts_net_balance */
    i64 n_in[5][4] = {
        {0, 0, 0, 0},
        {1000, 250, 0, 750},
        {1000, 250, 1, 850},
        {100, 500, 0, 0},
        {100000000, 0, 1, 100000000}
    };
    for (int i = 0; i < 5; i++) {
        if (fn_ts_net_balance(n_in[i][0], n_in[i][1], n_in[i][2], &out) != 1 || out != n_in[i][3]) return 1;
        ok_cases++;
    }
    if (fn_ts_net_balance(-5, 0, 0, &out) != 0) return 1;
    ood_cases++;
    if (fn_ts_net_balance(100000001, 0, 1, &out) != 0) return 1;
    ood_cases++;

    GsArena a;
    gs_arena_init(&a, g_out, OUT_CAP);
    gs_arena_append_cstr(&a, "{\"schema\":\"gs-zero-rewrite-settlement-v1\",\"functions\":6,\"cases_passed\":");
    gs_arena_append_u64_dec(&a, ok_cases);
    gs_arena_append_cstr(&a, ",\"ood_rejected\":");
    gs_arena_append_u64_dec(&a, ood_cases);
    gs_arena_append_cstr(&a, ",\"status\":\"ok\"}\n");
    gs_sys_write_all(1, g_out, a.pos);
    return 0;
}

int main_entry(int argc, char **argv) {
    if (argc < 2) {
        emit_eval(-1, 0, "missing_command");
        return 2;
    }
    const char *cmd = argv[1];
    if (cstr_eq(cmd, "--self-test")) {
        return run_self_test();
    }
    i64 a0 = 0, a1 = 0, a2 = 0, out = 0;
    int rc = -1;
    if (cstr_eq(cmd, "py_wallet_payout_net")) {
        if (argc != 5 || !parse_i64(argv[2], &a0) || !parse_i64(argv[3], &a1) || !parse_i64(argv[4], &a2)) {
            emit_eval(-1, 0, "bad_args");
            return 2;
        }
        rc = fn_py_wallet_payout_net(a0, a1, a2, &out);
    } else if (cstr_eq(cmd, "py_risk_delta")) {
        if (argc != 5 || !parse_i64(argv[2], &a0) || !parse_i64(argv[3], &a1) || !parse_i64(argv[4], &a2)) {
            emit_eval(-1, 0, "bad_args");
            return 2;
        }
        rc = fn_py_risk_delta(a0, a1, a2, &out);
    } else if (cstr_eq(cmd, "py_tiered_withdrawal")) {
        if (argc != 4 || !parse_i64(argv[2], &a0) || !parse_i64(argv[3], &a1)) {
            emit_eval(-1, 0, "bad_args");
            return 2;
        }
        rc = fn_py_tiered_withdrawal(a0, a1, &out);
    } else if (cstr_eq(cmd, "ts_escrow_seller_payout")) {
        if (argc != 5 || !parse_i64(argv[2], &a0) || !parse_i64(argv[3], &a1) || !parse_i64(argv[4], &a2)) {
            emit_eval(-1, 0, "bad_args");
            return 2;
        }
        rc = fn_ts_escrow_seller_payout(a0, a1, a2, &out);
    } else if (cstr_eq(cmd, "ts_fee_schedule")) {
        if (argc != 4 || !parse_i64(argv[2], &a0) || !parse_i64(argv[3], &a1)) {
            emit_eval(-1, 0, "bad_args");
            return 2;
        }
        rc = fn_ts_fee_schedule(a0, a1, &out);
    } else if (cstr_eq(cmd, "ts_net_balance")) {
        if (argc != 5 || !parse_i64(argv[2], &a0) || !parse_i64(argv[3], &a1) || !parse_i64(argv[4], &a2)) {
            emit_eval(-1, 0, "bad_args");
            return 2;
        }
        rc = fn_ts_net_balance(a0, a1, a2, &out);
    } else {
        emit_eval(-1, 0, "unknown_function");
        return 2;
    }

    (void)g_in;
    emit_eval(rc, out, rc < 0 ? "postcondition_failed" : 0);
    return rc == 1 ? 0 : (rc == 0 ? 3 : 2);
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "xor %%rbp, %%rbp\n\t"
        "mov (%%rsp), %%edi\n\t"
        "lea 8(%%rsp), %%rsi\n\t"
        "and $-16, %%rsp\n\t"
        "call main_entry\n\t"
        "mov %%eax, %%edi\n\t"
        "mov $60, %%eax\n\t"
        "syscall\n\t"
        :
        :
        : "memory"
    );
}
