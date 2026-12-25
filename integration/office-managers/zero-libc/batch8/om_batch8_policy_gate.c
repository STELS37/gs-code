/*
 * Office Managers OS — Zero-Libc Batch 8 Policy Gate Engine
 * Replaces 3 pure-logic policy verification suites (11 entrypoints):
 *   1. resource-index.gs           (4 entrypoints)
 *   2. sales-unit-normalization.gs (4 entrypoints)
 *   3. manager-outreach-guard.gs   (3 entrypoints)
 *
 * Links pure-GS runtime modules:
 *   /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_fs.s
 *   /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_arena.s
 *
 * ABI (identical to compiled .gs region/s32 executables):
 *   argv[1] = entrypoint name (or --list)
 *   stdin   = int64_le len + len * int32_le args
 *   stdout  = int64_le result (-1 fail-closed on short/malformed/OOB input)
 *   exit    = 0 on evaluated decision, 2 on bad CLI
 */

typedef unsigned char uint8_t;
typedef signed int int32_t;
typedef unsigned int uint32_t;
typedef signed long int64_t;
typedef unsigned long uint64_t;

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

static int64_t read_i64_le(const uint8_t *p) {
    uint64_t v = 0;
    for (int i = 0; i < 8; i++) {
        v |= ((uint64_t)p[i]) << (i * 8);
    }
    return (int64_t)v;
}

static int32_t read_i32_le(const uint8_t *p) {
    uint32_t v = ((uint32_t)p[0]) |
                 ((uint32_t)p[1] << 8) |
                 ((uint32_t)p[2] << 16) |
                 ((uint32_t)p[3] << 24);
    return (int32_t)v;
}

static void write_i64_le(int64_t fd, int64_t val) {
    uint8_t out[8];
    uint64_t u = (uint64_t)val;
    for (int i = 0; i < 8; i++) {
        out[i] = (uint8_t)((u >> (i * 8)) & 0xFFU);
    }
    (void)gs_sys_write_all(fd, out, 8);
}

static void write_cstr(int64_t fd, const char *s) {
    (void)gs_sys_write_all(fd, s, gs_cstr_len(s));
}

static int is_bool(int64_t v) { return v == 0 || v == 1; }

/* ---- 1. resource-index ---- */

static int64_t ri_basket_total_core(
    int64_t q0, int64_t p0,
    int64_t q1, int64_t p1,
    int64_t q2, int64_t p2,
    int64_t q3, int64_t p3
) {
    const int64_t MAX = 10000000L;
    if (q0 < 0 || q0 > MAX || p0 < 0 || p0 > MAX ||
        q1 < 0 || q1 > MAX || p1 < 0 || p1 > MAX ||
        q2 < 0 || q2 > MAX || p2 < 0 || p2 > MAX ||
        q3 < 0 || q3 > MAX || p3 < 0 || p3 > MAX) {
        return -1;
    }
    int64_t total = (q0 * p0) + (q1 * p1) + (q2 * p2) + (q3 * p3);
    return total <= 0 ? -1 : total;
}

static int64_t ri_safe_index_bps(int64_t curr_total, int64_t base_total) {
    const int64_t TMAX = 400000000000000L;
    if (base_total <= 0 || base_total > TMAX || curr_total <= 0 || curr_total > TMAX) {
        return -1;
    }
    int64_t v = (curr_total * 10000L) / base_total;
    return v <= 0 ? -1 : v;
}

static int64_t ri_laspeyres_index_bps_core(const int32_t *a) {
    int64_t base = ri_basket_total_core(a[0], a[1], a[3], a[4], a[6], a[7], a[9], a[10]);
    int64_t curr = ri_basket_total_core(a[0], a[2], a[3], a[5], a[6], a[8], a[9], a[11]);
    return ri_safe_index_bps(curr, base);
}

static int64_t ri_cost_multiple_bps_core(int64_t sell_x100, int64_t cost_x100) {
    const int64_t MAX = 100000000L;
    if (sell_x100 <= 0 || sell_x100 > MAX || cost_x100 <= 0 || cost_x100 > MAX) {
        return -1;
    }
    return (sell_x100 * 10000L) / cost_x100;
}

static int64_t ri_rebase_multiple_x100_core(int64_t multiple_bps, int64_t current_cost_x100) {
    const int64_t MAX = 100000000L;
    if (multiple_bps <= 0 || multiple_bps > MAX || current_cost_x100 <= 0 || current_cost_x100 > MAX) {
        return -1;
    }
    return (multiple_bps * current_cost_x100) / 10000L;
}

/* ---- 2. sales-unit-normalization ---- */

static int64_t un_status_core(const int32_t *a) {
    int64_t dist_unit = a[0];
    int64_t has_norm = a[1];
    int64_t from_unit = a[2];
    int64_t to_unit = a[3];
    int64_t method = a[4];
    int64_t has_source_ref = a[5];
    int64_t mult_x100 = a[6];
    int64_t mult_finite = a[7];
    int64_t p50_x100 = a[8];
    int64_t p90_x100 = a[9];
    if (dist_unit < 0 || dist_unit > 6 || !is_bool(has_norm) ||
        from_unit < 0 || from_unit > 6 || to_unit < 0 || to_unit > 6 ||
        !is_bool(method) || !is_bool(has_source_ref) || !is_bool(mult_finite) ||
        p50_x100 < -1 || p90_x100 < -1) {
        return 9;
    }
    if (dist_unit == 1) return has_norm == 0 ? 1 : 2;
    if (has_norm == 0) return 3;
    if (from_unit != dist_unit) return 4;
    if (to_unit != 1) return 5;
    if (method != 1) return 6;
    if (has_source_ref != 1) return 7;
    if (mult_finite != 1 || mult_x100 <= 0) return 8;
    return 0;
}

static int64_t un_scale_x100(int64_t val_x100, int64_t mult_x100) {
    if (val_x100 < 0 || mult_x100 <= 0) return -1;
    return (val_x100 * mult_x100 + 50L) / 100L;
}

static int64_t un_scaled_p50_core(const int32_t *a) {
    int64_t st = un_status_core(a);
    if (st >= 2) return -1;
    if (a[8] == -1) return -2;
    return st == 1 ? a[8] : un_scale_x100(a[8], a[6]);
}

static int64_t un_scaled_p90_core(const int32_t *a) {
    int64_t st = un_status_core(a);
    if (st >= 2) return -1;
    if (a[9] == -1) return -2;
    return st == 1 ? a[9] : un_scale_x100(a[9], a[6]);
}

static int64_t un_spread_core(const int32_t *a) {
    int64_t st = un_status_core(a);
    if (st >= 2) return -1;
    if (a[8] == -1 || a[9] == -1) return -2;
    int64_t sp50 = st == 1 ? a[8] : un_scale_x100(a[8], a[6]);
    int64_t sp90 = st == 1 ? a[9] : un_scale_x100(a[9], a[6]);
    return sp90 < sp50 ? -1 : sp90 - sp50;
}

/* ---- 3. manager-outreach-guard ---- */

static int transition_allowed_check(int64_t from_s, int64_t to_s) {
    return (to_s == 1 && from_s == 0) ||
           (to_s == 2 && (from_s == 1 || from_s == 3 || from_s == 0)) ||
           (to_s == 3 && from_s == 1) ||
           (to_s == 4 && (from_s == 0 || from_s == 1 || from_s == 3));
}

static int64_t outreach_transition_core(int64_t from_s, int64_t to_s, int64_t has_evidence) {
    if (from_s < 0 || from_s > 5 || to_s < 0 || to_s > 4 || !is_bool(has_evidence)) {
        return -1;
    }
    if (from_s == 5) return 1;
    if (!transition_allowed_check(from_s, to_s)) return 2;
    if (to_s == 2 && has_evidence == 0) return 3;
    return 0;
}

static int64_t outreach_prepare_core(const int32_t *a) {
    int64_t policy_status = a[0];
    int64_t existing_op_status = a[1];
    int64_t scope_has_live = a[2];
    int64_t is_concurrent_conflict = a[3];
    if (policy_status < 0 || policy_status > 2 ||
        existing_op_status < 0 || existing_op_status > 5 ||
        !is_bool(scope_has_live) || !is_bool(is_concurrent_conflict)) {
        return -1;
    }
    if (policy_status != 0) return 2;
    if (existing_op_status == 4) return 1;
    if (existing_op_status != 5) return 3;
    if (scope_has_live == 1) return 4;
    if (is_concurrent_conflict == 1) return 5;
    return 0;
}

static int64_t outreach_canonical_path_core(const int32_t *a) {
    for (int i = 0; i < 7; i++) {
        if (!is_bool(a[i])) return -1;
    }
    if (a[0] == 0) return 1;
    if (a[1] == 0) return 2;
    if (a[2] == 0) return 3;
    if (a[3] == 0) return 4;
    if (a[4] == 0) return 5;
    if (a[5] == 1) return 6;
    return 0;
}

/* ---- Entrypoint ---- */

int64_t gs_main(int64_t argc, char **argv) {
    if (argc < 2 || argv[1] == (char *)0) {
        write_cstr(2, "usage: om_batch8_policy_gate.elf <entrypoint|--list>\n");
        return 2;
    }

    const char *cmd = argv[1];
    if (str_eq(cmd, "--list")) {
        write_cstr(1,
            "ri_basket_total\n"
            "ri_laspeyres_index_bps\n"
            "ri_cost_multiple_bps\n"
            "ri_rebase_multiple_x100\n"
            "unit_norm_status_code\n"
            "unit_norm_scaled_p50_x100\n"
            "unit_norm_scaled_p90_x100\n"
            "unit_norm_spread_x100\n"
            "outreach_transition_code\n"
            "outreach_prepare_code\n"
            "outreach_canonical_path_code\n"
        );
        return 0;
    }

    uint8_t buf[256];
    uint64_t total = 0;
    while (total < sizeof(buf)) {
        int64_t n = gs_sys_read(0, buf + total, sizeof(buf) - total);
        if (n <= 0) break;
        total += (uint64_t)n;
    }

    int64_t count = -1;
    int32_t args[60];
    if (total >= 8) {
        int64_t declared = read_i64_le(buf);
        if (declared >= 0 && declared <= 60 && total >= (uint64_t)(8 + declared * 4)) {
            count = declared;
            for (int64_t i = 0; i < count; i++) {
                args[i] = read_i32_le(buf + 8 + i * 4);
            }
        }
    }

    int64_t res = -1;
    if (str_eq(cmd, "ri_basket_total")) {
        if (count >= 8) res = ri_basket_total_core(args[0], args[1], args[2], args[3], args[4], args[5], args[6], args[7]);
    } else if (str_eq(cmd, "ri_laspeyres_index_bps")) {
        if (count >= 12) res = ri_laspeyres_index_bps_core(args);
    } else if (str_eq(cmd, "ri_cost_multiple_bps")) {
        if (count >= 2) res = ri_cost_multiple_bps_core(args[0], args[1]);
    } else if (str_eq(cmd, "ri_rebase_multiple_x100")) {
        if (count >= 2) res = ri_rebase_multiple_x100_core(args[0], args[1]);
    } else if (str_eq(cmd, "unit_norm_status_code")) {
        if (count >= 10) res = un_status_core(args);
    } else if (str_eq(cmd, "unit_norm_scaled_p50_x100")) {
        if (count >= 10) res = un_scaled_p50_core(args);
    } else if (str_eq(cmd, "unit_norm_scaled_p90_x100")) {
        if (count >= 10) res = un_scaled_p90_core(args);
    } else if (str_eq(cmd, "unit_norm_spread_x100")) {
        if (count >= 10) res = un_spread_core(args);
    } else if (str_eq(cmd, "outreach_transition_code")) {
        if (count >= 3) res = outreach_transition_core(args[0], args[1], args[2]);
    } else if (str_eq(cmd, "outreach_prepare_code")) {
        if (count >= 4) res = outreach_prepare_core(args);
    } else if (str_eq(cmd, "outreach_canonical_path_code")) {
        if (count >= 7) res = outreach_canonical_path_core(args);
    } else {
        write_cstr(2, "unknown entrypoint\n");
        return 2;
    }

    write_i64_le(1, res);
    return 0;
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "    xor %rbp, %rbp\n"
    "    mov (%rsp), %rdi\n"
    "    lea 8(%rsp), %rsi\n"
    "    and $-16, %rsp\n"
    "    call gs_main\n"
    "    mov %rax, %rdi\n"
    "    mov $60, %rax\n"
    "    syscall\n"
);
