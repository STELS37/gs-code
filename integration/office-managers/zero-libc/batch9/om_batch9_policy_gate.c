/*
 * om_batch9_policy_gate.c — Standalone zero-libc ELF64 policy gate for
 * Office Managers Integration Batch 9:
 *   1. tender-demand-qualification (4 entrypoints)
 *   2. stage-guard (3 entrypoints)
 *   3. workstream-control-policy (5 entrypoints)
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

static inline void sys_exit(int64_t code) {
    register int64_t rax __asm__("rax") = 60;
    register int64_t rdi __asm__("rdi") = code;
    __asm__ volatile("syscall" : "+r"(rax) : "r"(rdi) : "rcx", "r11", "memory");
    __builtin_unreachable();
}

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

/* ---------- Module 1: tender-demand-qualification ---------- */

static int64_t qual_lot_normalize_status(int64_t n, const int32_t *a) {
    if (n < 2) return -1;
    int32_t color_mask = a[0];
    int32_t lot_count = a[1];
    if (lot_count <= 0 || lot_count > 100 || color_mask <= 0 || color_mask > 15) return -1;
    if (color_mask == 1) return 1;
    if (color_mask == 2) return 2;
    if (color_mask == 4) return 3;
    if (color_mask == 8) return 4;
    return 5;
}

static int64_t qual_consistency_impl(
    int32_t artifact_error,
    int32_t artifact_status,
    int32_t has_checkpoint,
    int32_t continuity_status,
    int32_t case_key_conflict,
    int32_t card_schema_valid
) {
    if (!is_bool(artifact_error) || !is_bool(has_checkpoint) ||
        !is_bool(case_key_conflict) || !is_bool(card_schema_valid)) return -1;
    if (artifact_status < 0 || artifact_status > 5) return -1;
    if (continuity_status < 0 || continuity_status > 5) return -1;

    int card_usable = (artifact_error == 0 && card_schema_valid == 1 &&
                       artifact_status >= 1 && artifact_status <= 5);
    int ckpt_usable = (has_checkpoint == 1 &&
                       continuity_status >= 1 && continuity_status <= 4);

    if (card_usable && ckpt_usable) {
        if (case_key_conflict == 1) return 3;
        if (artifact_status == 5) return 4;
        if (artifact_status != continuity_status) return 2;
        return 1;
    }
    if (ckpt_usable) return 5;
    if (card_usable) return 6;
    if (artifact_error == 0 && card_schema_valid == 0) return 7;
    return 0;
}

static int64_t qual_consistency(int64_t n, const int32_t *a) {
    if (n < 6) return -1;
    return qual_consistency_impl(a[0], a[1], a[2], a[3], a[4], a[5]);
}

static int64_t qual_effective_status(int64_t n, const int32_t *a) {
    if (n < 6) return -1;
    int64_t cons = qual_consistency_impl(a[0], a[1], a[2], a[3], a[4], a[5]);
    if (cons < 0) return -1;
    int32_t artifact_error = a[0];
    int32_t artifact_status = a[1];
    int32_t has_checkpoint = a[2];
    int32_t continuity_status = a[3];
    int32_t card_schema_valid = a[5];
    int card_usable = (artifact_error == 0 && card_schema_valid == 1 &&
                       artifact_status >= 1 && artifact_status <= 5);
    int ckpt_usable = (has_checkpoint == 1 &&
                       continuity_status >= 1 && continuity_status <= 4);
    if (cons == 3) return 0;
    if (card_usable) return artifact_status;
    if (ckpt_usable) return continuity_status;
    return 0;
}

static int64_t qual_needs_followup(int64_t n, const int32_t *a) {
    if (n < 6) return -1;
    int64_t cons = qual_consistency_impl(a[0], a[1], a[2], a[3], a[4], a[5]);
    if (cons < 0) return -1;
    if (cons == 2 || cons == 3 || cons == 4 || cons == 7) return 1;
    return 0;
}

/* ---------- Module 2: stage-guard ---------- */

static int64_t shadow_prereq_mask(int64_t n, const int32_t *a) {
    if (n < 3) return -1;
    if (!is_bool(a[0]) || !is_bool(a[1]) || !is_bool(a[2])) return -1;
    return (int64_t)(1 - a[0]) + (int64_t)(1 - a[1]) * 2 + (int64_t)(1 - a[2]) * 4;
}

static int64_t post_g5_blocker_mask_impl(const int32_t *a) {
    for (int i = 0; i < 13; i++) {
        if (!is_bool(a[i])) return -1;
    }
    int64_t m = 0;
    if (a[0] == 0) m |= 1;
    if (a[1] == 0) m |= 2;
    if (a[2] == 0) m |= 4;
    if (a[3] == 0) m |= 8;
    if (a[4] == 0) m |= 16;
    if (a[5] == 0) m |= 32;
    if (a[6] == 0) m |= 64;
    if (a[6] == 1 && a[7] == 0) m |= 128;
    if (a[6] == 1 && a[8] == 0) m |= 256;
    if (a[9] == 0 || a[10] == 0) m |= 512;
    if (a[11] == 1 || a[12] == 1) m |= 1024;
    return m;
}

static int64_t post_g5_blocker_mask(int64_t n, const int32_t *a) {
    if (n < 13) return -1;
    return post_g5_blocker_mask_impl(a);
}

static int64_t stage_guard_mode(int64_t n, const int32_t *a) {
    if (n < 15) return -1;
    for (int i = 0; i < 15; i++) {
        if (!is_bool(a[i])) return -1;
    }
    int32_t prod_allowed = a[0];
    int64_t mask = post_g5_blocker_mask_impl(a + 1);
    int32_t bundle_ok = a[14];
    if (mask < 0) return -1;
    if (prod_allowed == 1) {
        return (mask == 0) ? 2 : 3;
    }
    return (a[1] == 1 && a[2] == 1 && a[3] == 1 && bundle_ok == 1) ? 1 : 0;
}

/* ---------- Module 3: workstream-control-policy ---------- */

static int64_t wsc_clamp_limit(int64_t n, const int32_t *a) {
    if (n < 1) return -1;
    int32_t raw = a[0];
    if (raw < -10000 || raw > 100000) return -1;
    if (raw < 1) return 1;
    if (raw > 100) return 100;
    return raw;
}

static int64_t wsc_publish_valid(int64_t n, const int32_t *a) {
    if (n < 6) return -1;
    int32_t role = a[0];
    int32_t action = a[1];
    if (role < 0 || role > 2) return -1;
    if (action < 0 || action > 3) return -1;
    if (!is_bool(a[2]) || !is_bool(a[3]) || !is_bool(a[4]) || !is_bool(a[5])) return -1;
    if ((role == 1 || role == 2) && (action >= 1 && action <= 3) &&
        a[2] == 1 && a[3] == 1 && a[4] == 1 && a[5] == 1) {
        return 1;
    }
    return 0;
}

static int64_t wsc_effective_state(int64_t n, const int32_t *a) {
    if (n < 6) return -1;
    int32_t has_row = a[0];
    int32_t role = a[1];
    int32_t action = a[2];
    int32_t target_matches = a[3];
    int32_t has_expected_mgr = a[4];
    int32_t mgr_matches = a[5];
    if (!is_bool(has_row) || !is_bool(target_matches) ||
        !is_bool(has_expected_mgr) || !is_bool(mgr_matches)) return -1;
    if (role < 0 || role > 2) return -1;
    if (action < 0 || action > 3) return -1;
    if (has_row == 0) return 0;
    if (!((role == 1 || role == 2) &&
          (role == 2 || has_expected_mgr == 0 || mgr_matches == 1) &&
          target_matches == 1 &&
          action >= 1 && action <= 3)) {
        return 3;
    }
    if (action == 1) return 1;
    if (action == 2) return 0;
    return 2;
}

static int64_t wsc_verify_action_impl(
    int32_t has_row,
    int32_t role,
    int32_t allow_sales,
    int32_t allow_owner,
    int32_t action,
    int32_t wanted_action,
    int32_t target_matches,
    int32_t has_expected_mgr,
    int32_t mgr_matches
) {
    if (!is_bool(has_row) || !is_bool(allow_sales) || !is_bool(allow_owner) ||
        !is_bool(target_matches) || !is_bool(has_expected_mgr) || !is_bool(mgr_matches)) {
        return -1;
    }
    if (role < 0 || role > 2) return -1;
    if (action < 0 || action > 3) return -1;
    if (wanted_action < 0 || wanted_action > 3) return -1;
    if (has_row == 0) return 0;
    if (((role == 1 && allow_sales == 1) || (role == 2 && allow_owner == 1)) &&
        action == wanted_action &&
        target_matches == 1 &&
        (role == 2 || has_expected_mgr == 0 || mgr_matches == 1)) {
        return 1;
    }
    return 2;
}

static int64_t wsc_verify_action(int64_t n, const int32_t *a) {
    if (n < 9) return -1;
    return wsc_verify_action_impl(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8]);
}

static int64_t wsc_verify_cancel(int64_t n, const int32_t *a) {
    if (n < 6) return -1;
    return wsc_verify_action_impl(a[0], a[1], 1, 0, a[2], 3, a[3], a[4], a[5]);
}

typedef int64_t (*entry_fn)(int64_t n, const int32_t *args);

typedef struct {
    const char *name;
    entry_fn fn;
} entry_t;

static const entry_t ENTRIES[] = {
    { "qual_lot_normalize_status", qual_lot_normalize_status },
    { "qual_consistency", qual_consistency },
    { "qual_effective_status", qual_effective_status },
    { "qual_needs_followup", qual_needs_followup },
    { "shadow_prereq_mask", shadow_prereq_mask },
    { "post_g5_blocker_mask", post_g5_blocker_mask },
    { "stage_guard_mode", stage_guard_mode },
    { "wsc_clamp_limit", wsc_clamp_limit },
    { "wsc_publish_valid", wsc_publish_valid },
    { "wsc_effective_state", wsc_effective_state },
    { "wsc_verify_action", wsc_verify_action },
    { "wsc_verify_cancel", wsc_verify_cancel },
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
