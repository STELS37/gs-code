#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN    4096U
#define MAX_SYMS  8U

/* Command opcodes: 40 bytes each (cmd, a0, a1, a2, a3) LE u64 */
#define CMD_RESET            1U
#define CMD_HANGUL_COMPOSE   2U /* a0=L, a1=V, a2=T(0 if none) -> o0=composed_cp, o1=composed_flag */
#define CMD_CHECK_BINDING    3U /* a0=scope_id(0..2), a1=target_id(0..2) -> o0=refs_count */
#define CMD_SET_SOURCE       4U /* a0=src_hash, a1=sym_count -> o0=src_hash, o1=remaining */
#define CMD_APPLY_LABEL      5U /* a0=exp_src_hash, a1=sym_id, a2=label_hash, a3=flags(bit0=malformed) -> o0=accepted, o1=skipped, o2=remaining, o3=collided */
#define CMD_EDITOR_SAVE      6U /* a0=disk_hash, a1=new_src_hash -> o0=saved_hash */
#define CMD_GET_STATE        7U /* -> o0=src_hash, o1=loaded_hash, o2=remaining, o3=accepted_total */

/* Result codes */
#define RC_OK                0U
#define RC_CAPTURE_REJECT    1U
#define RC_STALE_SOURCE      2U
#define RC_UNKNOWN_SYMBOL    3U
#define RC_LABEL_SKIPPED     4U
#define RC_FILE_CHANGED      5U
#define RC_BAD_OP            6U
#define RC_BAD_ARG           7U

/* Hangul Jamo constants */
#define S_BASE  0xAC00U
#define L_BASE  0x1100U
#define V_BASE  0x1161U
#define T_BASE  0x11A7U
#define L_COUNT 19U
#define V_COUNT 21U
#define T_COUNT 28U
#define N_COUNT (V_COUNT * T_COUNT)

static uint8_t  g_in[MAX_IN];
static uint64_t g_src_hash;
static uint64_t g_loaded_hash;
static uint64_t g_sym_count;
static uint64_t g_label_set[MAX_SYMS];
static uint64_t g_label_val[MAX_SYMS];
static uint64_t g_accepted_total;
static uint64_t g_skipped_total;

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

static uint64_t count_remaining(void) {
    uint64_t rem = 0;
    for (uint64_t i = 0; i < g_sym_count; i++) {
        if (!g_label_set[i]) rem++;
    }
    return rem;
}

static void state_reset(void) {
    g_src_hash       = 0xA1B2C3D4ULL;
    g_loaded_hash    = g_src_hash;
    g_sym_count      = 3;
    g_accepted_total = 0;
    g_skipped_total  = 0;
    for (uint64_t i = 0; i < MAX_SYMS; i++) {
        g_label_set[i] = 0;
        g_label_val[i] = 0;
    }
}

static void exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2, uint64_t a3,
                     uint64_t *rc, uint64_t *o0, uint64_t *o1, uint64_t *o2, uint64_t *o3) {
    *rc = RC_OK;
    *o0 = 0; *o1 = 0; *o2 = 0; *o3 = 0;

    switch (cmd) {
        case CMD_RESET:
            state_reset();
            return;

        case CMD_HANGUL_COMPOSE: {
            uint64_t l = a0, v = a1, t = a2;
            if (l >= L_BASE && l < L_BASE + L_COUNT && v >= V_BASE && v < V_BASE + V_COUNT) {
                uint64_t s = S_BASE + ((l - L_BASE) * N_COUNT) + ((v - V_BASE) * T_COUNT);
                if (t > T_BASE && t < T_BASE + T_COUNT) {
                    s += (t - T_BASE);
                } else if (t != 0) {
                    *o0 = l; *o1 = 0; return;
                }
                *o0 = s;
                *o1 = 1;
                return;
            }
            *o0 = l;
            *o1 = 0;
            return;
        }

        case CMD_CHECK_BINDING: {
            /* Shadowed lexical binding: fn f(x)=let x=x+1 in (let x=x+2 in x)+x;
             * Binding IDs: 0=param(refs=1), 1=outer let(refs=2), 2=inner let(refs=1).
             * Replacing target_id with scope_id != target_id is lexical capture -> reject. */
            uint64_t scope_id = a0, target_id = a1;
            if (scope_id >= 3 || target_id >= 3) { *rc = RC_BAD_ARG; return; }
            if (scope_id != target_id) {
                *rc = RC_CAPTURE_REJECT;
                return;
            }
            static const uint64_t refs[3] = {1, 2, 1};
            *o0 = refs[target_id];
            return;
        }

        case CMD_SET_SOURCE: {
            uint64_t sym_count = a1;
            if (sym_count > MAX_SYMS) { *rc = RC_BAD_ARG; return; }
            g_src_hash       = a0;
            g_loaded_hash    = a0;
            g_sym_count      = sym_count;
            g_accepted_total = 0;
            g_skipped_total  = 0;
            for (uint64_t i = 0; i < MAX_SYMS; i++) {
                g_label_set[i] = 0;
                g_label_val[i] = 0;
            }
            *o0 = g_src_hash;
            *o1 = g_sym_count;
            return;
        }

        case CMD_APPLY_LABEL: {
            uint64_t exp_hash = a0, sym_id = a1, label_hash = a2, flags = a3;
            if (exp_hash != g_src_hash) {
                *rc = RC_STALE_SOURCE;
                *o2 = count_remaining();
                return;
            }
            if (sym_id >= g_sym_count) {
                *rc = RC_UNKNOWN_SYMBOL;
                *o2 = count_remaining();
                return;
            }
            if (flags & 1U) {
                g_skipped_total++;
                *rc = RC_LABEL_SKIPPED;
                *o1 = 1;
                *o2 = count_remaining();
                return;
            }
            uint64_t collided = 0;
            for (uint64_t i = 0; i < g_sym_count; i++) {
                if (i != sym_id && g_label_set[i] && g_label_val[i] == label_hash) {
                    collided = 1;
                    break;
                }
            }
            g_label_set[sym_id] = 1;
            g_label_val[sym_id] = label_hash;
            g_accepted_total++;
            *o0 = 1;
            *o1 = 0;
            *o2 = count_remaining();
            *o3 = collided;
            return;
        }

        case CMD_EDITOR_SAVE: {
            uint64_t disk_hash = a0, new_src_hash = a1;
            if (disk_hash != g_loaded_hash) {
                *rc = RC_FILE_CHANGED;
                *o0 = disk_hash;
                return;
            }
            g_src_hash    = new_src_hash;
            g_loaded_hash = new_src_hash;
            *o0 = new_src_hash;
            return;
        }

        case CMD_GET_STATE:
            *o0 = g_src_hash;
            *o1 = g_loaded_hash;
            *o2 = count_remaining();
            *o3 = g_accepted_total;
            return;

        default:
            *rc = RC_BAD_OP;
            return;
    }
}

static int run_selftest(void) {
    uint64_t rc, o0, o1, o2, o3;
    state_reset();

    /* 1. Hangul LVT compose: U+1100 U+1161 U+11A8 -> U+AC01 */
    exec_cmd(CMD_HANGUL_COMPOSE, 0x1100, 0x1161, 0x11A8, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 0xAC01 || o1 != 1) return 1;

    /* 2. Shadowed binding refs=[1,2,1] and capture reject */
    exec_cmd(CMD_CHECK_BINDING, 1, 1, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 2) return 2;
    exec_cmd(CMD_CHECK_BINDING, 0, 2, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_CAPTURE_REJECT) return 3;

    /* 3. Label translation & stale/malformed/collision checks */
    exec_cmd(CMD_APPLY_LABEL, 0xA1B2C3D4ULL, 0, 0x1111, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 1 || o2 != 2 || o3 != 0) return 4;
    exec_cmd(CMD_APPLY_LABEL, 0xDEADULL, 1, 0x2222, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_STALE_SOURCE) return 5;
    exec_cmd(CMD_APPLY_LABEL, 0xA1B2C3D4ULL, 1, 0x3333, 1, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_LABEL_SKIPPED || o1 != 1) return 6;
    exec_cmd(CMD_APPLY_LABEL, 0xA1B2C3D4ULL, 1, 0x1111, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o3 != 1) return 7;

    /* 4. Optimistic editor save & external modification conflict */
    exec_cmd(CMD_EDITOR_SAVE, 0xA1B2C3D4ULL, 0xB2C3D4E5ULL, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 0xB2C3D4E5ULL) return 8;
    exec_cmd(CMD_EDITOR_SAVE, 0x9999ULL, 0xC3D4E5F6ULL, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_FILE_CHANGED) return 9;

    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        int sr = run_selftest();
        if (sr != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            gs_sys_exit_group(sr);
        }
        print_fd(1, "SELFTEST_PASS source_authoring=9/9\n");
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
