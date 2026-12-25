#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 5 (3-component compose stack):
 *  1. examples/greenchat-native-escrow-component.gs (lock_deal)
 *  2. examples/greenchat-native-treasury-component.gs (allocate)
 *  3. examples/greenchat-native-wallet-component.gs (withdraw, top_up)
 *
 * Exit codes:
 *   0  = PASS
 *   2  = usage / parse error
 *   71 = escrow component precondition / invariant violated
 *   72 = treasury component precondition / conservation violated
 *   73 = wallet withdraw precondition / conservation violated
 *   74 = wallet top_up precondition / invariant violated
 *   30 = selftest failure
 */

typedef __int128 i128;

static void write_cstr(int64_t fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) (void)gs_sys_write_all(fd, s, n);
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la);
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    uint64_t i = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    else if (s[0] == '+') { i = 1; }
    if (!s[i]) return 0;
    uint64_t acc = 0;
    uint64_t limit = neg ? ((uint64_t)1 << 63) : (((uint64_t)1 << 63) - 1u);
    for (; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (acc > (limit - d) / 10u) return 0;
        acc = acc * 10u + d;
    }
    *out = neg ? ((acc == ((uint64_t)1 << 63)) ? (int64_t)acc : -(int64_t)acc) : (int64_t)acc;
    return 1;
}

static void write_i64(int64_t fd, int64_t v) {
    char tmp[32], out[32];
    uint64_t k = 0, o = 0, u;
    if (v < 0) { out[o++] = '-'; u = (uint64_t)(-(v + 1)) + 1u; }
    else { u = (uint64_t)v; }
    if (u == 0) { out[o++] = '0'; (void)gs_sys_write_all(fd, out, o); return; }
    while (u > 0) { tmp[k++] = (char)('0' + (int)(u % 10u)); u /= 10u; }
    while (k > 0) out[o++] = tmp[--k];
    (void)gs_sys_write_all(fd, out, o);
}

/* 1. Escrow component: lock_deal */
static int escrow_lock_deal(int64_t funded, int64_t locked, int64_t amount,
                            int64_t *new_locked) {
    if (funded < 0 || locked < 0 || amount < 0) return 71;
    if ((i128)locked + (i128)amount > (i128)(((uint64_t)1 << 63) - 1u)) return 71;
    *new_locked = locked + amount;
    return ((i128)*new_locked == (i128)locked + (i128)amount) ? 0 : 71;
}

/* 2. Treasury component: allocate */
static int treasury_allocate(int64_t avail, int64_t reserve, int64_t amount,
                             int64_t *new_avail, int64_t *new_reserve) {
    if (avail < 0 || reserve < 0 || amount < 0 || avail < amount) return 72;
    if ((i128)reserve + (i128)amount > (i128)(((uint64_t)1 << 63) - 1u)) return 72;
    *new_avail = avail - amount;
    *new_reserve = reserve + amount;
    return ((i128)*new_avail + (i128)*new_reserve == (i128)avail + (i128)reserve) ? 0 : 72;
}

/* 3. Wallet component: withdraw & top_up */
static int wallet_withdraw(int64_t balance, int64_t withdrawn, int64_t amount,
                           int64_t *new_bal, int64_t *new_wd) {
    if (balance < 0 || withdrawn < 0 || amount < 0 || balance < amount) return 73;
    if ((i128)withdrawn + (i128)amount > (i128)(((uint64_t)1 << 63) - 1u)) return 73;
    *new_bal = balance - amount;
    *new_wd = withdrawn + amount;
    return ((i128)*new_bal + (i128)*new_wd == (i128)balance + (i128)withdrawn) ? 0 : 73;
}

static int wallet_top_up(int64_t balance, int64_t amount, int64_t *new_bal) {
    if (balance < 0 || amount < 0) return 74;
    if ((i128)balance + (i128)amount > (i128)(((uint64_t)1 << 63) - 1u)) return 74;
    *new_bal = balance + amount;
    return ((i128)*new_bal == (i128)balance + (i128)amount) ? 0 : 74;
}

static int run_selftest(void) {
    int passed = 0;
    int64_t a = 0, b = 0;

    /* Escrow */
    if (escrow_lock_deal(500000, 0, 125000, &a) == 0 && a == 125000) passed++; else return 30;
    if (escrow_lock_deal(500000, 100, 0, &a) == 0 && a == 100) passed++; else return 30;
    if (escrow_lock_deal(-1, 0, 10, &a) == 71) passed++; else return 30;
    if (escrow_lock_deal(500000, -1, 10, &a) == 71) passed++; else return 30;
    if (escrow_lock_deal(500000, 0, -5, &a) == 71) passed++; else return 30;

    /* Treasury */
    if (treasury_allocate(500000, 100000, 200000, &a, &b) == 0 && a == 300000 && b == 300000) passed++; else return 30;
    if (treasury_allocate(500000, 100000, 500000, &a, &b) == 0 && a == 0 && b == 600000) passed++; else return 30;
    if (treasury_allocate(100, 100000, 101, &a, &b) == 72) passed++; else return 30;
    if (treasury_allocate(-1, 100, 10, &a, &b) == 72) passed++; else return 30;
    if (treasury_allocate(100, -1, 10, &a, &b) == 72) passed++; else return 30;

    /* Wallet withdraw */
    if (wallet_withdraw(500000, 0, 150000, &a, &b) == 0 && a == 350000 && b == 150000) passed++; else return 30;
    if (wallet_withdraw(100, 50, 100, &a, &b) == 0 && a == 0 && b == 150) passed++; else return 30;
    if (wallet_withdraw(100, 50, 101, &a, &b) == 73) passed++; else return 30;
    if (wallet_withdraw(100, -1, 10, &a, &b) == 73) passed++; else return 30;
    if (wallet_withdraw(100, 0, -1, &a, &b) == 73) passed++; else return 30;

    /* Wallet top_up */
    if (wallet_top_up(500000, 250000, &a) == 0 && a == 750000) passed++; else return 30;
    if (wallet_top_up(0, 0, &a) == 0 && a == 0) passed++; else return 30;
    if (wallet_top_up(-1, 10, &a) == 74) passed++; else return 30;
    if (wallet_top_up(100, -1, &a) == 74) passed++; else return 30;
    if (wallet_top_up((int64_t)(((uint64_t)1 << 63) - 1u), 1, &a) == 74) passed++; else return 30;

    write_cstr(1, "{\"ok\":true,\"passed\":");
    write_i64(1, passed);
    write_cstr(1, ",\"failed\":0}\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && cstr_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 5 && cstr_eq(argv[1], "--escrow-lock-deal")) {
        int64_t f = 0, l = 0, amt = 0, nl = 0;
        if (!parse_i64(argv[2], &f) || !parse_i64(argv[3], &l) || !parse_i64(argv[4], &amt)) return 2;
        int rc = escrow_lock_deal(f, l, amt, &nl);
        if (rc != 0) return rc;
        write_cstr(1, "{\"locked_deals\":");
        write_i64(1, nl);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 5 && cstr_eq(argv[1], "--treasury-allocate")) {
        int64_t av = 0, res = 0, amt = 0, nav = 0, nres = 0;
        if (!parse_i64(argv[2], &av) || !parse_i64(argv[3], &res) || !parse_i64(argv[4], &amt)) return 2;
        int rc = treasury_allocate(av, res, amt, &nav, &nres);
        if (rc != 0) return rc;
        write_cstr(1, "{\"available\":");
        write_i64(1, nav);
        write_cstr(1, ",\"reserve\":");
        write_i64(1, nres);
        write_cstr(1, ",\"conserved\":true}\n");
        return 0;
    }
    if (argc == 5 && cstr_eq(argv[1], "--wallet-withdraw")) {
        int64_t bal = 0, wd = 0, amt = 0, nbal = 0, nwd = 0;
        if (!parse_i64(argv[2], &bal) || !parse_i64(argv[3], &wd) || !parse_i64(argv[4], &amt)) return 2;
        int rc = wallet_withdraw(bal, wd, amt, &nbal, &nwd);
        if (rc != 0) return rc;
        write_cstr(1, "{\"balance\":");
        write_i64(1, nbal);
        write_cstr(1, ",\"withdrawn\":");
        write_i64(1, nwd);
        write_cstr(1, ",\"conserved\":true}\n");
        return 0;
    }
    if (argc == 4 && cstr_eq(argv[1], "--wallet-top-up")) {
        int64_t bal = 0, amt = 0, nbal = 0;
        if (!parse_i64(argv[2], &bal) || !parse_i64(argv[3], &amt)) return 2;
        int rc = wallet_top_up(bal, amt, &nbal);
        if (rc != 0) return rc;
        write_cstr(1, "{\"balance\":");
        write_i64(1, nbal);
        write_cstr(1, "}\n");
        return 0;
    }
    return 2;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %eax\n"
    "  syscall\n"
);
