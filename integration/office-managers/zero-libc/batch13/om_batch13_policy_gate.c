/*
 * om_batch13_policy_gate.c — Standalone zero-libc ELF64 policy gate for
 * Office Managers Integration Batch 13:
 *   1. bank-economic-policy (6 entrypoints)
 *   2. commercial-cargo-risk (5 entrypoints)
 *   3. commercial-financing (4 entrypoints)
 *
 * Links /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s
 * ABI:
 *   argv[1] = entrypoint name (or "--list")
 *   stdin   = int64_le len + len * int32_le args (max buffer 256 B, max len 60)
 *   stdout  = int64_le result (-1 fail-closed on empty/short/malformed/OOB;
 *             -2 for bank_unknown_gate_mask on cls >= 2)
 *   exit    = 0 on evaluated decision, 2 on bad CLI / unknown entrypoint
 */

#include <stdint.h>

extern int64_t gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int64_t gs_mem_eq(const void *a, const void *b, uint64_t n);

static int str_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la) != 0;
}

static uint64_t read_u64_le(const uint8_t *p) {
    uint64_t v = 0;
    for (int i = 0; i < 8; i++) v |= ((uint64_t)p[i]) << (i * 8);
    return v;
}

static int32_t read_i32_le(const uint8_t *p) {
    uint32_t v = ((uint32_t)p[0])
               | ((uint32_t)p[1] << 8)
               | ((uint32_t)p[2] << 16)
               | ((uint32_t)p[3] << 24);
    return (int32_t)v;
}

static void write_i64_out(int64_t val) {
    uint8_t out[8];
    uint64_t u = (uint64_t)val;
    for (int i = 0; i < 8; i++) out[i] = (uint8_t)((u >> (i * 8)) & 0xffu);
    (void)gs_sys_write_all(1, out, 8);
}

static int is_bool(int32_t v) { return v == 0 || v == 1; }
static int tri_ok(int32_t v) { return v >= 0 && v <= 2; }
static int cost_state_ok(int32_t v) { return v >= 0 && v <= 3; }
static int money_nonneg_ok(int64_t v) { return v >= 0 && v <= 1000000000LL; }
static int money_pos_ok(int64_t v) { return v >= 1 && v <= 1000000000LL; }

/* ---------- Module 1: bank-economic-policy ---------- */

static int cost_pair_ok(int32_t state, int32_t amt) {
    if (!cost_state_ok(state) || !money_nonneg_ok(amt)) return 0;
    return state == 3 ? (amt >= 0) : (amt == 0);
}

static int bank_args_valid(const int32_t *a) {
    return is_bool(a[0]) && tri_ok(a[1]) &&
           cost_pair_ok(a[2], a[3]) && money_pos_ok(a[4]) &&
           cost_pair_ok(a[5], a[6]) && money_pos_ok(a[7]) &&
           is_bool(a[8]) && tri_ok(a[9]) && tri_ok(a[10]) &&
           tri_ok(a[11]) && tri_ok(a[12]) && tri_ok(a[13]) && tri_ok(a[14]);
}

static int64_t bank_unknown_mask_raw(const int32_t *a) {
    int64_t m = 0;
    if (a[1] != 1) m += 1;
    if (a[2] != 1 && a[2] != 3) m += 2;
    if (a[5] != 1 && a[5] != 3) m += 4;
    if (a[9] != 1) m += 8;
    if (a[10] != 1) m += 16;
    if (a[11] != 1) m += 32;
    if (a[12] != 1) m += 64;
    if (a[13] != 1) m += 128;
    if (a[14] != 1) m += 256;
    return m;
}

static int64_t bank_fit_classify_impl(const int32_t *a) {
    if (!bank_args_valid(a)) return -1;
    if (a[0] == 1) return 3;
    if (a[1] == 2) return 3;
    if (a[2] == 2) return 3;
    if (a[2] == 3 && a[3] > a[4]) return 3;
    if (a[5] == 2) return 3;
    if (a[5] == 3 && a[6] > a[7]) return 3;
    if (a[8] == 1) return 3;
    if (a[9] == 2) return 2;
    if (a[10] == 2) return 2;
    if (a[11] == 2 || a[12] == 2) return 3;
    if (a[13] == 2) return 3;
    if (a[14] == 2) return 3;
    return bank_unknown_mask_raw(a) > 0 ? 1 : 0;
}

static int64_t cls_to_delta(int64_t cls) {
    if (cls < 0 || cls > 3) return -1;
    if (cls == 0) return 35;
    if (cls == 1) return -60;
    if (cls == 2) return -200;
    return -1000;
}

static int64_t bank_fit_classify(int64_t n, const int32_t *a) {
    if (n < 15) return -1;
    return bank_fit_classify_impl(a);
}

static int64_t bank_priority_delta(int64_t n, const int32_t *a) {
    return cls_to_delta(bank_fit_classify(n, a));
}

static int64_t bank_unknown_gate_mask(int64_t n, const int32_t *a) {
    if (n < 15 || !bank_args_valid(a)) return -1;
    int64_t cls = bank_fit_classify_impl(a);
    if (cls >= 2) return -2;
    return bank_unknown_mask_raw(a);
}

static int64_t bank_app_fit_classify(int64_t n, const int32_t *a) {
    if (n < 21) return -1;
    if (!is_bool(a[0]) || !is_bool(a[1]) || !tri_ok(a[2]) || !tri_ok(a[3]) ||
        !tri_ok(a[4]) || !tri_ok(a[5]) || !bank_args_valid(a + 6)) {
        return -1;
    }
    if (a[0] == 0 || a[1] == 0) return 1;
    if (a[2] == 2 || a[3] == 2 || a[4] == 1 || a[5] == 1) return 3;
    int64_t base = bank_fit_classify_impl(a + 6);
    if (base >= 2) return base;
    if (a[2] != 1 || a[3] != 1 || a[4] != 2 || a[5] != 2) return 1;
    return base;
}

static int64_t bank_app_priority_delta(int64_t n, const int32_t *a) {
    return cls_to_delta(bank_app_fit_classify(n, a));
}

static int64_t bank_locked_balance_fit(int64_t n, const int32_t *a) {
    if (n < 3) return -1;
    if (!is_bool(a[0]) || !money_nonneg_ok(a[1]) || !is_bool(a[2]) ||
        (a[0] == 0 && a[1] != 0)) {
        return -1;
    }
    return (a[0] == 1 && a[2] == 0 && a[1] >= 1000000) ? 1 : 0;
}

/* ---------- Module 2: commercial-cargo-risk ---------- */

static int32_t cr_mult_x100(int32_t code) {
    switch (code) {
        case 1: return 145; case 2: return 190; case 3: return 235; case 4: return 190;
        case 5: return 140; case 6: return 190; case 7: return 255; case 8: return 190;
        case 9: return 150; case 10: return 195; case 11: return 260; case 12: return 195;
        case 13: return 135; case 14: return 140; case 15: return 125; case 16: return 130;
        case 17: return 130; case 18: return 125;
        default: return 0;
    }
}

static int32_t cr_family(int32_t code) {
    if (code >= 1 && code <= 4) return 1;
    if (code >= 5 && code <= 8) return 2;
    if (code >= 9 && code <= 12) return 3;
    if (code >= 13 && code <= 18) return code - 9;
    return 0;
}

static int64_t cr_round_half_up_div(int64_t num, int64_t den) {
    if (den <= 0) return 0;
    return (num + den / 2) / den;
}

static int64_t cr_max2(int64_t a, int64_t b) { return a >= b ? a : b; }

static int32_t cr_check_factor(int32_t c, int32_t incl, int32_t dup) {
    if (c < 1 || c > 18) return 3;
    if (dup == 1) return 5;
    if (incl < 0 || incl > 1) return 4;
    return 0;
}

static int64_t cr_status_impl(const int32_t *a) {
    int32_t mode = a[0], base = a[1], sep = a[2], n = a[3];
    if (mode != 1) return 1;
    if (n < 1 || n > 4) return 2;
    int32_t fams[4] = {0, 0, 0, 0};
    for (int i = 0; i < n; i++) {
        int32_t c = a[4 + i * 2];
        int32_t incl = a[5 + i * 2];
        int32_t f = cr_family(c);
        int32_t dup = 0;
        for (int j = 0; j < i; j++) {
            if (fams[j] == f) dup = 1;
        }
        int32_t st = cr_check_factor(c, incl, dup);
        if (st != 0) return st;
        fams[i] = f;
    }
    if (base <= 0 || sep < 0) return 6;
    if (sep > base) return 7;
    return 0;
}

static int64_t cr_factor_x10000_impl(const int32_t *a) {
    int32_t n = a[3];
    int64_t m[4] = {0, 0, 0, 0};
    for (int i = 0; i < n; i++) {
        if (a[5 + i * 2] == 0) m[i] = cr_mult_x100(a[4 + i * 2]);
    }
    int64_t top = cr_max2(cr_max2(m[0], m[1]), cr_max2(m[2], m[3]));
    if (top == 0) return 10000;
    int64_t sum_e = 0;
    for (int i = 0; i < 4; i++) {
        if (m[i] > 0) sum_e += (m[i] - 100);
    }
    int64_t other_excess = sum_e - (top - 100);
    int64_t raw = top * 100 + 30 * other_excess;
    return raw > 32000 ? 32000 : raw;
}

static int64_t cr_premium_impl(int64_t base, int64_t sep, int64_t fx) {
    return cr_round_half_up_div((base - sep) * (fx - 10000), 10000);
}

static int64_t cr_protected_delta_impl(int64_t base, int64_t sep, int64_t fx) {
    return cr_round_half_up_div((base - sep) * (fx - 10000) * 55, 1000000);
}

static int64_t cargo_risk_status_code(int64_t n, const int32_t *a) {
    if (n < 12) return -1;
    return cr_status_impl(a);
}

static int64_t cargo_risk_multiplier_x10000(int64_t n, const int32_t *a) {
    if (n < 12 || cr_status_impl(a) != 0) return -1;
    return cr_factor_x10000_impl(a);
}

static int64_t cargo_risk_premium_rub(int64_t n, const int32_t *a) {
    if (n < 12 || cr_status_impl(a) != 0) return -1;
    return cr_premium_impl(a[1], a[2], cr_factor_x10000_impl(a));
}

static int64_t cargo_risk_adjusted_rub(int64_t n, const int32_t *a) {
    if (n < 12 || cr_status_impl(a) != 0) return -1;
    return (int64_t)a[1] + cr_premium_impl(a[1], a[2], cr_factor_x10000_impl(a));
}

static int64_t cargo_risk_protected_rub(int64_t n, const int32_t *a) {
    if (n < 12 || cr_status_impl(a) != 0) return -1;
    return (int64_t)a[1] + cr_protected_delta_impl(a[1], a[2], cr_factor_x10000_impl(a));
}

/* ---------- Module 3: commercial-financing ---------- */

static int64_t cf_round_div(int64_t num, int64_t den) {
    if (den <= 0 || num < 0) return 0;
    return (num + den / 2) / den;
}

static int64_t cf_mul_s(int64_t a, int64_t b) {
    if (a <= 0 || b <= 0 || a > 3000000000LL || b > 3000000000LL) return 0;
    return cf_round_div(a * b, 100000000LL);
}

static int64_t cf_mul_e9(int64_t a, int64_t b) {
    if (a <= 0 || b <= 0 || a > 3000000000LL || b > 3000000000LL) return 0;
    return cf_round_div(a * b, 1000000000LL);
}

static int64_t cf_ln1p_e9(int64_t rate_bp) {
    if (rate_bp <= 0 || rate_bp >= 20000) return 0;
    int64_t t = cf_round_div(rate_bp * 1000000000LL, 20000 + rate_bp);
    int64_t t2 = cf_mul_e9(t, t);
    int64_t p3 = cf_mul_e9(t, t2);
    int64_t p5 = cf_mul_e9(p3, t2);
    int64_t p7 = cf_mul_e9(p5, t2);
    int64_t p9 = cf_mul_e9(p7, t2);
    int64_t p11 = cf_mul_e9(p9, t2);
    int64_t p13 = cf_mul_e9(p11, t2);
    int64_t p15 = cf_mul_e9(p13, t2);
    int64_t p17 = cf_mul_e9(p15, t2);
    int64_t p19 = cf_mul_e9(p17, t2);
    int64_t p21 = cf_mul_e9(p19, t2);
    return 2 * (t
        + cf_round_div(p3, 3) + cf_round_div(p5, 5) + cf_round_div(p7, 7)
        + cf_round_div(p9, 9) + cf_round_div(p11, 11) + cf_round_div(p13, 13)
        + cf_round_div(p15, 15) + cf_round_div(p17, 17) + cf_round_div(p19, 19)
        + cf_round_div(p21, 21));
}

static int64_t cf_exp_e8(int64_t x_e8) {
    if (x_e8 <= 0 || x_e8 > 400000000LL) return 100000000LL;
    int64_t h = cf_round_div(x_e8, 16);
    int64_t h2 = cf_mul_s(h, h);
    int64_t h3 = cf_mul_s(h2, h);
    int64_t h4 = cf_mul_s(h3, h);
    int64_t h5 = cf_mul_s(h4, h);
    int64_t h6 = cf_mul_s(h5, h);
    int64_t y0 = 100000000LL + h + cf_round_div(h2, 2) + cf_round_div(h3, 6)
               + cf_round_div(h4, 24) + cf_round_div(h5, 120) + cf_round_div(h6, 720);
    int64_t y1 = cf_mul_s(y0, y0);
    int64_t y2 = cf_mul_s(y1, y1);
    int64_t y3 = cf_mul_s(y2, y2);
    return cf_mul_s(y3, y3);
}

static int64_t cf_exp_e9_small(int64_t x_e9) {
    if (x_e9 <= 0 || x_e9 > 1200000000LL) return 1000000000LL;
    int64_t h = cf_round_div(x_e9, 32);
    int64_t h2 = cf_mul_e9(h, h);
    int64_t h3 = cf_mul_e9(h2, h);
    int64_t h4 = cf_mul_e9(h3, h);
    int64_t h5 = cf_mul_e9(h4, h);
    int64_t h6 = cf_mul_e9(h5, h);
    int64_t y0 = 1000000000LL + h + cf_round_div(h2, 2) + cf_round_div(h3, 6)
               + cf_round_div(h4, 24) + cf_round_div(h5, 120) + cf_round_div(h6, 720);
    int64_t y1 = cf_mul_e9(y0, y0);
    int64_t y2 = cf_mul_e9(y1, y1);
    int64_t y3 = cf_mul_e9(y2, y2);
    int64_t y4 = cf_mul_e9(y3, y3);
    return cf_mul_e9(y4, y4);
}

static int64_t cf_factor_ppm_impl(int64_t rate_bp, int64_t days) {
    if (days <= 0 || days > 1095 || rate_bp <= 0 || rate_bp >= 20000) return 0;
    int64_t ln_u = cf_ln1p_e9(rate_bp);
    int64_t x_e9 = (ln_u < 0 || ln_u > 1200000000LL) ? 0 : cf_round_div(ln_u * days, 365);
    if (x_e9 <= 1200000000LL) {
        int64_t diff9 = cf_exp_e9_small(x_e9) - 1000000000LL;
        return diff9 <= 0 ? 0 : cf_round_div(diff9, 1000);
    }
    int64_t diff8 = cf_exp_e8(cf_round_div(x_e9, 10)) - 100000000LL;
    return diff8 <= 0 ? 0 : cf_round_div(diff8, 100);
}

static int64_t cf_cost_impl(int64_t cost, int64_t rate_bp, int64_t days) {
    if (cost <= 0 || cost > 1000000000LL || days <= 0 || days > 1095 ||
        rate_bp <= 0 || rate_bp >= 20000) {
        return 0;
    }
    int64_t ln_u = cf_ln1p_e9(rate_bp);
    int64_t x_e9 = (ln_u < 0 || ln_u > 1200000000LL) ? 0 : cf_round_div(ln_u * days, 365);
    if (x_e9 <= 1200000000LL) {
        int64_t diff9 = cf_exp_e9_small(x_e9) - 1000000000LL;
        return (diff9 <= 0 || diff9 > 5000000000LL) ? 0 : cf_round_div(cost * diff9, 1000000000LL);
    }
    int64_t diff8 = cf_exp_e8(cf_round_div(x_e9, 10)) - 100000000LL;
    return (diff8 <= 0 || diff8 > 5000000000LL) ? 0 : cf_round_div(cost * diff8, 100000000LL);
}

static int64_t cf_status_impl(const int32_t *a) {
    int32_t cost = a[0], days = a[1], has_snap = a[2], schema_ok = a[3], rate_bp = a[4];
    int32_t ccy_ok = a[5], basis_ok = a[6], has_src = a[7], auth_firm = a[8];
    int32_t obs_valid = a[9], obs_future = a[10], vu_pres = a[11], vu_nonpos = a[12];
    int32_t expired = a[13], fp_ok = a[14], req_firm = a[15];

    if (cost < 0 || cost > 1000000000 || days < 0 || days > 1095 ||
        !is_bool(has_snap) || !is_bool(schema_ok) || !is_bool(ccy_ok) || !is_bool(basis_ok) ||
        !is_bool(has_src) || !is_bool(auth_firm) || !is_bool(obs_valid) || !is_bool(obs_future) ||
        !is_bool(vu_pres) || !is_bool(vu_nonpos) || !is_bool(expired) || !is_bool(fp_ok) ||
        !is_bool(req_firm)) {
        return 10;
    }
    if (days == 0) return 0;
    if (has_snap == 0) return 2;
    if (schema_ok == 0) return 3;
    if (rate_bp < 0 || rate_bp >= 20000) return 4;
    if (ccy_ok == 0) return 5;
    if (basis_ok == 0) return 6;
    if (has_src == 0) return 7;
    if (obs_valid == 0) return 8;
    if (fp_ok == 0) return 9;
    if (obs_future == 1 || vu_pres == 0 || vu_nonpos == 1 || expired == 1 || auth_firm == 0) return 1;
    return 0;
}

static int64_t financing_status_code(int64_t n, const int32_t *a) {
    if (n < 16) return -1;
    return cf_status_impl(a);
}

static int64_t financing_factor_ppm(int64_t n, const int32_t *a) {
    if (n < 16 || cf_status_impl(a) > 1) return -1;
    return cf_factor_ppm_impl(a[4], a[1]);
}

static int64_t financing_cost_rub(int64_t n, const int32_t *a) {
    if (n < 16 || cf_status_impl(a) > 1) return -1;
    return cf_cost_impl(a[0], a[4], a[1]);
}

static int64_t financing_total_rub(int64_t n, const int32_t *a) {
    if (n < 16 || cf_status_impl(a) > 1) return -1;
    return (int64_t)a[0] + cf_cost_impl(a[0], a[4], a[1]);
}

typedef int64_t (*entry_fn)(int64_t n, const int32_t *args);

typedef struct {
    const char *name;
    entry_fn fn;
} entry_t;

static const entry_t ENTRIES[] = {
    { "bank_fit_classify", bank_fit_classify },
    { "bank_priority_delta", bank_priority_delta },
    { "bank_unknown_gate_mask", bank_unknown_gate_mask },
    { "bank_app_fit_classify", bank_app_fit_classify },
    { "bank_app_priority_delta", bank_app_priority_delta },
    { "bank_locked_balance_fit", bank_locked_balance_fit },
    { "cargo_risk_status_code", cargo_risk_status_code },
    { "cargo_risk_multiplier_x10000", cargo_risk_multiplier_x10000 },
    { "cargo_risk_premium_rub", cargo_risk_premium_rub },
    { "cargo_risk_adjusted_rub", cargo_risk_adjusted_rub },
    { "cargo_risk_protected_rub", cargo_risk_protected_rub },
    { "financing_status_code", financing_status_code },
    { "financing_factor_ppm", financing_factor_ppm },
    { "financing_cost_rub", financing_cost_rub },
    { "financing_total_rub", financing_total_rub },
};

static const int NUM_ENTRIES = (int)(sizeof(ENTRIES) / sizeof(ENTRIES[0]));

int64_t om_main(int64_t argc, char **argv) {
    if (argc < 2) return 2;

    if (str_eq(argv[1], "--list")) {
        for (int i = 0; i < NUM_ENTRIES; i++) {
            uint64_t l = gs_cstr_len(ENTRIES[i].name);
            (void)gs_sys_write_all(1, ENTRIES[i].name, l);
            (void)gs_sys_write_all(1, "\n", 1);
        }
        return 0;
    }

    entry_fn fn = 0;
    for (int i = 0; i < NUM_ENTRIES; i++) {
        if (str_eq(argv[1], ENTRIES[i].name)) {
            fn = ENTRIES[i].fn;
            break;
        }
    }
    if (!fn) return 2;

    uint8_t buf[256];
    uint64_t total = 0;
    while (total < sizeof(buf)) {
        int64_t r = gs_sys_read(0, buf + total, sizeof(buf) - total);
        if (r < 0) {
            write_i64_out(-1);
            return 0;
        }
        if (r == 0) break;
        total += (uint64_t)r;
    }

    if (total < 8) {
        write_i64_out(-1);
        return 0;
    }

    uint64_t declared = read_u64_le(buf);
    if (declared > 60) {
        write_i64_out(-1);
        return 0;
    }

    uint64_t need = 8 + declared * 4;
    if (total < need) {
        write_i64_out(-1);
        return 0;
    }

    int32_t args[60];
    for (uint64_t i = 0; i < declared; i++) {
        args[i] = read_i32_le(buf + 8 + i * 4);
    }

    int64_t res = fn((int64_t)declared, args);
    write_i64_out(res);
    return 0;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call om_main\n"
        "mov %rax, %rdi\n"
        "mov $60, %rax\n"
        "syscall\n"
    );
}
