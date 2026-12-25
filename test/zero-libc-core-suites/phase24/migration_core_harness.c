#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN  4096

/* Command opcodes: 32 bytes each (cmd, a0, a1, a2) LE u64 */
#define CMD_REMAINING   1   /* a0=cap(i64), a1=exposure(i64) -> out0=(cap<=exp)?0:cap-exp */
#define CMD_SAME        2   /* a0=a(i64), a1=b(i64) -> identical to CMD_REMAINING */
#define CMD_CONDITION   3   /* a0=x(i64), a1=enabled(0|1) -> out0=enabled && (x!=-16 || x>0) */
#define CMD_NESTED      4   /* a0=x(i64), a1=y(i64), a2=active(0|1) -> out0=lo64, out1=hi64 */
#define CMD_TRUTHY      5   /* a0=a(i64) -> out0=(a==0) */
#define CMD_DIVISION    6   /* a0=a(i64), a1=b(i64) -> out0=a/b (RC_DIV_ZERO if b==0, RC_OVERFLOW if INT64_MIN/-1) */
#define CMD_CLASSIFY    7   /* a0=fn_id(1..17) -> out0=STATUS_CANDIDATE(1)|STATUS_RETAINED_HOST(2) */
#define CMD_SEMHASH     8   /* a0=fn_id(1..8) -> out0=fnv1a64(canonical_ir) */

/* Result codes */
#define RC_OK           0
#define RC_DIV_ZERO     1
#define RC_OVERFLOW     2
#define RC_BAD_BOOL     3
#define RC_BAD_ID       4
#define RC_BAD_OP       5

/* Migration status */
#define STATUS_CANDIDATE     1
#define STATUS_RETAINED_HOST 2

/* Function IDs matching test/migration.test.mjs */
/* Candidates (1..8) */
#define FN_REMAINING    1
#define FN_SAME         2
#define FN_CONDITION    3
#define FN_NESTED       4
#define FN_CALL         5
#define FN_TRUTHY       6
#define FN_DEFAULTED    7
#define FN_DIVISION     8
/* Retained-host (9..17) */
#define FN_FLOAT        9
#define FN_CAPTURE      10
#define FN_MUTATION     11
#define FN_WRONG        12
#define FN_COERCION     13
#define FN_MISSING      14
#define FN_ASYNC        15
#define FN_OVERLOADED   16
#define FN_CLOSURE      17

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

static uint64_t fnv1a_cstr(const char *s) {
    uint64_t h = 14695981039346656037ULL;
    for (uint64_t i = 0; s[i] != 0; i++) {
        h ^= (uint64_t)(uint8_t)s[i];
        h *= 1099511628211ULL;
    }
    return h;
}

static const char *canonical_ir(uint64_t fn_id) {
    switch (fn_id) {
        case FN_REMAINING:
        case FN_SAME:
            return "fn(p0:int,p1:int)=if(p0<=p1,0,p0-p1)";
        case FN_CONDITION:
            return "fn(p0:int,p1:bool)=p1&&(p0!=-16||p0>0)";
        case FN_NESTED:
            return "fn(p0:int,p1:int,p2:bool)=if(p2,if(p0>p1,p0*p1,p1+1000),-p0)";
        case FN_CALL:
        case FN_DEFAULTED:
            return "fn(p0:int)=p0";
        case FN_TRUTHY:
            return "fn(p0:int)=p0==0";
        case FN_DIVISION:
            return "fn(p0:int,p1:int)=p0/p1";
        default:
            return 0;
    }
}

static int exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (cmd == CMD_REMAINING || cmd == CMD_SAME) {
        __int128 cap = (__int128)(int64_t)a0;
        __int128 exp = (__int128)(int64_t)a1;
        __int128 res = (cap <= exp) ? 0 : (cap - exp);
        unsigned __int128 u = (unsigned __int128)res;
        *out0 = (uint64_t)u;
        *out1 = (uint64_t)(u >> 64);
        return RC_OK;
    }

    if (cmd == CMD_CONDITION) {
        if (a1 > 1ULL) return RC_BAD_BOOL;
        int64_t x = (int64_t)a0;
        uint64_t enabled = a1;
        *out0 = (enabled && (x != -16LL || x > 0LL)) ? 1ULL : 0ULL;
        return RC_OK;
    }

    if (cmd == CMD_NESTED) {
        if (a2 > 1ULL) return RC_BAD_BOOL;
        __int128 x = (__int128)(int64_t)a0;
        __int128 y = (__int128)(int64_t)a1;
        __int128 res;
        if (a2) {
            if (x > y) res = x * y;
            else res = y + 1000;
        } else {
            res = -x;
        }
        unsigned __int128 u = (unsigned __int128)res;
        *out0 = (uint64_t)u;
        *out1 = (uint64_t)(u >> 64);
        return RC_OK;
    }

    if (cmd == CMD_TRUTHY) {
        *out0 = ((int64_t)a0 == 0LL) ? 1ULL : 0ULL;
        return RC_OK;
    }

    if (cmd == CMD_DIVISION) {
        int64_t a = (int64_t)a0;
        int64_t b = (int64_t)a1;
        if (b == 0LL) return RC_DIV_ZERO;
        if (a == (-9223372036854775807LL - 1LL) && b == -1LL) return RC_OVERFLOW;
        int64_t q = a / b;
        *out0 = (uint64_t)q;
        return RC_OK;
    }

    if (cmd == CMD_CLASSIFY) {
        if (a0 >= FN_REMAINING && a0 <= FN_DIVISION) {
            *out0 = STATUS_CANDIDATE;
            return RC_OK;
        }
        if (a0 >= FN_FLOAT && a0 <= FN_CLOSURE) {
            *out0 = STATUS_RETAINED_HOST;
            return RC_OK;
        }
        return RC_BAD_ID;
    }

    if (cmd == CMD_SEMHASH) {
        const char *ir = canonical_ir(a0);
        if (!ir) return RC_BAD_ID;
        *out0 = fnv1a_cstr(ir);
        return RC_OK;
    }

    return RC_BAD_OP;
}

static int run_selftest(void) {
    uint64_t o0, o1, o2;
    if (exec_cmd(CMD_REMAINING, 100, 40, 0, &o0, &o1, &o2) != RC_OK || o0 != 60ULL) return 1;
    if (exec_cmd(CMD_REMAINING, 10, 40, 0, &o0, &o1, &o2) != RC_OK || o0 != 0ULL) return 2;
    if (exec_cmd(CMD_REMAINING, 9223372036854775807ULL, (uint64_t)(-9223372036854775807LL - 1LL), 0, &o0, &o1, &o2) != RC_OK) return 3;
    if (o0 != 0xffffffffffffffffULL || o1 != 0ULL) return 4;
    if (exec_cmd(CMD_CONDITION, (uint64_t)(-16LL), 1, 0, &o0, &o1, &o2) != RC_OK || o0 != 0ULL) return 5;
    if (exec_cmd(CMD_CONDITION, (uint64_t)(-17LL), 1, 0, &o0, &o1, &o2) != RC_OK || o0 != 1ULL) return 6;
    if (exec_cmd(CMD_CONDITION, 1, 2, 0, &o0, &o1, &o2) != RC_BAD_BOOL) return 7;
    if (exec_cmd(CMD_NESTED, 10, 5, 1, &o0, &o1, &o2) != RC_OK || o0 != 50ULL || o1 != 0ULL) return 8;
    if (exec_cmd(CMD_NESTED, 5, 10, 1, &o0, &o1, &o2) != RC_OK || o0 != 1010ULL || o1 != 0ULL) return 9;
    if (exec_cmd(CMD_NESTED, (uint64_t)(-7LL), 99, 0, &o0, &o1, &o2) != RC_OK || o0 != 7ULL || o1 != 0ULL) return 10;
    if (exec_cmd(CMD_TRUTHY, 0, 0, 0, &o0, &o1, &o2) != RC_OK || o0 != 1ULL) return 11;
    if (exec_cmd(CMD_TRUTHY, 1, 0, 0, &o0, &o1, &o2) != RC_OK || o0 != 0ULL) return 12;
    if (exec_cmd(CMD_DIVISION, 17, 5, 0, &o0, &o1, &o2) != RC_OK || (int64_t)o0 != 3LL) return 13;
    if (exec_cmd(CMD_DIVISION, 17, 0, 0, &o0, &o1, &o2) != RC_DIV_ZERO) return 14;
    if (exec_cmd(CMD_DIVISION, (uint64_t)(-9223372036854775807LL - 1LL), (uint64_t)(-1LL), 0, &o0, &o1, &o2) != RC_OVERFLOW) return 15;
    if (exec_cmd(CMD_CLASSIFY, FN_REMAINING, 0, 0, &o0, &o1, &o2) != RC_OK || o0 != STATUS_CANDIDATE) return 16;
    if (exec_cmd(CMD_CLASSIFY, FN_FLOAT, 0, 0, &o0, &o1, &o2) != RC_OK || o0 != STATUS_RETAINED_HOST) return 17;
    uint64_t h1 = 0, h2 = 0;
    if (exec_cmd(CMD_SEMHASH, FN_REMAINING, 0, 0, &h1, &o1, &o2) != RC_OK) return 18;
    if (exec_cmd(CMD_SEMHASH, FN_SAME, 0, 0, &h2, &o1, &o2) != RC_OK) return 19;
    if (h1 != h2) return 20;
    if (exec_cmd(99, 0, 0, 0, &o0, &o1, &o2) != RC_BAD_OP) return 21;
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
