/*
 * om_batch11_policy_gate.c — Standalone zero-libc ELF64 policy gate for
 * Office Managers Integration Batch 11:
 *   1. client-request-capacity (3 entrypoints)
 *   2. carrier-dialogue-policy (6 entrypoints)
 *   3. customer-counteroffer-policy (4 entrypoints)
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

/* ---------- Module 1: client-request-capacity ---------- */

static int64_t capacity_validate_offer_code(int64_t n, const int32_t *a) {
    if (n < 6) return -1;
    int32_t source_type = a[0];
    int32_t qty = a[1];
    int32_t has_veh = a[2];
    int32_t has_rate = a[3];
    int32_t rate_x100 = a[4];
    int32_t has_req = a[5];

    if (!is_bool(has_veh) || !is_bool(has_rate) || !is_bool(has_req)) return -1;
    if (has_req == 0) return -1;
    if (source_type != 1 && source_type != 2) return -2;
    if (qty <= 0) return -3;
    if (qty > 1000000) return -7;
    if (source_type == 2 && qty != 1) return -4;
    if (source_type == 2 && has_veh == 0) return -5;
    if (has_rate == 1 && rate_x100 <= 0) return -6;
    return 0;
}

static int64_t capacity_validate_window_code(int64_t n, const int32_t *a) {
    if (n < 6) return -1;
    int32_t mode = a[0];
    int32_t has_start = a[1];
    int32_t start_ts = a[2];
    int32_t has_end = a[3];
    int32_t end_ts = a[4];
    int32_t now_ts = a[5];

    if (mode != 1 && mode != 2 && mode != 3) return -1;
    if (!is_bool(has_start) || !is_bool(has_end)) return -1;
    if (start_ts < 0 || end_ts < 0 || now_ts < 0) return -1;
    if (mode == 1) {
        if (has_start != has_end) return -2;
        if (has_start == 0) return 0;
        return end_ts <= start_ts ? -3 : 0;
    }
    if (mode == 2) {
        if (has_start == 0) return -5;
        if (has_end == 0) return -6;
        return end_ts <= start_ts ? -3 : 0;
    }
    if (has_end == 0) return -6;
    return end_ts <= now_ts ? -4 : 0;
}

static int64_t capacity_check_reservation_code(int64_t n, const int32_t *a) {
    if (n < 7) return -1;
    int32_t ver = a[0];
    int64_t verified = (int64_t)a[1];
    int64_t reserved = (int64_t)a[2];
    int64_t req_qty = (int64_t)a[3];
    int32_t own = a[4];
    int32_t reloc = a[5];
    int32_t has_win = a[6];

    if (!is_bool(own) || !is_bool(has_win)) return -1;
    if (ver < 0) return -2;
    if (verified <= 0 || reserved < 0 || req_qty <= 0) return -3;
    if (verified > 1000000 || reserved > 1000000 || req_qty > 1000000) return -8;
    if (own == 1 && (verified != 1 || req_qty != 1)) return -4;
    if (own == 1 && reloc < 0) return -5;
    if (own == 1 && has_win == 0) return -6;
    if (reserved + req_qty > verified) return -7;
    return verified - reserved - req_qty;
}

/* ---------- Module 2: carrier-dialogue-policy ---------- */

static int cd_status_ok(int32_t v) { return v >= 0 && v <= 3; }
static int cd_topic_ok(int32_t v) { return v >= 0 && v <= 2; }
static int cd_mask_ok(int32_t v) { return v >= 0 && v <= 63; }
static int cd_amount_ok(int32_t v) { return v >= 0 && v <= 1000000000; }
static int cd_count_ok(int32_t v) { return v >= 0 && v <= 100000; }
static int cd_active(int32_t status) { return status == 1 || status == 2; }

static int64_t cd_question_topic_satisfied(int64_t n, const int32_t *a) {
    if (n < 2) return -1;
    int32_t topic = a[0];
    int32_t mask = a[1];
    if (!cd_topic_ok(topic) || !cd_mask_ok(mask)) return -1;
    if (topic == 1) return (mask % 4) != 0 ? 1 : 0;
    if (topic == 2) return ((mask / 4) % 2) != 0 && ((mask / 8) % 4) != 0 ? 1 : 0;
    return mask >= 32 ? 1 : 0;
}

static int64_t cd_prepayment_per_covered_trip_x100(int64_t n, const int32_t *a) {
    if (n < 4) return -1;
    int32_t amount = a[0], amount_st = a[1], covered = a[2], covered_st = a[3];
    if (!cd_amount_ok(amount) || !cd_status_ok(amount_st) ||
        !cd_count_ok(covered) || !cd_status_ok(covered_st)) {
        return -1;
    }
    if (!cd_active(amount_st) || !cd_active(covered_st)) return 0;
    if (amount <= 0 || covered <= 0) return 0;
    return (int64_t)amount / (int64_t)covered;
}

static int64_t cd_total_trips_from_fleet_plan(int64_t n, const int32_t *a) {
    if (n < 4) return -1;
    int32_t trucks = a[0], trucks_st = a[1], trips = a[2], trips_st = a[3];
    if (!cd_count_ok(trucks) || !cd_status_ok(trucks_st) ||
        !cd_count_ok(trips) || !cd_status_ok(trips_st)) {
        return -1;
    }
    if (!cd_active(trucks_st) || !cd_active(trips_st)) return 0;
    if (trucks <= 0 || trips <= 0) return 0;
    return (int64_t)trucks * (int64_t)trips;
}

static int64_t cd_total_trips_status(int64_t n, const int32_t *a) {
    if (n < 5) return -1;
    int32_t trucks = a[0], trucks_st = a[1], trips = a[2], trips_st = a[3], is_prop = a[4];
    if (!cd_count_ok(trucks) || !cd_status_ok(trucks_st) ||
        !cd_count_ok(trips) || !cd_status_ok(trips_st) || !is_bool(is_prop)) {
        return -1;
    }
    if (!cd_active(trucks_st) || !cd_active(trips_st)) return 0;
    if (trucks <= 0 || trips <= 0) return 0;
    return is_prop == 1 ? 2 : 1;
}

static int64_t cd_implications_mask(int64_t n, const int32_t *a) {
    if (n < 8) return -1;
    int32_t amount = a[0], amount_st = a[1], covered = a[2], covered_st = a[3];
    int32_t trucks = a[4], trucks_st = a[5], trips = a[6], trips_st = a[7];
    if (!cd_amount_ok(amount) || !cd_status_ok(amount_st) ||
        !cd_count_ok(covered) || !cd_status_ok(covered_st) ||
        !cd_count_ok(trucks) || !cd_status_ok(trucks_st) ||
        !cd_count_ok(trips) || !cd_status_ok(trips_st)) {
        return -1;
    }
    int64_t m = 0;
    if (cd_active(amount_st) && cd_active(covered_st) && amount > 0 && covered > 0) m += 1;
    if (cd_active(trucks_st) && cd_active(trips_st) && trucks > 0 && trips > 0) m += 2;
    return m;
}

static int64_t cd_cross_channel_blocks_outbound(int64_t n, const int32_t *a) {
    if (n < 2) return -1;
    int32_t has_ref = a[0], state = a[1];
    if (!is_bool(has_ref) || !cd_status_ok(state)) return -1;
    if (has_ref == 0) return 0;
    return state == 1 ? 1 : 0;
}

/* ---------- Module 3: customer-counteroffer-policy ---------- */

static int valid_co_inputs(const int32_t *a) {
    for (int i = 0; i < 9; i++) {
        if (!is_bool(a[i])) return 0;
    }
    if (a[9] < 0 || a[9] > 3) return 0;
    if (!is_bool(a[10])) return 0;
    return 1;
}

static int co_policy_enabled_impl(const int32_t *a) {
    return (a[0] == 1 && a[1] == 1 && a[2] == 1 && a[3] == 1 &&
            a[4] == 1 && a[5] == 1 && a[6] == 1) ? 1 : 0;
}

static int co_delivery_code_impl(const int32_t *a) {
    if (a[7] == 0) return 1;
    if (a[8] == 0) return 2;
    if (a[9] == 1) return 0;
    if (a[9] == 2) return a[10] == 1 ? 0 : 3;
    return 1;
}

static int64_t counteroffer_policy_enabled(int64_t n, const int32_t *a) {
    if (n < 11 || !valid_co_inputs(a)) return -1;
    return co_policy_enabled_impl(a);
}

static int64_t counteroffer_delivery_code(int64_t n, const int32_t *a) {
    if (n < 11 || !valid_co_inputs(a)) return -1;
    return co_delivery_code_impl(a);
}

static int64_t counteroffer_can_proceed(int64_t n, const int32_t *a) {
    if (n < 11 || !valid_co_inputs(a)) return -1;
    return (co_policy_enabled_impl(a) == 1 && co_delivery_code_impl(a) == 0) ? 1 : 0;
}

static int64_t counteroffer_flags(int64_t n, const int32_t *a) {
    if (n < 11 || !valid_co_inputs(a)) return -1;
    int pe = co_policy_enabled_impl(a);
    int dc = co_delivery_code_impl(a);
    int cp = (pe == 1 && dc == 0) ? 1 : 0;
    return (pe == 1 ? 1 : 0) + (dc == 0 ? 2 : 0) + (cp == 1 ? 4 : 0);
}

typedef int64_t (*entry_fn)(int64_t n, const int32_t *args);

typedef struct {
    const char *name;
    entry_fn fn;
} entry_t;

static const entry_t ENTRIES[] = {
    { "capacity_validate_offer_code", capacity_validate_offer_code },
    { "capacity_validate_window_code", capacity_validate_window_code },
    { "capacity_check_reservation_code", capacity_check_reservation_code },
    { "cd_question_topic_satisfied", cd_question_topic_satisfied },
    { "cd_prepayment_per_covered_trip_x100", cd_prepayment_per_covered_trip_x100 },
    { "cd_total_trips_from_fleet_plan", cd_total_trips_from_fleet_plan },
    { "cd_total_trips_status", cd_total_trips_status },
    { "cd_implications_mask", cd_implications_mask },
    { "cd_cross_channel_blocks_outbound", cd_cross_channel_blocks_outbound },
    { "counteroffer_policy_enabled", counteroffer_policy_enabled },
    { "counteroffer_delivery_code", counteroffer_delivery_code },
    { "counteroffer_can_proceed", counteroffer_can_proceed },
    { "counteroffer_flags", counteroffer_flags },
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
