#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN       4096
#define MAX_CASES    32U
#define MAX_JOBS     64U

#define CASE_OPEN    0U
#define CASE_CLOSED  1U
#define JOB_OPEN     0U
#define JOB_DONE     1U

/* Command opcodes: 32 bytes each (cmd, a0, a1, a2) LE u64 */
#define CMD_RESET        1
#define CMD_TX_BEGIN     2
#define CMD_TX_CASE_PUT  3  /* a0=id, a1=status(0|1) */
#define CMD_TX_CASE_DEL  4  /* a0=id */
#define CMD_TX_JOB_PUT   5  /* a0=id, a1=case_id, a2=status(0|1) */
#define CMD_TX_JOB_DEL   6  /* a0=id */
#define CMD_TX_COMMIT    7  /* a0=expected_rev (UINT64_MAX=any) -> out0=rev, out1=cases, out2=jobs */
#define CMD_GET_CASE     8  /* a0=id -> out0=status */
#define CMD_GET_JOB      9  /* a0=id -> out0=case_id, out1=status */
#define CMD_STATS        10 /* -> out0=rev, out1=cases, out2=jobs */

/* Result codes */
#define RC_OK                0
#define RC_FK_VIOLATION      1
#define RC_ASSERT_VIOLATION  2
#define RC_REV_CONFLICT      3
#define RC_BAD_STATUS        4
#define RC_OOB               5
#define RC_NOT_FOUND         6
#define RC_BAD_OP            7

typedef struct { uint64_t id; uint32_t status; uint8_t used; } CaseRow;
typedef struct { uint64_t id; uint64_t case_id; uint32_t status; uint8_t used; } JobRow;

static uint8_t  g_in[MAX_IN];
static CaseRow  g_cases[MAX_CASES];
static JobRow   g_jobs[MAX_JOBS];
static uint64_t g_rev = 0;

static CaseRow  s_cases[MAX_CASES];
static JobRow   s_jobs[MAX_JOBS];
static int      s_active = 0;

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

static void copy_to_stage(void) {
    for (uint32_t i = 0; i < MAX_CASES; i++) s_cases[i] = g_cases[i];
    for (uint32_t i = 0; i < MAX_JOBS; i++) s_jobs[i] = g_jobs[i];
    s_active = 1;
}

static void commit_stage(void) {
    for (uint32_t i = 0; i < MAX_CASES; i++) g_cases[i] = s_cases[i];
    for (uint32_t i = 0; i < MAX_JOBS; i++) g_jobs[i] = s_jobs[i];
    s_active = 0;
    g_rev++;
}

static uint32_t count_cases(const CaseRow *t) {
    uint32_t n = 0;
    for (uint32_t i = 0; i < MAX_CASES; i++) if (t[i].used) n++;
    return n;
}

static uint32_t count_jobs(const JobRow *t) {
    uint32_t n = 0;
    for (uint32_t i = 0; i < MAX_JOBS; i++) if (t[i].used) n++;
    return n;
}

static int32_t find_case(const CaseRow *t, uint64_t id) {
    for (uint32_t i = 0; i < MAX_CASES; i++) if (t[i].used && t[i].id == id) return (int32_t)i;
    return -1;
}

static int32_t find_job(const JobRow *t, uint64_t id) {
    for (uint32_t i = 0; i < MAX_JOBS; i++) if (t[i].used && t[i].id == id) return (int32_t)i;
    return -1;
}

static int validate_stage(void) {
    for (uint32_t i = 0; i < MAX_JOBS; i++) {
        if (!s_jobs[i].used) continue;
        int32_t ci = find_case(s_cases, s_jobs[i].case_id);
        if (ci < 0) return RC_FK_VIOLATION;
        if (s_cases[ci].status == CASE_CLOSED && s_jobs[i].status != JOB_DONE) {
            return RC_ASSERT_VIOLATION;
        }
    }
    return RC_OK;
}

static void reset_state(void) {
    for (uint32_t i = 0; i < MAX_CASES; i++) { g_cases[i].used = 0; s_cases[i].used = 0; }
    for (uint32_t i = 0; i < MAX_JOBS; i++) { g_jobs[i].used = 0; s_jobs[i].used = 0; }
    g_rev = 0;
    s_active = 0;
}

static int exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (cmd == CMD_RESET) {
        reset_state();
        return RC_OK;
    }

    if (cmd == CMD_TX_BEGIN) {
        copy_to_stage();
        *out0 = g_rev;
        return RC_OK;
    }

    if (cmd == CMD_TX_CASE_PUT) {
        if (a1 > CASE_CLOSED) return RC_BAD_STATUS;
        if (!s_active) copy_to_stage();
        int32_t idx = find_case(s_cases, a0);
        if (idx >= 0) {
            s_cases[idx].status = (uint32_t)a1;
            *out0 = (uint64_t)idx;
            return RC_OK;
        }
        for (uint32_t i = 0; i < MAX_CASES; i++) {
            if (!s_cases[i].used) {
                s_cases[i].id = a0;
                s_cases[i].status = (uint32_t)a1;
                s_cases[i].used = 1;
                *out0 = (uint64_t)i;
                return RC_OK;
            }
        }
        return RC_OOB;
    }

    if (cmd == CMD_TX_CASE_DEL) {
        if (!s_active) copy_to_stage();
        int32_t idx = find_case(s_cases, a0);
        if (idx < 0) return RC_NOT_FOUND;
        s_cases[idx].used = 0;
        *out0 = a0;
        return RC_OK;
    }

    if (cmd == CMD_TX_JOB_PUT) {
        if (a2 > JOB_DONE) return RC_BAD_STATUS;
        if (!s_active) copy_to_stage();
        int32_t idx = find_job(s_jobs, a0);
        if (idx >= 0) {
            s_jobs[idx].case_id = a1;
            s_jobs[idx].status = (uint32_t)a2;
            *out0 = (uint64_t)idx;
            return RC_OK;
        }
        for (uint32_t i = 0; i < MAX_JOBS; i++) {
            if (!s_jobs[i].used) {
                s_jobs[i].id = a0;
                s_jobs[i].case_id = a1;
                s_jobs[i].status = (uint32_t)a2;
                s_jobs[i].used = 1;
                *out0 = (uint64_t)i;
                return RC_OK;
            }
        }
        return RC_OOB;
    }

    if (cmd == CMD_TX_JOB_DEL) {
        if (!s_active) copy_to_stage();
        int32_t idx = find_job(s_jobs, a0);
        if (idx < 0) return RC_NOT_FOUND;
        s_jobs[idx].used = 0;
        *out0 = a0;
        return RC_OK;
    }

    if (cmd == CMD_TX_COMMIT) {
        if (!s_active) copy_to_stage();
        if (a0 != 0xffffffffffffffffULL && a0 != g_rev) {
            s_active = 0;
            return RC_REV_CONFLICT;
        }
        int v = validate_stage();
        if (v != RC_OK) {
            s_active = 0; /* atomic rollback */
            return v;
        }
        commit_stage();
        *out0 = g_rev;
        *out1 = (uint64_t)count_cases(g_cases);
        *out2 = (uint64_t)count_jobs(g_jobs);
        return RC_OK;
    }

    if (cmd == CMD_GET_CASE) {
        int32_t idx = find_case(g_cases, a0);
        if (idx < 0) return RC_NOT_FOUND;
        *out0 = (uint64_t)g_cases[idx].status;
        return RC_OK;
    }

    if (cmd == CMD_GET_JOB) {
        int32_t idx = find_job(g_jobs, a0);
        if (idx < 0) return RC_NOT_FOUND;
        *out0 = g_jobs[idx].case_id;
        *out1 = (uint64_t)g_jobs[idx].status;
        return RC_OK;
    }

    if (cmd == CMD_STATS) {
        *out0 = g_rev;
        *out1 = (uint64_t)count_cases(g_cases);
        *out2 = (uint64_t)count_jobs(g_jobs);
        return RC_OK;
    }

    return RC_BAD_OP;
}

static int run_selftest(void) {
    uint64_t o0, o1, o2;
    reset_state();

    exec_cmd(CMD_TX_BEGIN, 0, 0, 0, &o0, &o1, &o2);
    exec_cmd(CMD_TX_CASE_PUT, 1, CASE_OPEN, 0, &o0, &o1, &o2);
    exec_cmd(CMD_TX_JOB_PUT, 10, 1, JOB_OPEN, &o0, &o1, &o2);
    if (exec_cmd(CMD_TX_COMMIT, 0, 0, 0, &o0, &o1, &o2) != RC_OK || o0 != 1) return 1;

    /* Deleting referenced case must fail FK and leave rev=1 */
    exec_cmd(CMD_TX_BEGIN, 0, 0, 0, &o0, &o1, &o2);
    exec_cmd(CMD_TX_CASE_DEL, 1, 0, 0, &o0, &o1, &o2);
    if (exec_cmd(CMD_TX_COMMIT, 1, 0, 0, &o0, &o1, &o2) != RC_FK_VIOLATION) return 2;

    /* Closing case while job is OPEN must fail assert empty violations */
    exec_cmd(CMD_TX_BEGIN, 0, 0, 0, &o0, &o1, &o2);
    exec_cmd(CMD_TX_CASE_PUT, 1, CASE_CLOSED, 0, &o0, &o1, &o2);
    if (exec_cmd(CMD_TX_COMMIT, 1, 0, 0, &o0, &o1, &o2) != RC_ASSERT_VIOLATION) return 3;

    /* Atomic close + DONE job succeeds */
    exec_cmd(CMD_TX_BEGIN, 0, 0, 0, &o0, &o1, &o2);
    exec_cmd(CMD_TX_CASE_PUT, 1, CASE_CLOSED, 0, &o0, &o1, &o2);
    exec_cmd(CMD_TX_JOB_PUT, 10, 1, JOB_DONE, &o0, &o1, &o2);
    if (exec_cmd(CMD_TX_COMMIT, 1, 0, 0, &o0, &o1, &o2) != RC_OK || o0 != 2) return 4;

    /* Stale revision rejected */
    exec_cmd(CMD_TX_BEGIN, 0, 0, 0, &o0, &o1, &o2);
    if (exec_cmd(CMD_TX_COMMIT, 1, 0, 0, &o0, &o1, &o2) != RC_REV_CONFLICT) return 5;
    if (exec_cmd(99, 0, 0, 0, &o0, &o1, &o2) != RC_BAD_OP) return 6;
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
