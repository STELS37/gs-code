#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN   4096
#define MAX_ARR  64U

/* Command opcodes: 32 bytes each (cmd, a0, a1, a2) LE u64 */
#define CMD_RESET           1
#define CMD_SET_X           2  /* a0=idx(0..63), a1=val(i64) */
#define CMD_SET_Y           3  /* a0=idx(0..63), a1=val(i64) */
#define CMD_PIPELINE_FUSED  4  /* a0=nx, a1=ny -> out0=lo64, out1=hi64 */
#define CMD_PIPELINE_MAT    5  /* a0=nx, a1=ny -> out0=lo64, out1=hi64 */
#define CMD_LENGTH_FUSED    6  /* a0=nx, a1=ny -> out0=nx+ny */
#define CMD_ELEMENT_FUSED   7  /* a0=nx, a1=ny, a2=idx(i64) -> out0=val (default -99) */
#define CMD_ELEMENT_MAT     8  /* a0=nx, a1=ny, a2=idx(i64) -> out0=val (default -99) */
#define CMD_GUARDED_SEED    9  /* a0=k(i64) -> RC_PRECOND_FAIL if k<=0, else out0=k */

/* Result codes */
#define RC_OK            0
#define RC_OOB           1
#define RC_PRECOND_FAIL  2
#define RC_BAD_OP        3

static uint8_t g_in[MAX_IN];
static int64_t g_x[MAX_ARR];
static int64_t g_y[MAX_ARR];
static __int128 g_mat_a[MAX_ARR];
static __int128 g_mat_b[MAX_ARR];
static __int128 g_mat_c[MAX_ARR * 2U];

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

static __int128 f_affine(__int128 v, __int128 i, __int128 k) {
    return k * v + i;
}

static __int128 f_mix(__int128 v, __int128 i) {
    return v - i * 3;
}

static __int128 f_sum(__int128 a, __int128 v, __int128 i, __int128 k) {
    return a + v * k + i;
}

static void reset_state(void) {
    for (uint32_t i = 0; i < MAX_ARR; i++) { g_x[i] = 0; g_y[i] = 0; }
}

static __int128 eval_pipeline_fused(uint32_t nx, uint32_t ny) {
    __int128 acc = 7;
    uint32_t g = 0;
    for (uint32_t i = 0; i < nx; i++, g++) {
        __int128 m = f_mix(f_affine((__int128)g_x[i], (__int128)i, 2), (__int128)g);
        acc = f_sum(acc, m, (__int128)g, 5);
    }
    for (uint32_t i = 0; i < ny; i++, g++) {
        __int128 m = f_mix(f_affine((__int128)g_y[i], (__int128)i, 3), (__int128)g);
        acc = f_sum(acc, m, (__int128)g, 5);
    }
    return acc;
}

static __int128 eval_pipeline_mat(uint32_t nx, uint32_t ny) {
    for (uint32_t i = 0; i < nx; i++) g_mat_a[i] = f_affine((__int128)g_x[i], (__int128)i, 2);
    for (uint32_t i = 0; i < ny; i++) g_mat_b[i] = f_affine((__int128)g_y[i], (__int128)i, 3);
    for (uint32_t i = 0; i < nx; i++) g_mat_c[i] = f_mix(g_mat_a[i], (__int128)i);
    for (uint32_t i = 0; i < ny; i++) g_mat_c[nx + i] = f_mix(g_mat_b[i], (__int128)(nx + i));
    __int128 acc = 7;
    uint32_t total = nx + ny;
    for (uint32_t g = 0; g < total; g++) acc = f_sum(acc, g_mat_c[g], (__int128)g, 5);
    return acc;
}

static __int128 eval_element_fused(uint32_t nx, uint32_t ny, int64_t idx) {
    if (idx < 0 || (uint64_t)idx >= (uint64_t)(nx + ny)) return -99;
    uint32_t g = (uint32_t)idx;
    if (g < nx) return f_mix(f_affine((__int128)g_x[g], (__int128)g, 2), (__int128)g);
    uint32_t yi = g - nx;
    return f_mix(f_affine((__int128)g_y[yi], (__int128)yi, 3), (__int128)g);
}

static __int128 eval_element_mat(uint32_t nx, uint32_t ny, int64_t idx) {
    if (idx < 0 || (uint64_t)idx >= (uint64_t)(nx + ny)) return -99;
    for (uint32_t i = 0; i < nx; i++) g_mat_a[i] = f_affine((__int128)g_x[i], (__int128)i, 2);
    for (uint32_t i = 0; i < ny; i++) g_mat_b[i] = f_affine((__int128)g_y[i], (__int128)i, 3);
    for (uint32_t i = 0; i < nx; i++) g_mat_c[i] = f_mix(g_mat_a[i], (__int128)i);
    for (uint32_t i = 0; i < ny; i++) g_mat_c[nx + i] = f_mix(g_mat_b[i], (__int128)(nx + i));
    return g_mat_c[(uint32_t)idx];
}

static int exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0; *out1 = 0; *out2 = 0;

    if (cmd == CMD_RESET) { reset_state(); return RC_OK; }
    if (cmd == CMD_SET_X) {
        if (a0 >= MAX_ARR) return RC_OOB;
        g_x[a0] = (int64_t)a1;
        *out0 = a1;
        return RC_OK;
    }
    if (cmd == CMD_SET_Y) {
        if (a0 >= MAX_ARR) return RC_OOB;
        g_y[a0] = (int64_t)a1;
        *out0 = a1;
        return RC_OK;
    }
    if (cmd == CMD_PIPELINE_FUSED || cmd == CMD_PIPELINE_MAT) {
        if (a0 > MAX_ARR || a1 > MAX_ARR) return RC_OOB;
        __int128 r = (cmd == CMD_PIPELINE_FUSED)
            ? eval_pipeline_fused((uint32_t)a0, (uint32_t)a1)
            : eval_pipeline_mat((uint32_t)a0, (uint32_t)a1);
        unsigned __int128 u = (unsigned __int128)r;
        *out0 = (uint64_t)u;
        *out1 = (uint64_t)(u >> 64);
        return RC_OK;
    }
    if (cmd == CMD_LENGTH_FUSED) {
        if (a0 > MAX_ARR || a1 > MAX_ARR) return RC_OOB;
        *out0 = a0 + a1;
        return RC_OK;
    }
    if (cmd == CMD_ELEMENT_FUSED || cmd == CMD_ELEMENT_MAT) {
        if (a0 > MAX_ARR || a1 > MAX_ARR) return RC_OOB;
        __int128 r = (cmd == CMD_ELEMENT_FUSED)
            ? eval_element_fused((uint32_t)a0, (uint32_t)a1, (int64_t)a2)
            : eval_element_mat((uint32_t)a0, (uint32_t)a1, (int64_t)a2);
        unsigned __int128 u = (unsigned __int128)r;
        *out0 = (uint64_t)u;
        *out1 = (uint64_t)(u >> 64);
        return RC_OK;
    }
    if (cmd == CMD_GUARDED_SEED) {
        if ((int64_t)a0 <= 0LL) return RC_PRECOND_FAIL;
        *out0 = a0;
        return RC_OK;
    }
    return RC_BAD_OP;
}

static int run_selftest(void) {
    uint64_t f0, f1, f2, m0, m1, m2;
    reset_state();
    g_x[0] = 1; g_x[1] = 2; g_y[0] = -7; g_y[1] = 3;
    if (exec_cmd(CMD_PIPELINE_FUSED, 2, 2, 0, &f0, &f1, &f2) != RC_OK) return 1;
    if (exec_cmd(CMD_PIPELINE_MAT, 2, 2, 0, &m0, &m1, &m2) != RC_OK) return 2;
    if (f0 != m0 || f1 != m1) return 3;
    if (exec_cmd(CMD_ELEMENT_FUSED, 2, 2, 2, &f0, &f1, &f2) != RC_OK) return 4;
    if (exec_cmd(CMD_ELEMENT_MAT, 2, 2, 2, &m0, &m1, &m2) != RC_OK) return 5;
    if (f0 != m0 || f1 != m1) return 6;
    if (exec_cmd(CMD_ELEMENT_FUSED, 2, 2, (uint64_t)(-1LL), &f0, &f1, &f2) != RC_OK || (int64_t)f0 != -99LL) return 7;
    if (exec_cmd(CMD_GUARDED_SEED, 0, 0, 0, &f0, &f1, &f2) != RC_PRECOND_FAIL) return 8;
    if (exec_cmd(CMD_GUARDED_SEED, 5, 0, 0, &f0, &f1, &f2) != RC_OK || f0 != 5) return 9;
    if (exec_cmd(99, 0, 0, 0, &f0, &f1, &f2) != RC_BAD_OP) return 10;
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
