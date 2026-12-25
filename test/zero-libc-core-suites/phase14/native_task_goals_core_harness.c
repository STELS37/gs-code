#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN    1024
#define MAX_TASKS 32

/* Command opcodes: 32 bytes each (op, a0, a1, a2) LE u64 */
#define CMD_DEFINE_TASK   1  /* a0=baseline_rev, a1=baseline_hash, a2=expected_delta(s64) -> out0=task_id */
#define CMD_CHECK_DELTA   2  /* a0=task_id, a1=before_val(s64), a2=after_val(s64) -> out0=actual_delta, out1=expected_delta */
#define CMD_DOMAIN_CHECK  3  /* a0=x(s64), a1=(lo<<32)|hi(s32), a2=(guard_lo<<32)|guard_hi(s32) */
#define CMD_DAG_HASH      4  /* a0=op_tag, a1=lhs_hash, a2=rhs_hash -> out0=canonical_hash */
#define CMD_OBLIG_REUSE   5  /* a0=stored_sig, a1=query_sig, a2=stored_status(0=PROVEN,1=FAILED,2=UNKNOWN) */

/* Result codes */
#define RC_PROVEN         0
#define RC_GOAL_FAILED    1
#define RC_OUT_OF_GUARD   2
#define RC_EMPTY_DOMAIN   3
#define RC_UNRESOLVED     4
#define RC_NOT_FOUND      5
#define RC_FULL           6
#define RC_BAD_OP         7

typedef struct {
    uint64_t id;
    uint64_t baseline_rev;
    uint64_t baseline_hash;
    int64_t  expected_delta;
} TaskGoal;

static uint8_t  g_in[MAX_IN];
static TaskGoal g_tasks[MAX_TASKS];
static uint64_t g_task_count;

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

static uint64_t mix_u64(uint64_t h, uint64_t v) {
    for (int i = 0; i < 8; i++) {
        h ^= (v >> (8 * i)) & 0xffULL;
        h *= 1099511628211ULL;
    }
    return h;
}

static uint64_t canonical_hash3(uint64_t a, uint64_t b, uint64_t c) {
    uint64_t h = 14695981039346656037ULL;
    h = mix_u64(h, a);
    h = mix_u64(h, b);
    h = mix_u64(h, c);
    return h;
}

static int32_t unpack_hi_s32(uint64_t v) {
    return (int32_t)(uint32_t)((v >> 32) & 0xffffffffULL);
}

static int32_t unpack_lo_s32(uint64_t v) {
    return (int32_t)(uint32_t)(v & 0xffffffffULL);
}

static void reset_state(void) {
    g_task_count = 0;
}

static int find_task(uint64_t id) {
    for (uint64_t i = 0; i < g_task_count; i++) {
        if (g_tasks[i].id == id) return (int)i;
    }
    return -1;
}

static int exec_cmd(uint64_t op, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (op == CMD_DEFINE_TASK) {
        uint64_t tid = canonical_hash3(a0, a1, a2);
        int idx = find_task(tid);
        if (idx >= 0) {
            *out0 = tid;
            *out1 = (uint64_t)g_tasks[idx].expected_delta;
            return RC_PROVEN;
        }
        if (g_task_count >= MAX_TASKS) return RC_FULL;
        g_tasks[g_task_count].id = tid;
        g_tasks[g_task_count].baseline_rev = a0;
        g_tasks[g_task_count].baseline_hash = a1;
        g_tasks[g_task_count].expected_delta = (int64_t)a2;
        g_task_count++;
        *out0 = tid;
        *out1 = a2;
        *out2 = g_task_count;
        return RC_PROVEN;
    }

    if (op == CMD_CHECK_DELTA) {
        int idx = find_task(a0);
        if (idx < 0) return RC_NOT_FOUND;
        int64_t actual = (int64_t)a2 - (int64_t)a1;
        int64_t expected = g_tasks[idx].expected_delta;
        *out0 = (uint64_t)actual;
        *out1 = (uint64_t)expected;
        *out2 = g_tasks[idx].baseline_rev;
        return (actual == expected) ? RC_PROVEN : RC_GOAL_FAILED;
    }

    if (op == CMD_DOMAIN_CHECK) {
        int64_t x = (int64_t)a0;
        int64_t lo = (int64_t)unpack_hi_s32(a1);
        int64_t hi = (int64_t)unpack_lo_s32(a1);
        int64_t glo = (int64_t)unpack_hi_s32(a2);
        int64_t ghi = (int64_t)unpack_lo_s32(a2);
        if (lo > hi || glo > ghi) return RC_EMPTY_DOMAIN;
        if (x < lo || x > hi) return RC_EMPTY_DOMAIN;
        if (x < glo || x > ghi) {
            *out0 = (uint64_t)x;
            return RC_OUT_OF_GUARD;
        }
        *out0 = (uint64_t)x;
        *out1 = 1; /* in guard and in domain */
        return RC_PROVEN;
    }

    if (op == CMD_DAG_HASH) {
        *out0 = canonical_hash3(a0, a1, a2);
        return RC_PROVEN;
    }

    if (op == CMD_OBLIG_REUSE) {
        /* Typed semantics must match AND stored status must be PROVEN (0) */
        if (a0 != a1) return RC_UNRESOLVED;
        if (a2 == 0ULL) {
            *out0 = 1; /* reused */
            return RC_PROVEN;
        }
        if (a2 == 1ULL) return RC_GOAL_FAILED;
        return RC_UNRESOLVED;
    }

    return RC_BAD_OP;
}

static uint64_t pack_s32(int32_t hi, int32_t lo) {
    return (((uint64_t)(uint32_t)hi) << 32) | ((uint64_t)(uint32_t)lo);
}

static int run_selftest(void) {
    uint64_t o0, o1, o2, tid;
    int rc;
    int pass = 0;

    reset_state();

    /* 1. Define task (rev=0, hash=0xABCD, delta=+1) */
    rc = exec_cmd(CMD_DEFINE_TASK, 0, 0xABCDULL, 1ULL, &tid, &o1, &o2);
    if (rc == RC_PROVEN && o2 == 1) pass++;

    /* 2. Wrong edit (delta=+2) fails task goal even if locally valid */
    rc = exec_cmd(CMD_CHECK_DELTA, tid, 10, 12, &o0, &o1, &o2);
    if (rc == RC_GOAL_FAILED && (int64_t)o0 == 2 && (int64_t)o1 == 1) pass++;

    /* 3. Correct edit (delta=+1) proves task goal */
    rc = exec_cmd(CMD_CHECK_DELTA, tid, 10, 11, &o0, &o1, &o2);
    if (rc == RC_PROVEN && (int64_t)o0 == 1) pass++;

    /* 4. Empty goal domain rejected */
    rc = exec_cmd(CMD_DOMAIN_CHECK, 5, pack_s32(10, 2), pack_s32(0, 10), &o0, &o1, &o2);
    if (rc == RC_EMPTY_DOMAIN) pass++;

    /* 5. Point outside guard preserves baseline */
    rc = exec_cmd(CMD_DOMAIN_CHECK, 15, pack_s32(0, 20), pack_s32(0, 10), &o0, &o1, &o2);
    if (rc == RC_OUT_OF_GUARD) pass++;

    /* 6. Point inside domain and guard proves */
    rc = exec_cmd(CMD_DOMAIN_CHECK, 5, pack_s32(0, 20), pack_s32(0, 10), &o0, &o1, &o2);
    if (rc == RC_PROVEN && o1 == 1) pass++;

    /* 7. DAG hash is deterministic & canonical */
    uint64_t h1 = 0, h2 = 0;
    exec_cmd(CMD_DAG_HASH, 1, 0x11ULL, 0x22ULL, &h1, &o1, &o2);
    exec_cmd(CMD_DAG_HASH, 1, 0x11ULL, 0x22ULL, &h2, &o1, &o2);
    if (h1 == h2 && h1 != 0) pass++;

    /* 8. UNKNOWN obligation never promotes to PROVEN; matching PROVEN reuses */
    int r_unk = exec_cmd(CMD_OBLIG_REUSE, 0x55ULL, 0x55ULL, 2ULL, &o0, &o1, &o2);
    int r_ok  = exec_cmd(CMD_OBLIG_REUSE, 0x55ULL, 0x55ULL, 0ULL, &o0, &o1, &o2);
    if (r_unk == RC_UNRESOLVED && r_ok == RC_PROVEN && o0 == 1) pass++;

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

    reset_state();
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
