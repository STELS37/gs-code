#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN    4096U
#define MAX_ITEMS 64U

/* Command opcodes: 40 bytes each (cmd, a0, a1, a2, a3) LE u64 */
#define CMD_RESET           1U
#define CMD_PUSH_ITEM       2U /* a0=val (i64) -> o0=len, o1=hash */
#define CMD_APPEND_MARKER   3U /* a0=marker in [-1000000,1000000] -> appends marker, 0 */
#define CMD_APPEND_ZERO     4U /* appends 0 */
#define CMD_APPEND_CHECKSUM 5U /* a0=tag in [-1000000,1000000] -> appends tag */
#define CMD_BATCH_FEE       6U /* a0=unit_fee in [0,1000] -> o0=len*unit_fee */
#define CMD_MEMO_COST       7U /* a0=memo_len, a1=base_fee in [0,10000] -> o0=memo_len + base_fee */
#define CMD_GET_AT          8U /* a0=idx -> o0=val, o1=len, o2=hash */
#define CMD_GET_META        9U /* -> o0=len, o1=hash */

/* Result codes */
#define RC_OK               0U
#define RC_DOMAIN_VIOLATION 1U
#define RC_OOB              2U
#define RC_OVERFLOW         3U
#define RC_BAD_OP           4U

static uint8_t  g_in[MAX_IN];
static int64_t  g_items[MAX_ITEMS];
static uint64_t g_len;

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

static uint64_t items_hash(void) {
    uint64_t h = mix64(g_len ^ 0x43c011ecULL);
    for (uint64_t i = 0; i < g_len; i++) {
        h = mix64(h ^ ((uint64_t)g_items[i] + i * 0x9e3779b97f4a7c15ULL));
    }
    return h;
}

static void state_reset(void) {
    g_len = 0;
    for (uint64_t i = 0; i < MAX_ITEMS; i++) g_items[i] = 0;
}

static void exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2, uint64_t a3,
                     uint64_t *rc, uint64_t *o0, uint64_t *o1, uint64_t *o2, uint64_t *o3) {
    (void)a2; (void)a3;
    *rc = RC_OK;
    *o0 = 0; *o1 = 0; *o2 = 0; *o3 = 0;

    switch (cmd) {
    case CMD_RESET:
        state_reset();
        break;
    case CMD_PUSH_ITEM:
        if (g_len >= MAX_ITEMS) { *rc = RC_OVERFLOW; return; }
        g_items[g_len++] = (int64_t)a0;
        *o0 = g_len;
        *o1 = items_hash();
        break;
    case CMD_APPEND_MARKER: {
        int64_t m = (int64_t)a0;
        if (m < -1000000 || m > 1000000) { *rc = RC_DOMAIN_VIOLATION; return; }
        if (g_len + 2U > MAX_ITEMS) { *rc = RC_OVERFLOW; return; }
        g_items[g_len++] = m;
        g_items[g_len++] = 0;
        *o0 = g_len;
        *o1 = items_hash();
        break;
    }
    case CMD_APPEND_ZERO:
        if (g_len + 1U > MAX_ITEMS) { *rc = RC_OVERFLOW; return; }
        g_items[g_len++] = 0;
        *o0 = g_len;
        *o1 = items_hash();
        break;
    case CMD_APPEND_CHECKSUM: {
        int64_t tag = (int64_t)a0;
        if (tag < -1000000 || tag > 1000000) { *rc = RC_DOMAIN_VIOLATION; return; }
        if (g_len + 1U > MAX_ITEMS) { *rc = RC_OVERFLOW; return; }
        g_items[g_len++] = tag;
        *o0 = g_len;
        *o1 = items_hash();
        break;
    }
    case CMD_BATCH_FEE: {
        int64_t fee = (int64_t)a0;
        if (fee < 0 || fee > 1000) { *rc = RC_DOMAIN_VIOLATION; return; }
        *o0 = g_len * (uint64_t)fee;
        *o1 = g_len;
        break;
    }
    case CMD_MEMO_COST: {
        int64_t base_fee = (int64_t)a1;
        if (base_fee < 0 || base_fee > 10000) { *rc = RC_DOMAIN_VIOLATION; return; }
        *o0 = a0 + (uint64_t)base_fee;
        break;
    }
    case CMD_GET_AT:
        if (a0 >= g_len) { *rc = RC_OOB; return; }
        *o0 = (uint64_t)g_items[a0];
        *o1 = g_len;
        *o2 = items_hash();
        break;
    case CMD_GET_META:
        *o0 = g_len;
        *o1 = items_hash();
        break;
    default:
        *rc = RC_BAD_OP;
        break;
    }
}

static int run_selftest(void) {
    uint64_t rc, o0, o1, o2, o3;
    state_reset();
    exec_cmd(CMD_PUSH_ITEM, 10, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_PUSH_ITEM, 20, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_PUSH_ITEM, 30, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_APPEND_MARKER, 99, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 5) return 1;
    exec_cmd(CMD_GET_AT, 3, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 99) return 2;
    exec_cmd(CMD_GET_AT, 4, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 0) return 3;
    exec_cmd(CMD_BATCH_FEE, 25, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 125) return 4;
    exec_cmd(CMD_BATCH_FEE, (uint64_t)-1LL, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_DOMAIN_VIOLATION) return 5;
    exec_cmd(CMD_BATCH_FEE, 1001, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_DOMAIN_VIOLATION) return 6;
    exec_cmd(CMD_APPEND_MARKER, 1000001, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_DOMAIN_VIOLATION) return 7;
    exec_cmd(CMD_MEMO_COST, 12, 100, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 112) return 8;
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        int sr = run_selftest();
        if (sr != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            gs_sys_exit_group(sr);
        }
        print_fd(1, "SELFTEST_PASS migration_collections_resident=8/8\n");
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
