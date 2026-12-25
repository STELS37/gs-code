/*
 * Office Managers OS — Zero-Libc Batch 4 Policy Gate Engine
 * Replaces 3 pure-logic policy verification suites (12 entrypoints):
 *   1. tender-session-alert.gs  (4 entrypoints)
 *   2. email-pool-capacity.gs   (5 entrypoints)
 *   3. tender-tariff-revenue.gs (3 entrypoints)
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

/* ---- 1. tender-session-alert ---- */

static int valid_alert(int64_t valid, int64_t ok, int64_t st) {
    return is_bool(valid) && is_bool(ok) && st >= 0 && st <= 8;
}

static int64_t session_alert_decision_core(int64_t valid, int64_t ok, int64_t st) {
    if (!valid_alert(valid, ok, st)) return -1;
    if (valid == 0) return 2;
    return (ok == 1 && st == 1) ? 0 : 1;
}

static int64_t session_alert_severity_core(int64_t valid, int64_t ok, int64_t st) {
    if (!valid_alert(valid, ok, st)) return -1;
    if (valid == 0) return 1;
    if (ok == 1 && st == 1) return 0;
    return (st == 2 || st == 3) ? 2 : 1;
}

static int64_t session_alert_retry_minutes_core(int64_t valid, int64_t ok, int64_t st) {
    if (!valid_alert(valid, ok, st)) return -1;
    if (valid == 0) return 60;
    if (ok == 1 && st == 1) return 0;
    return (st == 2 || st == 3) ? 20 : 60;
}

static int64_t session_alert_flags_core(int64_t valid, int64_t ok, int64_t st) {
    if (!valid_alert(valid, ok, st)) return -1;
    if (valid == 0) return 17;
    if (ok == 1 && st == 1) return 0;
    return (st == 2 || st == 3) ? 15 : 17;
}

/* ---- 2. email-pool-capacity ---- */

static int epc_cap_ok(int64_t v) { return v >= 0 && v <= 1000000; }
static int epc_age_ok(int64_t v) { return v >= 0 && v <= 100000000; }

static int epc_stage_matches(int64_t age, int64_t m, int64_t c) {
    return m > 0 && age < m && c > 0;
}

static int64_t epc_apply_cap(int64_t base, int64_t stage) {
    if (base > 0) return base < stage ? base : stage;
    return stage;
}

static int epc_pick_stage_3(int64_t age, int64_t m1, int64_t c1,
                            int64_t m2, int64_t c2, int64_t m3, int64_t c3) {
    int ok1 = epc_stage_matches(age, m1, c1);
    int ok2 = epc_stage_matches(age, m2, c2);
    int ok3 = epc_stage_matches(age, m3, c3);
    if (ok1 && (!ok2 || m1 <= m2) && (!ok3 || m1 <= m3)) return 1;
    if (ok2 && (!ok3 || m2 <= m3)) return 2;
    if (ok3) return 3;
    return 0;
}

static int64_t epc_effective_cap_1_core(const int32_t *a) {
    int64_t base = a[0], age = a[1], m1 = a[2], c1 = a[3];
    if (!epc_cap_ok(base) || !epc_age_ok(age) || !epc_age_ok(m1) || !epc_cap_ok(c1)) return -1;
    return epc_stage_matches(age, m1, c1) ? epc_apply_cap(base, c1) : base;
}

static int64_t epc_effective_cap_3_core(const int32_t *a) {
    int64_t base = a[0], age = a[1];
    int64_t m1 = a[2], c1 = a[3], m2 = a[4], c2 = a[5], m3 = a[6], c3 = a[7];
    if (!epc_cap_ok(base) || !epc_age_ok(age) ||
        !epc_age_ok(m1) || !epc_cap_ok(c1) ||
        !epc_age_ok(m2) || !epc_cap_ok(c2) ||
        !epc_age_ok(m3) || !epc_cap_ok(c3)) return -1;
    int s = epc_pick_stage_3(age, m1, c1, m2, c2, m3, c3);
    if (s == 1) return epc_apply_cap(base, c1);
    if (s == 2) return epc_apply_cap(base, c2);
    if (s == 3) return epc_apply_cap(base, c3);
    return base;
}

static int64_t epc_effective_cap_stage_core(const int32_t *a) {
    int64_t base = a[0], age = a[1];
    int64_t m1 = a[2], c1 = a[3], m2 = a[4], c2 = a[5], m3 = a[6], c3 = a[7];
    if (!epc_cap_ok(base) || !epc_age_ok(age) ||
        !epc_age_ok(m1) || !epc_cap_ok(c1) ||
        !epc_age_ok(m2) || !epc_cap_ok(c2) ||
        !epc_age_ok(m3) || !epc_cap_ok(c3)) return -1;
    return (int64_t)epc_pick_stage_3(age, m1, c1, m2, c2, m3, c3);
}

static int64_t epc_window_hours_core(int64_t raw) {
    if (raw < -100000 || raw > 100000) return -1;
    return raw < 1 ? 1 : raw;
}

static int64_t epc_remaining_headroom_core(int64_t eff, int64_t sent) {
    if (!epc_cap_ok(eff) || sent < 0 || sent > 10000000) return -1;
    return eff > sent ? (eff - sent) : 0;
}

/* ---- 3. tender-tariff-revenue ---- */

static int64_t tariff_check_pair_core(const int32_t *a) {
    int64_t p_low = a[0], p_high = a[1], n_low = a[2];
    int64_t step = a[3], r_prev = a[4], r_next = a[5];
    if ((step != 1 && step != 100) ||
        p_low < 0 || p_high < p_low || n_low < 0 ||
        p_high > 10000000 || n_low > 10000000 ||
        (step == 100 && ((p_low % 100 != 0) || (p_high % 100 != 0) || (n_low % 100 != 0)))) {
        return 1;
    }
    if (n_low != p_high + step) return 2;
    if (r_prev <= 0 || r_next <= 0 || r_prev > 10000000 || r_next > 10000000) return 3;
    if (p_high * r_prev > n_low * r_next) return 4;
    return 0;
}

static int64_t tariff_cliff_drop_x100_core(const int32_t *a) {
    int64_t st = tariff_check_pair_core(a);
    if (st != 0 && st != 4) return -1;
    int64_t before = (int64_t)a[1] * (int64_t)a[4];
    int64_t after = (int64_t)a[2] * (int64_t)a[5];
    return before > after ? (before - after) : 0;
}

static int64_t tariff_cliff_drop_bp_core(const int32_t *a) {
    int64_t st = tariff_check_pair_core(a);
    if (st != 0 && st != 4) return -1;
    int64_t before = (int64_t)a[1] * (int64_t)a[4];
    int64_t after = (int64_t)a[2] * (int64_t)a[5];
    int64_t drop = before > after ? (before - after) : 0;
    return before <= 0 ? 0 : (drop * 10000L) / before;
}

/* ---- Entrypoint ---- */

int64_t gs_main(int64_t argc, char **argv) {
    if (argc < 2 || argv[1] == (char *)0) {
        write_cstr(2, "usage: om_batch4_policy_gate.elf <entrypoint|--list>\n");
        return 2;
    }

    const char *cmd = argv[1];
    if (str_eq(cmd, "--list")) {
        write_cstr(1,
            "session_alert_decision\n"
            "session_alert_severity\n"
            "session_alert_retry_minutes\n"
            "session_alert_flags\n"
            "epc_effective_cap_1\n"
            "epc_effective_cap_3\n"
            "epc_effective_cap_stage\n"
            "epc_window_hours\n"
            "epc_remaining_hourly_headroom\n"
            "tariff_check_pair\n"
            "tariff_cliff_drop_x100\n"
            "tariff_cliff_drop_bp\n"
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
    if (str_eq(cmd, "session_alert_decision")) {
        if (count >= 3) res = session_alert_decision_core(args[0], args[1], args[2]);
    } else if (str_eq(cmd, "session_alert_severity")) {
        if (count >= 3) res = session_alert_severity_core(args[0], args[1], args[2]);
    } else if (str_eq(cmd, "session_alert_retry_minutes")) {
        if (count >= 3) res = session_alert_retry_minutes_core(args[0], args[1], args[2]);
    } else if (str_eq(cmd, "session_alert_flags")) {
        if (count >= 3) res = session_alert_flags_core(args[0], args[1], args[2]);
    } else if (str_eq(cmd, "epc_effective_cap_1")) {
        if (count >= 4) res = epc_effective_cap_1_core(args);
    } else if (str_eq(cmd, "epc_effective_cap_3")) {
        if (count >= 8) res = epc_effective_cap_3_core(args);
    } else if (str_eq(cmd, "epc_effective_cap_stage")) {
        if (count >= 8) res = epc_effective_cap_stage_core(args);
    } else if (str_eq(cmd, "epc_window_hours")) {
        if (count >= 1) res = epc_window_hours_core(args[0]);
    } else if (str_eq(cmd, "epc_remaining_hourly_headroom")) {
        if (count >= 2) res = epc_remaining_headroom_core(args[0], args[1]);
    } else if (str_eq(cmd, "tariff_check_pair")) {
        if (count >= 6) res = tariff_check_pair_core(args);
    } else if (str_eq(cmd, "tariff_cliff_drop_x100")) {
        if (count >= 6) res = tariff_cliff_drop_x100_core(args);
    } else if (str_eq(cmd, "tariff_cliff_drop_bp")) {
        if (count >= 6) res = tariff_cliff_drop_bp_core(args);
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
