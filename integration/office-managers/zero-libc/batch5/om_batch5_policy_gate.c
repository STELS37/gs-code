/*
 * Office Managers OS — Zero-Libc Batch 5 Policy Gate Engine
 * Replaces 3 pure-logic policy verification suites (11 entrypoints):
 *   1. tender-etp-pin-audit.gs         (3 entrypoints)
 *   2. logistics-dialogue-state.gs     (5 entrypoints)
 *   3. tender-provider-reachability.gs (3 entrypoints)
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

/* ---- 1. tender-etp-pin-audit ---- */

static int valid_pin_mod(const int32_t *a) {
    return is_bool(a[0]) && is_bool(a[1]) && is_bool(a[2]) && is_bool(a[3]) &&
           a[4] >= 0 && a[4] <= 1000;
}

static int64_t etp_pin_status_core(const int32_t *a) {
    if (!valid_pin_mod(a)) return -1;
    if (a[1] == 0) return 3;
    if (a[2] == 1) return 0;
    return a[3] == 1 ? 1 : 2;
}

static int64_t etp_pin_resolution_core(const int32_t *a) {
    if (!valid_pin_mod(a)) return -1;
    if (a[1] == 1 && a[2] == 1) return 0;
    if (a[1] == 1 && a[3] == 1) return 1;
    if (a[4] == 1) return 2;
    return a[1] == 0 ? 3 : 4;
}

static int64_t etp_pin_safe_to_rebaseline_core(int64_t core_ok, int64_t unresolved) {
    if (!is_bool(core_ok) || unresolved < 0 || unresolved > 1000) return -1;
    return (core_ok == 1 && unresolved == 0) ? 1 : 0;
}

/* ---- 2. logistics-dialogue-state ---- */

static int64_t lc_schema_current_core(const int32_t *a) {
    int64_t uver = a[0], sver = a[1], pmask = a[2], rmask = a[3];
    if (uver < 0 || uver > 10000 || sver < 0 || sver > 10000) return -1;
    if (pmask < 0 || pmask > 1073741823L || rmask < 0 || rmask > 1073741823L) return -1;
    return (uver >= sver && ((pmask & rmask) == rmask)) ? 1 : 0;
}

static int64_t lc_negotiation_merge_core(int64_t ra, int64_t rb) {
    if (ra < 0 || ra > 4 || rb < 0 || rb > 4) return -1;
    return ra >= rb ? ra : rb;
}

static int64_t lc_dialogue_strategy_core(const int32_t *a) {
    int64_t raw_in = a[0], oq = a[1], dq = a[2], pc = a[3], nr = a[4];
    if (raw_in < 0 || raw_in > 1000000 || oq < 0 || oq > 1000000 ||
        dq < 0 || dq > 1000000 || !is_bool(pc) || nr < 0 || nr > 4) return -1;
    if (raw_in > 0) return 1;
    if (oq > 0) return 2;
    if (dq > 0) return 3;
    if (pc == 1) return 4;
    if (nr == 4) return 5;
    if (nr == 3) return 6;
    return 0;
}

static int64_t lc_pending_question_count_core(int64_t oq, int64_t dq) {
    if (oq < 0 || oq > 1000000 || dq < 0 || dq > 1000000) return -1;
    return oq + dq;
}

static int64_t lc_cold_messenger_gate_core(const int32_t *a) {
    int64_t cid = a[0], rcid = a[1], is_m = a[2], st = a[3], ov = a[4];
    if (cid < 0 || cid > 1000000 || rcid < 0 || rcid > 1000000 ||
        !is_bool(is_m) || st < 0 || st > 3 || !is_bool(ov)) return -1;
    return (cid > 0 && rcid > 0 && rcid != cid && is_m == 1 && st >= 1 && st <= 3 && ov == 1) ? 1 : 0;
}

/* ---- 3. tender-provider-reachability ---- */

static int is_silent(int64_t code) { return code == 1 || code == 2; }

static int valid_outage(const int32_t *a) {
    return is_bool(a[0]) && a[1] >= 1 && a[1] <= 3 &&
           a[2] >= 0 && a[2] <= 5 && a[3] >= 0 && a[3] <= 5 && a[4] >= 0 && a[4] <= 5;
}

static int64_t reachability_is_silent_core(int64_t reachable, int64_t reason) {
    if (!is_bool(reachable) || reason < 0 || reason > 5) return -1;
    if (reachable == 1) return 0;
    return is_silent(reason) ? 1 : 0;
}

static int64_t reachability_outage_verdict_core(const int32_t *a) {
    if (!valid_outage(a)) return -1;
    if (a[0] == 0) return 0;
    if (a[1] == 1) return is_silent(a[2]) ? 1 : 0;
    if (a[1] == 2) return (is_silent(a[2]) && is_silent(a[3])) ? 1 : 0;
    return (is_silent(a[2]) && is_silent(a[3]) && is_silent(a[4])) ? 1 : 0;
}

static int64_t reachability_outage_attempts_core(const int32_t *a) {
    if (!valid_outage(a)) return -1;
    if (a[0] == 0 || a[1] == 1 || !is_silent(a[2])) return 1;
    if (a[1] == 2 || !is_silent(a[3])) return 2;
    return 3;
}

/* ---- Entrypoint ---- */

int64_t gs_main(int64_t argc, char **argv) {
    if (argc < 2 || argv[1] == (char *)0) {
        write_cstr(2, "usage: om_batch5_policy_gate.elf <entrypoint|--list>\n");
        return 2;
    }

    const char *cmd = argv[1];
    if (str_eq(cmd, "--list")) {
        write_cstr(1,
            "etp_pin_status\n"
            "etp_pin_resolution\n"
            "etp_pin_safe_to_rebaseline\n"
            "lc_schema_current\n"
            "lc_negotiation_merge\n"
            "lc_dialogue_strategy\n"
            "lc_pending_question_count\n"
            "lc_cold_messenger_gate\n"
            "reachability_is_silent\n"
            "reachability_outage_verdict\n"
            "reachability_outage_attempts\n"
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
    if (str_eq(cmd, "etp_pin_status")) {
        if (count >= 5) res = etp_pin_status_core(args);
    } else if (str_eq(cmd, "etp_pin_resolution")) {
        if (count >= 5) res = etp_pin_resolution_core(args);
    } else if (str_eq(cmd, "etp_pin_safe_to_rebaseline")) {
        if (count >= 2) res = etp_pin_safe_to_rebaseline_core(args[0], args[1]);
    } else if (str_eq(cmd, "lc_schema_current")) {
        if (count >= 4) res = lc_schema_current_core(args);
    } else if (str_eq(cmd, "lc_negotiation_merge")) {
        if (count >= 2) res = lc_negotiation_merge_core(args[0], args[1]);
    } else if (str_eq(cmd, "lc_dialogue_strategy")) {
        if (count >= 5) res = lc_dialogue_strategy_core(args);
    } else if (str_eq(cmd, "lc_pending_question_count")) {
        if (count >= 2) res = lc_pending_question_count_core(args[0], args[1]);
    } else if (str_eq(cmd, "lc_cold_messenger_gate")) {
        if (count >= 5) res = lc_cold_messenger_gate_core(args);
    } else if (str_eq(cmd, "reachability_is_silent")) {
        if (count >= 2) res = reachability_is_silent_core(args[0], args[1]);
    } else if (str_eq(cmd, "reachability_outage_verdict")) {
        if (count >= 5) res = reachability_outage_verdict_core(args);
    } else if (str_eq(cmd, "reachability_outage_attempts")) {
        if (count >= 5) res = reachability_outage_attempts_core(args);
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
