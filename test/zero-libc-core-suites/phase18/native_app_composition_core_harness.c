#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN 2048

/* Command opcodes: 32 bytes each (cmd, a0, a1, a2) LE u64 */
#define CMD_SNAPSHOT      1  /* -> out0=balance, out1=savings, out2=(frozen<<48)|booked */
#define CMD_SETTLE        2  /* a0=amount(s64) -> atomic [transfer, book] */
#define CMD_ROUND_TRIP    3  /* a0=n(s64), a1=floor(s64) -> checks intermediate balance-n >= floor */
#define CMD_SET_FROZEN    4  /* a0=frozen(0/1) */
#define CMD_SET_AUTH      5  /* a0=auth_mask (bit0=transfer, bit1=book, bit2=settle, bit3=freeze, bit4=round_trip) */
#define CMD_TRANSFER      6  /* a0=amount(s64) -> balance->savings */
#define CMD_BOOK          7  /* a0=amount(s64) -> orders__booked += amount */

/* Result codes */
#define RC_OK                0
#define RC_FROZEN            1
#define RC_INVARIANT_FAIL    2
#define RC_INTERMEDIATE_FAIL 3
#define RC_UNAUTHORIZED      4
#define RC_BAD_ARG           5
#define RC_BAD_OP            6

typedef struct {
    int64_t balance;
    int64_t savings;
    int64_t booked;
    uint8_t frozen;
    uint64_t auth_mask;
} AppState;

static uint8_t  g_in[MAX_IN];
static AppState g_st;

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
    g_st.balance = 120000;
    g_st.savings = 80000;
    g_st.booked = 0;
    g_st.frozen = 0;
    g_st.auth_mask = 0x1fULL; /* all 5 ops allowed initially */
}

static int exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    (void)a2;
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (cmd == CMD_SNAPSHOT) {
        *out0 = (uint64_t)g_st.balance;
        *out1 = (uint64_t)g_st.savings;
        *out2 = ((uint64_t)g_st.frozen << 48) | ((uint64_t)g_st.booked & 0x0000ffffffffffffULL);
        return RC_OK;
    }

    if (cmd == CMD_SET_AUTH) {
        g_st.auth_mask = a0;
        *out0 = g_st.auth_mask;
        return RC_OK;
    }

    if (cmd == CMD_SET_FROZEN) {
        if ((g_st.auth_mask & (1ULL << 3)) == 0) return RC_UNAUTHORIZED;
        if (a0 > 1ULL) return RC_BAD_ARG;
        g_st.frozen = (uint8_t)a0;
        *out0 = (uint64_t)g_st.frozen;
        return RC_OK;
    }

    if (cmd == CMD_TRANSFER) {
        if ((g_st.auth_mask & (1ULL << 0)) == 0) return RC_UNAUTHORIZED;
        if (g_st.frozen) return RC_FROZEN;
        int64_t amt = (int64_t)a0;
        if (amt < 0 || amt > g_st.balance) return RC_INVARIANT_FAIL;
        g_st.balance -= amt;
        g_st.savings += amt;
        *out0 = (uint64_t)g_st.balance;
        *out1 = (uint64_t)g_st.savings;
        *out2 = (uint64_t)g_st.booked;
        return RC_OK;
    }

    if (cmd == CMD_BOOK) {
        if ((g_st.auth_mask & (1ULL << 1)) == 0) return RC_UNAUTHORIZED;
        int64_t amt = (int64_t)a0;
        if (amt < 0 || amt > 0x0000ffffffffffffLL) return RC_INVARIANT_FAIL;
        g_st.booked += amt;
        *out0 = (uint64_t)g_st.balance;
        *out1 = (uint64_t)g_st.savings;
        *out2 = (uint64_t)g_st.booked;
        return RC_OK;
    }

    if (cmd == CMD_SETTLE) {
        if ((g_st.auth_mask & (1ULL << 2)) == 0) return RC_UNAUTHORIZED;
        if (g_st.frozen) return RC_FROZEN;
        int64_t amt = (int64_t)a0;
        if (amt < 0 || amt > g_st.balance) return RC_INVARIANT_FAIL;
        /* Atomic linked workflow: ledger__transfer(amt) + orders__book(amt) */
        g_st.balance -= amt;
        g_st.savings += amt;
        g_st.booked += amt;
        *out0 = (uint64_t)g_st.balance;
        *out1 = (uint64_t)g_st.savings;
        *out2 = (uint64_t)g_st.booked;
        return RC_OK;
    }

    if (cmd == CMD_ROUND_TRIP) {
        if ((g_st.auth_mask & (1ULL << 4)) == 0) return RC_UNAUTHORIZED;
        if (g_st.frozen) return RC_FROZEN;
        int64_t n = (int64_t)a0;
        int64_t floor = (int64_t)a1;
        if (n < 0 || floor < 0) return RC_BAD_ARG;
        if (g_st.balance - n < floor) {
            /* Intermediate state violates linked component floor even though credit would restore it */
            return RC_INTERMEDIATE_FAIL;
        }
        /* Net state after debit(n) + credit(n) is unchanged */
        *out0 = (uint64_t)g_st.balance;
        *out1 = (uint64_t)(g_st.balance - n);
        *out2 = (uint64_t)g_st.booked;
        return RC_OK;
    }

    return RC_BAD_OP;
}

static int run_selftest(void) {
    uint64_t o0, o1, o2;
    int rc, pass = 0;
    reset_state();

    /* 1. Initial conserved snapshot */
    rc = exec_cmd(CMD_SNAPSHOT, 0, 0, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 120000 && o1 == 80000 && o2 == 0) pass++;

    /* 2. Atomic settle(2500) conserves balance+savings and increments booked */
    rc = exec_cmd(CMD_SETTLE, 2500, 0, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 117500 && o1 == 82500 && o2 == 2500) pass++;

    /* 3. Over-balance settle rejected atomically */
    rc = exec_cmd(CMD_SETTLE, 200000, 0, 0, &o0, &o1, &o2);
    if (rc == RC_INVARIANT_FAIL && g_st.balance == 117500 && g_st.booked == 2500) pass++;

    /* 4. Negative settle rejected */
    rc = exec_cmd(CMD_SETTLE, (uint64_t)-1, 0, 0, &o0, &o1, &o2);
    if (rc == RC_INVARIANT_FAIL && g_st.balance == 117500) pass++;

    /* 5. Intermediate invariant failure on round_trip */
    rc = exec_cmd(CMD_ROUND_TRIP, 100000, 50000, 0, &o0, &o1, &o2);
    if (rc == RC_INTERMEDIATE_FAIL && g_st.balance == 117500) pass++;

    /* 6. Valid round_trip passes intermediate floor */
    rc = exec_cmd(CMD_ROUND_TRIP, 10000, 50000, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 117500 && o1 == 107500) pass++;

    /* 7. Frozen rejects settle */
    exec_cmd(CMD_SET_FROZEN, 1, 0, 0, &o0, &o1, &o2);
    rc = exec_cmd(CMD_SETTLE, 10, 0, 0, &o0, &o1, &o2);
    if (rc == RC_FROZEN) pass++;
    exec_cmd(CMD_SET_FROZEN, 0, 0, 0, &o0, &o1, &o2);

    /* 8. Authority mask denies settle while permitting transfer */
    exec_cmd(CMD_SET_AUTH, 0x01, 0, 0, &o0, &o1, &o2);
    rc = exec_cmd(CMD_SETTLE, 10, 0, 0, &o0, &o1, &o2);
    if (rc == RC_UNAUTHORIZED) pass++;
    rc = exec_cmd(CMD_TRANSFER, 500, 0, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 117000 && o1 == 83000) pass++;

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
