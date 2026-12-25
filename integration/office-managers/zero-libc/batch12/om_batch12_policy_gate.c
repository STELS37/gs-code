/*
 * om_batch12_policy_gate.c — Standalone zero-libc ELF64 policy gate for
 * Office Managers Integration Batch 12:
 *   1. execution-order-contract (3 entrypoints)
 *   2. manager-case-policy (8 entrypoints)
 *   3. commercial-guard (5 entrypoints)
 *
 * Links /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s
 * ABI:
 *   argv[1] = entrypoint name (or "--list")
 *   stdin   = int64_le len + len * int32_le args (max buffer 256 B, max len 60)
 *   stdout  = int64_le result (-1 fail-closed on empty/short/malformed/OOB;
 *             -2 for mcm_compare_queue_blockers invalid input)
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
    for (int i = 0; i < 8; i++) {
        v |= ((uint64_t)p[i]) << (i * 8);
    }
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
    for (int i = 0; i < 8; i++) {
        out[i] = (uint8_t)((u >> (i * 8)) & 0xffu);
    }
    (void)gs_sys_write_all(1, out, 8);
}

static int is_bool(int32_t v) { return v == 0 || v == 1; }
static int64_t max2(int64_t a, int64_t b) { return a >= b ? a : b; }

/* ---------- Module 1: execution-order-contract ---------- */

static int64_t client_price_sourcing_code(int64_t n, const int32_t *a) {
    if (n < 11) return -1;
    int32_t payload_valid = a[0], mode_ok = a[1], is_cancelled = a[2];
    int32_t job_inactive = a[3], basis_dict = a[4], basis_kind = a[5];
    int32_t amt_pos = a[6], basis_meta_ok = a[7], client_conf = a[8];
    int32_t auth_scope_ok = a[9], route_cargo_ok = a[10];

    if (!is_bool(payload_valid) || !is_bool(mode_ok) || !is_bool(is_cancelled) ||
        !is_bool(job_inactive) || !is_bool(basis_dict) || basis_kind < 0 || basis_kind > 2 ||
        !is_bool(amt_pos) || !is_bool(basis_meta_ok) || !is_bool(client_conf) ||
        !is_bool(auth_scope_ok) || !is_bool(route_cargo_ok)) {
        return -1;
    }
    if (payload_valid == 0) return 1;
    if (mode_ok == 0) return 2;
    if (is_cancelled == 1 || job_inactive == 1) return 3;
    if (basis_dict == 0) return 4;
    if (basis_kind == 0 || amt_pos == 0 || basis_meta_ok == 0 ||
        (basis_kind == 2 && client_conf == 0) ||
        auth_scope_ok == 0 || route_cargo_ok == 0) {
        return 5;
    }
    return 0;
}

static int64_t job_business_scope_code(int64_t n, const int32_t *a) {
    if (n < 4) return -1;
    int32_t is_qs = a[0], is_legacy = a[1], has_econ = a[2], miss_cnt = a[3];
    if (!is_bool(is_qs) || !is_bool(is_legacy) || !is_bool(has_econ) || miss_cnt < 0) {
        return -1;
    }
    if (is_qs == 1) return 0;
    if (is_legacy == 1) return has_econ == 1 ? 1 : 2;
    return miss_cnt == 0 ? 1 : 2;
}

static int64_t execution_order_admission_code(int64_t n, const int32_t *a) {
    if (n < 8) return -1;
    int32_t pv = a[0], canc = a[1], presale = a[2], scope = a[3];
    int32_t miss = a[4], hk = a[5], pdecl = a[6], pprov = a[7];
    if (!is_bool(pv) || !is_bool(canc) || !is_bool(presale) ||
        scope < 0 || scope > 2 || miss < 0 || hk < 0 || hk > 2 ||
        !is_bool(pdecl) || !is_bool(pprov)) {
        return -1;
    }
    if (pv == 0) return 2;
    if (canc == 1) return 3;
    if (presale == 1) return 4;
    if (scope != 1) return 5;
    if (miss > 0) return 6;
    if (hk == 0) return 7;
    if (pdecl == 1 && pprov == 0) return 8;
    if (hk == 2 && pprov == 0) return 9;
    return pprov == 1 ? 1 : 0;
}

/* ---------- Module 2: manager-case-policy ---------- */

static int mcm_status_ok(int32_t v) { return v >= 0 && v <= 8; }
static int mcm_ctype_ok(int32_t v) { return v >= 0 && v <= 5; }
static int mcm_score_ok(int32_t v) { return v >= -10000 && v <= 10000; }
static int mcm_wip_ok(int32_t v) { return v >= -1000 && v <= 1000; }
static int mcm_epoch_ok(int64_t v) { return v >= 0 && v <= 4000000000LL; }
static int mcm_is_terminal(int32_t s) { return s >= 2 && s <= 6; }
static int mcm_is_satisfied(int32_t s) { return s >= 2 && s <= 8; }
static int mcm_is_acct_raw(int32_t ct, int32_t owner_auth, int32_t preserve) {
    return ct == 1 || ct == 2 || (ct == 3 && owner_auth == 1 && preserve == 1);
}

static int64_t mcm_priority_level(int64_t n, const int32_t *a) {
    if (n < 1) return -1;
    int32_t s = a[0];
    if (!mcm_score_ok(s)) return -1;
    if (s == 0) return 1;
    if (s >= 300) return 3;
    if (s >= 200) return 2;
    if (s < 100) return 0;
    return 1;
}

static int64_t mcm_wip_limit_clamp(int64_t n, const int32_t *a) {
    if (n < 1) return -1;
    int32_t raw = a[0];
    if (!mcm_wip_ok(raw)) return -1;
    return (raw >= 1 && raw <= 10) ? raw : 3;
}

static int64_t mcm_account_action(int64_t n, const int32_t *a) {
    if (n < 3) return -1;
    if (!mcm_ctype_ok(a[0]) || !is_bool(a[1]) || !is_bool(a[2])) return -1;
    return mcm_is_acct_raw(a[0], a[1], a[2]) ? 1 : 0;
}

static int64_t mcm_case_blocked(int64_t n, const int32_t *a) {
    if (n < 4) return -1;
    if (!mcm_status_ok(a[0]) || !mcm_ctype_ok(a[1]) || !is_bool(a[2]) || !is_bool(a[3])) return -1;
    if (a[0] == 1 || mcm_is_terminal(a[0]) || mcm_is_acct_raw(a[1], a[2], a[3])) return 1;
    return 0;
}

static int64_t mcm_verified_terminal(int64_t n, const int32_t *a) {
    if (n < 3) return -1;
    int32_t st = a[0], he = a[1], hr = a[2];
    if (!mcm_status_ok(st) || !is_bool(he) || !is_bool(hr)) return -1;
    if (!mcm_is_satisfied(st)) return 0;
    if (st == 2 || st == 4 || st == 7) return he == 1 ? 1 : 0;
    return (he == 1 || hr == 1) ? 1 : 0;
}

static int64_t mcm_cancelled_by_management(int64_t n, const int32_t *a) {
    if (n < 2) return -1;
    if (!mcm_status_ok(a[0]) || !is_bool(a[1])) return -1;
    return (a[0] == 3 && a[1] == 1) ? 1 : 0;
}

static int64_t mcm_external_control_decision(int64_t n, const int32_t *a) {
    if (n < 8) return -1;
    for (int i = 0; i < 8; i++) {
        if (!is_bool(a[i])) return -1;
    }
    if (a[0] == 1) return 5;
    if (a[1] == 1) return 4;
    if (a[2] == 0 && a[3] == 1) return 3;
    if (a[4] == 1 && a[2] == 0 && a[5] == 1) return 3;
    if (a[4] == 1 && a[2] == 0 && a[6] == 1) return 2;
    if (a[4] == 1 && a[2] == 0 && a[7] == 1) return 1;
    return 0;
}

static int64_t mcm_compare_queue_blockers(int64_t n, const int32_t *a) {
    if (n < 8) return -2;
    int32_t rev_a = a[0], prio_a = a[1], key_a = a[3];
    int64_t created_a = (int64_t)a[2];
    int32_t rev_b = a[4], prio_b = a[5], key_b = a[7];
    int64_t created_b = (int64_t)a[6];
    if (!is_bool(rev_a) || !mcm_score_ok(prio_a) || !mcm_epoch_ok(created_a) || key_a < 0 ||
        !is_bool(rev_b) || !mcm_score_ok(prio_b) || !mcm_epoch_ok(created_b) || key_b < 0) {
        return -2;
    }
    if (rev_a > rev_b) return -1;
    if (rev_a < rev_b) return 1;
    if (prio_a > prio_b) return -1;
    if (prio_a < prio_b) return 1;
    if (created_a < created_b) return -1;
    if (created_a > created_b) return 1;
    if (key_a < key_b) return -1;
    if (key_a > key_b) return 1;
    return 0;
}

/* ---------- Module 3: commercial-guard ---------- */

static int money_pos_ok(int64_t v) { return v >= 1 && v <= 1000000000LL; }
static int money_nonneg_ok(int64_t v) { return v >= 0 && v <= 1000000000LL; }
static int floor_pos_ok(int64_t v) { return v >= 1 && v <= 2000000000LL; }
static int anchor_opt_ok(int64_t v) { return v >= 0 && v <= 2000000000LL; }
static int bp_ok(int64_t v) { return v >= 0 && v <= 9999; }

static int64_t cg_num(int64_t c, int64_t f, int64_t k) {
    return c * (10000LL + k) + f * 10000LL;
}

static int64_t cg_denom(int64_t q, int64_t m) {
    return 10000LL - q - m;
}

static int64_t cg_economic_floor_x100(int64_t n, const int32_t *a) {
    if (n < 5) return -1;
    int64_t c = a[0], f = a[1], k = a[2], q = a[3], m = a[4];
    if (!money_pos_ok(c) || !money_nonneg_ok(f) || !bp_ok(k) || !bp_ok(q) || !bp_ok(m) ||
        q + m >= 10000) {
        return -1;
    }
    return cg_num(c, f, k) / cg_denom(q, m);
}

static int64_t cg_contribution_check(int64_t n, const int32_t *a) {
    if (n < 6) return -1;
    int64_t sell = a[0], c = a[1], f = a[2], k = a[3], q = a[4], m = a[5];
    if (!money_pos_ok(sell) || !money_pos_ok(c) || !money_nonneg_ok(f) ||
        !bp_ok(k) || !bp_ok(q) || !bp_ok(m) || q + m >= 10000) {
        return -1;
    }
    return sell * cg_denom(q, m) >= cg_num(c, f, k) ? 0 : 1;
}

static int64_t cg_contribution_shortfall_x100(int64_t n, const int32_t *a) {
    if (n < 6) return -1;
    int64_t sell = a[0], c = a[1], f = a[2], k = a[3], q = a[4], m = a[5];
    if (!money_pos_ok(sell) || !money_pos_ok(c) || !money_nonneg_ok(f) ||
        !bp_ok(k) || !bp_ok(q) || !bp_ok(m) || q + m >= 10000) {
        return -1;
    }
    int64_t lhs = sell * cg_denom(q, m);
    int64_t rhs = cg_num(c, f, k);
    if (lhs >= rhs) return 0;
    return (rhs - lhs) / cg_denom(q, m);
}

static int64_t cg_max_execution_basis_x100(int64_t n, const int32_t *a) {
    if (n < 5) return -1;
    int64_t sell = a[0], f = a[1], k = a[2], q = a[3], m = a[4];
    if (!money_pos_ok(sell) || !money_nonneg_ok(f) || !bp_ok(k) || !bp_ok(q) || !bp_ok(m) ||
        q + m >= 10000) {
        return -1;
    }
    int64_t lhs = sell * cg_denom(q, m);
    int64_t fscaled = f * 10000LL;
    if (lhs <= fscaled) return -2;
    return (lhs - fscaled) / (10000LL + k);
}

static int64_t cg_protected_floor_x100(int64_t n, const int32_t *a) {
    if (n < 5) return -1;
    int64_t ef = a[0], hmf = a[1], mf = a[2], a0 = a[3], a1 = a[4];
    if (!floor_pos_ok(ef) || !is_bool((int32_t)hmf) ||
        (hmf == 1 && !floor_pos_ok(mf)) ||
        !anchor_opt_ok(a0) || !anchor_opt_ok(a1)) {
        return -1;
    }
    return max2(max2(ef, hmf == 1 ? mf : 0), max2(a0, a1));
}

typedef int64_t (*entry_fn)(int64_t n, const int32_t *args);

typedef struct {
    const char *name;
    entry_fn fn;
} entry_t;

static const entry_t ENTRIES[] = {
    { "client_price_sourcing_code", client_price_sourcing_code },
    { "job_business_scope_code", job_business_scope_code },
    { "execution_order_admission_code", execution_order_admission_code },
    { "mcm_priority_level", mcm_priority_level },
    { "mcm_wip_limit_clamp", mcm_wip_limit_clamp },
    { "mcm_account_action", mcm_account_action },
    { "mcm_case_blocked", mcm_case_blocked },
    { "mcm_verified_terminal", mcm_verified_terminal },
    { "mcm_cancelled_by_management", mcm_cancelled_by_management },
    { "mcm_external_control_decision", mcm_external_control_decision },
    { "mcm_compare_queue_blockers", mcm_compare_queue_blockers },
    { "cg_economic_floor_x100", cg_economic_floor_x100 },
    { "cg_contribution_check", cg_contribution_check },
    { "cg_contribution_shortfall_x100", cg_contribution_shortfall_x100 },
    { "cg_max_execution_basis_x100", cg_max_execution_basis_x100 },
    { "cg_protected_floor_x100", cg_protected_floor_x100 },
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
