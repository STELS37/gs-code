#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN    2048
#define Q_MLKEM   3329U
#define MAX_PROD  ((Q_MLKEM - 1U) * (Q_MLKEM - 1U))

/* Command opcodes: 32 bytes each (cmd, a0, a1, a2) LE u64 */
/* CMD_REVERSE7:   a0=i (0..127) -> out0=reverse7(i) */
#define CMD_REVERSE7   1
/* CMD_POWER:      a0=exp -> out0=17^exp mod 3329 */
#define CMD_POWER      2
/* CMD_TWIDDLE:    a0=idx (0..127) -> out0=power(reverse7(idx)), out1=power(2*reverse7(idx)+1) */
#define CMD_TWIDDLE    3
/* CMD_REDUCE:     a0=n (0..MAX_PROD) -> out0=n mod 3329 */
#define CMD_REDUCE     4
/* CMD_BUTTERFLY:  a0=a (<q), a1=b (<q), a2=z (<q) -> out0=(a+z*b)%q, out1=(a-z*b)%q */
#define CMD_BUTTERFLY  5
/* CMD_MUL_MOD:    a0=a (<q), a1=b (<q) -> out0=(a*b)%q */
#define CMD_MUL_MOD    6

/* Result codes */
#define RC_OK          0
#define RC_OOB         1
#define RC_BAD_FIELD   2
#define RC_BAD_OP      3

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

static uint32_t mod_q(int64_t n) {
    int64_t r = n % (int64_t)Q_MLKEM;
    if (r < 0) r += (int64_t)Q_MLKEM;
    return (uint32_t)r;
}

static uint32_t reverse7(uint32_t x) {
    uint32_t r = 0;
    for (int i = 0; i < 7; i++) {
        r = (r << 1) | ((x >> i) & 1U);
    }
    return r;
}

static uint32_t power17(uint32_t exp) {
    uint32_t res = 1;
    uint32_t base = 17;
    uint32_t e = exp;
    while (e > 0) {
        if (e & 1U) res = (res * base) % Q_MLKEM;
        base = (base * base) % Q_MLKEM;
        e >>= 1;
    }
    return res;
}

static int exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (cmd == CMD_REVERSE7) {
        if (a0 >= 128ULL) return RC_OOB;
        *out0 = (uint64_t)reverse7((uint32_t)a0);
        return RC_OK;
    }

    if (cmd == CMD_POWER) {
        if (a0 > 1000000ULL) return RC_OOB;
        *out0 = (uint64_t)power17((uint32_t)a0);
        return RC_OK;
    }

    if (cmd == CMD_TWIDDLE) {
        if (a0 >= 128ULL) return RC_OOB;
        uint32_t r = reverse7((uint32_t)a0);
        *out0 = (uint64_t)power17(r);
        *out1 = (uint64_t)power17(2U * r + 1U);
        return RC_OK;
    }

    if (cmd == CMD_REDUCE) {
        if (a0 > (uint64_t)MAX_PROD) return RC_OOB;
        *out0 = (uint64_t)((uint32_t)a0 % Q_MLKEM);
        return RC_OK;
    }

    if (cmd == CMD_MUL_MOD) {
        if (a0 >= (uint64_t)Q_MLKEM || a1 >= (uint64_t)Q_MLKEM) return RC_BAD_FIELD;
        *out0 = (uint64_t)(((uint32_t)a0 * (uint32_t)a1) % Q_MLKEM);
        return RC_OK;
    }

    if (cmd == CMD_BUTTERFLY) {
        if (a0 >= (uint64_t)Q_MLKEM || a1 >= (uint64_t)Q_MLKEM || a2 >= (uint64_t)Q_MLKEM) {
            return RC_BAD_FIELD;
        }
        int64_t a = (int64_t)a0;
        int64_t t = (int64_t)(((uint32_t)a2 * (uint32_t)a1) % Q_MLKEM);
        *out0 = (uint64_t)mod_q(a + t);
        *out1 = (uint64_t)mod_q(a - t);
        return RC_OK;
    }

    return RC_BAD_OP;
}

static int run_selftest(void) {
    uint64_t o0, o1, o2;
    int rc, pass = 0;

    /* 1. Primitive root identities: 17^128 == q-1, 17^256 == 1 */
    rc = exec_cmd(CMD_POWER, 128, 0, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == Q_MLKEM - 1U) pass++;
    rc = exec_cmd(CMD_POWER, 256, 0, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 1U) pass++;

    /* 2. reverse7(1) == 64 */
    rc = exec_cmd(CMD_REVERSE7, 1, 0, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 64U) pass++;

    /* 3. twiddle(0) == (1, 17) */
    rc = exec_cmd(CMD_TWIDDLE, 0, 0, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 1U && o1 == 17U) pass++;

    /* 4. reduce max admissible product (q-1)^2 mod q == 1 */
    rc = exec_cmd(CMD_REDUCE, MAX_PROD, 0, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 1U) pass++;

    /* 5. reduce overflow rejected fail-closed */
    rc = exec_cmd(CMD_REDUCE, MAX_PROD + 1U, 0, 0, &o0, &o1, &o2);
    if (rc == RC_OOB) pass++;

    /* 6. out-of-field element rejected fail-closed */
    rc = exec_cmd(CMD_MUL_MOD, Q_MLKEM, 1, 0, &o0, &o1, &o2);
    if (rc == RC_BAD_FIELD) pass++;

    /* 7. NTT butterfly round-trip property */
    rc = exec_cmd(CMD_BUTTERFLY, 100, 200, 17, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == mod_q(100 + 3400) && o1 == mod_q(100 - 3400)) pass++;

    /* 8. Invalid reverse7 index rejected */
    rc = exec_cmd(CMD_REVERSE7, 128, 0, 0, &o0, &o1, &o2);
    if (rc == RC_OOB) pass++;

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
