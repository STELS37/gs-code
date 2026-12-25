#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN  4096U

/* Command opcodes: 40 bytes each (cmd, a0, a1, a2, a3) LE u64 */
#define CMD_RESET             1U
#define CMD_GET_STATE         2U /* -> o0=rev, o1=state_hash, o2=bal_lo, o3=bal_hi */
#define CMD_PREVIEW_TRANSFER  3U /* a0=contract, a1=exp_rev, a2=exp_hash, a3=amt_u64 -> o0=bal_lo, o1=bal_hi, o2=sav_lo, o3=sav_hi */
#define CMD_APPLY_TRANSFER    4U /* a0=contract, a1=exp_rev, a2=exp_hash, a3=amt_u64 -> o0=rev, o1=state_hash, o2=bal_lo, o3=sav_lo */
#define CMD_APPLY_BATCH2      5U /* a0=amt1, a1=amt2, a2=exp_rev, a3=preview_only -> o0=rev_or_step, o1=bal_lo, o2=bal_hi, o3=sav_lo */
#define CMD_SET_FROZEN        6U /* a0=contract, a1=exp_rev, a2=val -> o0=rev, o1=state_hash, o2=frozen */
#define CMD_HTTP_GUARD        7U /* a0=method(0=GET,1=POST), a1=route(0=/api/state,1=/api/apply,2=/missing), a2=origin_ok, a3=host_ok -> o0=http_status */

/* Result codes */
#define RC_OK                  0U
#define RC_CONTRACT_CHANGED    1U
#define RC_STALE_STATE         2U
#define RC_FROZEN              3U
#define RC_INSUFFICIENT_FUNDS  4U
#define RC_BAD_OP              5U

/* 10^21 = 54 * 2^64 + 3875820019684212736 */
#define INIT_BAL_HI  54ULL
#define INIT_BAL_LO  3875820019684212736ULL
#define INIT_SAV     25ULL
#define CONTRACT_ID  0xC0A7C001ULL

static uint8_t     g_in[MAX_IN];
static __uint128_t g_bal;
static __uint128_t g_sav;
static uint64_t    g_frozen;
static uint64_t    g_rev;
static uint64_t    g_contract;
static uint64_t    g_state_hash;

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

static uint64_t mix64(uint64_t x) {
    x ^= (x >> 30);
    x *= 0xbf58476d1ce4e5b9ULL;
    x ^= (x >> 27);
    x *= 0x94d049bb133111ebULL;
    x ^= (x >> 31);
    return x;
}

static uint64_t compute_state_hash(void) {
    uint64_t h = 0x243f6a8885a308d3ULL;
    h = mix64(h ^ (uint64_t)g_bal);
    h = mix64(h ^ (uint64_t)(g_bal >> 64));
    h = mix64(h ^ (uint64_t)g_sav);
    h = mix64(h ^ (uint64_t)(g_sav >> 64));
    h = mix64(h ^ g_frozen);
    h = mix64(h ^ g_contract);
    return h;
}

static void state_reset(void) {
    g_bal        = (((__uint128_t)INIT_BAL_HI) << 64) | (__uint128_t)INIT_BAL_LO;
    g_sav        = (__uint128_t)INIT_SAV;
    g_frozen     = 0;
    g_rev        = 0;
    g_contract   = CONTRACT_ID;
    g_state_hash = compute_state_hash();
}

static void exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2, uint64_t a3,
                     uint64_t *rc, uint64_t *o0, uint64_t *o1, uint64_t *o2, uint64_t *o3) {
    *rc = RC_OK;
    *o0 = 0; *o1 = 0; *o2 = 0; *o3 = 0;

    switch (cmd) {
        case CMD_RESET:
            state_reset();
            return;

        case CMD_GET_STATE:
            *o0 = g_rev;
            *o1 = g_state_hash;
            *o2 = (uint64_t)g_bal;
            *o3 = (uint64_t)(g_bal >> 64);
            return;

        case CMD_PREVIEW_TRANSFER: {
            if (a0 != g_contract) { *rc = RC_CONTRACT_CHANGED; return; }
            if (a1 != g_rev || a2 != g_state_hash) { *rc = RC_STALE_STATE; *o0 = g_rev; return; }
            if (g_frozen) { *rc = RC_FROZEN; return; }
            __uint128_t amt = (__uint128_t)a3;
            if (g_bal < amt) { *rc = RC_INSUFFICIENT_FUNDS; return; }
            __uint128_t nb = g_bal - amt;
            __uint128_t ns = g_sav + amt;
            *o0 = (uint64_t)nb;
            *o1 = (uint64_t)(nb >> 64);
            *o2 = (uint64_t)ns;
            *o3 = (uint64_t)(ns >> 64);
            return;
        }

        case CMD_APPLY_TRANSFER: {
            if (a0 != g_contract) { *rc = RC_CONTRACT_CHANGED; return; }
            if (a1 != g_rev || a2 != g_state_hash) { *rc = RC_STALE_STATE; *o0 = g_rev; return; }
            if (g_frozen) { *rc = RC_FROZEN; return; }
            __uint128_t amt = (__uint128_t)a3;
            if (g_bal < amt) { *rc = RC_INSUFFICIENT_FUNDS; return; }
            g_bal -= amt;
            g_sav += amt;
            g_rev++;
            g_state_hash = compute_state_hash();
            *o0 = g_rev;
            *o1 = g_state_hash;
            *o2 = (uint64_t)g_bal;
            *o3 = (uint64_t)g_sav;
            return;
        }

        case CMD_APPLY_BATCH2: {
            if (a2 != g_rev) { *rc = RC_STALE_STATE; *o0 = g_rev; return; }
            if (g_frozen) { *rc = RC_FROZEN; *o0 = 1; return; }
            __uint128_t amt1 = (__uint128_t)a0;
            __uint128_t amt2 = (__uint128_t)a1;
            if (g_bal < amt1) { *rc = RC_INSUFFICIENT_FUNDS; *o0 = 1; return; }
            __uint128_t mid_b = g_bal - amt1;
            __uint128_t mid_s = g_sav + amt1;
            if (mid_b < amt2) { *rc = RC_INSUFFICIENT_FUNDS; *o0 = 2; return; }
            __uint128_t nb = mid_b - amt2;
            __uint128_t ns = mid_s + amt2;
            if (a3 == 0) {
                g_bal = nb;
                g_sav = ns;
                g_rev++;
                g_state_hash = compute_state_hash();
            }
            *o0 = g_rev;
            *o1 = (uint64_t)nb;
            *o2 = (uint64_t)(nb >> 64);
            *o3 = (uint64_t)ns;
            return;
        }

        case CMD_SET_FROZEN: {
            if (a0 != g_contract) { *rc = RC_CONTRACT_CHANGED; return; }
            if (a1 != g_rev) { *rc = RC_STALE_STATE; *o0 = g_rev; return; }
            g_frozen = (a2 != 0) ? 1U : 0U;
            g_rev++;
            g_state_hash = compute_state_hash();
            *o0 = g_rev;
            *o1 = g_state_hash;
            *o2 = g_frozen;
            return;
        }

        case CMD_HTTP_GUARD: {
            uint64_t method = a0, route = a1, origin_ok = a2, host_ok = a3;
            if (route >= 2U) { *o0 = 404U; return; }
            if (route == 0U && method != 0U) { *o0 = 405U; return; }
            if (route == 1U && method != 1U) { *o0 = 405U; return; }
            if (!host_ok) { *o0 = 421U; return; }
            if (route == 1U && !origin_ok) { *o0 = 403U; return; }
            *o0 = 200U;
            return;
        }

        default:
            *rc = RC_BAD_OP;
            return;
    }
}

static int run_selftest(void) {
    uint64_t rc, o0, o1, o2, o3, h0;
    state_reset();
    exec_cmd(CMD_GET_STATE, 0, 0, 0, 0, &rc, &o0, &h0, &o2, &o3);
    if (rc != RC_OK || o0 != 0) return 1;
    exec_cmd(CMD_PREVIEW_TRANSFER, CONTRACT_ID, 0, h0, 1000, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o2 != 1025 || g_rev != 0) return 2;
    exec_cmd(CMD_APPLY_TRANSFER, CONTRACT_ID, 0, h0, 1000, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 1 || o3 != 1025) return 3;
    exec_cmd(CMD_APPLY_TRANSFER, CONTRACT_ID, 0, h0, 1, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_STALE_STATE) return 4;
    exec_cmd(CMD_APPLY_TRANSFER, 0xDEAD, 1, g_state_hash, 1, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_CONTRACT_CHANGED) return 5;
    exec_cmd(CMD_HTTP_GUARD, 1, 1, 0, 1, &rc, &o0, &o1, &o2, &o3);
    if (o0 != 403U) return 6;
    exec_cmd(CMD_HTTP_GUARD, 1, 1, 1, 0, &rc, &o0, &o1, &o2, &o3);
    if (o0 != 421U) return 7;
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        int sr = run_selftest();
        if (sr != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            gs_sys_exit_group(sr);
        }
        print_fd(1, "SELFTEST_PASS application=7/7\n");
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
