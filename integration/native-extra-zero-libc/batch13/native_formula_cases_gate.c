/*
 * native_formula_cases_gate.c
 *
 * Standalone zero-libc ELF64 gate implementing the pure-logic formula case
 * generators and evaluators from:
 *   integration/native-formula-checker/cases.mjs
 *
 * Kernels:
 *   1. randomStream(seed=0x6174c29d) xorshift32 PRNG modulo n
 *   2. splitCase(depth, width): tautology choices ∧ (x0<=0 ∧ -x0+1<=0) UNSAT check
 *   3. unitCase(count): b0 ∧ (¬b0∨b1) ∧ ... ∧ ¬b_{count-1} unit-propagation UNSAT check
 *   4. orderingCase(): 4-branch arithmetic disjunction UNSAT check over integer range
 *      plus mutated-branch SAT counterexample rejection.
 *
 * Links only selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s (no libc).
 */

typedef long long i64;
typedef unsigned long long u64;
typedef unsigned int u32;
typedef unsigned long usize;

#define DEFAULT_SEED 0x6174c29dU

static inline i64 sys_write(i64 fd, const char *buf, usize len) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(1LL), "D"(fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static usize str_len(const char *s) {
    usize n = 0;
    while (s[n] != '\0') n++;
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

static void write_str(i64 fd, const char *s) {
    (void)sys_write(fd, s, str_len(s));
}

static void write_u64(i64 fd, u64 v) {
    char rev[24];
    int r = 0;
    if (v == 0) {
        rev[r++] = '0';
    } else {
        while (v > 0) {
            rev[r++] = (char)('0' + (v % 10ULL));
            v /= 10ULL;
        }
    }
    char buf[24];
    int i = 0;
    while (r > 0) buf[i++] = rev[--r];
    (void)sys_write(fd, buf, (usize)i);
}

static int parse_u32(const char *s, u32 *out) {
    if (!s || !*s) return 0;
    u64 acc = 0;
    for (usize i = 0; s[i] != '\0'; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        acc = acc * 10ULL + (u64)(c - '0');
        if (acc > 0xFFFFFFFFULL) return 0;
    }
    *out = (u32)acc;
    return 1;
}

/* Exact match to cases.mjs randomStream */
static u32 rng_next_mod(u32 *state, u32 n) {
    u32 s = *state;
    s ^= s << 13;
    s ^= s >> 17;
    s ^= s << 5;
    *state = s;
    return s % n;
}

/* Evaluate linear inequality a*x + c <= 0 */
static int eval_le1(i64 a, i64 x, i64 c) {
    return (a * x + c) <= 0;
}

/* Verify splitCase(depth, width=1): all 2^depth Bool assignments × x in [-5..5] are UNSAT */
static int check_split_case(u32 depth, u32 *evals_out) {
    if (depth > 10U) return 0;
    u32 masks = 1U << depth;
    u32 evals = 0;
    for (u32 m = 0; m < masks; m++) {
        int bool_ok = 1;
        for (u32 i = 0; i < depth; i++) {
            int b = (int)((m >> i) & 1U);
            bool_ok = bool_ok && (b || !b);
        }
        for (i64 x = -5; x <= 5; x++) {
            int sat = bool_ok && eval_le1(1, x, 0) && eval_le1(-1, x, 1);
            evals++;
            if (sat) return 0;
        }
    }
    *evals_out = evals;
    return 1;
}

/* Unit propagation proof of UNSAT for unitCase(count): b0 ∧ (¬b0∨b1) ∧ ... ∧ ¬b_{count-1} */
static int check_unit_chain(u32 count, u32 *steps_out) {
    if (count < 2U || count > 256U) return 0;
    int val[256];
    for (u32 i = 0; i < count; i++) val[i] = -1;
    val[0] = 1; /* unit b0 */
    u32 steps = 1;
    for (u32 i = 0; i + 1U < count; i++) {
        if (val[i] == 1) {
            if (val[i + 1U] == 0) return 0;
            val[i + 1U] = 1;
            steps++;
        }
    }
    /* Final clause ¬b_{count-1} contradicts val[count-1] == 1 */
    if (val[count - 1U] != 1) return 0;
    *steps_out = steps;
    return 1;
}

/* orderingCase() from cases.mjs */
static int eval_ordering_case(i64 x) {
    int b0 = eval_le1(1, x, 0) && eval_le1(-1, x, 1);
    int b1 = eval_le1(2, x, 1) && eval_le1(-1, x, 0);
    int b2 = eval_le1(3, x, 4) && eval_le1(-1, x, -1);
    int b3 = eval_le1(1, x, -7) && eval_le1(-1, x, 8);
    return b0 || b1 || b2 || b3;
}

/* Mutated orderingCase() where branch 3 becomes SAT at x=7 */
static int eval_ordering_mutated(i64 x) {
    int b0 = eval_le1(1, x, 0) && eval_le1(-1, x, 1);
    int b1 = eval_le1(2, x, 1) && eval_le1(-1, x, 0);
    int b2 = eval_le1(3, x, 4) && eval_le1(-1, x, -1);
    int b3 = eval_le1(1, x, -7) && eval_le1(-1, x, 7);
    return b0 || b1 || b2 || b3;
}

static int run_selftest(int json_mode) {
    u32 split_evals = 0;
    if (!check_split_case(6U, &split_evals)) return 3;

    u32 unit_steps = 0;
    if (!check_unit_chain(32U, &unit_steps)) return 3;

    u32 ord_evals = 0;
    for (i64 x = -100; x <= 100; x++) {
        ord_evals++;
        if (eval_ordering_case(x)) return 3;
    }

    /* Mutated case MUST be detected as SAT at x=7 */
    int found_sat = 0;
    for (i64 x = -10; x <= 10; x++) {
        if (eval_ordering_mutated(x)) {
            found_sat = 1;
            break;
        }
    }
    if (!found_sat) return 3;

    /* PRNG determinism check */
    u32 rng1 = DEFAULT_SEED, rng2 = DEFAULT_SEED;
    u32 rng_checks = 0;
    for (u32 i = 0; i < 64U; i++) {
        if (rng_next_mod(&rng1, 1000U) != rng_next_mod(&rng2, 1000U)) return 3;
        rng_checks++;
    }

    if (json_mode) {
        write_str(1, "{\"ok\":true,\"split_evals\":");
        write_u64(1, split_evals);
        write_str(1, ",\"unit_steps\":");
        write_u64(1, unit_steps);
        write_str(1, ",\"ordering_evals\":");
        write_u64(1, ord_evals);
        write_str(1, ",\"mutated_sat_caught\":true,\"rng_checks\":");
        write_u64(1, rng_checks);
        write_str(1, "}\n");
    } else {
        write_str(1, "PASS split_evals=");
        write_u64(1, split_evals);
        write_str(1, " unit_steps=");
        write_u64(1, unit_steps);
        write_str(1, " ordering_evals=");
        write_u64(1, ord_evals);
        write_str(1, " rng_checks=");
        write_u64(1, rng_checks);
        write_str(1, "\n");
    }
    return 0;
}

int c_main(int argc, char **argv) {
    if (argc == 1 || (argc == 2 && str_eq(argv[1], "--selftest"))) {
        return run_selftest(0);
    }
    if (argc == 2 && str_eq(argv[1], "--json")) {
        return run_selftest(1);
    }
    if (argc == 3 && str_eq(argv[1], "--split")) {
        u32 depth = 0, evals = 0;
        if (!parse_u32(argv[2], &depth) || depth > 10U) {
            write_str(2, "ERR_DOMAIN\n");
            return 2;
        }
        if (!check_split_case(depth, &evals)) {
            write_str(1, "SAT\n");
            return 3;
        }
        write_str(1, "UNSAT evals=");
        write_u64(1, evals);
        write_str(1, "\n");
        return 0;
    }
    if (argc == 3 && str_eq(argv[1], "--unit-chain")) {
        u32 count = 0, steps = 0;
        if (!parse_u32(argv[2], &count) || count < 2U || count > 256U) {
            write_str(2, "ERR_DOMAIN\n");
            return 2;
        }
        if (!check_unit_chain(count, &steps)) {
            write_str(1, "SAT\n");
            return 3;
        }
        write_str(1, "UNSAT steps=");
        write_u64(1, steps);
        write_str(1, "\n");
        return 0;
    }
    if (argc == 4 && str_eq(argv[1], "--rng")) {
        u32 seed = 0, mod_n = 0;
        if (!parse_u32(argv[2], &seed) || !parse_u32(argv[3], &mod_n) || mod_n == 0) {
            write_str(2, "ERR_DOMAIN\n");
            return 2;
        }
        u32 st = seed;
        for (u32 i = 0; i < 4U; i++) {
            if (i > 0) write_str(1, ",");
            write_u64(1, rng_next_mod(&st, mod_n));
        }
        write_str(1, "\n");
        return 0;
    }
    write_str(2, "ERR_USAGE\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call c_main\n"
        "mov %rax, %rdi\n"
        "mov $60, %rax\n"
        "syscall\n"
    );
}
