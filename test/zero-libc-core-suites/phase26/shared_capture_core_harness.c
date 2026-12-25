#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN          4096
#define NUM_MODS        3U

#define MODE_DEP_FRAGS  1U
#define MODE_PERSISTED  2U

/* Command opcodes: 32 bytes each (cmd, a0, a1, a2) LE u64 */
#define CMD_RESET            1
#define CMD_SET_SRC          2   /* a0=mod(0..2), a1=hash */
#define CMD_CAPTURE          3   /* a0=fail_flag(0|1) -> out0=root, out1=receipt, out2=stats */
#define CMD_EXTERNAL_PUBLISH 4   /* a0=new_root, a1=new_receipt */
#define CMD_REPLACE_RECEIPT  5   /* a0=new_receipt (keeps g_store_root) */
#define CMD_GET_PINNED       6   /* -> out0=pinned, out1=store_root, out2=store_receipt */

/* Result codes */
#define RC_OK            0
#define RC_OOB           1
#define RC_CAPTURE_FAIL  2
#define RC_BAD_OP        3

static uint8_t  g_in[MAX_IN];
static uint64_t g_src[NUM_MODS];
static uint64_t g_ast[NUM_MODS];
static uint64_t g_frag[NUM_MODS];
static uint64_t g_prev_src[NUM_MODS];

static uint32_t g_resident_valid;
static uint64_t g_resident_receipt;
static uint64_t g_store_root;
static uint64_t g_store_receipt;
static uint64_t g_pinned_root;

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

static uint64_t fnv64_mix(uint64_t h, uint64_t v) {
    for (int i = 0; i < 8; i++) {
        h ^= (v >> (8 * i)) & 0xffULL;
        h *= 1099511628211ULL;
    }
    return h;
}

static void reset_state(void) {
    for (uint32_t i = 0; i < NUM_MODS; i++) {
        g_src[i] = 0;
        g_ast[i] = 0;
        g_frag[i] = 0;
        g_prev_src[i] = 0;
    }
    g_resident_valid = 0;
    g_resident_receipt = 0;
    g_store_root = 0;
    g_store_receipt = 0;
    g_pinned_root = 0;
}

static int exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    (void)a2;
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (cmd == CMD_RESET) {
        reset_state();
        return RC_OK;
    }

    if (cmd == CMD_SET_SRC) {
        if (a0 >= (uint64_t)NUM_MODS) return RC_OOB;
        g_src[(uint32_t)a0] = a1;
        *out0 = a1;
        return RC_OK;
    }

    if (cmd == CMD_EXTERNAL_PUBLISH) {
        g_store_root = a0;
        g_store_receipt = a1;
        *out0 = g_store_root;
        *out1 = g_store_receipt;
        return RC_OK;
    }

    if (cmd == CMD_REPLACE_RECEIPT) {
        g_store_receipt = a0;
        *out0 = g_store_root;
        *out1 = g_store_receipt;
        return RC_OK;
    }

    if (cmd == CMD_GET_PINNED) {
        *out0 = g_pinned_root;
        *out1 = g_store_root;
        *out2 = g_store_receipt;
        return RC_OK;
    }

    if (cmd == CMD_CAPTURE) {
        if (a0 != 0) {
            /* Failed capture drops resident compiler state, preserves pinned root */
            g_resident_valid = 0;
            *out0 = g_pinned_root;
            return RC_CAPTURE_FAIL;
        }

        uint32_t can_reuse = (g_resident_valid && g_resident_receipt == g_store_receipt) ? 1U : 0U;
        uint32_t mode = can_reuse ? MODE_DEP_FRAGS : MODE_PERSISTED;
        uint32_t parsed = 0;
        uint32_t reused_ast = 0;
        uint32_t reused_frags = 0;

        /* Module 0 (a) has no deps; Module 1 (b) imports 0 (a); Module 2 (c) standalone */
        uint32_t dirty[NUM_MODS];
        for (uint32_t i = 0; i < NUM_MODS; i++) {
            dirty[i] = (!can_reuse || g_ast[i] != g_src[i]) ? 1U : 0U;
            if (dirty[i]) parsed++;
            else reused_ast++;
        }

        uint32_t a_changed = (g_prev_src[0] != g_src[0]) ? 1U : 0U;
        uint64_t new_frag[NUM_MODS];
        for (uint32_t i = 0; i < NUM_MODS; i++) {
            uint32_t inv = dirty[i];
            if (i == 1U && a_changed) inv = 1U; /* callee change invalidates dependent */
            if (!can_reuse) inv = 1U;
            if (inv) {
                uint64_t fh = 14695981039346656037ULL;
                fh = fnv64_mix(fh, (uint64_t)i);
                fh = fnv64_mix(fh, g_src[i]);
                if (i == 1U) fh = fnv64_mix(fh, g_src[0]);
                new_frag[i] = fh;
            } else {
                new_frag[i] = g_frag[i];
                reused_frags++;
            }
        }

        uint64_t root = 14695981039346656037ULL;
        for (uint32_t i = 0; i < NUM_MODS; i++) {
            root = fnv64_mix(root, new_frag[i]);
            g_ast[i] = g_src[i];
            g_frag[i] = new_frag[i];
            g_prev_src[i] = g_src[i];
        }
        uint64_t receipt = fnv64_mix(fnv64_mix(14695981039346656037ULL, root), (uint64_t)mode);

        g_store_root = root;
        g_store_receipt = receipt;
        g_pinned_root = root;
        g_resident_receipt = receipt;
        g_resident_valid = 1U;

        *out0 = root;
        *out1 = receipt;
        *out2 = (uint64_t)(parsed | (reused_ast << 8) | (reused_frags << 16) | (mode << 24));
        return RC_OK;
    }

    return RC_BAD_OP;
}

static int run_selftest(void) {
    uint64_t o0, o1, o2, root1;
    reset_state();
    exec_cmd(CMD_SET_SRC, 0, 101, 0, &o0, &o1, &o2);
    exec_cmd(CMD_SET_SRC, 1, 202, 0, &o0, &o1, &o2);
    exec_cmd(CMD_SET_SRC, 2, 303, 0, &o0, &o1, &o2);

    /* Initial capture */
    if (exec_cmd(CMD_CAPTURE, 0, 0, 0, &o0, &o1, &o2) != RC_OK) return 1;
    root1 = o0;
    if ((o2 & 0xffU) != 3U) return 2;

    /* Edit b.ts -> parsed=1, reused_ast=2, reused_frags=2, mode=MODE_DEP_FRAGS */
    exec_cmd(CMD_SET_SRC, 1, 209, 0, &o0, &o1, &o2);
    if (exec_cmd(CMD_CAPTURE, 0, 0, 0, &o0, &o1, &o2) != RC_OK) return 3;
    if ((o2 & 0xffU) != 1U || ((o2 >> 8) & 0xffU) != 2U || ((o2 >> 16) & 0xffU) != 2U || ((o2 >> 24) & 0xffU) != MODE_DEP_FRAGS) return 4;

    /* Edit a.ts -> parsed=1, reused_ast=2, reused_frags=1 (b invalidated by callee) */
    exec_cmd(CMD_SET_SRC, 0, 109, 0, &o0, &o1, &o2);
    if (exec_cmd(CMD_CAPTURE, 0, 0, 0, &o0, &o1, &o2) != RC_OK) return 5;
    if ((o2 & 0xffU) != 1U || ((o2 >> 8) & 0xffU) != 2U || ((o2 >> 16) & 0xffU) != 1U) return 6;

    /* Replace receipt -> next capture forces full reparse (MODE_PERSISTED) */
    exec_cmd(CMD_REPLACE_RECEIPT, 0xdeadbeefULL, 0, 0, &o0, &o1, &o2);
    exec_cmd(CMD_SET_SRC, 2, 309, 0, &o0, &o1, &o2);
    if (exec_cmd(CMD_CAPTURE, 0, 0, 0, &o0, &o1, &o2) != RC_OK) return 7;
    if ((o2 & 0xffU) != 3U || ((o2 >> 24) & 0xffU) != MODE_PERSISTED) return 8;

    /* Failed capture preserves pinned root and invalidates resident */
    uint64_t pinned_before = o0;
    if (exec_cmd(CMD_CAPTURE, 1, 0, 0, &o0, &o1, &o2) != RC_CAPTURE_FAIL || o0 != pinned_before) return 9;
    if (exec_cmd(CMD_CAPTURE, 0, 0, 0, &o0, &o1, &o2) != RC_OK) return 10;
    if ((o2 & 0xffU) != 3U || ((o2 >> 24) & 0xffU) != MODE_PERSISTED) return 11;
    if (root1 == 0) return 12;
    if (exec_cmd(99, 0, 0, 0, &o0, &o1, &o2) != RC_BAD_OP) return 13;
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && str_eq(argv[1], "--selftest")) {
        int rc = run_selftest();
        if (rc != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            return rc;
        }
        print_fd(1, "SELFTEST_PASS\n");
        return 0;
    }
    if (argc != 1) {
        return 4;
    }

    uint64_t n = read_all_stdin();
    if (n == 0 || (n % 32ULL) != 0) {
        return 3;
    }

    reset_state();
    uint8_t out_buf[32];
    for (uint64_t off = 0; off < n; off += 32ULL) {
        uint64_t cmd = load_u64_le(g_in + off);
        uint64_t a0  = load_u64_le(g_in + off + 8);
        uint64_t a1  = load_u64_le(g_in + off + 16);
        uint64_t a2  = load_u64_le(g_in + off + 24);
        uint64_t o0 = 0, o1 = 0, o2 = 0;
        int rc = exec_cmd(cmd, a0, a1, a2, &o0, &o1, &o2);
        store_u64_le(out_buf,      (uint64_t)(uint32_t)rc);
        store_u64_le(out_buf + 8,  o0);
        store_u64_le(out_buf + 16, o1);
        store_u64_le(out_buf + 24, o2);
        if (gs_sys_write_all(1, out_buf, 32) < 0) return 2;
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
