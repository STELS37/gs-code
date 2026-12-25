#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN 1024

/* Command opcodes: 32 bytes each (op, a0, a1, a2) LE u64 */
#define CMD_FRAME_CHECK  1  /* a0=char_len, a1=ordinal, a2=byte_len -> out0=expected_len */
#define CMD_UNICODE_LEN  2  /* a0=codepoint -> out0=utf8_bytes, out1=utf16_units (RC_INVALID if bad) */
#define CMD_BOOL_CHECK   3  /* a0=raw_u64 -> out0=(a0 & 1) if a0<=1 else RC_INVALID */
#define CMD_SIG_CHECK    4  /* a0=(arity<<32)|type_mask (decl), a1=(arity<<32)|type_mask (call) */
#define CMD_LINK_CLOSURE 5  /* a0=defined_mask(16b), a1=edges_packed(4 nodes x 4b), a2=entry_node -> out0=reach_mask, out1=popcnt */
#define CMD_LINK_CYCLE   6  /* a0=edges_packed(4 nodes x 4b), a1=entry_node -> out0=cycle_found(0/1) */

/* Result codes */
#define RC_OK            0
#define RC_INVALID       1
#define RC_SIG_MISMATCH  2
#define RC_UNRESOLVED    3
#define RC_CYCLE         4
#define RC_BAD_OP        5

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

static uint64_t popcnt64(uint64_t x) {
    uint64_t c = 0;
    while (x) {
        c += x & 1ULL;
        x >>= 1;
    }
    return c;
}

/* 4-node directed graph packed in 16 bits: node i adjacency in bits [4*i .. 4*i+3] */
static uint64_t node_adj(uint64_t edges, uint64_t u) {
    return (edges >> (4U * (uint32_t)u)) & 0x0fULL;
}

static int dfs_cycle(uint64_t edges, uint64_t u, uint8_t state[4]) {
    state[u] = 1; /* active / on stack */
    uint64_t adj = node_adj(edges, u);
    for (uint64_t v = 0; v < 4; v++) {
        if (!(adj & (1ULL << v))) continue;
        if (state[v] == 1) return 1;
        if (state[v] == 0 && dfs_cycle(edges, v, state)) return 1;
    }
    state[u] = 2; /* done */
    return 0;
}

static int exec_cmd(uint64_t op, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (op == CMD_FRAME_CHECK) {
        /* Reject overflow or geometry mismatch in [len:u64, ord:u64, cp:i32[len]] */
        if (a0 > 0x0fffffffULL || a1 > 0xffffULL) return RC_INVALID;
        uint64_t expected = 16ULL + 4ULL * a0;
        *out0 = expected;
        *out1 = a1;
        if (a2 != expected) return RC_INVALID;
        return RC_OK;
    }

    if (op == CMD_UNICODE_LEN) {
        /* Reject surrogates and out-of-range codepoints */
        if (a0 > 0x10ffffULL) return RC_INVALID;
        if (a0 >= 0xd800ULL && a0 <= 0xdfffULL) return RC_INVALID;
        uint64_t u8 = (a0 <= 0x7fULL) ? 1ULL :
                      (a0 <= 0x7ffULL) ? 2ULL :
                      (a0 <= 0xffffULL) ? 3ULL : 4ULL;
        uint64_t u16 = (a0 <= 0xffffULL) ? 1ULL : 2ULL;
        *out0 = u8;
        *out1 = u16;
        return RC_OK;
    }

    if (op == CMD_BOOL_CHECK) {
        /* Reject nonzero high-byte / non-canonical boolean encodings */
        if (a0 > 1ULL) return RC_INVALID;
        *out0 = a0;
        return RC_OK;
    }

    if (op == CMD_SIG_CHECK) {
        uint64_t d_arity = (a0 >> 32) & 0xffffffffULL;
        uint64_t d_types = a0 & 0xffffffffULL;
        uint64_t c_arity = (a1 >> 32) & 0xffffffffULL;
        uint64_t c_types = a1 & 0xffffffffULL;
        if (d_arity != c_arity || d_types != c_types) {
            *out0 = d_arity ^ c_arity;
            *out1 = d_types ^ c_types;
            return RC_SIG_MISMATCH;
        }
        *out0 = d_arity;
        *out1 = d_types;
        return RC_OK;
    }

    if (op == CMD_LINK_CLOSURE) {
        uint64_t def_mask = a0 & 0x0fULL;
        uint64_t edges = a1 & 0xffffULL;
        uint64_t entry = a2;
        if (entry >= 4ULL) return RC_INVALID;
        if (!(def_mask & (1ULL << entry))) {
            *out0 = 1ULL << entry;
            return RC_UNRESOLVED;
        }
        uint64_t reach = 1ULL << entry;
        uint64_t work = reach;
        while (work) {
            uint64_t next = 0;
            for (uint64_t u = 0; u < 4; u++) {
                if (!(work & (1ULL << u))) continue;
                uint64_t adj = node_adj(edges, u);
                if (adj & ~def_mask) {
                    *out0 = adj & ~def_mask; /* unresolved callee bits */
                    *out1 = reach;
                    return RC_UNRESOLVED;
                }
                next |= (adj & ~reach);
            }
            reach |= next;
            work = next;
        }
        *out0 = reach;
        *out1 = popcnt64(reach);
        return RC_OK;
    }

    if (op == CMD_LINK_CYCLE) {
        uint64_t edges = a0 & 0xffffULL;
        uint64_t entry = a1;
        if (entry >= 4ULL) return RC_INVALID;
        uint8_t state[4] = {0, 0, 0, 0};
        int cyc = dfs_cycle(edges, entry, state);
        *out0 = (uint64_t)cyc;
        return cyc ? RC_CYCLE : RC_OK;
    }

    return RC_BAD_OP;
}

static int run_selftest(void) {
    uint64_t o0, o1, o2;
    int rc;
    int pass = 0;

    /* 1. Valid framing geometry */
    rc = exec_cmd(CMD_FRAME_CHECK, 10, 0, 56, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 56) pass++;

    /* 2. Invalid framing geometry rejected */
    rc = exec_cmd(CMD_FRAME_CHECK, 10, 0, 55, &o0, &o1, &o2);
    if (rc == RC_INVALID) pass++;

    /* 3. Valid 4-byte Unicode scalar (U+1F600) */
    rc = exec_cmd(CMD_UNICODE_LEN, 0x1f600ULL, 0, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 4 && o1 == 2) pass++;

    /* 4. Surrogate codepoint rejected */
    rc = exec_cmd(CMD_UNICODE_LEN, 0xd800ULL, 0, 0, &o0, &o1, &o2);
    if (rc == RC_INVALID) pass++;

    /* 5. Nonzero high-byte boolean rejected */
    rc = exec_cmd(CMD_BOOL_CHECK, 0x101ULL, 0, 0, &o0, &o1, &o2);
    if (rc == RC_INVALID) pass++;

    /* 6. Arity/type mismatch rejected */
    uint64_t sig_d = (2ULL << 32) | 0x3ULL;
    uint64_t sig_c = (2ULL << 32) | 0x5ULL;
    rc = exec_cmd(CMD_SIG_CHECK, sig_d, sig_c, 0, &o0, &o1, &o2);
    if (rc == RC_SIG_MISMATCH) pass++;

    /* 7. Link closure excludes unreachable node 3 */
    /* 0 -> 1, 1 -> 2, node 3 unused; def_mask = 0x0f */
    uint64_t edges_ok = (1ULL << 1) | ((1ULL << 2) << 4);
    rc = exec_cmd(CMD_LINK_CLOSURE, 0x0fULL, edges_ok, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 0x07ULL && o1 == 3) pass++;

    /* 8. Active call cycle rejected */
    uint64_t edges_cyc = (1ULL << 1) | ((1ULL << 0) << 4);
    rc = exec_cmd(CMD_LINK_CYCLE, edges_cyc, 0, 0, &o0, &o1, &o2);
    if (rc == RC_CYCLE && o0 == 1) pass++;

    if (pass == 8) {
        print_fd(1, "SELFTEST_PASS=8/8\n");
        return 0;
    }
    print_fd(2, "SELFTEST_FAIL\n");
    return 1;
}

static void emit_resp(int rc, uint64_t out0, uint64_t out1, uint64_t out2) {
    uint8_t buf[32];
    store_u64_le(buf + 0,  (uint64_t)(uint32_t)rc);
    store_u64_le(buf + 8,  out0);
    store_u64_le(buf + 16, out1);
    store_u64_le(buf + 24, out2);
    gs_sys_write_all(1, buf, 32);
}

static int c_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc >= 2) {
        print_fd(2, "ERR_BAD_ARG\n");
        return 4;
    }

    uint64_t n = read_all_stdin();
    if (n == 0 || (n % 32ULL) != 0) {
        print_fd(2, "ERR_BAD_LEN\n");
        return 3;
    }

    for (uint64_t off = 0; off < n; off += 32ULL) {
        uint64_t op = load_u64_le(g_in + off + 0);
        uint64_t a0 = load_u64_le(g_in + off + 8);
        uint64_t a1 = load_u64_le(g_in + off + 16);
        uint64_t a2 = load_u64_le(g_in + off + 24);
        uint64_t o0 = 0, o1 = 0, o2 = 0;
        int rc = exec_cmd(op, a0, a1, a2, &o0, &o1, &o2);
        emit_resp(rc, o0, o1, o2);
    }
    return 0;
}

__attribute__((used))
static void c_entry(uint64_t *sp) {
    int argc = (int)sp[0];
    char **argv = (char **)(sp + 1);
    gs_sys_exit_group((int64_t)c_main(argc, argv));
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  mov %rsp, %rdi\n"
    "  and $-16, %rsp\n"
    "  call c_entry\n"
);
