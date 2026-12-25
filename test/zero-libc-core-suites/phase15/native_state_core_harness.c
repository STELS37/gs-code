#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN 1024

/* Command opcodes: 32 bytes each (op, expected_rev, a1, a2) LE u64 */
#define CMD_SNAPSHOT   1  /* -> out0=rev, out1=balance, out2=(frozen<<48)|savings */
#define CMD_DEPOSIT    2  /* a1=amount(s64) */
#define CMD_WITHDRAW   3  /* a1=amount(s64) */
#define CMD_TRANSFER   4  /* a1=dir(0:bal->sav, 1:sav->bal), a2=amount(s64) */
#define CMD_SET_FROZEN 5  /* a1=frozen(0/1) */
#define CMD_TX_BEGIN   6  /* snapshot current state for atomic batch rollback */
#define CMD_TX_COMMIT  7  /* publish net batch state */
#define CMD_TX_ABORT   8  /* roll back all writes in batch */

/* Result codes */
#define RC_OK             0
#define RC_STALE_REV      1
#define RC_FROZEN         2
#define RC_INVARIANT_FAIL 3
#define RC_TX_STATE_ERR   4
#define RC_BAD_OP         5

typedef struct {
    uint64_t rev;
    int64_t  balance;
    int64_t  savings;
    uint8_t  frozen;
} LedgerState;

static uint8_t     g_in[MAX_IN];
static LedgerState g_st;
static LedgerState g_snap;
static uint8_t     g_in_tx;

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
    g_st.rev = 0;
    g_st.balance = 100;
    g_st.savings = 25;
    g_st.frozen = 0;
    g_in_tx = 0;
}

static void auto_rollback_if_tx(void) {
    if (g_in_tx) {
        g_st = g_snap;
        g_in_tx = 0;
    }
}

static int exec_cmd(uint64_t op, uint64_t exp_rev, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (op == CMD_SNAPSHOT) {
        *out0 = g_st.rev;
        *out1 = (uint64_t)g_st.balance;
        *out2 = ((uint64_t)g_st.frozen << 48) | ((uint64_t)g_st.savings & 0x0000ffffffffffffULL);
        return RC_OK;
    }

    if (op == CMD_TX_BEGIN) {
        if (g_in_tx) return RC_TX_STATE_ERR;
        g_snap = g_st;
        g_in_tx = 1;
        *out0 = g_st.rev;
        return RC_OK;
    }

    if (op == CMD_TX_COMMIT) {
        if (!g_in_tx) return RC_TX_STATE_ERR;
        g_in_tx = 0;
        *out0 = g_st.rev;
        *out1 = (uint64_t)g_st.balance;
        *out2 = (uint64_t)g_st.savings;
        return RC_OK;
    }

    if (op == CMD_TX_ABORT) {
        if (!g_in_tx) return RC_TX_STATE_ERR;
        g_st = g_snap;
        g_in_tx = 0;
        *out0 = g_st.rev;
        *out1 = (uint64_t)g_st.balance;
        *out2 = (uint64_t)g_st.savings;
        return RC_OK;
    }

    /* Mutating commands check expectedRevision (unless skipped via UINT64_MAX in batch) */
    if (exp_rev != 0xffffffffffffffffULL && exp_rev != g_st.rev) {
        auto_rollback_if_tx();
        *out0 = g_st.rev;
        return RC_STALE_REV;
    }

    if (op == CMD_SET_FROZEN) {
        if (a1 > 1ULL) {
            auto_rollback_if_tx();
            return RC_INVARIANT_FAIL;
        }
        g_st.frozen = (uint8_t)a1;
        g_st.rev++;
        *out0 = g_st.rev;
        *out1 = (uint64_t)g_st.frozen;
        return RC_OK;
    }

    if (op == CMD_DEPOSIT) {
        if (g_st.frozen) {
            auto_rollback_if_tx();
            return RC_FROZEN;
        }
        int64_t amt = (int64_t)a1;
        if (amt < 0 || amt > 0x0000ffffffffffffLL) {
            auto_rollback_if_tx();
            return RC_INVARIANT_FAIL;
        }
        g_st.balance += amt;
        g_st.rev++;
        *out0 = g_st.rev;
        *out1 = (uint64_t)g_st.balance;
        *out2 = (uint64_t)g_st.savings;
        return RC_OK;
    }

    if (op == CMD_WITHDRAW) {
        if (g_st.frozen) {
            auto_rollback_if_tx();
            return RC_FROZEN;
        }
        int64_t amt = (int64_t)a1;
        if (amt < 0 || g_st.balance - amt < 0) {
            auto_rollback_if_tx();
            return RC_INVARIANT_FAIL;
        }
        g_st.balance -= amt;
        g_st.rev++;
        *out0 = g_st.rev;
        *out1 = (uint64_t)g_st.balance;
        *out2 = (uint64_t)g_st.savings;
        return RC_OK;
    }

    if (op == CMD_TRANSFER) {
        if (g_st.frozen) {
            auto_rollback_if_tx();
            return RC_FROZEN;
        }
        int64_t amt = (int64_t)a2;
        if (amt < 0) {
            auto_rollback_if_tx();
            return RC_INVARIANT_FAIL;
        }
        if (a1 == 0ULL) {
            if (g_st.balance - amt < 0) {
                auto_rollback_if_tx();
                return RC_INVARIANT_FAIL;
            }
            g_st.balance -= amt;
            g_st.savings += amt;
        } else if (a1 == 1ULL) {
            if (g_st.savings - amt < 0) {
                auto_rollback_if_tx();
                return RC_INVARIANT_FAIL;
            }
            g_st.savings -= amt;
            g_st.balance += amt;
        } else {
            auto_rollback_if_tx();
            return RC_INVARIANT_FAIL;
        }
        g_st.rev++;
        *out0 = g_st.rev;
        *out1 = (uint64_t)g_st.balance;
        *out2 = (uint64_t)g_st.savings;
        return RC_OK;
    }

    auto_rollback_if_tx();
    return RC_BAD_OP;
}

static int run_selftest(void) {
    uint64_t o0, o1, o2;
    int rc;
    int pass = 0;

    reset_state();

    /* 1. Initial snapshot */
    rc = exec_cmd(CMD_SNAPSHOT, 0, 0, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 0 && o1 == 100 && (o2 & 0xffffffffffffULL) == 25) pass++;

    /* 2. Deposit +50 */
    rc = exec_cmd(CMD_DEPOSIT, 0, 50, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 1 && o1 == 150) pass++;

    /* 3. Stale revision rejected without mutation */
    rc = exec_cmd(CMD_DEPOSIT, 0, 10, 0, &o0, &o1, &o2);
    if (rc == RC_STALE_REV && g_st.balance == 150) pass++;

    /* 4. Overdraft rejected without mutation */
    rc = exec_cmd(CMD_WITHDRAW, 1, 200, 0, &o0, &o1, &o2);
    if (rc == RC_INVARIANT_FAIL && g_st.balance == 150) pass++;

    /* 5. Atomic transfer balance -> savings */
    rc = exec_cmd(CMD_TRANSFER, 1, 0, 40, &o0, &o1, &o2);
    if (rc == RC_OK && o1 == 110 && o2 == 65) pass++;

    /* 6. Frozen rejects mutation */
    exec_cmd(CMD_SET_FROZEN, 2, 1, 0, &o0, &o1, &o2);
    rc = exec_cmd(CMD_DEPOSIT, 3, 10, 0, &o0, &o1, &o2);
    if (rc == RC_FROZEN && g_st.balance == 110) pass++;
    exec_cmd(CMD_SET_FROZEN, 3, 0, 0, &o0, &o1, &o2);

    /* 7. Failed step inside TX rolls back entire batch */
    exec_cmd(CMD_TX_BEGIN, 0, 0, 0, &o0, &o1, &o2);
    exec_cmd(CMD_DEPOSIT, 4, 20, 0, &o0, &o1, &o2);
    rc = exec_cmd(CMD_WITHDRAW, 5, 500, 0, &o0, &o1, &o2);
    if (rc == RC_INVARIANT_FAIL && !g_in_tx && g_st.rev == 4 && g_st.balance == 110) pass++;

    /* 8. Successful TX commits net state */
    exec_cmd(CMD_TX_BEGIN, 0, 0, 0, &o0, &o1, &o2);
    exec_cmd(CMD_DEPOSIT, 4, 15, 0, &o0, &o1, &o2);
    rc = exec_cmd(CMD_TX_COMMIT, 0, 0, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 5 && o1 == 125 && o2 == 65) pass++;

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
        uint64_t op  = load_u64_le(g_in + off + 0);
        uint64_t rev = load_u64_le(g_in + off + 8);
        uint64_t a1  = load_u64_le(g_in + off + 16);
        uint64_t a2  = load_u64_le(g_in + off + 24);
        uint64_t o0 = 0, o1 = 0, o2 = 0;
        int rc = exec_cmd(op, rev, a1, a2, &o0, &o1, &o2);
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
