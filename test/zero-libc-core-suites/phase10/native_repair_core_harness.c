#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN 1024

/* Command opcodes: 32 bytes each (op, a0, a1, a2) LE u64 */
#define CMD_PIECEWISE_ABS   1  /* a0=signed x -> out0=|x|, out1=(x<0?1:0) */
#define CMD_CHECK_OVERLAP   2  /* a0=mask_g1, a1=mask_g2, a2=conflict_flag -> RC_SOLUTION or RC_UNSAT */
#define CMD_LOCALIZE_INTER  3  /* a0=dep_mask_1, a1=dep_mask_2, a2=dep_mask_3 (0 means skip) -> out0=inter, out1=popcnt */
#define CMD_NEAREST_ADMISS  4  /* a0=target(s64), a1=(lo<<32)|hi (s32), a2=(hlo<<32)|hhi (s32) -> out0=best, out1=dist */
#define CMD_EXT_GCD         5  /* a0=a(s64), a1=b(s64) -> out0=gcd, out1=u(s64), out2=v(s64); RC_UNSAT if gcd!=1 */
#define CMD_INTERVAL_INTER  6  /* a0=(lo1<<32)|hi1(s32), a1=(lo2<<32)|hi2(s32), a2=budget -> out0=lo, out1=hi */

/* Result codes */
#define RC_SOLUTION         0
#define RC_UNSAT            1
#define RC_BUDGET_EXHAUSTED 2
#define RC_BAD_OP           3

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

static uint64_t popcnt64(uint64_t x) {
    uint64_t c = 0;
    while (x) {
        c += x & 1ULL;
        x >>= 1;
    }
    return c;
}

static int64_t abs64(int64_t x) {
    return (x < 0) ? -x : x;
}

/* Extended GCD (iterative, zero recursion) */
static int64_t ext_gcd(int64_t a, int64_t b, int64_t *u_out, int64_t *v_out) {
    int64_t sa = (a < 0) ? -1 : 1;
    int64_t sb = (b < 0) ? -1 : 1;
    int64_t old_r = a * sa, r = b * sb;
    int64_t old_s = 1, s = 0;
    int64_t old_t = 0, t = 1;
    while (r != 0) {
        int64_t q = old_r / r;
        int64_t tmp = old_r - q * r; old_r = r; r = tmp;
        tmp = old_s - q * s; old_s = s; s = tmp;
        tmp = old_t - q * t; old_t = t; t = tmp;
    }
    *u_out = old_s * sa;
    *v_out = old_t * sb;
    return old_r;
}

static int32_t unpack_hi_s32(uint64_t v) {
    return (int32_t)(uint32_t)((v >> 32) & 0xffffffffULL);
}

static int32_t unpack_lo_s32(uint64_t v) {
    return (int32_t)(uint32_t)(v & 0xffffffffULL);
}

/* Nearest admissible integer in [lo, hi] \ [hlo, hhi] to target */
static int nearest_admissible(int64_t target, int64_t lo, int64_t hi,
                              int64_t hlo, int64_t hhi,
                              int64_t *best_out, int64_t *dist_out) {
    if (lo > hi) return RC_UNSAT;
    /* Clamp target into [lo, hi] */
    int64_t cand = target;
    if (cand < lo) cand = lo;
    if (cand > hi) cand = hi;

    /* If hole is empty or does not contain cand, done */
    if (hlo > hhi || cand < hlo || cand > hhi) {
        *best_out = cand;
        *dist_out = abs64(cand - target);
        return RC_SOLUTION;
    }

    /* Hole contains cand: compare left side (hlo - 1) and right side (hhi + 1) */
    int has_l = (hlo - 1 >= lo);
    int has_r = (hhi + 1 <= hi);
    if (!has_l && !has_r) return RC_UNSAT;

    int64_t best = 0;
    if (has_l && !has_r) {
        best = hlo - 1;
    } else if (!has_l && has_r) {
        best = hhi + 1;
    } else {
        int64_t dl = abs64((hlo - 1) - target);
        int64_t dr = abs64((hhi + 1) - target);
        best = (dl <= dr) ? (hlo - 1) : (hhi + 1);
    }
    *best_out = best;
    *dist_out = abs64(best - target);
    return RC_SOLUTION;
}

static int exec_cmd(uint64_t op, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (op == CMD_PIECEWISE_ABS) {
        int64_t x = (int64_t)a0;
        *out0 = (uint64_t)abs64(x);
        *out1 = (x < 0) ? 1ULL : 0ULL;
        return RC_SOLUTION;
    }

    if (op == CMD_CHECK_OVERLAP) {
        /* Disjoint guarded observations succeed; overlapping conflicting goals fail closed */
        if ((a0 & a1) != 0ULL && a2 != 0ULL) {
            *out0 = a0 & a1;
            *out1 = 1;
            return RC_UNSAT;
        }
        *out0 = a0 & a1;
        *out1 = 0;
        return RC_SOLUTION;
    }

    if (op == CMD_LOCALIZE_INTER) {
        uint64_t inter = a0;
        if (a1 != 0ULL) inter &= a1;
        if (a2 != 0ULL) inter &= a2;
        uint64_t cnt = popcnt64(inter);
        *out0 = inter;
        *out1 = cnt;
        return (cnt > 0) ? RC_SOLUTION : RC_UNSAT;
    }

    if (op == CMD_NEAREST_ADMISS) {
        int64_t target = (int64_t)a0;
        int64_t lo = (int64_t)unpack_hi_s32(a1);
        int64_t hi = (int64_t)unpack_lo_s32(a1);
        int64_t hlo = (int64_t)unpack_hi_s32(a2);
        int64_t hhi = (int64_t)unpack_lo_s32(a2);
        int64_t best = 0, dist = 0;
        int rc = nearest_admissible(target, lo, hi, hlo, hhi, &best, &dist);
        *out0 = (uint64_t)best;
        *out1 = (uint64_t)dist;
        return rc;
    }

    if (op == CMD_EXT_GCD) {
        int64_t u = 0, v = 0;
        int64_t g = ext_gcd((int64_t)a0, (int64_t)a1, &u, &v);
        *out0 = (uint64_t)g;
        *out1 = (uint64_t)u;
        *out2 = (uint64_t)v;
        return (g == 1) ? RC_SOLUTION : RC_UNSAT;
    }

    if (op == CMD_INTERVAL_INTER) {
        if (a2 == 0ULL) return RC_BUDGET_EXHAUSTED;
        int64_t lo1 = (int64_t)unpack_hi_s32(a0);
        int64_t hi1 = (int64_t)unpack_lo_s32(a0);
        int64_t lo2 = (int64_t)unpack_hi_s32(a1);
        int64_t hi2 = (int64_t)unpack_lo_s32(a1);
        int64_t lo = (lo1 > lo2) ? lo1 : lo2;
        int64_t hi = (hi1 < hi2) ? hi1 : hi2;
        if (lo > hi) {
            *out0 = (uint64_t)lo;
            *out1 = (uint64_t)hi;
            return RC_UNSAT;
        }
        *out0 = (uint64_t)lo;
        *out1 = (uint64_t)hi;
        *out2 = (uint64_t)(hi - lo + 1);
        return RC_SOLUTION;
    }

    return RC_BAD_OP;
}

static uint64_t pack_s32(int32_t hi, int32_t lo) {
    return (((uint64_t)(uint32_t)hi) << 32) | ((uint64_t)(uint32_t)lo);
}

static int run_selftest(void) {
    uint64_t o0, o1, o2;
    int rc;
    int pass = 0;

    /* 1. Piecewise abs(-42) == 42 */
    rc = exec_cmd(CMD_PIECEWISE_ABS, (uint64_t)(int64_t)-42, 0, 0, &o0, &o1, &o2);
    if (rc == RC_SOLUTION && o0 == 42 && o1 == 1) pass++;

    /* 2. Conflicting overlap rejected */
    rc = exec_cmd(CMD_CHECK_OVERLAP, 0x3ULL, 0x6ULL, 1ULL, &o0, &o1, &o2);
    if (rc == RC_UNSAT && o0 == 0x2ULL) pass++;

    /* 3. Localization uses intersection, not union */
    rc = exec_cmd(CMD_LOCALIZE_INTER, 0x0bULL, 0x07ULL, 0x03ULL, &o0, &o1, &o2);
    if (rc == RC_SOLUTION && o0 == 0x03ULL && o1 == 2) pass++;

    /* 4. Hole subtraction picks nearest admissible integer */
    rc = exec_cmd(CMD_NEAREST_ADMISS, 10ULL, pack_s32(0, 20), pack_s32(8, 15), &o0, &o1, &o2);
    if (rc == RC_SOLUTION && o0 == 7 && o1 == 3) pass++;

    /* 5. Entire interval excluded by hole -> UNSAT */
    rc = exec_cmd(CMD_NEAREST_ADMISS, 5ULL, pack_s32(5, 10), pack_s32(0, 20), &o0, &o1, &o2);
    if (rc == RC_UNSAT) pass++;

    /* 6. Coprime extended GCD derives unit pivot */
    rc = exec_cmd(CMD_EXT_GCD, 17ULL, 5ULL, 0, &o0, &o1, &o2);
    if (rc == RC_SOLUTION && o0 == 1 && (17LL * (int64_t)o1 + 5LL * (int64_t)o2 == 1LL)) pass++;

    /* 7. Non-unit GCD rejected as UNSAT */
    rc = exec_cmd(CMD_EXT_GCD, 12ULL, 18ULL, 0, &o0, &o1, &o2);
    if (rc == RC_UNSAT && o0 == 6) pass++;

    /* 8. Budget 0 distinguished from UNSAT & SOLUTION */
    rc = exec_cmd(CMD_INTERVAL_INTER, pack_s32(1, 5), pack_s32(3, 8), 0ULL, &o0, &o1, &o2);
    if (rc == RC_BUDGET_EXHAUSTED) pass++;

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
