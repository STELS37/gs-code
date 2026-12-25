/*
 * Office Managers OS — Zero-Libc Batch 6 Policy Gate Engine
 * Replaces 3 pure-logic policy verification suites (13 entrypoints):
 *   1. ati-publication-lifecycle.gs (5 entrypoints)
 *   2. email-semantic-fence.gs        (5 entrypoints)
 *   3. tender-deadline-watchdog.gs    (3 entrypoints)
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

/* ---- 1. ati-publication-lifecycle ---- */

static int64_t apl_status_control_class_core(int64_t status_code) {
    if (status_code < 0 || status_code > 10) return -1;
    if (status_code == 1 || status_code == 2) return 1;
    if (status_code >= 3) return 2;
    return 0;
}

static int64_t apl_case_control_merge_core(int64_t state_a, int64_t state_b) {
    if (state_a < 0 || state_a > 2 || state_b < 0 || state_b > 2) return -1;
    return state_a >= state_b ? state_a : state_b;
}

static int64_t apl_publication_active_core(const int32_t *a) {
    int64_t is_archived = a[0];
    int64_t has_is_published = a[1];
    int64_t is_published = a[2];
    int64_t has_cargo_id = a[3];
    if (is_archived < 0 || is_archived > 2 ||
        !is_bool(has_is_published) || !is_bool(is_published) || !is_bool(has_cargo_id)) {
        return -1;
    }
    if (is_archived != 0) return 0;
    if (has_is_published == 1) return is_published;
    return has_cargo_id;
}

static int64_t apl_target_desired_state_core(const int32_t *a) {
    int64_t ctrl = a[0];
    int64_t prev_ctrl = a[1];
    int64_t is_group_pub = a[2];
    int64_t source_dead_or_held = a[3];
    if (ctrl < 0 || ctrl > 2 || prev_ctrl < 0 || prev_ctrl > 2 ||
        !is_bool(is_group_pub) || !is_bool(source_dead_or_held)) {
        return -1;
    }
    if (ctrl >= 1) return 2;
    if (prev_ctrl >= 1) {
        return (is_group_pub == 1 || source_dead_or_held == 1) ? 2 : 1;
    }
    return 0;
}

static int64_t apl_provider_state_transition_core(const int32_t *a) {
    int64_t target_is_archived = a[0];
    int64_t has_cargo_app_id = a[1];
    int64_t cur_provider_state = a[2];
    if (!is_bool(target_is_archived) || !is_bool(has_cargo_app_id) ||
        cur_provider_state < 0 || cur_provider_state > 3) {
        return -1;
    }
    if (cur_provider_state == 2) return 4;
    if (cur_provider_state == 3) return 5;
    if (target_is_archived == 1 && cur_provider_state == 1) return 3;
    if (target_is_archived == 1 && has_cargo_app_id == 1) return 2;
    if (target_is_archived == 1) return 1;
    return 0;
}

/* ---- 2. email-semantic-fence ---- */

static int64_t esf_confirmed_reclaim_eligible_core(int64_t age_seconds) {
    if (age_seconds < 0 || age_seconds > 1000000000L) return -1;
    return age_seconds >= 21600 ? 1 : 0;
}

static int64_t esf_stale_prepared_recoverable_core(int64_t has_outreach_row, int64_t stale_seconds) {
    if (!is_bool(has_outreach_row) || stale_seconds < 0 || stale_seconds > 1000000000L) return -1;
    return (has_outreach_row == 0 && stale_seconds >= 300) ? 1 : 0;
}

static int64_t esf_reply_scope_class_core(const int32_t *a) {
    int64_t reply_outreach_id = a[0];
    int64_t has_reply_source_ref = a[1];
    int64_t intent_is_factual = a[2];
    if (reply_outreach_id < 0 || reply_outreach_id > 1000000000L ||
        !is_bool(has_reply_source_ref) || !is_bool(intent_is_factual)) {
        return -1;
    }
    if (has_reply_source_ref == 1) {
        if (reply_outreach_id > 0 || intent_is_factual == 0) return -1;
        return 2;
    }
    return reply_outreach_id > 0 ? 1 : 0;
}

static int64_t esf_claim_decision_core(const int32_t *a) {
    int64_t row_exists = a[0];
    int64_t state_code = a[1];
    int64_t same_request_id = a[2];
    int64_t age_seconds = a[3];
    int64_t has_outreach_row = a[4];
    if (!is_bool(row_exists) || state_code < 0 || state_code > 4 ||
        !is_bool(same_request_id) || age_seconds < 0 || age_seconds > 1000000000L ||
        !is_bool(has_outreach_row)) {
        return -1;
    }
    if (row_exists == 0) return 0;
    if (same_request_id == 1 && state_code == 1) return 1;
    if (state_code == 2) return 2;
    if (state_code == 3 && same_request_id == 0 && age_seconds >= 21600) return 3;
    if (state_code == 1 && same_request_id == 0 && has_outreach_row == 0 && age_seconds >= 300) return 4;
    return 5;
}

static int64_t esf_descriptor_mode_core(int64_t scope_class, int64_t has_material_anchor) {
    if (scope_class < 0 || scope_class > 2 || !is_bool(has_material_anchor)) return -1;
    if (scope_class == 2) return 2;
    if (scope_class == 0) return has_material_anchor == 1 ? 1 : 0;
    return 3;
}

/* ---- 3. tender-deadline-watchdog ---- */

static int valid_watchdog(const int32_t *a) {
    int64_t rem = a[0];
    int64_t adapter = a[1];
    int64_t stage_rec = a[2];
    int64_t cat_live = a[3];
    int64_t any_live = a[4];
    int64_t lead = a[5];
    return rem >= -20160 && rem <= 20160 &&
           adapter >= 0 && adapter <= 2 &&
           is_bool(stage_rec) && is_bool(cat_live) && is_bool(any_live) &&
           lead >= 1 && lead <= 10080;
}

static int64_t watchdog_raw_stage(int64_t rem, int64_t adapter) {
    if (rem <= 0) return 4;
    if (adapter == 1) return 2;
    if (rem <= 720) return 3;
    return 1;
}

static int64_t watchdog_stage_core(const int32_t *a) {
    if (!valid_watchdog(a)) return -1;
    int64_t rem = a[0];
    int64_t adapter = a[1];
    int64_t stage_rec = a[2];
    int64_t cat_live = a[3];
    int64_t any_live = a[4];
    int64_t lead = a[5];
    int64_t raw = watchdog_raw_stage(rem, adapter);
    if (rem > lead || rem < -10080 || stage_rec == 1 || cat_live == 1 ||
        (any_live == 1 && (raw == 1 || raw == 3))) {
        return 0;
    }
    return raw;
}

static int64_t watchdog_severity_core(const int32_t *a) {
    int64_t st = watchdog_stage_core(a);
    if (st < 0) return -1;
    if (st == 0) return 0;
    if (st == 2 || st == 3) return 2;
    return 1;
}

static int64_t watchdog_flags_core(const int32_t *a) {
    int64_t st = watchdog_stage_core(a);
    if (st < 0) return -1;
    if (st == 0) return 0;
    if (st == 1) return 1;
    if (st == 2) return 23;
    if (st == 3) return 3;
    return a[0] < -2880 ? 10 : 11;
}

/* ---- Entrypoint ---- */

int64_t gs_main(int64_t argc, char **argv) {
    if (argc < 2 || argv[1] == (char *)0) {
        write_cstr(2, "usage: om_batch6_policy_gate.elf <entrypoint|--list>\n");
        return 2;
    }

    const char *cmd = argv[1];
    if (str_eq(cmd, "--list")) {
        write_cstr(1,
            "apl_status_control_class\n"
            "apl_case_control_merge\n"
            "apl_publication_active\n"
            "apl_target_desired_state\n"
            "apl_provider_state_transition\n"
            "esf_confirmed_reclaim_eligible\n"
            "esf_stale_prepared_recoverable\n"
            "esf_reply_scope_class\n"
            "esf_claim_decision\n"
            "esf_descriptor_mode\n"
            "watchdog_stage\n"
            "watchdog_severity\n"
            "watchdog_flags\n"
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
    if (str_eq(cmd, "apl_status_control_class")) {
        if (count >= 1) res = apl_status_control_class_core(args[0]);
    } else if (str_eq(cmd, "apl_case_control_merge")) {
        if (count >= 2) res = apl_case_control_merge_core(args[0], args[1]);
    } else if (str_eq(cmd, "apl_publication_active")) {
        if (count >= 4) res = apl_publication_active_core(args);
    } else if (str_eq(cmd, "apl_target_desired_state")) {
        if (count >= 4) res = apl_target_desired_state_core(args);
    } else if (str_eq(cmd, "apl_provider_state_transition")) {
        if (count >= 3) res = apl_provider_state_transition_core(args);
    } else if (str_eq(cmd, "esf_confirmed_reclaim_eligible")) {
        if (count >= 1) res = esf_confirmed_reclaim_eligible_core(args[0]);
    } else if (str_eq(cmd, "esf_stale_prepared_recoverable")) {
        if (count >= 2) res = esf_stale_prepared_recoverable_core(args[0], args[1]);
    } else if (str_eq(cmd, "esf_reply_scope_class")) {
        if (count >= 3) res = esf_reply_scope_class_core(args);
    } else if (str_eq(cmd, "esf_claim_decision")) {
        if (count >= 5) res = esf_claim_decision_core(args);
    } else if (str_eq(cmd, "esf_descriptor_mode")) {
        if (count >= 2) res = esf_descriptor_mode_core(args[0], args[1]);
    } else if (str_eq(cmd, "watchdog_stage")) {
        if (count >= 6) res = watchdog_stage_core(args);
    } else if (str_eq(cmd, "watchdog_severity")) {
        if (count >= 6) res = watchdog_severity_core(args);
    } else if (str_eq(cmd, "watchdog_flags")) {
        if (count >= 6) res = watchdog_flags_core(args);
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
