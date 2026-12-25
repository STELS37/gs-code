/*
 * Office Managers OS — Zero-Libc Batch 2 Policy Gate Engine
 * Replaces 3 pure-logic policy verification entrypoints (10 functions):
 *   1. inbound-policy.gs      (verify-inbound-policy.mjs)
 *   2. provider-ref-policy.gs (verify-provider-ref-policy.mjs)
 *   3. opportunity-policy.gs  (verify-opportunity-policy.mjs)
 *
 * Links pure-GS runtime modules:
 *   /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_fs.s
 *   /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_arena.s
 *
 * ABI (identical to compiled .gs region/s32 executables):
 *   argv[1] = subcommand name (or --list)
 *   stdin   = int64_le len + len * int32_le args
 *   stdout  = int64_le result (-1 fail-closed on short/malformed/OOB input)
 *   exit    = 0 on evaluated decision (incl. -1 fail-closed), 2 on bad CLI
 */

typedef signed char int8_t;
typedef unsigned char uint8_t;
typedef signed int int32_t;
typedef unsigned int uint32_t;
typedef signed long int64_t;
typedef unsigned long uint64_t;
typedef unsigned long size_t;

extern int64_t gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int64_t gs_mem_eq(const void *a, const void *b, uint64_t n);

static int str_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) {
        return 0;
    }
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

/* ---- 1. inbound-policy ---- */

static int64_t inbound_response_required_core(int32_t code) {
    if (code < 0 || code > 1000) return -1;
    if (code >= 1 && code <= 10) return 0;
    return 1;
}

static int64_t inbound_sla_debt_delta_core(int32_t code, int32_t ack) {
    if (code < 0 || code > 1000 || ack < 0 || ack > 1) return -1;
    if (code >= 1 && code <= 10) return 0;
    if (ack == 1) return 0;
    return 1;
}

static int64_t inbound_outcome_category_core(int32_t code) {
    if (code < 0 || code > 1000) return -1;
    if (code == 0) return 0;
    if (code == 7 || code == 8 || code == 9) return 2;
    if (code >= 1 && code <= 10) return 1;
    return 3;
}

/* ---- 2. provider-ref-policy ---- */

static int valid_provider_ref_inputs(int32_t has_ref, int32_t host_kind,
                                     int32_t channel_code, int32_t has_native) {
    return (has_ref >= 0 && has_ref <= 1 &&
            host_kind >= 0 && host_kind <= 3 &&
            channel_code >= 0 && channel_code <= 5 &&
            has_native >= 0 && has_native <= 1);
}

static int64_t provider_is_browser_ref_core(int32_t has_ref, int32_t host_kind,
                                            int32_t channel_code, int32_t has_native) {
    if (!valid_provider_ref_inputs(has_ref, host_kind, channel_code, has_native)) return -1;
    return (has_ref == 1 && host_kind >= 1) ? 1 : 0;
}

static int64_t provider_canonical_ref_decision_core(int32_t has_ref, int32_t host_kind,
                                                    int32_t channel_code, int32_t has_native) {
    if (!valid_provider_ref_inputs(has_ref, host_kind, channel_code, has_native)) return -1;
    if (has_ref == 0) return 0;
    return (host_kind >= 1) ? 2 : 1;
}

static int64_t provider_canonical_ref_code_core(int32_t has_ref, int32_t host_kind,
                                                int32_t channel_code, int32_t has_native) {
    if (!valid_provider_ref_inputs(has_ref, host_kind, channel_code, has_native)) return -1;
    if (has_ref == 0) return (int64_t)channel_code;
    return (host_kind >= 1) ? (int64_t)(32 + channel_code) : (int64_t)(16 + channel_code);
}

/* ---- 3. opportunity-policy ---- */

static int64_t opportunity_is_active_core(int32_t status) {
    if (status < 0 || status > 1000) return -1;
    if (status >= 1 && status <= 8) return 0;
    return 1;
}

static int64_t opportunity_may_reconcile_readiness_core(int32_t status) {
    if (status < 0 || status > 1000) return -1;
    if (status >= 1 && status <= 9) return 0;
    return 1;
}

static int64_t opportunity_outreach_allowed_core(int32_t status) {
    if (status < 0 || status > 1000) return -1;
    if (status >= 10 && status <= 18) return 1;
    return 0;
}

static int64_t opportunity_demand_transition_core(int32_t prev_active, int32_t outcome_cat) {
    if (prev_active < 0 || prev_active > 1 || outcome_cat < 0 || outcome_cat > 2) return -1;
    if (outcome_cat == 1) return 1;
    if (outcome_cat == 2) return 0;
    return (int64_t)prev_active;
}

/* ---- Entrypoint ---- */

int64_t gs_main(int64_t argc, char **argv) {
    if (argc < 2 || argv[1] == (char *)0) {
        write_cstr(2, "usage: om_batch2_policy_gate.elf <entrypoint|--list>\n");
        return 2;
    }

    const char *cmd = argv[1];
    if (str_eq(cmd, "--list")) {
        write_cstr(1,
            "inbound_response_required\n"
            "inbound_sla_debt_delta\n"
            "inbound_outcome_category\n"
            "provider_is_browser_ref\n"
            "provider_canonical_ref_decision\n"
            "provider_canonical_ref_code\n"
            "opportunity_is_active\n"
            "opportunity_may_reconcile_readiness\n"
            "opportunity_outreach_allowed\n"
            "opportunity_demand_transition\n"
        );
        return 0;
    }

    /* Read packed s32 request from stdin */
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
    if (str_eq(cmd, "inbound_response_required")) {
        if (count >= 1) res = inbound_response_required_core(args[0]);
    } else if (str_eq(cmd, "inbound_sla_debt_delta")) {
        if (count >= 2) res = inbound_sla_debt_delta_core(args[0], args[1]);
    } else if (str_eq(cmd, "inbound_outcome_category")) {
        if (count >= 1) res = inbound_outcome_category_core(args[0]);
    } else if (str_eq(cmd, "provider_is_browser_ref")) {
        if (count >= 4) res = provider_is_browser_ref_core(args[0], args[1], args[2], args[3]);
    } else if (str_eq(cmd, "provider_canonical_ref_decision")) {
        if (count >= 4) res = provider_canonical_ref_decision_core(args[0], args[1], args[2], args[3]);
    } else if (str_eq(cmd, "provider_canonical_ref_code")) {
        if (count >= 4) res = provider_canonical_ref_code_core(args[0], args[1], args[2], args[3]);
    } else if (str_eq(cmd, "opportunity_is_active")) {
        if (count >= 1) res = opportunity_is_active_core(args[0]);
    } else if (str_eq(cmd, "opportunity_may_reconcile_readiness")) {
        if (count >= 1) res = opportunity_may_reconcile_readiness_core(args[0]);
    } else if (str_eq(cmd, "opportunity_outreach_allowed")) {
        if (count >= 1) res = opportunity_outreach_allowed_core(args[0]);
    } else if (str_eq(cmd, "opportunity_demand_transition")) {
        if (count >= 2) res = opportunity_demand_transition_core(args[0], args[1]);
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
