/*
 * Office Managers OS — Zero-Libc Batch 7 Policy Gate Engine
 * Replaces 3 pure-logic policy verification suites (9 entrypoints):
 *   1. messenger-identity-policy.gs (3 entrypoints)
 *   2. carrier-payment-policy.gs    (3 entrypoints)
 *   3. shadow-policy.gs             (3 entrypoints)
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

/* ---- 1. messenger-identity-policy ---- */

static int is_inactive_recovery_status(int64_t status) {
    return status >= 1 && status <= 5;
}

static int is_operator_hidden_status(int64_t status) {
    return (status >= 1 && status <= 4) || status == 6;
}

static int64_t identity_recovery_owner_core(int64_t explicit_owner) {
    if (explicit_owner < 0 || explicit_owner > 2) return -1;
    return explicit_owner == 1 ? 1 : 0;
}

static int64_t identity_profile_eligible_core(const int32_t *a) {
    int64_t explicit_owner = a[0];
    int64_t target_owner = a[1];
    int64_t status = a[2];
    int64_t is_primary = a[3];
    int64_t active_only = a[4];
    int64_t channel_ok = a[5];
    if (explicit_owner < 0 || explicit_owner > 2 ||
        target_owner < 0 || target_owner > 2 ||
        status < 0 || status > 7 ||
        !is_bool(is_primary) || !is_bool(active_only) || !is_bool(channel_ok)) {
        return -1;
    }
    if (target_owner == 2) return 0;
    if ((explicit_owner == 1 ? 1 : 0) != target_owner) return 0;
    if (active_only == 1 && is_inactive_recovery_status(status) &&
        !(status == 5 && is_primary == 1 && target_owner == 0)) {
        return 0;
    }
    return channel_ok == 0 ? 0 : 1;
}

static int64_t identity_operator_visible_core(const int32_t *a) {
    int64_t target_owner = a[0];
    int64_t operator_visible_only = a[1];
    int64_t has_self_service_rows = a[2];
    int64_t row_is_self_service = a[3];
    int64_t status = a[4];
    if (target_owner < 0 || target_owner > 2 ||
        !is_bool(operator_visible_only) || !is_bool(has_self_service_rows) ||
        !is_bool(row_is_self_service) || status < 0 || status > 7) {
        return -1;
    }
    if (operator_visible_only == 0 || target_owner != 0 || has_self_service_rows == 0) {
        return 1;
    }
    return (row_is_self_service == 1 && !is_operator_hidden_status(status)) ? 1 : 0;
}

/* ---- 2. carrier-payment-policy ---- */

static int carrier_days_valid(int64_t has_days, int64_t days_x100) {
    return has_days == 1 && days_x100 >= 0 && days_x100 <= 36500;
}

static int carrier_days_invalid(int64_t has_days, int64_t days_x100) {
    return (has_days != 0 && has_days != 1) ||
           (has_days == 1 && (days_x100 < 0 || days_x100 > 36500));
}

static int64_t carrier_proposed_days_x100_core(int64_t has_days, int64_t days_x100) {
    if (!carrier_days_valid(has_days, days_x100)) return -1;
    return days_x100 > 1500 ? days_x100 : 1500;
}

static int64_t carrier_policy_status_core(const int32_t *a) {
    int64_t has_days = a[0];
    int64_t days_x100 = a[1];
    int64_t has_day_kind = a[2];
    int64_t has_trigger = a[3];
    int64_t has_source_ref = a[4];
    int64_t requested_flag = a[5];
    if (!is_bool(has_day_kind) || !is_bool(has_trigger) || !is_bool(has_source_ref)) {
        return 6;
    }
    if (requested_flag == 1) return 3;
    if (requested_flag == 2) return 4;
    if (requested_flag == 3) return 5;
    if (requested_flag != 0) return 6;
    if (carrier_days_invalid(has_days, days_x100)) return 2;
    return has_days == 1 ? 0 : 1;
}

static int64_t carrier_missing_fields_mask_core(const int32_t *a) {
    int64_t has_days = a[0];
    int64_t days_x100 = a[1];
    int64_t has_day_kind = a[2];
    int64_t has_trigger = a[3];
    int64_t has_source_ref = a[4];
    if (!is_bool(has_day_kind) || !is_bool(has_trigger) || !is_bool(has_source_ref)) {
        return -1;
    }
    return (carrier_days_valid(has_days, days_x100) ? 0 : 1) +
           (has_day_kind == 0 ? 2 : 0) +
           (has_trigger == 0 ? 4 : 0) +
           (has_source_ref == 0 ? 8 : 0);
}

/* ---- 3. shadow-policy ---- */

static int is_valid_quantile(int64_t q) {
    return (q == 50 || q == 75 || q == 90 || q == 95) ? 1 : 0;
}

static int is_valid_level(int64_t lvl) {
    return (lvl == 1 || lvl == 2) ? 1 : 0;
}

static int64_t shadow_quantile_valid_core(int64_t q) {
    if (q < 0 || q > 100) return -1;
    return is_valid_quantile(q);
}

static int64_t shadow_sell_order_valid_core(int64_t floor_q, int64_t target_q, int64_t ask_q) {
    if (!is_valid_quantile(floor_q) || !is_valid_quantile(target_q) || !is_valid_quantile(ask_q)) {
        return -1;
    }
    return (floor_q <= target_q && target_q <= ask_q) ? 1 : 0;
}

static int64_t shadow_policy_error_mask_core(const int32_t *a) {
    int64_t cost_q = a[0];
    int64_t buy_q = a[1];
    int64_t combine_max = a[2];
    int64_t margin_bp = a[3];
    int64_t floor_q = a[4];
    int64_t target_q = a[5];
    int64_t ask_q = a[6];
    int64_t min_conf_bp = a[7];
    int64_t validity_min = a[8];
    int64_t rounding_ceiling = a[9];
    int64_t rounding_inc_x100 = a[10];
    int64_t stage_initial = a[11];
    int64_t stage_counter = a[12];
    int64_t stage_final = a[13];
    int64_t allow_indicative = a[14];

    int sell_ok = is_valid_quantile(floor_q) && is_valid_quantile(target_q) && is_valid_quantile(ask_q);
    int64_t mask = 0;
    if (!is_valid_quantile(cost_q) || !is_valid_quantile(buy_q)) mask |= 1;
    if (combine_max != 1) mask |= 2;
    if (margin_bp < 0 || margin_bp >= 10000) mask |= 4;
    if (!sell_ok) mask |= 8;
    if (sell_ok && (floor_q > target_q || target_q > ask_q)) mask |= 16;
    if (min_conf_bp < 1 || min_conf_bp > 10000) mask |= 32;
    if (validity_min <= 0) mask |= 64;
    if (rounding_ceiling != 1) mask |= 128;
    if (rounding_inc_x100 <= 0) mask |= 256;
    if (!is_valid_level(stage_initial) || !is_valid_level(stage_counter) || !is_valid_level(stage_final)) mask |= 512;
    if (!is_bool(allow_indicative)) mask |= 1024;
    return mask;
}

/* ---- Entrypoint ---- */

int64_t gs_main(int64_t argc, char **argv) {
    if (argc < 2 || argv[1] == (char *)0) {
        write_cstr(2, "usage: om_batch7_policy_gate.elf <entrypoint|--list>\n");
        return 2;
    }

    const char *cmd = argv[1];
    if (str_eq(cmd, "--list")) {
        write_cstr(1,
            "identity_recovery_owner_code\n"
            "identity_profile_eligible_code\n"
            "identity_operator_visible_code\n"
            "carrier_proposed_days_x100\n"
            "carrier_policy_status\n"
            "carrier_missing_fields_mask\n"
            "shadow_quantile_valid\n"
            "shadow_sell_order_valid\n"
            "shadow_policy_error_mask\n"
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
    if (str_eq(cmd, "identity_recovery_owner_code")) {
        if (count >= 1) res = identity_recovery_owner_core(args[0]);
    } else if (str_eq(cmd, "identity_profile_eligible_code")) {
        if (count >= 6) res = identity_profile_eligible_core(args);
    } else if (str_eq(cmd, "identity_operator_visible_code")) {
        if (count >= 5) res = identity_operator_visible_core(args);
    } else if (str_eq(cmd, "carrier_proposed_days_x100")) {
        if (count >= 2) res = carrier_proposed_days_x100_core(args[0], args[1]);
    } else if (str_eq(cmd, "carrier_policy_status")) {
        if (count >= 6) res = carrier_policy_status_core(args);
    } else if (str_eq(cmd, "carrier_missing_fields_mask")) {
        if (count >= 5) res = carrier_missing_fields_mask_core(args);
    } else if (str_eq(cmd, "shadow_quantile_valid")) {
        if (count >= 1) res = shadow_quantile_valid_core(args[0]);
    } else if (str_eq(cmd, "shadow_sell_order_valid")) {
        if (count >= 3) res = shadow_sell_order_valid_core(args[0], args[1], args[2]);
    } else if (str_eq(cmd, "shadow_policy_error_mask")) {
        if (count >= 15) res = shadow_policy_error_mask_core(args);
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
