#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN     4096U
#define MAX_TASKS  16U
#define FN_BASE    0U
#define FN_OBS     1U
#define FN_IND     2U
#define FN_COUNT   3U

/* Command opcodes: 40 bytes each (cmd, a0, a1, a2, a3) LE u64 */
#define CMD_RESET           1U
#define CMD_DEFINE_TASK     2U /* a0=target_fn, a1=expected_delta -> out0=task_id */
#define CMD_ACTIVATE        3U /* a0=task_id, a1=expected_rev, a2=preview_only -> out0=checked, out1=rev */
#define CMD_EDIT            4U /* a0=fn_id, a1=new_val, a2=new_sem, a3=expected_rev -> out0=checked, out1=reused, out2=sem_reused, out3=rev */
#define CMD_ATOMIC_REPLACE  5U /* a0=retire_id, a1=activate_id, a2=new_base_val, a3=new_base_sem -> out0=rev, out1=active_count */
#define CMD_CHECK_BINDING   6U /* a0=task_id, a1=bound_exec_hash -> out0=exec_hash */
#define CMD_GET_STATE       7U /* a0=task_id -> out0=rev, out1=active_count, out2=verified_rev, out3=flags(active|retired<<1) */

/* Result codes */
#define RC_OK                     0U
#define RC_UNCHANGED              1U
#define RC_UNPROVEN_ACTIVE_GOALS  2U
#define RC_STALE_REVISION         3U
#define RC_BAD_TASK               4U
#define RC_BAD_FN                 5U
#define RC_BINDING_MISMATCH       6U
#define RC_BAD_OP                 7U
#define RC_TABLE_FULL             8U

typedef struct {
    uint64_t baseline_rev;
    uint64_t verified_rev;
    int64_t  baseline_val;
    int64_t  expected_delta;
    uint64_t target_fn;
    uint64_t active;
    uint64_t retired;
} task_t;

static uint8_t  g_in[MAX_IN];
static uint64_t g_rev;
static int64_t  g_val[FN_COUNT];
static uint64_t g_sem[FN_COUNT];
static uint64_t g_task_count;
static task_t   g_tasks[MAX_TASKS];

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

static int64_t eval_fn_with(uint64_t fn_id, int64_t base_v, int64_t ind_v) {
    if (fn_id == FN_BASE) return base_v;
    if (fn_id == FN_OBS)  return base_v; /* observed(x) = base(x) */
    return ind_v;                        /* independent(x) */
}

static uint64_t exec_hash_of(uint64_t fn_id) {
    uint64_t sem = (fn_id == FN_OBS) ? g_sem[FN_BASE] : g_sem[fn_id];
    uint64_t h = 0x9e3779b97f4a7c15ULL ^ (fn_id * 0xbf58476d1ce4e5b9ULL) ^ sem;
    h ^= (h >> 30);
    h *= 0xbf58476d1ce4e5b9ULL;
    h ^= (h >> 27);
    h *= 0x94d049bb133111ebULL;
    h ^= (h >> 31);
    return h;
}

static void state_reset(void) {
    g_rev = 0;
    g_val[FN_BASE] = 1;
    g_val[FN_OBS]  = 1;
    g_val[FN_IND]  = 0;
    g_sem[FN_BASE] = 0x1001ULL;
    g_sem[FN_OBS]  = 0x2001ULL;
    g_sem[FN_IND]  = 0x3000ULL;
    g_task_count = 0;
    for (uint64_t i = 0; i < MAX_TASKS; i++) {
        g_tasks[i].baseline_rev   = 0;
        g_tasks[i].verified_rev   = 0;
        g_tasks[i].baseline_val   = 0;
        g_tasks[i].expected_delta = 0;
        g_tasks[i].target_fn      = 0;
        g_tasks[i].active         = 0;
        g_tasks[i].retired        = 0;
    }
}

static uint64_t count_active(void) {
    uint64_t c = 0;
    for (uint64_t i = 0; i < g_task_count; i++) {
        if (g_tasks[i].active && !g_tasks[i].retired) c++;
    }
    return c;
}

static int goal_holds_with(const task_t *t, int64_t base_v, int64_t ind_v) {
    int64_t got = eval_fn_with(t->target_fn, base_v, ind_v);
    int64_t want = t->baseline_val + t->expected_delta;
    return got == want;
}

static void exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2, uint64_t a3,
                     uint64_t *rc, uint64_t *o0, uint64_t *o1, uint64_t *o2, uint64_t *o3) {
    *rc = RC_OK;
    *o0 = 0; *o1 = 0; *o2 = 0; *o3 = 0;

    switch (cmd) {
        case CMD_RESET:
            state_reset();
            return;

        case CMD_DEFINE_TASK: {
            if (a0 >= FN_COUNT) { *rc = RC_BAD_FN; return; }
            if (g_task_count >= MAX_TASKS) { *rc = RC_TABLE_FULL; return; }
            uint64_t id = g_task_count++;
            g_tasks[id].baseline_rev   = g_rev;
            g_tasks[id].verified_rev   = g_rev;
            g_tasks[id].baseline_val   = eval_fn_with(a0, g_val[FN_BASE], g_val[FN_IND]);
            g_tasks[id].expected_delta = (int64_t)a1;
            g_tasks[id].target_fn      = a0;
            g_tasks[id].active         = 0;
            g_tasks[id].retired        = 0;
            *o0 = id;
            return;
        }

        case CMD_ACTIVATE: {
            uint64_t id = a0;
            uint64_t expected_rev = a1;
            uint64_t preview_only = a2;
            if (expected_rev != g_rev) { *rc = RC_STALE_REVISION; *o1 = g_rev; return; }
            if (id >= g_task_count || g_tasks[id].retired) { *rc = RC_BAD_TASK; return; }
            if (g_tasks[id].active) { *rc = RC_UNCHANGED; *o1 = g_rev; return; }
            int ok = goal_holds_with(&g_tasks[id], g_val[FN_BASE], g_val[FN_IND]);
            *o0 = 1; /* checked */
            if (!ok) {
                *rc = RC_UNPROVEN_ACTIVE_GOALS;
                *o1 = g_rev;
                return;
            }
            if (preview_only) {
                *o1 = g_rev;
                return;
            }
            g_rev++;
            g_tasks[id].active = 1;
            g_tasks[id].verified_rev = g_rev;
            *o1 = g_rev;
            return;
        }

        case CMD_EDIT: {
            uint64_t fn_id = a0;
            int64_t  new_val = (int64_t)a1;
            uint64_t new_sem = a2;
            uint64_t expected_rev = a3;
            if (fn_id >= FN_COUNT) { *rc = RC_BAD_FN; return; }
            if (expected_rev != g_rev) { *rc = RC_STALE_REVISION; *o3 = g_rev; return; }

            int64_t cand_base = (fn_id == FN_IND) ? g_val[FN_BASE] : new_val;
            int64_t cand_ind  = (fn_id == FN_IND) ? new_val : g_val[FN_IND];
            uint64_t checked = 0, reused = 0, sem_reused = 0;

            for (uint64_t i = 0; i < g_task_count; i++) {
                task_t *t = &g_tasks[i];
                if (!t->active || t->retired) continue;

                int affected = 0;
                if (fn_id == FN_IND && t->target_fn == FN_IND) affected = 1;
                if ((fn_id == FN_BASE || fn_id == FN_OBS) &&
                    (t->target_fn == FN_BASE || t->target_fn == FN_OBS)) affected = 1;

                if (!affected) {
                    reused++;
                    continue;
                }
                if (new_sem == g_sem[fn_id]) {
                    sem_reused++;
                    continue;
                }
                checked++;
                if (!goal_holds_with(t, cand_base, cand_ind)) {
                    *rc = RC_UNPROVEN_ACTIVE_GOALS;
                    *o0 = checked; *o1 = reused; *o2 = sem_reused; *o3 = g_rev;
                    return;
                }
            }

            /* Commit atomically */
            g_val[FN_BASE] = cand_base;
            g_val[FN_OBS]  = cand_base;
            g_val[FN_IND]  = cand_ind;
            g_sem[fn_id]   = new_sem;
            g_rev++;
            for (uint64_t i = 0; i < g_task_count; i++) {
                if (g_tasks[i].active && !g_tasks[i].retired) {
                    if (sem_reused > 0 || checked > 0) g_tasks[i].verified_rev = g_rev;
                }
            }
            *o0 = checked; *o1 = reused; *o2 = sem_reused; *o3 = g_rev;
            return;
        }

        case CMD_ATOMIC_REPLACE: {
            uint64_t retire_id = a0;
            uint64_t act_id = a1;
            int64_t  new_base = (int64_t)a2;
            uint64_t new_sem = a3;
            if (retire_id >= g_task_count || act_id >= g_task_count ||
                g_tasks[retire_id].retired || g_tasks[act_id].retired) {
                *rc = RC_BAD_TASK;
                return;
            }
            if (!goal_holds_with(&g_tasks[act_id], new_base, g_val[FN_IND])) {
                *rc = RC_UNPROVEN_ACTIVE_GOALS;
                *o0 = g_rev;
                *o1 = count_active();
                return;
            }
            for (uint64_t i = 0; i < g_task_count; i++) {
                if (i == retire_id || i == act_id) continue;
                if (!g_tasks[i].active || g_tasks[i].retired) continue;
                if (!goal_holds_with(&g_tasks[i], new_base, g_val[FN_IND])) {
                    *rc = RC_UNPROVEN_ACTIVE_GOALS;
                    *o0 = g_rev;
                    *o1 = count_active();
                    return;
                }
            }
            g_val[FN_BASE] = new_base;
            g_val[FN_OBS]  = new_base;
            g_sem[FN_BASE] = new_sem;
            g_tasks[retire_id].active  = 0;
            g_tasks[retire_id].retired = 1;
            g_tasks[act_id].active     = 1;
            g_rev++;
            g_tasks[act_id].verified_rev = g_rev;
            *o0 = g_rev;
            *o1 = count_active();
            return;
        }

        case CMD_CHECK_BINDING: {
            uint64_t id = a0;
            uint64_t bound = a1;
            if (id >= g_task_count) { *rc = RC_BAD_TASK; return; }
            uint64_t h = exec_hash_of(g_tasks[id].target_fn);
            *o0 = h;
            if (h != bound) { *rc = RC_BINDING_MISMATCH; return; }
            return;
        }

        case CMD_GET_STATE: {
            uint64_t id = a0;
            *o0 = g_rev;
            *o1 = count_active();
            if (id >= g_task_count) { *rc = RC_BAD_TASK; return; }
            *o2 = g_tasks[id].verified_rev;
            *o3 = (g_tasks[id].active & 1U) | ((g_tasks[id].retired & 1U) << 1);
            return;
        }

        default:
            *rc = RC_BAD_OP;
            return;
    }
}

static int run_selftest(void) {
    uint64_t rc, o0, o1, o2, o3;
    state_reset();

    /* 1. Define task observed=before.result, preview doesn't activate */
    exec_cmd(CMD_DEFINE_TASK, FN_OBS, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 0) return 1;
    exec_cmd(CMD_ACTIVATE, 0, 0, 1, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 1 || o1 != 0) return 2;

    /* 2. Real activate -> rev=1, duplicate -> unchanged */
    exec_cmd(CMD_ACTIVATE, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o1 != 1) return 3;
    exec_cmd(CMD_ACTIVATE, 0, 1, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_UNCHANGED) return 4;

    /* 3. Edit independent -> reused=1, checked=0, rev=2 */
    exec_cmd(CMD_EDIT, FN_IND, 7, 0x3007ULL, 1, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 0 || o1 != 1 || o3 != 2) return 5;

    /* 4. Edit base to 2 with new sem -> unproven active goals, rev stays 2 */
    exec_cmd(CMD_EDIT, FN_BASE, 2, 0x1002ULL, 2, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_UNPROVEN_ACTIVE_GOALS || o0 != 1 || o3 != 2) return 6;

    /* 5. Semantically equivalent edit (same sem 0x1001) -> sem_reused=1, rev=3 */
    exec_cmd(CMD_EDIT, FN_BASE, 1, 0x1001ULL, 2, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 0 || o2 != 1 || o3 != 3) return 7;

    /* 6. Atomic replacement: define observed=before+1, fail early activate, then atomic replace */
    exec_cmd(CMD_DEFINE_TASK, FN_OBS, 1, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 1) return 8;
    exec_cmd(CMD_ACTIVATE, 1, 3, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_UNPROVEN_ACTIVE_GOALS) return 9;
    exec_cmd(CMD_ATOMIC_REPLACE, 0, 1, 2, 0x1002ULL, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 4 || o1 != 1) return 10;

    /* 7. Stale rev & binding mismatch negative guards */
    exec_cmd(CMD_EDIT, FN_IND, 9, 0x3009ULL, 3, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_STALE_REVISION) return 11;
    exec_cmd(CMD_CHECK_BINDING, 1, 0xdeadbeefULL, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_BINDING_MISMATCH) return 12;

    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        int sr = run_selftest();
        if (sr != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            gs_sys_exit_group(sr);
        }
        print_fd(1, "SELFTEST_PASS active_goals=7/7\n");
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
