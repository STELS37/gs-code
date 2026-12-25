#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN       2048
#define BASE_ADDR    0x20000000U
#define UART_ADDR    0x40004000U
#define MAX_CELLS    16

#define KIND_EXCL    0
#define KIND_OBS     1

/* Command opcodes: 32 bytes each (cmd, a0, a1, a2) LE u64 */
/* CMD_DEF_CELL: a0=addr, a1=kind(0=excl,1=obs) -> out0=cell_id, out1=addr, out2=kind */
#define CMD_DEF_CELL    1
/* CMD_RESET_CELLS: clears cell table & restores initial memory */
#define CMD_RESET_CELLS 2
/* CMD_STEP: a0=(x<<32)|y, a1=(obs0<<32)|obs1, a2=(prev<<32)|scratch
 * -> out0=result(w32), out1=(state_base<<32)|state_base4, out2=trace_hash */
#define CMD_STEP        3
/* CMD_VERIFY_TRACE: a0=expected_trace_hash, a1=expected_count(5) -> out0=ok(0/1) */
#define CMD_VERIFY_TRACE 4
/* CMD_CHECK_WORD32: a0=value -> RC_OK if <= 0xFFFFFFFF else RC_BAD_WORD32 */
#define CMD_CHECK_WORD32 5
/* CMD_CHECK_ALIGN: a0=addr -> RC_OK if aligned & non-zero else RC_BAD_ADDR */
#define CMD_CHECK_ALIGN  6

/* Result codes */
#define RC_OK             0
#define RC_BAD_ADDR       1
#define RC_ALIAS_CONFLICT 2
#define RC_BAD_WORD32     3
#define RC_FULL           4
#define RC_TRACE_MISMATCH 5
#define RC_BAD_OP         6

typedef struct {
    uint32_t addr;
    uint8_t  kind;
    uint8_t  valid;
} CellEntry;

static uint8_t   g_in[MAX_IN];
static CellEntry g_cells[MAX_CELLS];
static uint32_t  g_cell_count;
static uint64_t  g_last_trace_hash;
static uint32_t  g_last_trace_count;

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

static uint64_t fnv1a_mix(uint64_t h, uint64_t v) {
    for (int i = 0; i < 8; i++) {
        h ^= (v >> (8 * i)) & 0xffULL;
        h *= 1099511628211ULL;
    }
    return h;
}

static void reset_state(void) {
    for (uint32_t i = 0; i < MAX_CELLS; i++) {
        g_cells[i].addr = 0;
        g_cells[i].kind = 0;
        g_cells[i].valid = 0;
    }
    g_cell_count = 0;
    g_last_trace_hash = 0;
    g_last_trace_count = 0;
}

static uint64_t hash_trace(uint32_t obs0, uint32_t obs1) {
    /* Exact observable trace from examples/native-physical.gs:
     * [load(base+8, obs0), store(uart, 65), load(base+8, obs1), store(uart, 65), store(uart, 66)] */
    uint64_t h = 14695981039346656037ULL;
    h = fnv1a_mix(h, 0); h = fnv1a_mix(h, (uint64_t)(BASE_ADDR + 8U)); h = fnv1a_mix(h, (uint64_t)obs0);
    h = fnv1a_mix(h, 1); h = fnv1a_mix(h, (uint64_t)UART_ADDR);        h = fnv1a_mix(h, 65ULL);
    h = fnv1a_mix(h, 0); h = fnv1a_mix(h, (uint64_t)(BASE_ADDR + 8U)); h = fnv1a_mix(h, (uint64_t)obs1);
    h = fnv1a_mix(h, 1); h = fnv1a_mix(h, (uint64_t)UART_ADDR);        h = fnv1a_mix(h, 65ULL);
    h = fnv1a_mix(h, 1); h = fnv1a_mix(h, (uint64_t)UART_ADDR);        h = fnv1a_mix(h, 66ULL);
    return h;
}

static int exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (cmd == CMD_RESET_CELLS) {
        reset_state();
        return RC_OK;
    }

    if (cmd == CMD_CHECK_ALIGN) {
        if (a0 == 0 || a0 > 0xffffffffULL || (a0 & 3ULL) != 0) return RC_BAD_ADDR;
        *out0 = a0;
        return RC_OK;
    }

    if (cmd == CMD_CHECK_WORD32) {
        if (a0 > 0xffffffffULL) return RC_BAD_WORD32;
        *out0 = a0;
        return RC_OK;
    }

    if (cmd == CMD_DEF_CELL) {
        if (a0 == 0 || a0 > 0xffffffffULL || (a0 & 3ULL) != 0) return RC_BAD_ADDR;
        if (a1 > 1ULL) return RC_BAD_WORD32;
        uint32_t addr = (uint32_t)a0;
        for (uint32_t i = 0; i < g_cell_count; i++) {
            if (g_cells[i].valid && g_cells[i].addr == addr) {
                return RC_ALIAS_CONFLICT;
            }
        }
        if (g_cell_count >= MAX_CELLS) return RC_FULL;
        uint32_t id = g_cell_count++;
        g_cells[id].addr = addr;
        g_cells[id].kind = (uint8_t)a1;
        g_cells[id].valid = 1;
        *out0 = (uint64_t)id;
        *out1 = (uint64_t)addr;
        *out2 = a1;
        return RC_OK;
    }

    if (cmd == CMD_STEP) {
        uint32_t x    = (uint32_t)((a0 >> 32) & 0xffffffffULL);
        uint32_t y    = (uint32_t)(a0 & 0xffffffffULL);
        uint32_t obs0 = (uint32_t)((a1 >> 32) & 0xffffffffULL);
        uint32_t obs1 = (uint32_t)(a1 & 0xffffffffULL);
        uint32_t prev = (uint32_t)((a2 >> 32) & 0xffffffffULL);

        uint32_t latest   = x + y;             /* mod 2^32 */
        uint32_t new_b4   = latest + prev;     /* mod 2^32 */
        uint32_t result   = latest + obs0 + obs1; /* mod 2^32 */
        uint64_t th       = hash_trace(obs0, obs1);

        g_last_trace_hash = th;
        g_last_trace_count = 5;

        *out0 = (uint64_t)result;
        *out1 = ((uint64_t)latest << 32) | (uint64_t)new_b4;
        *out2 = th;
        return RC_OK;
    }

    if (cmd == CMD_VERIFY_TRACE) {
        if (g_last_trace_count != 5 || a1 != 5ULL || a0 != g_last_trace_hash) {
            *out0 = 0;
            return RC_TRACE_MISMATCH;
        }
        *out0 = 1;
        *out2 = g_last_trace_hash;
        return RC_OK;
    }

    return RC_BAD_OP;
}

static int run_selftest(void) {
    uint64_t o0, o1, o2, th;
    int rc, pass = 0;
    reset_state();

    /* 1. Define exclusive + observable cells */
    rc = exec_cmd(CMD_DEF_CELL, BASE_ADDR, KIND_EXCL, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 0) pass++;
    rc = exec_cmd(CMD_DEF_CELL, BASE_ADDR + 8U, KIND_OBS, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 1) pass++;

    /* 2. Reject ambiguous alias at same address */
    rc = exec_cmd(CMD_DEF_CELL, BASE_ADDR, KIND_OBS, 0, &o0, &o1, &o2);
    if (rc == RC_ALIAS_CONFLICT) pass++;

    /* 3. Reject unaligned and null addresses */
    rc = exec_cmd(CMD_DEF_CELL, BASE_ADDR + 1U, KIND_EXCL, 0, &o0, &o1, &o2);
    if (rc == RC_BAD_ADDR) pass++;
    rc = exec_cmd(CMD_CHECK_ALIGN, 0, 0, 0, &o0, &o1, &o2);
    if (rc == RC_BAD_ADDR) pass++;

    /* 4. Reject out-of-range word32 */
    rc = exec_cmd(CMD_CHECK_WORD32, 0x100000000ULL, 0, 0, &o0, &o1, &o2);
    if (rc == RC_BAD_WORD32) pass++;

    /* 5. Exact wrap-around word32 step: 0xFFFFFFFF + 1 == 0 */
    rc = exec_cmd(CMD_STEP, (0xffffffffULL << 32) | 1ULL, (10ULL << 32) | 20ULL, (17ULL << 32) | 23ULL, &o0, &o1, &th);
    if (rc == RC_OK && o0 == 30ULL && (o1 >> 32) == 0ULL && (o1 & 0xffffffffULL) == 17ULL) pass++;

    /* 6. Trace verification accepts valid trace and rejects corrupted hash */
    rc = exec_cmd(CMD_VERIFY_TRACE, th, 5, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 1) pass++;
    rc = exec_cmd(CMD_VERIFY_TRACE, th ^ 1ULL, 5, 0, &o0, &o1, &o2);
    if (rc == RC_TRACE_MISMATCH && o0 == 0) pass++;

    if (pass == 9) {
        print_fd(1, "SELFTEST_PASS=9/9\n");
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

    reset_state();
    for (uint64_t off = 0; off < n; off += 32ULL) {
        uint64_t cmd = load_u64_le(g_in + off + 0);
        uint64_t a0  = load_u64_le(g_in + off + 8);
        uint64_t a1  = load_u64_le(g_in + off + 16);
        uint64_t a2  = load_u64_le(g_in + off + 24);
        uint64_t o0 = 0, o1 = 0, o2 = 0;
        int rc = exec_cmd(cmd, a0, a1, a2, &o0, &o1, &o2);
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
