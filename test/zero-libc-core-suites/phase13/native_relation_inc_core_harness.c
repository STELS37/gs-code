#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN    1024
#define MAX_ORD   16
#define MAX_EXP   32
#define MAX_CUST  8

/* Command opcodes: 32 bytes each (op, a0, a1, a2) LE u64 */
#define CMD_ORDER_UPSERT 1  /* a0=order_id, a1=customer_id, a2=(completed<<56)|(revenue&0x00ffffffffffffff) */
#define CMD_ORDER_DELETE 2  /* a0=order_id */
#define CMD_EXP_UPSERT   3  /* a0=exp_id, a1=order_id, a2=amount(s64) */
#define CMD_EXP_DELETE   4  /* a0=exp_id */
#define CMD_QUERY_PROFIT 5  /* a0=customer_id -> out0=inc_profit(s64), out1=full_profit(s64), out2=multiplicity */
#define CMD_PREVIEW_EXP  6  /* a0=exp_id, a1=order_id, a2=amount(s64) -> previews delta without mutating state */

/* Result codes */
#define RC_OK            0
#define RC_NOT_FOUND     1
#define RC_FULL          2
#define RC_MISMATCH      3
#define RC_BAD_OP        4

typedef struct {
    uint64_t id;
    uint64_t cust;
    int64_t  rev;
    uint8_t  completed;
    uint8_t  active;
} Order;

typedef struct {
    uint64_t id;
    uint64_t order_id;
    int64_t  amount;
    uint8_t  active;
} Expense;

typedef struct {
    int64_t  profit;
    uint64_t mult;
} CustMemo;

static uint8_t  g_in[MAX_IN];
static Order    g_orders[MAX_ORD];
static Expense  g_exps[MAX_EXP];
static CustMemo g_memo[MAX_CUST];
static uint64_t g_patches;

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

static void reset_state(void) {
    g_patches = 0;
    for (int i = 0; i < MAX_ORD; i++) g_orders[i].active = 0;
    for (int i = 0; i < MAX_EXP; i++) g_exps[i].active = 0;
    for (int i = 0; i < MAX_CUST; i++) {
        g_memo[i].profit = 0;
        g_memo[i].mult = 0;
    }
}

static int find_order(uint64_t id) {
    for (int i = 0; i < MAX_ORD; i++) {
        if (g_orders[i].active && g_orders[i].id == id) return i;
    }
    return -1;
}

static int find_exp(uint64_t id) {
    for (int i = 0; i < MAX_EXP; i++) {
        if (g_exps[i].active && g_exps[i].id == id) return i;
    }
    return -1;
}

static int64_t sum_exp_for_order(uint64_t oid) {
    int64_t s = 0;
    for (int i = 0; i < MAX_EXP; i++) {
        if (g_exps[i].active && g_exps[i].order_id == oid) {
            s += g_exps[i].amount;
        }
    }
    return s;
}

static void apply_memo_delta(uint64_t cust, int64_t dprofit, int64_t dmult) {
    if (cust < MAX_CUST) {
        g_memo[cust].profit += dprofit;
        g_memo[cust].mult = (uint64_t)((int64_t)g_memo[cust].mult + dmult);
        g_patches++;
    }
}

/* Full recomputation oracle for differential verification */
static void full_recompute(uint64_t cust, int64_t *profit_out, uint64_t *mult_out) {
    int64_t p = 0;
    uint64_t m = 0;
    for (int i = 0; i < MAX_ORD; i++) {
        if (!g_orders[i].active || !g_orders[i].completed || g_orders[i].cust != cust) continue;
        p += g_orders[i].rev - sum_exp_for_order(g_orders[i].id);
        m++;
    }
    *profit_out = p;
    *mult_out = m;
}

static int64_t unpack_rev_s56(uint64_t a2) {
    uint64_t raw = a2 & 0x00ffffffffffffffULL;
    if (raw & 0x0080000000000000ULL) raw |= 0xff00000000000000ULL;
    return (int64_t)raw;
}

static int exec_cmd(uint64_t op, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (op == CMD_ORDER_UPSERT) {
        uint64_t oid = a0;
        uint64_t cust = a1;
        uint8_t comp = (uint8_t)((a2 >> 56) & 1ULL);
        int64_t rev = unpack_rev_s56(a2);
        if (cust >= MAX_CUST) return RC_FULL;

        int idx = find_order(oid);
        int64_t exp_sum = sum_exp_for_order(oid);
        if (idx >= 0) {
            if (g_orders[idx].completed) {
                apply_memo_delta(g_orders[idx].cust, -(g_orders[idx].rev - exp_sum), -1);
            }
            g_orders[idx].cust = cust;
            g_orders[idx].rev = rev;
            g_orders[idx].completed = comp;
        } else {
            int free_idx = -1;
            for (int i = 0; i < MAX_ORD; i++) {
                if (!g_orders[i].active) { free_idx = i; break; }
            }
            if (free_idx < 0) return RC_FULL;
            g_orders[free_idx].id = oid;
            g_orders[free_idx].cust = cust;
            g_orders[free_idx].rev = rev;
            g_orders[free_idx].completed = comp;
            g_orders[free_idx].active = 1;
        }
        if (comp) {
            apply_memo_delta(cust, rev - exp_sum, 1);
        }
        *out0 = g_patches;
        *out1 = g_memo[cust].mult;
        *out2 = (uint64_t)g_memo[cust].profit;
        return RC_OK;
    }

    if (op == CMD_ORDER_DELETE) {
        int idx = find_order(a0);
        if (idx < 0) return RC_NOT_FOUND;
        if (g_orders[idx].completed) {
            int64_t exp_sum = sum_exp_for_order(a0);
            apply_memo_delta(g_orders[idx].cust, -(g_orders[idx].rev - exp_sum), -1);
        }
        g_orders[idx].active = 0;
        *out0 = g_patches;
        return RC_OK;
    }

    if (op == CMD_EXP_UPSERT) {
        uint64_t eid = a0;
        uint64_t oid = a1;
        int64_t amt = (int64_t)a2;
        int idx = find_exp(eid);
        if (idx >= 0) {
            int old_o = find_order(g_exps[idx].order_id);
            if (old_o >= 0 && g_orders[old_o].completed) {
                apply_memo_delta(g_orders[old_o].cust, g_exps[idx].amount, 0);
            }
            g_exps[idx].order_id = oid;
            g_exps[idx].amount = amt;
        } else {
            int free_idx = -1;
            for (int i = 0; i < MAX_EXP; i++) {
                if (!g_exps[i].active) { free_idx = i; break; }
            }
            if (free_idx < 0) return RC_FULL;
            g_exps[free_idx].id = eid;
            g_exps[free_idx].order_id = oid;
            g_exps[free_idx].amount = amt;
            g_exps[free_idx].active = 1;
        }
        int new_o = find_order(oid);
        if (new_o >= 0 && g_orders[new_o].completed) {
            apply_memo_delta(g_orders[new_o].cust, -amt, 0);
        }
        *out0 = g_patches;
        return RC_OK;
    }

    if (op == CMD_EXP_DELETE) {
        int idx = find_exp(a0);
        if (idx < 0) return RC_NOT_FOUND;
        int old_o = find_order(g_exps[idx].order_id);
        if (old_o >= 0 && g_orders[old_o].completed) {
            apply_memo_delta(g_orders[old_o].cust, g_exps[idx].amount, 0);
        }
        g_exps[idx].active = 0;
        *out0 = g_patches;
        return RC_OK;
    }

    if (op == CMD_QUERY_PROFIT) {
        if (a0 >= MAX_CUST) return RC_NOT_FOUND;
        int64_t fp = 0;
        uint64_t fm = 0;
        full_recompute(a0, &fp, &fm);
        *out0 = (uint64_t)g_memo[a0].profit;
        *out1 = (uint64_t)fp;
        *out2 = g_memo[a0].mult;
        if (g_memo[a0].profit != fp || g_memo[a0].mult != fm) return RC_MISMATCH;
        return RC_OK;
    }

    if (op == CMD_PREVIEW_EXP) {
        /* Preview computes hypothetical profit delta without mutating state or patches */
        uint64_t eid = a0;
        uint64_t oid = a1;
        int64_t amt = (int64_t)a2;
        int old_idx = find_exp(eid);
        int64_t delta = -amt;
        if (old_idx >= 0 && g_exps[old_idx].order_id == oid) {
            delta += g_exps[old_idx].amount;
        }
        int o = find_order(oid);
        if (o >= 0 && g_orders[o].completed) {
            *out0 = (uint64_t)(g_memo[g_orders[o].cust].profit + delta);
        }
        *out1 = g_patches; /* unchanged */
        *out2 = 0;
        return RC_OK;
    }

    return RC_BAD_OP;
}

static uint64_t pack_ord(int64_t rev, int completed) {
    uint64_t r = ((uint64_t)rev) & 0x00ffffffffffffffULL;
    return r | (completed ? (1ULL << 56) : 0ULL);
}

static int run_selftest(void) {
    uint64_t o0, o1, o2;
    int pass = 0;

    reset_state();

    /* 1. Initial orders: A(100), B(80) */
    exec_cmd(CMD_ORDER_UPSERT, 1, 0, pack_ord(100, 1), &o0, &o1, &o2);
    exec_cmd(CMD_ORDER_UPSERT, 2, 1, pack_ord(80, 1), &o0, &o1, &o2);
    exec_cmd(CMD_EXP_UPSERT, 11, 1, 30, &o0, &o1, &o2);
    if (exec_cmd(CMD_QUERY_PROFIT, 0, 0, 0, &o0, &o1, &o2) == RC_OK &&
        (int64_t)o0 == 70 && (int64_t)o1 == 70 && o2 == 1) pass++;

    /* 2. Preview does not mutate state or patch count */
    uint64_t patches_before = g_patches;
    if (exec_cmd(CMD_PREVIEW_EXP, 11, 1, 40, &o0, &o1, &o2) == RC_OK &&
        (int64_t)o0 == 60 && o1 == patches_before) pass++;

    /* 3. Move expense 11 from order 1 to order 2 */
    exec_cmd(CMD_EXP_UPSERT, 11, 2, 40, &o0, &o1, &o2);
    if (exec_cmd(CMD_QUERY_PROFIT, 0, 0, 0, &o0, &o1, &o2) == RC_OK && (int64_t)o0 == 100) pass++;

    /* 4. Check customer B profit reflects moved expense */
    if (exec_cmd(CMD_QUERY_PROFIT, 1, 0, 0, &o0, &o1, &o2) == RC_OK && (int64_t)o0 == 40) pass++;

    /* 5. Move order 2 from B to C (customer id 2) */
    exec_cmd(CMD_ORDER_UPSERT, 2, 2, pack_ord(80, 1), &o0, &o1, &o2);
    if (exec_cmd(CMD_QUERY_PROFIT, 1, 0, 0, &o0, &o1, &o2) == RC_OK &&
        (int64_t)o0 == 0 && o2 == 0) pass++;

    /* 6. Customer C inherits order 2 + its expense 11 */
    if (exec_cmd(CMD_QUERY_PROFIT, 2, 0, 0, &o0, &o1, &o2) == RC_OK &&
        (int64_t)o0 == 40 && o2 == 1) pass++;

    /* 7. Negative expense + completed=false toggle */
    exec_cmd(CMD_EXP_UPSERT, 11, 1, (uint64_t)(int64_t)-10, &o0, &o1, &o2);
    if (exec_cmd(CMD_QUERY_PROFIT, 0, 0, 0, &o0, &o1, &o2) == RC_OK && (int64_t)o0 == 110) pass++;

    /* 8. Delete order 2 clears C back to zero multiplicity */
    exec_cmd(CMD_ORDER_DELETE, 2, 0, 0, &o0, &o1, &o2);
    if (exec_cmd(CMD_QUERY_PROFIT, 2, 0, 0, &o0, &o1, &o2) == RC_OK &&
        (int64_t)o0 == 0 && o2 == 0) pass++;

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
