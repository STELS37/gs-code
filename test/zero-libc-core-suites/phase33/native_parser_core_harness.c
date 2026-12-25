#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN          4096U
#define MAX_NEST_DEPTH  384U

/* Command opcodes: 32 bytes each (cmd, a0, a1, a2) LE u64 */
#define CMD_ATOM        1U /* a0=head(0..7), a1=paren(0|1), a2=call(0..3) -> o0=state */
#define CMD_ARGUMENT    2U /* a0=state(0|1), a1=next(0..2) -> o0=out */
#define CMD_FOLLOW      3U /* a0=a(0..7), a1=b(0..7) -> o0=(b>=a) */
#define CMD_CONTINUE    4U /* a0=finished(0|1), a1=next(0|1) -> o0=(!finished && next) */
#define CMD_NEST_CHECK  5U /* a0=depth -> RC_NESTING_EXCEEDED if >384, else o0=depth */
#define CMD_SWEEP_ALL   6U /* exhaustively sweeps 64+6+64+4=138 states -> o0=138, o1=checksum */

/* Result codes */
#define RC_OK                0U
#define RC_NESTING_EXCEEDED  1U
#define RC_BAD_ARG           2U
#define RC_BAD_OP            3U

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

static uint64_t parser_atom(uint64_t head, uint64_t paren, uint64_t call) {
    if (head == 7U) return 10U;
    if (head >= 1U && head <= 4U) return head;
    if (head == 5U && paren) return 5U;
    if (head == 6U) return 6U;
    if (paren && call) return call + 6U;
    return 0U;
}

static uint64_t parser_argument(uint64_t state, uint64_t next) {
    if (state == 0U) return (next == 1U) ? 0U : 1U;
    return (next == 2U) ? 2U : 0U;
}

static uint64_t parser_follow(uint64_t a, uint64_t b) {
    return (b >= a) ? 1U : 0U;
}

static uint64_t parser_continue(uint64_t finished, uint64_t next) {
    return (!finished && next) ? 1U : 0U;
}

static uint64_t fnv_mix(uint64_t h, uint64_t v) {
    h ^= v;
    h *= 1099511628211ULL;
    return h;
}

static void sweep_all(uint64_t *count, uint64_t *hash) {
    uint64_t c = 0;
    uint64_t h = 14695981039346656037ULL;
    for (uint64_t head = 0; head < 8; head++) {
        for (uint64_t paren = 0; paren < 2; paren++) {
            for (uint64_t call = 0; call < 4; call++) {
                h = fnv_mix(h, parser_atom(head, paren, call));
                c++;
            }
        }
    }
    for (uint64_t state = 0; state < 2; state++) {
        for (uint64_t next = 0; next < 3; next++) {
            h = fnv_mix(h, parser_argument(state, next));
            c++;
        }
    }
    for (uint64_t a = 0; a < 8; a++) {
        for (uint64_t b = 0; b < 8; b++) {
            h = fnv_mix(h, parser_follow(a, b));
            c++;
        }
    }
    for (uint64_t fin = 0; fin < 2; fin++) {
        for (uint64_t nxt = 0; nxt < 2; nxt++) {
            h = fnv_mix(h, parser_continue(fin, nxt));
            c++;
        }
    }
    *count = c;
    *hash = h;
}

static void exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2,
                     uint64_t *rc, uint64_t *o0, uint64_t *o1) {
    *rc = RC_OK;
    *o0 = 0;
    *o1 = 0;
    switch (cmd) {
        case CMD_ATOM:
            if (a0 >= 8U || a1 >= 2U || a2 >= 4U) { *rc = RC_BAD_ARG; return; }
            *o0 = parser_atom(a0, a1, a2);
            return;
        case CMD_ARGUMENT:
            if (a0 >= 2U || a1 >= 3U) { *rc = RC_BAD_ARG; return; }
            *o0 = parser_argument(a0, a1);
            return;
        case CMD_FOLLOW:
            if (a0 >= 8U || a1 >= 8U) { *rc = RC_BAD_ARG; return; }
            *o0 = parser_follow(a0, a1);
            return;
        case CMD_CONTINUE:
            if (a0 >= 2U || a1 >= 2U) { *rc = RC_BAD_ARG; return; }
            *o0 = parser_continue(a0, a1);
            return;
        case CMD_NEST_CHECK:
            if (a0 > MAX_NEST_DEPTH) { *rc = RC_NESTING_EXCEEDED; *o0 = a0; return; }
            *o0 = a0;
            return;
        case CMD_SWEEP_ALL:
            sweep_all(o0, o1);
            return;
        default:
            *rc = RC_BAD_OP;
            return;
    }
}

static int run_selftest(void) {
    uint64_t c = 0, h = 0, rc = 0, o0 = 0, o1 = 0;
    sweep_all(&c, &h);
    if (c != 138U) return 1;
    exec_cmd(CMD_NEST_CHECK, 384U, 0, 0, &rc, &o0, &o1);
    if (rc != RC_OK || o0 != 384U) return 2;
    exec_cmd(CMD_NEST_CHECK, 385U, 0, 0, &rc, &o0, &o1);
    if (rc != RC_NESTING_EXCEEDED) return 3;
    exec_cmd(CMD_ATOM, 7U, 0U, 0U, &rc, &o0, &o1);
    if (rc != RC_OK || o0 != 10U) return 4;
    exec_cmd(CMD_ATOM, 0U, 1U, 3U, &rc, &o0, &o1);
    if (rc != RC_OK || o0 != 9U) return 5;
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        int sr = run_selftest();
        if (sr != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            gs_sys_exit_group(sr);
        }
        print_fd(1, "SELFTEST_PASS parser_states=138 nest=384\n");
        return 0;
    }

    uint64_t n = read_all_stdin();
    if (n % 32U != 0U) {
        print_fd(2, "BAD_INPUT_LEN\n");
        gs_sys_exit_group(4);
    }

    uint8_t out[32];
    for (uint64_t off = 0; off < n; off += 32U) {
        uint64_t cmd = load_u64_le(g_in + off);
        uint64_t a0  = load_u64_le(g_in + off + 8U);
        uint64_t a1  = load_u64_le(g_in + off + 16U);
        uint64_t a2  = load_u64_le(g_in + off + 24U);
        uint64_t rc, o0, o1;
        exec_cmd(cmd, a0, a1, a2, &rc, &o0, &o1);
        store_u64_le(out,       rc);
        store_u64_le(out + 8U,  o0);
        store_u64_le(out + 16U, o1);
        store_u64_le(out + 24U, 0ULL);
        gs_sys_write_all(1, out, 32U);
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
