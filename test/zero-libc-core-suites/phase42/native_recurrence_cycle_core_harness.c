#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN 4096U

/* Command opcodes: 40 bytes each (cmd, a0, a1, a2, a3) LE u64 */
#define CMD_CYCLE_ARBITRARY      1U /* a0=n (i64) */
#define CMD_CYCLE_ANY_THREE      2U /* a0=n (i64) */
#define CMD_CYCLE_EVEN           3U /* a0=n (i64), a1=c (i64) */
#define CMD_CYCLE_ODD            4U /* a0=n (i64), a1=c (i64) */
#define CMD_CYCLE_ROT_PROJ       5U /* a0=n (i64) */
#define CMD_CYCLE_SIGNED_RES     6U /* a0=n (i64) */
#define CMD_CYCLE_FULL_ABI       7U /* a0=n, a1=c, a2=y, a3=z */
#define CMD_CYCLE_DYNAMIC_ENTRY  8U /* a0=n, a1=c, a2=y */
#define CMD_CYCLE_ANY_FOUR       9U /* a0=n (i64, bounded 0..10000) */
#define CMD_CYCLE_ANY_SIX       10U /* a0=n (i64, bounded 0..10000) */
#define CMD_RESIDUE_CLASS       11U /* a0=x (i64), a1=p (>=2), a2=r (0..p-1) -> o0=match(0/1), o1=mod */

#define RC_OK       0U
#define RC_BAD_MOD  1U
#define RC_BAD_BOUND 2U
#define RC_BAD_OP   3U

static uint8_t g_in[MAX_IN];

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

static int64_t max0(int64_t n) {
    return (n > 0) ? n : 0;
}

static int64_t alt_sum(int64_t n) {
    int64_t k = max0(n);
    return 3 * (k / 2) + 2 * (k % 2);
}

static int64_t rot_sum(int64_t n) {
    int64_t k = max0(n);
    int64_t rem = k % 3;
    int64_t tail = (rem == 0) ? 0 : ((rem == 1) ? 1 : 5);
    return 9 * (k / 3) + tail;
}

static void exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2, uint64_t a3,
                     uint64_t *rc, uint64_t *o0, uint64_t *o1, uint64_t *o2, uint64_t *o3) {
    *rc = RC_OK;
    *o0 = 0; *o1 = 0; *o2 = 0; *o3 = 0;
    int64_t n = (int64_t)a0;
    int64_t c = (int64_t)a1;
    int64_t y = (int64_t)a2;
    int64_t z = (int64_t)a3;

    switch (cmd) {
    case CMD_CYCLE_ARBITRARY:
        *o0 = (uint64_t)alt_sum(n);
        break;
    case CMD_CYCLE_ANY_THREE:
        *o0 = (uint64_t)rot_sum(n);
        break;
    case CMD_CYCLE_EVEN:
        *o0 = (uint64_t)(3 * max0(n) * c);
        break;
    case CMD_CYCLE_ODD:
        *o0 = (n < 0) ? 0ULL : (uint64_t)((3 * n + 2) * c);
        break;
    case CMD_CYCLE_ROT_PROJ:
        *o0 = (n < 0) ? 0ULL : (uint64_t)(9 * n + 5);
        break;
    case CMD_CYCLE_SIGNED_RES:
        *o0 = (uint64_t)((n * n) % 3);
        break;
    case CMD_CYCLE_FULL_ABI:
        *o0 = (uint64_t)(rot_sum(n) + c + y + z);
        break;
    case CMD_CYCLE_DYNAMIC_ENTRY: {
        int64_t k = max0(n);
        if (c == 0) {
            *o0 = (uint64_t)(2 * k * y);
        } else {
            int64_t step = (c < 0) ? 1 : 2;
            *o0 = (uint64_t)((3 * (k / 2) + (k % 2) * step) * y);
        }
        break;
    }
    case CMD_CYCLE_ANY_FOUR: {
        if (n > 10000) { *rc = RC_BAD_BOUND; return; }
        int64_t k = max0(n);
        int64_t x = 1, py = 0, a = 0;
        for (int64_t i = 0; i < k; i++) {
            a += (x < 0) ? 1 : 4;
            int64_t nx = -py;
            int64_t ny = x;
            x = nx; py = ny;
        }
        *o0 = (uint64_t)a;
        break;
    }
    case CMD_CYCLE_ANY_SIX: {
        if (n > 10000) { *rc = RC_BAD_BOUND; return; }
        int64_t k = max0(n);
        int64_t x = -1, py = 0, a = 0;
        for (int64_t i = 0; i < k; i++) {
            a += (x < 0) ? 1 : 4;
            int64_t nx = -py;
            int64_t ny = x + py;
            x = nx; py = ny;
        }
        *o0 = (uint64_t)a;
        break;
    }
    case CMD_RESIDUE_CLASS: {
        int64_t p = (int64_t)a1;
        int64_t r = (int64_t)a2;
        if (p < 2 || r < 0 || r >= p) { *rc = RC_BAD_MOD; return; }
        int64_t m = ((n % p) + p) % p;
        *o0 = (m == r) ? 1ULL : 0ULL;
        *o1 = (uint64_t)m;
        break;
    }
    default:
        *rc = RC_BAD_OP;
        break;
    }
}

static int run_selftest(void) {
    uint64_t rc, o0, o1, o2, o3;
    exec_cmd(CMD_CYCLE_ARBITRARY, 5, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 8ULL) return 1;
    exec_cmd(CMD_CYCLE_ANY_THREE, 5, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 14ULL) return 2;
    exec_cmd(CMD_CYCLE_EVEN, 4, 3, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 36ULL) return 3;
    exec_cmd(CMD_CYCLE_ODD, (uint64_t)-1LL, 7, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 0ULL) return 4;
    exec_cmd(CMD_CYCLE_SIGNED_RES, (uint64_t)-5LL, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 1ULL) return 5;
    exec_cmd(CMD_CYCLE_ANY_FOUR, 6, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 21ULL) return 6;
    exec_cmd(CMD_RESIDUE_CLASS, (uint64_t)-1LL, 5, 4, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 1ULL || o1 != 4ULL) return 7;
    exec_cmd(CMD_RESIDUE_CLASS, 10, 1, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_BAD_MOD) return 8;
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        int sr = run_selftest();
        if (sr != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            gs_sys_exit_group(sr);
        }
        print_fd(1, "SELFTEST_PASS recurrence_cycle=8/8\n");
        return 0;
    }

    uint64_t n = read_all_stdin();
    if (n % 40U != 0U) {
        print_fd(2, "BAD_INPUT_LEN\n");
        gs_sys_exit_group(4);
    }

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
