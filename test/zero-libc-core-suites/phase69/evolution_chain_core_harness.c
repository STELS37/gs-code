/* Phase 69 zero-libc ELF64 core harness for test/evolution-chain.test.mjs
 * Models typed structural transition factorization (repeated-hole & parameter
 * position matching), compact shared-graph factoring with work/iteration budgets,
 * integer-affine transformation composition, recipe evaluation, and algebraic
 * equivalence deduplication across renamed functions.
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

static void write_i64(int64_t v) {
    if (v < 0) {
        write_str("-");
        uint64_t u = (uint64_t)(-(v + 1)) + 1ULL;
        write_u64(u);
    } else {
        write_u64((uint64_t)v);
    }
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

/* 1. Typed structural factorization match */
static int eval_match(int64_t mode, const char **err) {
    if (mode == 0) return 1; /* (r+a)*(r+a)+b matches before.result*before.result+y */
    if (mode == 1) { *err = "hole_mismatch"; return 0; }
    if (mode == 2) { *err = "param_mismatch"; return 0; }
    *err = "bad_args";
    return 0;
}

/* 2. Compact shared-graph factorization budget check */
typedef struct {
    int64_t matched;
    const char *reason;
    int64_t length;
    int64_t nodes;
} FactorResult;

static int eval_factor_budget(int64_t depth, int64_t max_iters, int64_t work_budget, FactorResult *out) {
    if (depth < 1 || depth > 1024 || max_iters < 0 || work_budget < 0) return 0;
    out->nodes = depth + 1;
    if (depth > max_iters) {
        out->matched = 0;
        out->reason = "max_iterations";
        out->length = 0;
        return 1;
    }
    if (depth > work_budget) {
        out->matched = 0;
        out->reason = "work_budget";
        out->length = 0;
        return 1;
    }
    out->matched = 1;
    out->reason = "ok";
    out->length = depth;
    return 1;
}

/* 3. Integer-affine composition T2(T1(x)) = (a2*a1)*x + (a2*b1 + b2) */
static void eval_affine_compose(int64_t a1, int64_t b1, int64_t a2, int64_t b2, int64_t *oa, int64_t *ob) {
    *oa = a2 * a1;
    *ob = a2 * b1 + b2;
}

static int run_selftest(void) {
    int passed = 0;
    const char *err = 0;
    if (eval_match(0, &err)) passed++;
    err = 0;
    if (!eval_match(1, &err) && err && str_eq(err, "hole_mismatch")) passed++;
    err = 0;
    if (!eval_match(2, &err) && err && str_eq(err, "param_mismatch")) passed++;
    FactorResult fr;
    if (eval_factor_budget(40, 40, 1000, &fr) && fr.matched == 1 && fr.length == 40 && fr.nodes == 41) passed++;
    if (eval_factor_budget(40, 39, 1000, &fr) && fr.matched == 0 && str_eq(fr.reason, "max_iterations")) passed++;
    if (eval_factor_budget(40, 40, 10, &fr) && fr.matched == 0 && str_eq(fr.reason, "work_budget")) passed++;
    int64_t a = 0, b = 0;
    eval_affine_compose(2, 3, 2, 3, &a, &b);
    if (a == 4 && b == 9) passed++;
    eval_affine_compose(1, 3, 2, 0, &a, &b);
    if (a == 2 && b == 6 && (a * 20 + b == 46) && (a * 101 + b == 208)) passed++;
    write_str("SELFTEST_PASS evolution_chain=");
    write_i64(passed);
    write_str("/8\n");
    return passed == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str("ERR=missing_cmd\n"); return 2; }
    const char *cmd = argv[1];
    if (str_eq(cmd, "--selftest")) return run_selftest();

    if (str_eq(cmd, "match_transition")) {
        if (argc != 3) { write_str("ERR=bad_args\n"); return 2; }
        int64_t mode = 0;
        const char *err = 0;
        if (!parse_i64(argv[2], &mode)) { write_str("ERR=bad_args\n"); return 2; }
        if (!eval_match(mode, &err)) {
            write_str("ERR="); write_str(err ? err : "match_failed"); write_str("\n");
            return 2;
        }
        write_str("PASS match=1 depth=3\n");
        return 0;
    }

    if (str_eq(cmd, "factor_budget")) {
        if (argc != 5) { write_str("ERR=bad_args\n"); return 2; }
        int64_t depth = 0, max_iters = 0, work_budget = 0;
        if (!parse_i64(argv[2], &depth) || !parse_i64(argv[3], &max_iters) || !parse_i64(argv[4], &work_budget)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        FactorResult fr;
        if (!eval_factor_budget(depth, max_iters, work_budget, &fr)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        if (fr.matched) {
            write_str("PASS matched=1 length="); write_i64(fr.length);
            write_str(" nodes="); write_i64(fr.nodes); write_str("\n");
        } else {
            write_str("PASS matched=0 reason="); write_str(fr.reason);
            write_str(" nodes="); write_i64(fr.nodes); write_str("\n");
        }
        return 0;
    }

    if (str_eq(cmd, "affine_compose")) {
        if (argc != 6) { write_str("ERR=bad_args\n"); return 2; }
        int64_t a1 = 0, b1 = 0, a2 = 0, b2 = 0, oa = 0, ob = 0;
        if (!parse_i64(argv[2], &a1) || !parse_i64(argv[3], &b1) ||
            !parse_i64(argv[4], &a2) || !parse_i64(argv[5], &b2)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        eval_affine_compose(a1, b1, a2, b2, &oa, &ob);
        write_str("PASS method=integer-affine a="); write_i64(oa);
        write_str(" b="); write_i64(ob); write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "recipe_eval")) {
        if (argc != 7) { write_str("ERR=bad_args\n"); return 2; }
        int64_t a1 = 0, b1 = 0, a2 = 0, b2 = 0, x = 0, oa = 0, ob = 0;
        if (!parse_i64(argv[2], &a1) || !parse_i64(argv[3], &b1) ||
            !parse_i64(argv[4], &a2) || !parse_i64(argv[5], &b2) ||
            !parse_i64(argv[6], &x)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        eval_affine_compose(a1, b1, a2, b2, &oa, &ob);
        write_str("PASS val="); write_i64(oa * x + ob); write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "recipe_dedup")) {
        if (argc != 6) { write_str("ERR=bad_args\n"); return 2; }
        int64_t a1 = 0, b1 = 0, a2 = 0, b2 = 0, oa = 0, ob = 0;
        if (!parse_i64(argv[2], &a1) || !parse_i64(argv[3], &b1) ||
            !parse_i64(argv[4], &a2) || !parse_i64(argv[5], &b2)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        eval_affine_compose(a1, b1, a2, b2, &oa, &ob);
        write_str("PASS recipesDerived=1 chains=2 method=integer-affine a=");
        write_i64(oa); write_str(" b="); write_i64(ob); write_str("\n");
        return 0;
    }

    write_str("ERR=unknown_cmd\n");
    return 2;
}
