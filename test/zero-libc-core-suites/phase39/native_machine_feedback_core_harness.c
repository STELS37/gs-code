#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN    4096U
#define MAX_CANDS 16U

/* Command opcodes: 40 bytes each (cmd, a0, a1, a2, a3) LE u64 */
#define CMD_RESET            1U
#define CMD_SET_BASE         2U /* a0=base_t1 (>0), a1=base_t2 (>0), a2=contract_hash, a3=expected_calls */
#define CMD_ADD_CANDIDATE    3U /* a0=cand_id, a1=t1 (>0), a2=t2 (>0), a3=code_hash */
#define CMD_SELECT_CONFIRMED 4U /* -> o0=selected_id, o1=ratio1_bps, o2=ratio2_bps, o3=improved(0/1) */
#define CMD_CHECK_POLICY     5U /* a0=target(0=x64), a1=objective(0=speed), a2=optimize(1=on), a3=word_width(0=native) */
#define CMD_VERIFY_RECEIPT   6U /* a0=contract_hash, a1=receipt_code_hash, a2=verified_byte_hash, a3=portable_export(0/1) */
#define CMD_GET_STATE        7U /* -> o0=cand_count, o1=base_t1, o2=base_t2, o3=contract_hash */

/* Result codes */
#define RC_OK                  0U
#define RC_BAD_INPUT           1U
#define RC_DEFERRED            2U
#define RC_CONTEXT_INELIGIBLE  3U
#define RC_CONTRACT_MISMATCH   4U
#define RC_HASH_TAMPERED       5U
#define RC_LOCAL_ONLY          6U
#define RC_OVERFLOW            7U
#define RC_BAD_OP              8U

#define THRESHOLD_BPS 9500ULL

typedef struct {
    uint64_t id;
    uint64_t t1;
    uint64_t t2;
    uint64_t code_hash;
} Candidate;

static uint8_t   g_in[MAX_IN];
static uint64_t  g_base_t1;
static uint64_t  g_base_t2;
static uint64_t  g_contract_hash;
static uint64_t  g_expected_calls;
static Candidate g_cands[MAX_CANDS];
static uint64_t  g_cand_count;

static void print_fd(int fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) gs_sys_write_all(fd, s, n);
}

static int str_eq(const char *a, const char *b) {
    uint64_t i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static uint64_t read_all_stdin(void) {
    uint64_t total = 0;
    for (;;) {
        if (total >= MAX_IN) gs_sys_exit_group(3);
        int64_t r = gs_sys_read(0, g_in + total, MAX_IN - total);
        if (r < 0) gs_sys_exit_group(2);
        if (r == 0) break;
        total += (uint64_t)r;
    }
    return total;
}

static uint64_t load_u64_le(const uint8_t *p) {
    uint64_t v = 0;
    for (int i = 0; i < 8; i++) v |= ((uint64_t)p[i]) << (8 * i);
    return v;
}

static void store_u64_le(uint8_t *p, uint64_t v) {
    for (int i = 0; i < 8; i++) p[i] = (uint8_t)((v >> (8 * i)) & 0xffU);
}

static uint64_t ratio_bps(uint64_t t, uint64_t base) {
    /* Overflow-safe ceiling division without libgcc __udivti3 */
    uint64_t q = t / base;
    uint64_t r = t % base;
    uint64_t r_bps = (r == 0) ? 0ULL : ((r * 10000ULL + base - 1ULL) / base);
    return q * 10000ULL + r_bps;
}

static void state_reset(void) {
    g_base_t1 = 0;
    g_base_t2 = 0;
    g_contract_hash = 0;
    g_expected_calls = 0;
    g_cand_count = 0;
    for (uint64_t i = 0; i < MAX_CANDS; i++) {
        g_cands[i].id = 0;
        g_cands[i].t1 = 0;
        g_cands[i].t2 = 0;
        g_cands[i].code_hash = 0;
    }
}

static void exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2, uint64_t a3,
                     uint64_t *rc, uint64_t *o0, uint64_t *o1, uint64_t *o2, uint64_t *o3) {
    *rc = RC_OK;
    *o0 = 0; *o1 = 0; *o2 = 0; *o3 = 0;

    switch (cmd) {
    case CMD_RESET:
        state_reset();
        break;
    case CMD_SET_BASE:
        if (a0 == 0 || a1 == 0) { *rc = RC_BAD_INPUT; return; }
        g_base_t1 = a0;
        g_base_t2 = a1;
        g_contract_hash = a2;
        g_expected_calls = a3;
        g_cand_count = 0;
        *o0 = g_base_t1;
        *o1 = g_base_t2;
        *o2 = g_contract_hash;
        *o3 = g_expected_calls;
        break;
    case CMD_ADD_CANDIDATE:
        if (a1 == 0 || a2 == 0) { *rc = RC_BAD_INPUT; return; }
        if (g_cand_count >= MAX_CANDS) { *rc = RC_OVERFLOW; return; }
        /* Reject duplicate code_hash (distinct verified candidates only) */
        for (uint64_t i = 0; i < g_cand_count; i++) {
            if (g_cands[i].code_hash == a3 && a3 != 0) {
                *rc = RC_BAD_INPUT;
                return;
            }
        }
        g_cands[g_cand_count].id = a0;
        g_cands[g_cand_count].t1 = a1;
        g_cands[g_cand_count].t2 = a2;
        g_cands[g_cand_count].code_hash = a3;
        g_cand_count++;
        *o0 = g_cand_count;
        *o1 = a0;
        break;
    case CMD_SELECT_CONFIRMED: {
        if (g_base_t1 == 0 || g_base_t2 == 0) { *rc = RC_BAD_INPUT; return; }
        if (g_expected_calls == 0) { *rc = RC_DEFERRED; return; }
        uint64_t best_id = 0; /* 0 = incumbent base */
        uint64_t best_r1 = 10000ULL;
        uint64_t best_r2 = 10000ULL;
        uint64_t best_max = 10000ULL;
        uint64_t improved = 0;

        for (uint64_t i = 0; i < g_cand_count; i++) {
            uint64_t r1 = ratio_bps(g_cands[i].t1, g_base_t1);
            uint64_t r2 = ratio_bps(g_cands[i].t2, g_base_t2);
            uint64_t mx = (r1 > r2) ? r1 : r2;
            if (mx <= THRESHOLD_BPS) {
                int better = 0;
                if (!improved) {
                    better = 1;
                } else if (mx < best_max) {
                    better = 1;
                } else if (mx == best_max && (r1 + r2) < (best_r1 + best_r2)) {
                    better = 1;
                } else if (mx == best_max && (r1 + r2) == (best_r1 + best_r2) && g_cands[i].id < best_id) {
                    better = 1;
                }
                if (better) {
                    improved = 1;
                    best_id = g_cands[i].id;
                    best_r1 = r1;
                    best_r2 = r2;
                    best_max = mx;
                }
            }
        }
        *o0 = best_id;
        *o1 = best_r1;
        *o2 = best_r2;
        *o3 = improved;
        break;
    }
    case CMD_CHECK_POLICY:
        if (a0 != 0 || a1 != 0 || a2 != 1U || a3 != 0) {
            *rc = RC_CONTEXT_INELIGIBLE;
            return;
        }
        *o0 = 1U;
        break;
    case CMD_VERIFY_RECEIPT:
        if (a3 != 0) { *rc = RC_LOCAL_ONLY; return; }
        if (a0 != g_contract_hash) { *rc = RC_CONTRACT_MISMATCH; return; }
        if (a1 != a2 || a1 == 0) { *rc = RC_HASH_TAMPERED; return; }
        *o0 = 1U;
        *o1 = a1;
        break;
    case CMD_GET_STATE:
        *o0 = g_cand_count;
        *o1 = g_base_t1;
        *o2 = g_base_t2;
        *o3 = g_contract_hash;
        break;
    default:
        *rc = RC_BAD_OP;
        break;
    }
}

static int run_selftest(void) {
    uint64_t rc, o0, o1, o2, o3;
    state_reset();

    /* Deferred when expected_calls=0 */
    exec_cmd(CMD_SET_BASE, 100, 100, 0xA1, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_SELECT_CONFIRMED, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_DEFERRED) return 1;

    /* Independent confirmation selects stable (85,90), not lucky (50,130) */
    exec_cmd(CMD_SET_BASE, 100, 100, 0xA1, 100000000, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_ADD_CANDIDATE, 1, 50, 130, 0x11, &rc, &o0, &o1, &o2, &o3); /* lucky */
    exec_cmd(CMD_ADD_CANDIDATE, 2, 85, 90, 0x22, &rc, &o0, &o1, &o2, &o3);  /* stable */
    exec_cmd(CMD_SELECT_CONFIRMED, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 2 || o1 != 8500 || o2 != 9000 || o3 != 1) return 2;

    /* Small 4% gain (96,96) rejected -> stays on base (0) */
    exec_cmd(CMD_SET_BASE, 100, 100, 0xA1, 100000000, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_ADD_CANDIDATE, 1, 50, 100, 0x11, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_ADD_CANDIDATE, 2, 96, 96, 0x22, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_SELECT_CONFIRMED, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 0 || o3 != 0) return 3;

    /* Policy guards */
    exec_cmd(CMD_CHECK_POLICY, 1, 0, 1, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_CONTEXT_INELIGIBLE) return 4;
    exec_cmd(CMD_CHECK_POLICY, 0, 0, 1, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK) return 5;

    /* Receipt verification guards */
    exec_cmd(CMD_VERIFY_RECEIPT, 0xA1, 0x22, 0x22, 1, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_LOCAL_ONLY) return 6;
    exec_cmd(CMD_VERIFY_RECEIPT, 0xB2, 0x22, 0x22, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_CONTRACT_MISMATCH) return 7;
    exec_cmd(CMD_VERIFY_RECEIPT, 0xA1, 0xCC, 0x22, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_HASH_TAMPERED) return 8;

    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        int sr = run_selftest();
        if (sr != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            gs_sys_exit_group(sr);
        }
        print_fd(1, "SELFTEST_PASS machine_feedback=8/8\n");
        return 0;
    }

    uint64_t n = read_all_stdin();
    if (n % 40U != 0U) {
        print_fd(2, "BAD_INPUT_LEN\n");
        gs_sys_exit_group(4);
    }

    state_reset();
    uint8_t out[40];
    for (uint64_t off = 0; off < n; off += 40U) {
        uint64_t cmd = load_u64_le(g_in + off);
        uint64_t a0  = load_u64_le(g_in + off + 8U);
        uint64_t a1  = load_u64_le(g_in + off + 16U);
        uint64_t a2  = load_u64_le(g_in + off + 24U);
        uint64_t a3  = load_u64_le(g_in + off + 32U);
        uint64_t rc, o0, o1, o2, o3;
        exec_cmd(cmd, a0, a1, a2, a3, &rc, &o0, &o1, &o2, &o3);
        store_u64_le(out,       rc);
        store_u64_le(out + 8U,  o0);
        store_u64_le(out + 16U, o1);
        store_u64_le(out + 24U, o2);
        store_u64_le(out + 32U, o3);
        gs_sys_write_all(1, out, 40U);
    }
    return 0;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "    xor %rbp, %rbp\n"
    "    mov (%rsp), %rdi\n"
    "    lea 8(%rsp), %rsi\n"
    "    and $-16, %rsp\n"
    "    call gs_main\n"
    "    mov %rax, %rdi\n"
    "    call gs_sys_exit_group\n"
);
