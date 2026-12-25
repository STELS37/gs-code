/*
 * om_batch10_policy_gate.c — Standalone zero-libc ELF64 policy gate for
 * Office Managers Integration Batch 10:
 *   1. tender-offer-authority (3 entrypoints)
 *   2. tender-price-guard (4 entrypoints)
 *   3. commercial-hold-revalidation (3 entrypoints)
 *
 * Links /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s
 * ABI:
 *   argv[1] = entrypoint name (or "--list")
 *   stdin   = int64_le len + len * int32_le args (max buffer 256 B, max len 60)
 *   stdout  = int64_le result (-1 fail-closed on empty/short/malformed/OOB)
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

static int is_bool(int32_t v) {
    return v == 0 || v == 1;
}

static int64_t i64_max(int64_t a, int64_t b) {
    return a >= b ? a : b;
}

static int64_t i64_min(int64_t a, int64_t b) {
    return a <= b ? a : b;
}

/* ---------- Module 1: tender-offer-authority ---------- */

static int64_t tender_check_price_code(int64_t n, const int32_t *a) {
    if (n < 13) return -1;
    int32_t purpose_ok = a[0];
    int32_t invalidated = a[1];
    int32_t mode_road = a[2];
    int32_t state_bootstrap = a[3];
    int32_t manager_matches = a[4];
    int32_t proof_matches = a[5];
    int32_t opp_matches = a[6];
    int32_t is_grid = a[7];
    int32_t unit_code = a[8];
    int32_t currency_ok = a[9];
    int32_t tax_mode_ok = a[10];
    int64_t expected_x100 = (int64_t)a[11];
    int64_t supplied_x100 = (int64_t)a[12];

    if (!is_bool(purpose_ok) || !is_bool(invalidated) || !is_bool(mode_road) ||
        !is_bool(state_bootstrap) || !is_bool(manager_matches) || !is_bool(proof_matches) ||
        !is_bool(opp_matches) || !is_bool(is_grid) || !is_bool(currency_ok) ||
        !is_bool(tax_mode_ok) || unit_code < 0 || unit_code > 2) {
        return -1;
    }
    if (purpose_ok == 0 || invalidated == 1 || mode_road == 0 || state_bootstrap == 0) return 1;
    if (manager_matches == 0) return 2;
    if (proof_matches == 0) return 3;
    if (opp_matches == 0) return 4;
    if (is_grid == 1 && unit_code != 1) return 5;
    if (is_grid == 0 && unit_code == 0) return 6;
    if (expected_x100 <= 0 || expected_x100 > 1000000000LL) return 8;
    if (currency_ok == 0 || tax_mode_ok == 0) return 7;
    if (supplied_x100 <= 0 || supplied_x100 > 1000000000LL) return 8;
    int64_t diff = supplied_x100 >= expected_x100
        ? (supplied_x100 - expected_x100)
        : (expected_x100 - supplied_x100);
    return diff <= (is_grid == 1 ? 1 : 0) ? 0 : 9;
}

static int64_t tender_validate_send_code(int64_t n, const int32_t *a) {
    if (n < 10) return -1;
    int32_t price_check_code = a[0];
    int32_t has_mail_context = a[1];
    int32_t reply_source_ok = a[2];
    int32_t send_case_ok = a[3];
    int32_t reply_plan_ok = a[4];
    int32_t recipient_ok = a[5];
    int32_t public_form_attached = a[6];
    int32_t public_packet_ok = a[7];
    int32_t lease_ok = a[8];
    int32_t requested_override = a[9];

    if (!is_bool(has_mail_context) || !is_bool(reply_source_ok) || !is_bool(send_case_ok) ||
        !is_bool(reply_plan_ok) || !is_bool(recipient_ok) || !is_bool(public_form_attached) ||
        !is_bool(public_packet_ok) || !is_bool(lease_ok) ||
        price_check_code < 0 || price_check_code > 9 ||
        requested_override < 0 || requested_override > 2) {
        return -1;
    }
    if (requested_override == 1) return 18;
    if (requested_override == 2) return 19;
    if (price_check_code != 0) return price_check_code;
    if (has_mail_context == 0) return 10;
    if (reply_source_ok == 0) return 11;
    if (send_case_ok == 0) return 12;
    if (reply_plan_ok == 0) return 13;
    if (recipient_ok == 0) return 14;
    if (public_form_attached == 0) return 15;
    if (public_packet_ok == 0) return 16;
    if (lease_ok == 0) return 17;
    return 0;
}

static int yyyymmdd_valid(int32_t d) {
    if (d < 20000101 || d > 21001231) return 0;
    int32_t mm = (d % 10000) / 100;
    int32_t dd = d % 100;
    return mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31;
}

static int64_t tender_expiry_code(int64_t n, const int32_t *a) {
    if (n < 3) return -1;
    int32_t today = a[0];
    int32_t deadline = a[1];
    int32_t valid_until = a[2];
    if (!yyyymmdd_valid(today) || !yyyymmdd_valid(deadline) || !yyyymmdd_valid(valid_until)) {
        return -1;
    }
    if (today > deadline) return 1;
    if (valid_until < deadline) return 2;
    return 0;
}

/* ---------- Module 2: tender-price-guard ---------- */

static int64_t price_guard_buy_offer_mask(int64_t n, const int32_t *a) {
    if (n < 13) return -1;
    int64_t amount_x100 = (int64_t)a[0];
    int32_t currency_code = a[1];
    int32_t unit_code = a[2];
    int32_t tax_basis_code = a[3];
    int32_t offer_kind = a[4];
    int32_t raw_from_prefix = a[5];
    int32_t source_ref_valid = a[6];
    int32_t observed_ok = a[7];
    int64_t observed_delta_s = (int64_t)a[8];
    int32_t valid_until_ok = a[9];
    int64_t valid_until_delta_s = (int64_t)a[10];
    int32_t req_scope_mask = a[11];
    int32_t scope_match_mask = a[12];

    int64_t m = 0;
    if (amount_x100 <= 0 || amount_x100 > 2000000000LL) m |= 1;
    if (currency_code != 1) m |= 2;
    if (unit_code != 1) m |= 4;
    if (tax_basis_code != 1) m |= 8;
    if (offer_kind < 1 || offer_kind > 4) m |= 16;
    if (offer_kind == 2 || raw_from_prefix == 1) m |= 32;
    if (offer_kind == 3) m |= 64;
    if (offer_kind == 4) m |= 128;
    if (source_ref_valid != 1) m |= 256;
    if (observed_ok != 1 || observed_delta_s > 0) m |= 512;
    if (valid_until_ok != 1 || valid_until_delta_s < 0) m |= 1024;
    if (observed_ok == 1 && valid_until_ok == 1 && valid_until_delta_s < observed_delta_s) m |= 2048;
    if (req_scope_mask != 15) m |= 4096;
    if (req_scope_mask == 15 && scope_match_mask != 15) m |= 8192;
    return m;
}

static int64_t price_guard_scope_status(int64_t n, const int32_t *a) {
    if (n < 7) return -1;
    int64_t baseline_x100 = (int64_t)a[0];
    int32_t missing_lease = a[1];
    int32_t missing_driver = a[2];
    int32_t missing_calendar = a[3];
    int32_t has_overlap = a[4];
    int32_t missing_extras = a[5];
    int32_t errors_count = a[6];

    if (baseline_x100 <= 0 || baseline_x100 > 2000000000LL || errors_count < 0) return -1;
    if (errors_count > 0) return 2;
    if (missing_lease == 1 || missing_driver == 1 || missing_calendar == 1 ||
        has_overlap == 1 || missing_extras == 1) {
        return 1;
    }
    return 0;
}

static int64_t price_guard_scope_floor_x100_impl(const int32_t *a) {
    int64_t baseline = (int64_t)a[0];
    int32_t errors_count = a[5];
    if (baseline <= 0 || baseline > 2000000000LL || errors_count != 0) return -1;
    int64_t m = baseline;
    for (int i = 1; i <= 4; i++) {
        int64_t v = i64_min((int64_t)a[i], 2000000000LL);
        m = i64_max(m, v);
    }
    return m;
}

static int64_t price_guard_scope_floor_x100(int64_t n, const int32_t *a) {
    if (n < 6) return -1;
    return price_guard_scope_floor_x100_impl(a);
}

static int64_t price_guard_exposure_x100(int64_t n, const int32_t *a) {
    if (n < 6) return -1;
    int64_t floor_val = price_guard_scope_floor_x100_impl(a);
    if (floor_val < 0) return -1;
    return i64_max(0, floor_val - (int64_t)a[0]);
}

/* ---------- Module 3: commercial-hold-revalidation ---------- */

static int valid_hold_inputs(const int32_t *a) {
    int32_t ch = a[0], hold = a[1], rk = a[2], cp = a[3], pm = a[4];
    int32_t lok = a[5], lamb = a[6], luz = a[7], esm = a[8], pok = a[9], rat = a[10];
    return (ch >= 0 && ch <= 2 &&
            is_bool(hold) &&
            rk >= 0 && rk <= 2 &&
            is_bool(cp) && is_bool(pm) &&
            is_bool(lok) && is_bool(lamb) && is_bool(luz) &&
            esm >= 0 && esm <= 2 &&
            is_bool(pok) && is_bool(rat));
}

static int is_scope_ready(const int32_t *a) {
    return a[8] == 2 && a[0] == 0 && a[2] == 2 && a[5] == 1 && a[6] == 1;
}

static int64_t compute_hold_flags(const int32_t *a) {
    int32_t ch = a[0], hold = a[1], rk = a[2], cp = a[3], pm = a[4];
    int32_t lok = a[5], lamb = a[6], luz = a[7], esm = a[8], pok = a[9], rat = a[10];
    int sr = is_scope_ready(a);
    int64_t f = 0;
    if (hold == 0) f += 1;
    if (rk == 0) f += 2;
    if (esm != 0 && !sr) f += 4;
    if (rk == 2 && !sr && luz == 0) f += 8;
    if (rk == 2 && ch == 0 && rat == 0) f += 16;
    if (rk == 2 && ch == 2) f += 32;
    if (cp == 0) f += 64;
    if (pm == 0) f += 128;
    if (lok == 0) f += 256;
    if (lok == 1 && lamb == 1 && !sr) f += 512;
    if (pok == 0) f += 1024;
    if (ch == 2) f += 2048;
    if (ch == 1 && rat == 0) f += 4096;
    return f;
}

static int64_t compute_hold_count(const int32_t *a) {
    int32_t ch = a[0], hold = a[1], rk = a[2], cp = a[3], pm = a[4];
    int32_t lok = a[5], lamb = a[6], luz = a[7], esm = a[8], pok = a[9], rat = a[10];
    int sr = is_scope_ready(a);
    int64_t c = 0;
    if (hold == 0) c++;
    if (rk == 0) c++;
    if (esm != 0 && !sr) c++;
    if (rk == 2 && !sr && luz == 0) c++;
    if (rk == 2 && ch == 0 && rat == 0) c++;
    if (rk == 2 && ch == 2) c++;
    if (cp == 0) c++;
    if (pm == 0) c++;
    if (lok == 0) c++;
    if (lok == 1 && lamb == 1 && !sr) c++;
    if (pok == 0) c++;
    if (ch == 2) c++;
    if (ch == 1 && rat == 0) c++;
    return c;
}

static int64_t hold_reval_flags(int64_t n, const int32_t *a) {
    if (n < 11 || !valid_hold_inputs(a)) return -1;
    return compute_hold_flags(a);
}

static int64_t hold_reval_reason_count(int64_t n, const int32_t *a) {
    if (n < 11 || !valid_hold_inputs(a)) return -1;
    return compute_hold_count(a);
}

static int64_t hold_reval_candidate(int64_t n, const int32_t *a) {
    if (n < 11 || !valid_hold_inputs(a)) return -1;
    return compute_hold_flags(a) == 0 ? 1 : 0;
}

typedef int64_t (*entry_fn)(int64_t n, const int32_t *args);

typedef struct {
    const char *name;
    entry_fn fn;
} entry_t;

static const entry_t ENTRIES[] = {
    { "tender_check_price_code", tender_check_price_code },
    { "tender_validate_send_code", tender_validate_send_code },
    { "tender_expiry_code", tender_expiry_code },
    { "price_guard_buy_offer_mask", price_guard_buy_offer_mask },
    { "price_guard_scope_status", price_guard_scope_status },
    { "price_guard_scope_floor_x100", price_guard_scope_floor_x100 },
    { "price_guard_exposure_x100", price_guard_exposure_x100 },
    { "hold_reval_candidate", hold_reval_candidate },
    { "hold_reval_flags", hold_reval_flags },
    { "hold_reval_reason_count", hold_reval_reason_count },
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
