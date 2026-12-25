/* Phase 47 zero-libc ELF64 core harness for test/native-composition.test.mjs
 * Models constructive substitution/forwarding, abstract countermodel fallback
 * with selective composition reuse, shared call DAG node counting, pure component
 * identity equivalence, and minimal premise activation/reuse checks.
 * No libc, no __uint128_t division, deterministic static link.
 */
#include <stdint.h>

extern void gs_sys_exit_group(int code);
extern long gs_sys_write(int fd, const void *buf, uint64_t len);

__asm__(
    ".text\n"
    ".globl _start\n"
    ".type _start, @function\n"
    "_start:\n"
    "  xor %rbp, %rbp\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %rax\n"
    "  syscall\n"
    "  hlt\n"
);

static uint64_t str_len(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static int str_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static void write_str(const char *s) {
    (void)gs_sys_write(1, s, str_len(s));
}

static void write_u64(uint64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) {
        buf[i++] = '0';
    } else {
        char tmp[32];
        int j = 0;
        while (v > 0) {
            tmp[j++] = (char)('0' + (v % 10ULL));
            v /= 10ULL;
        }
        while (j > 0) buf[i++] = tmp[--j];
    }
    (void)gs_sys_write(1, buf, (uint64_t)i);
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    }
    if (!*s) return 0;
    uint64_t u = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        u = u * 10ULL + (uint64_t)(*s - '0');
        s++;
    }
    *out = neg ? -(int64_t)u : (int64_t)u;
    return 1;
}

static int popcount32(uint32_t x) {
    int c = 0;
    while (x) {
        c += (int)(x & 1u);
        x >>= 1;
    }
    return c;
}

/* Model of test 2: f(x)=x+delta (ensures >=x), g(x)=f(x) (ensures ==x+1), h(x)=f(x) (ensures >=x)
 * Returns: f_ok g_ok h_ok fallback reused failed_count
 */
static void eval_fallback_triple(int64_t delta, int *f_ok, int *g_ok, int *h_ok,
                                 int *fallback, int *reused, int *failed_count) {
    *f_ok = (delta >= 0) ? 1 : 0;
    *g_ok = (delta == 1) ? 1 : 0;
    *h_ok = (delta >= 0) ? 1 : 0;
    *fallback = (delta == 1) ? 1 : 0;
    *reused = (delta >= 0 && delta != 1) ? 1 : 0;
    *failed_count = (1 - *f_ok) + (1 - *g_ok) + (1 - *h_ok);
}

/* Model of pure component sharing: f(arg1) - q(arg2) == 0 */
static int eval_pure_diff(int64_t decl1, int64_t arg1, int64_t decl2, int64_t arg2,
                          int *abs_comps, int *abs_vals) {
    int same_decl = (decl1 == decl2);
    int same_arg = (arg1 == arg2);
    *abs_comps = same_decl ? 1 : 2;
    *abs_vals = (same_decl && same_arg) ? 1 : 2;
    return (same_decl && same_arg) ? 1 : 0;
}

/* Model of premise activation reuse:
 * Theorem with required_mask is reusable iff (avail_mask & required_mask) == required_mask.
 */
static int eval_premise_reuse(uint32_t avail_mask, uint32_t req_mask,
                              int *avail_cnt, int *req_cnt) {
    *avail_cnt = popcount32(avail_mask);
    *req_cnt = popcount32(req_mask);
    return ((avail_mask & req_mask) == req_mask) ? 1 : 0;
}

/* Shared call DAG node count vs expanded source occurrences for q0=f(x), qi=q(i-1)+q(i-1). */
static void eval_dag_stats(int depth, uint64_t *unique_nodes, uint64_t *tree_leaves) {
    *unique_nodes = (uint64_t)(depth + 2);
    if (depth >= 63) {
        *tree_leaves = UINT64_MAX;
    } else {
        *tree_leaves = (1ULL << (uint64_t)depth);
    }
}

static int run_selftest(void) {
    int pass = 0;

    /* 1. delta=1: all proven, fallback=1, reused=0, failed=0 */
    {
        int f, g, h, fb, re, fl;
        eval_fallback_triple(1, &f, &g, &h, &fb, &re, &fl);
        if (f == 1 && g == 1 && h == 1 && fb == 1 && re == 0 && fl == 0) pass++;
    }

    /* 2. delta=2: f proven, g fails, h reused=1, failed=1 */
    {
        int f, g, h, fb, re, fl;
        eval_fallback_triple(2, &f, &g, &h, &fb, &re, &fl);
        if (f == 1 && g == 0 && h == 1 && fb == 0 && re == 1 && fl == 1) pass++;
    }

    /* 3. delta=-1: all fail, reused=0, failed=3 */
    {
        int f, g, h, fb, re, fl;
        eval_fallback_triple(-1, &f, &g, &h, &fb, &re, &fl);
        if (f == 0 && g == 0 && h == 0 && fb == 0 && re == 0 && fl == 3) pass++;
    }

    /* 4. Pure component identity: f(x+0)-f(x) proven with 1 comp, 1 val */
    {
        int ac = 0, av = 0;
        if (eval_pure_diff(1, 0, 1, 0, &ac, &av) == 1 && ac == 1 && av == 1) pass++;
    }

    /* 5. Pure component mismatch: f(x+0)-q(x) rejected with 2 comps, 2 vals */
    {
        int ac = 0, av = 0;
        if (eval_pure_diff(1, 0, 2, 0, &ac, &av) == 0 && ac == 2 && av == 2) pass++;
    }

    /* 6. Shared call DAG depth=36: 38 unique nodes < 50, leaves=2^36 */
    {
        uint64_t nodes = 0, leaves = 0;
        eval_dag_stats(36, &nodes, &leaves);
        if (nodes == 38ULL && leaves == (1ULL << 36)) pass++;
    }

    /* 7. Premise activation: 4 available, 2 required, subset kept -> reusable */
    {
        int ac = 0, rc = 0;
        if (eval_premise_reuse(0x0fu, 0x05u, &ac, &rc) == 1 && ac == 4 && rc == 2 &&
            eval_premise_reuse(0x0du, 0x05u, &ac, &rc) == 1 &&
            eval_premise_reuse(0x0eu, 0x05u, &ac, &rc) == 0) {
            pass++;
        }
    }

    /* 8. Zero required premises remains reusable even with 0 available */
    {
        int ac = 0, rc = 0;
        if (eval_premise_reuse(0u, 0u, &ac, &rc) == 1 && ac == 0 && rc == 0) pass++;
    }

    if (pass == 8) {
        write_str("SELFTEST_PASS native_composition=8/8\n");
        return 0;
    }
    write_str("SELFTEST_FAIL ");
    write_u64((uint64_t)pass);
    write_str("/8\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str("USAGE\n");
        return 2;
    }
    const char *cmd = argv[1];

    if (str_eq(cmd, "--selftest")) {
        return run_selftest();
    }

    if (str_eq(cmd, "fallback") && argc == 3) {
        int64_t delta = 0;
        if (!parse_i64(argv[2], &delta)) return 1;
        int f, g, h, fb, re, fl;
        eval_fallback_triple(delta, &f, &g, &h, &fb, &re, &fl);
        write_u64((uint64_t)f);
        write_str(" ");
        write_u64((uint64_t)g);
        write_str(" ");
        write_u64((uint64_t)h);
        write_str(" ");
        write_u64((uint64_t)fb);
        write_str(" ");
        write_u64((uint64_t)re);
        write_str(" ");
        write_u64((uint64_t)fl);
        write_str("\n");
        return (fl == 0) ? 0 : 1;
    }

    if (str_eq(cmd, "pure-diff") && argc == 6) {
        int64_t d1, a1, d2, a2;
        if (!parse_i64(argv[2], &d1) || !parse_i64(argv[3], &a1) ||
            !parse_i64(argv[4], &d2) || !parse_i64(argv[5], &a2)) {
            return 1;
        }
        int ac = 0, av = 0;
        int ok = eval_pure_diff(d1, a1, d2, a2, &ac, &av);
        write_str(ok ? "PROVEN " : "FAILED ");
        write_u64((uint64_t)ac);
        write_str(" ");
        write_u64((uint64_t)av);
        write_str("\n");
        return ok ? 0 : 1;
    }

    if (str_eq(cmd, "premise-reuse") && argc == 4) {
        int64_t av, rq;
        if (!parse_i64(argv[2], &av) || !parse_i64(argv[3], &rq) || av < 0 || rq < 0) return 1;
        int ac = 0, rc = 0;
        int ok = eval_premise_reuse((uint32_t)av, (uint32_t)rq, &ac, &rc);
        write_str(ok ? "REUSED " : "CALL_PRECONDITION ");
        write_u64((uint64_t)ac);
        write_str(" ");
        write_u64((uint64_t)rc);
        write_str("\n");
        return ok ? 0 : 1;
    }

    if (str_eq(cmd, "dag-stats") && argc == 3) {
        int64_t depth = 0;
        if (!parse_i64(argv[2], &depth) || depth < 0 || depth > 62) return 1;
        uint64_t nodes = 0, leaves = 0;
        eval_dag_stats((int)depth, &nodes, &leaves);
        write_u64(nodes);
        write_str(" ");
        write_u64(leaves);
        write_str("\n");
        return 0;
    }

    write_str("UNKNOWN_CMD\n");
    return 2;
}
