/*
 * Office Managers OS — Zero-Libc Batch 3 Policy Gate Engine
 * Replaces 3 pure-logic policy verification suites (15 entrypoints):
 *   1. execution-lineage-health.gs (4 entrypoints)
 *   2. work-priority-policy.gs     (7 entrypoints)
 *   3. discussion-role-policy.gs   (4 entrypoints)
 *
 * Links pure-GS runtime modules:
 *   /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_fs.s
 *   /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_arena.s
 *
 * ABI (identical to compiled .gs region/s32 executables):
 *   argv[1] = entrypoint name (or --list)
 *   stdin   = int64_le len + len * int32_le args
 *   stdout  = int64_le result (-1 fail-closed, or -2 for wp_compare_obligations)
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

/* ---- 1. execution-lineage-health ---- */

static int valid_lineage(const int32_t *a) {
    for (int i = 0; i < 10; i++) {
        if (!is_bool(a[i])) return 0;
    }
    return (a[10] >= 0 && a[10] <= 86400);
}

static int64_t lineage_is_sold_core(const int32_t *a) {
    if (!valid_lineage(a)) return -1;
    if (a[0] == 1 || a[1] == 1) return 0;
    return a[2] == 1 ? 1 : 0;
}

static int64_t lineage_bus_grace_active_core(const int32_t *a) {
    if (!valid_lineage(a)) return -1;
    return (a[9] == 1 && a[10] <= 180) ? 1 : 0;
}

static int64_t lineage_violation_mask_core(const int32_t *a) {
    if (!valid_lineage(a)) return -1;
    if (a[0] == 1 || a[1] == 1 || a[2] == 0) return 0;
    int64_t is_assist = a[3];
    int64_t owner_valid = a[4];
    int64_t primary_present = a[5];
    int64_t owner_match = a[6];
    int64_t auth_ok = a[7];
    int64_t booking_allowed = a[8];
    int64_t bus_present = a[9];
    if (is_assist == 1) {
        int64_t mask = 0;
        if (owner_valid == 0) mask += 1;
        if (primary_present == 0) mask += 2;
        if (primary_present == 1 && owner_valid == 1 && owner_match == 0) mask += 4;
        if (auth_ok == 0) mask += 8;
        if (booking_allowed == 1) mask += 16;
        return mask;
    }
    return (owner_valid == 0 ? 1 : 0) + (bus_present == 0 ? 32 : 0);
}

static int64_t lineage_primary_ok_core(const int32_t *a) {
    int64_t m = lineage_violation_mask_core(a);
    if (m < 0) return -1;
    return m == 0 ? 1 : 0;
}

/* ---- 2. work-priority-policy ---- */

static int64_t wp_clamp_limit_core(int64_t raw) {
    if (raw < -1000 || raw > 10000) return -1;
    if (raw < 1) return 1;
    if (raw > 20) return 20;
    return raw;
}

static int64_t wp_live_intake_lease_core(const int32_t *a) {
    int64_t claimed = a[0], has_exp = a[1], valid = a[2], has_tz = a[3];
    int64_t exp_ep = a[4], now_ep = a[5];
    if (!is_bool(claimed) || !is_bool(has_exp) || !is_bool(valid) || !is_bool(has_tz)) return -1;
    if (exp_ep < 0 || exp_ep > 4000000000L || now_ep < 0 || now_ep > 4000000000L) return -1;
    if (claimed == 0) return 0;
    if (has_exp == 0 || valid == 0 || has_tz == 0) return 1;
    return exp_ep > now_ep ? 1 : 0;
}

static int64_t wp_packet_shown_core(int64_t pending) {
    if (pending < 0 || pending > 1000000) return -1;
    return pending < 16 ? pending : 16;
}

static int64_t wp_packet_remaining_core(int64_t pending) {
    if (pending < 0 || pending > 1000000) return -1;
    return pending > 16 ? pending - 16 : 0;
}

static int64_t wp_packet_has_more_core(int64_t pending) {
    if (pending < 0 || pending > 1000000) return -1;
    return pending > 16 ? 1 : 0;
}

static int64_t wp_obligation_claimable_core(int64_t target, int64_t claimable, int64_t has_lease) {
    if (!is_bool(target) || !is_bool(claimable) || !is_bool(has_lease)) return -1;
    return (target == 1 && claimable == 1 && has_lease == 0) ? 1 : 0;
}

static int64_t wp_compare_obligations_core(const int32_t *a) {
    int64_t pa = a[0], oa = a[1], da = a[2];
    int64_t pb = a[3], ob = a[4], db = a[5];
    if (pa < -10000 || pa > 10000 || !is_bool(oa) || da < 0 || da > 4000000000L) return -2;
    if (pb < -10000 || pb > 10000 || !is_bool(ob) || db < 0 || db > 4000000000L) return -2;
    if (pa > pb) return -1;
    if (pa < pb) return 1;
    if (oa > ob) return -1;
    if (oa < ob) return 1;
    if (da < db) return -1;
    if (da > db) return 1;
    return 0;
}

/* ---- 3. discussion-role-policy ---- */

static int valid_disc_msg(const int32_t *a) {
    return is_bool(a[0]) && a[1] >= 0 && a[1] <= 2 && is_bool(a[2]) && is_bool(a[3]);
}

static int64_t discussion_actor_class_core(const int32_t *a) {
    if (!valid_disc_msg(a)) return -1;
    if (a[0] == 0 || a[1] == 0) return 0;
    if (a[1] == 1) return 1;
    return (a[2] == 1 && a[3] == 1) ? 2 : 3;
}

static int64_t discussion_reasoning_flags_core(const int32_t *a) {
    if (!valid_disc_msg(a)) return -1;
    if (a[0] == 0 || a[1] == 0) return 1;
    if (a[1] == 1) return 1;
    return (a[2] == 1 && a[3] == 1) ? 0 : 5;
}

static int64_t discussion_logistics_cancel_auth_core(const int32_t *a) {
    if (!is_bool(a[0]) || !is_bool(a[1]) || !is_bool(a[2]) || !is_bool(a[3])) return -1;
    if (a[0] != 1) return 0;
    return (a[1] == 1 && (a[2] == 0 || a[3] == 1)) ? 1 : 0;
}

/* ---- Entrypoint ---- */

int64_t gs_main(int64_t argc, char **argv) {
    if (argc < 2 || argv[1] == (char *)0) {
        write_cstr(2, "usage: om_batch3_policy_gate.elf <entrypoint|--list>\n");
        return 2;
    }

    const char *cmd = argv[1];
    if (str_eq(cmd, "--list")) {
        write_cstr(1,
            "lineage_is_sold\n"
            "lineage_violation_mask\n"
            "lineage_primary_ok\n"
            "lineage_bus_grace_active\n"
            "wp_clamp_limit\n"
            "wp_live_intake_lease\n"
            "wp_packet_shown_count\n"
            "wp_packet_remaining_count\n"
            "wp_packet_has_more\n"
            "wp_obligation_claimable\n"
            "wp_compare_obligations\n"
            "discussion_actor_class\n"
            "discussion_authority_code\n"
            "discussion_reasoning_flags\n"
            "discussion_logistics_cancel_auth\n"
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
    if (str_eq(cmd, "lineage_is_sold")) {
        if (count >= 11) res = lineage_is_sold_core(args);
    } else if (str_eq(cmd, "lineage_violation_mask")) {
        if (count >= 11) res = lineage_violation_mask_core(args);
    } else if (str_eq(cmd, "lineage_primary_ok")) {
        if (count >= 11) res = lineage_primary_ok_core(args);
    } else if (str_eq(cmd, "lineage_bus_grace_active")) {
        if (count >= 11) res = lineage_bus_grace_active_core(args);
    } else if (str_eq(cmd, "wp_clamp_limit")) {
        if (count >= 1) res = wp_clamp_limit_core(args[0]);
    } else if (str_eq(cmd, "wp_live_intake_lease")) {
        if (count >= 6) res = wp_live_intake_lease_core(args);
    } else if (str_eq(cmd, "wp_packet_shown_count")) {
        if (count >= 1) res = wp_packet_shown_core(args[0]);
    } else if (str_eq(cmd, "wp_packet_remaining_count")) {
        if (count >= 1) res = wp_packet_remaining_core(args[0]);
    } else if (str_eq(cmd, "wp_packet_has_more")) {
        if (count >= 1) res = wp_packet_has_more_core(args[0]);
    } else if (str_eq(cmd, "wp_obligation_claimable")) {
        if (count >= 3) res = wp_obligation_claimable_core(args[0], args[1], args[2]);
    } else if (str_eq(cmd, "wp_compare_obligations")) {
        res = (count >= 6) ? wp_compare_obligations_core(args) : -2;
    } else if (str_eq(cmd, "discussion_actor_class")) {
        if (count >= 4) res = discussion_actor_class_core(args);
    } else if (str_eq(cmd, "discussion_authority_code")) {
        if (count >= 4) res = discussion_actor_class_core(args);
    } else if (str_eq(cmd, "discussion_reasoning_flags")) {
        if (count >= 4) res = discussion_reasoning_flags_core(args);
    } else if (str_eq(cmd, "discussion_logistics_cancel_auth")) {
        if (count >= 4) res = discussion_logistics_cancel_auth_core(args);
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
