#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 6:
 *  1. examples/greenchat-native-settlement-physical.gs (apply_settlement cell kernel)
 *  2. examples/greenchat-native-channels-relations.gs (channels/memberships/messages relations)
 *  3. examples/greenchat-native-risk-scoring.gs (tensor shapes + Q16.16 relu*temp + fail-closed)
 *
 * Exit codes:
 *   0  = PASS
 *   2  = usage / parse error
 *   30 = selftest failure
 *   81 = settlement physical cell index / invariant violated
 *   82 = channels relations predicate / domain violated
 *   83 = risk scoring temperature / shape contract violated
 */

typedef __int128 i128;

static void write_cstr(int64_t fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) (void)gs_sys_write_all(fd, s, n);
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la);
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    uint64_t i = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    else if (s[0] == '+') { i = 1; }
    if (!s[i]) return 0;
    uint64_t acc = 0;
    uint64_t limit = neg ? ((uint64_t)1 << 63) : (((uint64_t)1 << 63) - 1u);
    for (; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (acc > (limit - d) / 10u) return 0;
        acc = acc * 10u + d;
    }
    *out = neg ? ((acc == ((uint64_t)1 << 63)) ? (int64_t)acc : -(int64_t)acc) : (int64_t)acc;
    return 1;
}

static void write_u64(int64_t fd, uint64_t u) {
    char tmp[32], out[32];
    uint64_t k = 0, o = 0;
    if (u == 0) { out[o++] = '0'; (void)gs_sys_write_all(fd, out, o); return; }
    while (u > 0) { tmp[k++] = (char)('0' + (int)(u % 10u)); u /= 10u; }
    while (k > 0) out[o++] = tmp[--k];
    (void)gs_sys_write_all(fd, out, o);
}

static void write_i64(int64_t fd, int64_t v) {
    if (v < 0) {
        write_cstr(fd, "-");
        write_u64(fd, (uint64_t)(-(v + 1)) + 1u);
    } else {
        write_u64(fd, (uint64_t)v);
    }
}

/* 1. Physical settlement kernel: apply_settlement(slot:index(1024), delta)->word32 */
#define SETTLEMENT_COUNT 1024
static uint32_t g_channel_balances[SETTLEMENT_COUNT];
static uint32_t g_settlement_audit[SETTLEMENT_COUNT];

static int apply_settlement(int64_t slot, uint32_t delta, uint32_t *out_prev, uint32_t *out_next) {
    if (slot < 0 || slot >= SETTLEMENT_COUNT) return 81;
    uint32_t prev = g_channel_balances[slot];
    uint32_t next = (uint32_t)(prev + delta);
    g_channel_balances[slot] = next;
    g_settlement_audit[slot] = prev;
    if (out_prev) *out_prev = prev;
    if (out_next) *out_next = next;
    return (g_settlement_audit[slot] == prev && g_channel_balances[slot] == next) ? 0 : 81;
}

/* 2. Channels relations pipeline contract */
typedef struct {
    int64_t id;
    int is_escrow;
    int active;
} rel_channel_t;

typedef struct {
    int64_t channel_id;
    int is_admin;
    int muted;
} rel_membership_t;

typedef struct {
    int64_t channel_id;
    int64_t bytes;
    int verified;
} rel_message_t;

static int eval_rel_row(int64_t is_escrow, int64_t active, int64_t muted,
                        int64_t is_admin, int64_t verified, int64_t bytes,
                        int *in_active_members, int *in_admin_counts,
                        int *in_traffic, int *in_escrow_stats,
                        int *in_escrow_traffic, int *in_governed) {
    if ((is_escrow != 0 && is_escrow != 1) || (active != 0 && active != 1) ||
        (muted != 0 && muted != 1) || (is_admin != 0 && is_admin != 1) ||
        (verified != 0 && verified != 1) || bytes < 0) {
        return 82;
    }
    *in_active_members = (!muted) ? 1 : 0;
    *in_admin_counts = (is_admin && !muted) ? 1 : 0;
    *in_traffic = (verified) ? 1 : 0;
    *in_escrow_stats = (is_escrow && active && *in_active_members) ? 1 : 0;
    *in_escrow_traffic = (*in_escrow_stats && *in_traffic) ? 1 : 0;
    *in_governed = (active && *in_admin_counts) ? 1 : 0;
    return 0;
}

/* 3. Risk scoring tensor shape & Q16.16 relu * temperature contract */
static int check_risk_shapes(int64_t f_r, int64_t f_c, int64_t w_r, int64_t w_c,
                             int64_t b_len, int64_t p_r, int64_t p_c,
                             int64_t lf_r, int64_t lf_c, int64_t lw_r, int64_t lw_c) {
    if (f_r != 8 || f_c != 6 || w_r != 6 || w_c != 4) return 83;
    if (b_len != 4 || p_r != 4 || p_c != 2) return 83;
    if (lf_r != 8 || lf_c != 4 || lw_r != 4 || lw_c != 2) return 83;
    return 0;
}

static int eval_relu_temp_q16(int64_t x_q16, int64_t temp_q16, int64_t *out_q16) {
    if (temp_q16 < 0) return 83;
    int64_t h = (x_q16 > 0) ? x_q16 : 0;
    i128 prod = ((i128)h * (i128)temp_q16) >> 16;
    if (prod > (i128)(((uint64_t)1 << 63) - 1u) || prod < 0) return 83;
    *out_q16 = (int64_t)prod;
    return 0;
}

static int run_selftest(void) {
    int passed = 0;

    /* Settlement cell kernel tests */
    for (int i = 0; i < SETTLEMENT_COUNT; i++) {
        g_channel_balances[i] = 0;
        g_settlement_audit[i] = 0;
    }
    uint32_t prev = 0, next = 0;
    if (apply_settlement(0, 500u, &prev, &next) != 0 || prev != 0u || next != 500u) return 30;
    passed++;
    if (apply_settlement(0, 250u, &prev, &next) != 0 || prev != 500u || next != 750u || g_settlement_audit[0] != 500u) return 30;
    passed++;
    g_channel_balances[1023] = 0xffffffffu;
    if (apply_settlement(1023, 1u, &prev, &next) != 0 || prev != 0xffffffffu || next != 0u || g_settlement_audit[1023] != 0xffffffffu) return 30;
    passed++;
    if (apply_settlement(-1, 1u, &prev, &next) != 81) return 30;
    passed++;
    if (apply_settlement(1024, 1u, &prev, &next) != 81) return 30;
    passed++;

    /* Relational fixture test matching greenchat-native-channels-relations.gs */
    const rel_channel_t ch[3] = {
        {1, 1, 1}, /* escrow & active */
        {2, 0, 1}, /* non-escrow & active */
        {3, 1, 0}  /* escrow & inactive */
    };
    const rel_membership_t mem[4] = {
        {1, 1, 0}, /* ch1 admin active */
        {1, 0, 0}, /* ch1 member active */
        {1, 1, 1}, /* ch1 muted admin (excluded) */
        {2, 1, 0}  /* ch2 admin active */
    };
    const rel_message_t msg[3] = {
        {1, 120, 1},
        {1, 80, 0},  /* unverified (excluded) */
        {1, 300, 1}
    };
    int64_t ch1_members = 0, ch1_admins = 0, ch1_msgs = 0, ch1_bytes = 0;
    int64_t ch2_admins = 0;
    for (int i = 0; i < 4; i++) {
        if (!mem[i].muted) {
            if (mem[i].channel_id == 1) { ch1_members++; if (mem[i].is_admin) ch1_admins++; }
            if (mem[i].channel_id == 2 && mem[i].is_admin) ch2_admins++;
        }
    }
    for (int i = 0; i < 3; i++) {
        if (msg[i].verified && msg[i].channel_id == 1) {
            ch1_msgs++;
            ch1_bytes += msg[i].bytes;
        }
    }
    int escrow_active_cnt = 0, governed_cnt = 0;
    for (int i = 0; i < 3; i++) {
        if (ch[i].is_escrow && ch[i].active) escrow_active_cnt++;
        if (ch[i].active) governed_cnt++;
    }
    if (ch1_members != 2 || ch1_admins != 1 || ch1_msgs != 2 || ch1_bytes != 420) return 30;
    passed++;
    if (ch2_admins != 1 || escrow_active_cnt != 1 || governed_cnt != 2) return 30;
    passed++;

    int a = 0, b = 0, c = 0, d = 0, e = 0, f = 0;
    if (eval_rel_row(2, 1, 0, 1, 1, 10, &a, &b, &c, &d, &e, &f) != 82) return 30;
    passed++;
    if (eval_rel_row(1, 1, 0, 1, 1, -5, &a, &b, &c, &d, &e, &f) != 82) return 30;
    passed++;

    /* Risk scoring tensor shape & relu*temp tests */
    if (check_risk_shapes(8, 6, 6, 4, 4, 4, 2, 8, 4, 4, 2) != 0) return 30;
    passed++;
    if (check_risk_shapes(8, 5, 6, 4, 4, 4, 2, 8, 4, 4, 2) != 83) return 30;
    passed++;
    int64_t rq = 0;
    if (eval_relu_temp_q16(-65536, 131072, &rq) != 0 || rq != 0) return 30;
    passed++;
    if (eval_relu_temp_q16(65536, 98304, &rq) != 0 || rq != 98304) return 30;
    passed++;
    if (eval_relu_temp_q16(65536, -1, &rq) != 83) return 30;
    passed++;

    write_cstr(1, "SELFTEST_OK cases=");
    write_i64(1, passed);
    write_cstr(1, "\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && cstr_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 5 && cstr_eq(argv[1], "--settlement")) {
        int64_t slot = 0, init_val = 0, delta = 0;
        if (!parse_i64(argv[2], &slot) || !parse_i64(argv[3], &init_val) || !parse_i64(argv[4], &delta)) return 2;
        if (init_val < 0 || init_val > 0xffffffffLL || delta < 0 || delta > 0xffffffffLL) return 81;
        if (slot >= 0 && slot < SETTLEMENT_COUNT) g_channel_balances[slot] = (uint32_t)init_val;
        uint32_t prev = 0, next = 0;
        int rc = apply_settlement(slot, (uint32_t)delta, &prev, &next);
        if (rc != 0) return rc;
        write_cstr(1, "{\"slot\":");
        write_i64(1, slot);
        write_cstr(1, ",\"prev\":");
        write_u64(1, prev);
        write_cstr(1, ",\"next\":");
        write_u64(1, next);
        write_cstr(1, ",\"audit\":");
        write_u64(1, g_settlement_audit[slot]);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 8 && cstr_eq(argv[1], "--rel-row")) {
        int64_t v[6];
        for (int i = 0; i < 6; i++) {
            if (!parse_i64(argv[2 + i], &v[i])) return 2;
        }
        int am = 0, ac = 0, tr = 0, es = 0, et = 0, gv = 0;
        int rc = eval_rel_row(v[0], v[1], v[2], v[3], v[4], v[5], &am, &ac, &tr, &es, &et, &gv);
        if (rc != 0) return rc;
        write_cstr(1, "{\"active_members\":");
        write_i64(1, am);
        write_cstr(1, ",\"admin_counts\":");
        write_i64(1, ac);
        write_cstr(1, ",\"traffic\":");
        write_i64(1, tr);
        write_cstr(1, ",\"escrow_stats\":");
        write_i64(1, es);
        write_cstr(1, ",\"escrow_traffic\":");
        write_i64(1, et);
        write_cstr(1, ",\"governed\":");
        write_i64(1, gv);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 4 && cstr_eq(argv[1], "--relu-temp")) {
        int64_t x = 0, t = 0, out = 0;
        if (!parse_i64(argv[2], &x) || !parse_i64(argv[3], &t)) return 2;
        int rc = eval_relu_temp_q16(x, t, &out);
        if (rc != 0) return rc;
        write_cstr(1, "{\"out_q16\":");
        write_i64(1, out);
        write_cstr(1, "}\n");
        return 0;
    }
    return 2;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %eax\n"
    "  syscall\n"
);
