#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN  4096U

/* Command opcodes: 40 bytes each (cmd, a0, a1, a2, a3) LE u64 */
#define CMD_RESET              1U
#define CMD_APPLY_ADD          2U /* a0=contract, a1=exp_rev, a2=exp_state_hash, a3=n -> o0=rev, o1=state_hash, o2=count, o3=view */
#define CMD_APPLY_CHARGE       3U /* a0=contract, a1=exp_rev, a2=exp_state_hash, a3=n -> o0=rev, o1=state_hash, o2=fee, o3=view */
#define CMD_UPGRADE_ADD_FEE    4U /* a0=fee_init, a1=new_contract -> o0=rev, o1=gen, o2=linked_blocks, o3=copied_blocks */
#define CMD_UPGRADE_VIEW       5U /* a0=new_mult, a1=new_contract -> o0=rev, o1=gen, o2=view, o3=retained_state */
#define CMD_UPGRADE_INVARIANT  6U /* a0=new_min, a1=new_contract -> o0=rev, o1=gen, o2=state_hash, o3=0 */
#define CMD_ORIGIN_VALIDATE    7U /* a0=claimed_src_rev, a1=claimed_tgt_hash, a2=exp_tgt_hash -> o0=origin_src_rev, o1=state_hash */
#define CMD_GET_IDENTITY       8U /* -> o0=contract, o1=rev, o2=state_hash, o3=(gen<<32)|ver */

/* Result codes */
#define RC_OK                   0U
#define RC_UNCHANGED            1U
#define RC_CONTRACT_CHANGED     2U
#define RC_STALE_IDENTITY       3U
#define RC_PRECOND_FAIL         4U
#define RC_UNKNOWN_OP           5U
#define RC_INVARIANT_VIOLATION  6U
#define RC_INVALID_ORIGIN       7U
#define RC_BAD_OP               8U

static uint8_t  g_in[MAX_IN];
static uint64_t g_contract;
static uint64_t g_rev;
static uint64_t g_gen;
static uint64_t g_ver;
static int64_t  g_count;
static int64_t  g_fee;
static int64_t  g_min_count;
static int64_t  g_view_mult;
static uint64_t g_has_fee;
static uint64_t g_blocks;
static uint64_t g_origin_src_rev;
static uint64_t g_state_hash;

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
    uint64_t h = 0x517cc1b727220a95ULL;
    h = mix64(h ^ (uint64_t)g_count);
    h = mix64(h ^ (uint64_t)g_fee);
    h = mix64(h ^ (uint64_t)g_has_fee);
    h = mix64(h ^ g_blocks);
    h = mix64(h ^ g_contract);
    return h;
}

static void state_reset(void) {
    g_contract       = 0x10000001ULL;
    g_rev            = 0;
    g_gen            = 0;
    g_ver            = 0;
    g_count          = 0;
    g_fee            = 0;
    g_min_count      = 0;
    g_view_mult      = 2;
    g_has_fee        = 0;
    g_blocks         = 64;
    g_origin_src_rev = 0;
    g_state_hash     = compute_state_hash();
}

static void exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2, uint64_t a3,
                     uint64_t *rc, uint64_t *o0, uint64_t *o1, uint64_t *o2, uint64_t *o3) {
    *rc = RC_OK;
    *o0 = 0; *o1 = 0; *o2 = 0; *o3 = 0;

    switch (cmd) {
        case CMD_RESET:
            state_reset();
            return;

        case CMD_APPLY_ADD: {
            int64_t n = (int64_t)a3;
            if (a0 != g_contract) { *rc = RC_CONTRACT_CHANGED; *o0 = g_contract; return; }
            if (a1 != g_rev || a2 != g_state_hash) {
                *rc = RC_STALE_IDENTITY;
                *o0 = g_rev;
                *o1 = g_state_hash;
                return;
            }
            if (n < 0) { *rc = RC_PRECOND_FAIL; return; }
            if (g_count + n < g_min_count) { *rc = RC_INVARIANT_VIOLATION; return; }
            g_count += n;
            g_rev++;
            g_state_hash = compute_state_hash();
            *o0 = g_rev;
            *o1 = g_state_hash;
            *o2 = (uint64_t)g_count;
            *o3 = (uint64_t)(g_count * g_view_mult);
            return;
        }

        case CMD_APPLY_CHARGE: {
            int64_t n = (int64_t)a3;
            if (!g_has_fee) { *rc = RC_UNKNOWN_OP; return; }
            if (a0 != g_contract) { *rc = RC_CONTRACT_CHANGED; *o0 = g_contract; return; }
            if (a1 != g_rev || a2 != g_state_hash) {
                *rc = RC_STALE_IDENTITY;
                *o0 = g_rev;
                *o1 = g_state_hash;
                return;
            }
            if (n < 0) { *rc = RC_PRECOND_FAIL; return; }
            g_fee += n;
            g_rev++;
            g_state_hash = compute_state_hash();
            *o0 = g_rev;
            *o1 = g_state_hash;
            *o2 = (uint64_t)g_fee;
            *o3 = (uint64_t)(g_count * g_view_mult);
            return;
        }

        case CMD_UPGRADE_ADD_FEE: {
            int64_t fee_init = (int64_t)a0;
            uint64_t new_contract = a1;
            if (g_has_fee && new_contract == g_contract) {
                *rc = RC_UNCHANGED;
                *o0 = g_rev;
                *o1 = g_gen;
                return;
            }
            g_origin_src_rev = g_rev;
            g_has_fee = 1;
            g_fee = fee_init;
            g_contract = new_contract;
            g_gen++;
            g_ver++;
            g_rev++;
            g_state_hash = compute_state_hash();
            *o0 = g_rev;
            *o1 = g_gen;
            *o2 = g_blocks; /* physically linked immutable blocks */
            *o3 = 0;        /* copied blocks = 0 */
            return;
        }

        case CMD_UPGRADE_VIEW: {
            int64_t new_mult = (int64_t)a0;
            uint64_t new_contract = a1;
            if (new_mult == g_view_mult && new_contract == g_contract) {
                *rc = RC_UNCHANGED;
                *o0 = g_rev;
                *o1 = g_gen;
                return;
            }
            g_origin_src_rev = g_rev;
            g_view_mult = new_mult;
            g_contract = new_contract;
            g_rev++;
            /* retained state: g_gen unchanged */
            g_state_hash = compute_state_hash();
            *o0 = g_rev;
            *o1 = g_gen;
            *o2 = (uint64_t)(g_count * g_view_mult);
            *o3 = 1; /* retainedState = true */
            return;
        }

        case CMD_UPGRADE_INVARIANT: {
            int64_t new_min = (int64_t)a0;
            uint64_t new_contract = a1;
            if (g_count < new_min) {
                *rc = RC_INVARIANT_VIOLATION;
                *o0 = g_rev;
                *o1 = g_gen;
                *o2 = g_state_hash;
                return;
            }
            g_origin_src_rev = g_rev;
            g_min_count = new_min;
            g_contract = new_contract;
            g_rev++;
            g_state_hash = compute_state_hash();
            *o0 = g_rev;
            *o1 = g_gen;
            *o2 = g_state_hash;
            return;
        }

        case CMD_ORIGIN_VALIDATE: {
            uint64_t claimed_src_rev = a0;
            uint64_t claimed_tgt_hash = a1;
            uint64_t exp_tgt_hash = a2;
            if (claimed_src_rev != g_origin_src_rev ||
                claimed_tgt_hash != exp_tgt_hash ||
                exp_tgt_hash != g_state_hash) {
                *rc = RC_INVALID_ORIGIN;
                *o0 = g_origin_src_rev;
                *o1 = g_state_hash;
                return;
            }
            *o0 = g_origin_src_rev;
            *o1 = g_state_hash;
            return;
        }

        case CMD_GET_IDENTITY:
            *o0 = g_contract;
            *o1 = g_rev;
            *o2 = g_state_hash;
            *o3 = (g_gen << 32) | (g_ver & 0xffffffffULL);
            return;

        default:
            *rc = RC_BAD_OP;
            return;
    }
}

static int run_selftest(void) {
    uint64_t rc, o0, o1, o2, o3, h0, c0;
    state_reset();
    exec_cmd(CMD_GET_IDENTITY, 0, 0, 0, 0, &rc, &c0, &o1, &h0, &o3);
    if (rc != RC_OK || o1 != 0) return 1;

    /* apply add 5 */
    exec_cmd(CMD_APPLY_ADD, c0, 0, h0, 5, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 1 || o2 != 5 || o3 != 10) return 2;

    /* upgrade add fee (linked=64, copied=0, gen=1) */
    exec_cmd(CMD_UPGRADE_ADD_FEE, 3, 0x20000002ULL, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 2 || o1 != 1 || o2 != 64 || o3 != 0) return 3;

    /* old contract rejected */
    exec_cmd(CMD_APPLY_ADD, c0, 2, g_state_hash, 1, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_CONTRACT_CHANGED) return 4;

    /* upgrade view retains generation=1 */
    exec_cmd(CMD_UPGRADE_VIEW, 3, 0x30000003ULL, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 3 || o1 != 1 || o2 != 15 || o3 != 1) return 5;

    /* invariant violation fails closed */
    exec_cmd(CMD_UPGRADE_INVARIANT, 100, 0x40000004ULL, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_INVARIANT_VIOLATION || o0 != 3) return 6;

    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        int sr = run_selftest();
        if (sr != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            gs_sys_exit_group(sr);
        }
        print_fd(1, "SELFTEST_PASS app_host=6/6\n");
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
