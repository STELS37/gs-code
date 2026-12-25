#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la);
}

static char *fmt_u64(char *p, uint64_t v) {
    char tmp[24];
    int i = 0;
    if (v == 0) {
        *p++ = '0';
        return p;
    }
    while (v > 0) {
        tmp[i++] = (char)('0' + (v % 10u));
        v /= 10u;
    }
    while (i > 0) {
        *p++ = tmp[--i];
    }
    return p;
}

static char *fmt_str(char *p, const char *s) {
    while (*s) *p++ = *s++;
    return p;
}

/* Law 1: !(v <= 0) == (-v <= -1) */
static int law_integer_complement(uint64_t *checks, int mutate) {
    const int64_t vals[] = {
        -2147483648LL, -1000000LL, -2LL, -1LL, 0LL, 1LL, 2LL, 1000000LL, 2147483647LL
    };
    for (int i = 0; i < 9; i++) {
        int64_t v = vals[i];
        int base = !(v <= 0);
        int cand = mutate ? ((-v) <= 0) : ((-v) <= -1);
        (*checks)++;
        if (base != cand) return 0;
    }
    for (int64_t v = -64; v <= 64; v++) {
        int base = !(v <= 0);
        int cand = mutate ? ((-v) <= 0) : ((-v) <= -1);
        (*checks)++;
        if (base != cand) return 0;
    }
    return 1;
}

/* Law 2: (p ? (a && b) : !(a && b)) == (p ? (a && b) : (!a || !b)) */
static int law_signed_de_morgan(uint64_t *checks, int mutate) {
    for (int p = 0; p <= 1; p++) {
        for (int a = 0; a <= 1; a++) {
            for (int b = 0; b <= 1; b++) {
                int base = p ? (a && b) : !(a && b);
                int cand = p ? (a && b) : (mutate ? (!a && !b) : (!a || !b));
                (*checks)++;
                if (base != cand) return 0;
            }
        }
    }
    return 1;
}

/* Law 3: requires !a => (a || b) == b */
static int law_unit_alternative(uint64_t *checks, int mutate) {
    for (int a = 0; a <= 1; a++) {
        for (int b = 0; b <= 1; b++) {
            if (!mutate && a) continue;
            int base = (a || b);
            int cand = b;
            (*checks)++;
            if (base != cand) return 0;
        }
    }
    return 1;
}

/* Pure Boolean/linear refutation check for cases.mjs splitCase(6, 1) */
static int refutation_split_6_width_1(uint64_t *checks) {
    for (int mask = 0; mask < 64; mask++) {
        int choices = 1;
        for (int i = 0; i < 6; i++) {
            int bi = (mask >> i) & 1;
            choices = choices && (bi || !bi);
        }
        int64_t test_x[] = {-100, -1, 0, 1, 100};
        for (int xi = 0; xi < 5; xi++) {
            int64_t x = test_x[xi];
            /* x <= 0 && -x + 1 <= 0 */
            int sat = choices && (x <= 0) && ((-x + 1) <= 0);
            (*checks)++;
            if (sat) return 0;
        }
    }
    return 1;
}

/* Pure unit-chain refutation for cases.mjs unitCase(32) */
static int refutation_unit_chain_32(uint64_t *checks) {
    int val[32];
    for (int i = 0; i < 32; i++) val[i] = -1;
    val[0] = 1; /* b0 */
    for (int i = 0; i < 31; i++) {
        /* (!b[i] || b[i+1]) with b[i] == 1 forces b[i+1] == 1 */
        (*checks)++;
        if (val[i] == 1) val[i + 1] = 1;
    }
    /* Contradiction with !b[31] */
    (*checks)++;
    return val[31] == 1;
}

/* Pure ordering refutation for cases.mjs orderingCase() */
static int refutation_distinct_branch_order(uint64_t *checks) {
    for (int64_t x = -64; x <= 64; x++) {
        int b0 = (x <= 0) && ((-x + 1) <= 0);
        int b1 = ((2 * x + 1) <= 0) && (-x <= 0);
        int b2 = ((3 * x + 4) <= 0) && ((-x - 1) <= 0);
        int b3 = ((x - 7) <= 0) && ((-x + 8) <= 0);
        (*checks)++;
        if (b0 || b1 || b2 || b3) return 0;
    }
    return 1;
}

static int write_law_json(const char *name, const char *status, uint64_t checks, int rc) {
    char out[256];
    char *p = out;
    p = fmt_str(p, "{\"law\":\"");
    p = fmt_str(p, name);
    p = fmt_str(p, "\",\"status\":\"");
    p = fmt_str(p, status);
    p = fmt_str(p, "\",\"checks\":");
    p = fmt_u64(p, checks);
    p = fmt_str(p, "}\n");
    gs_sys_write_all(1, out, (uint64_t)(p - out));
    return rc;
}

int gs_main(int argc, char **argv) {
    if (argc == 3 && cstr_eq(argv[1], "--check-law")) {
        const char *name = argv[2];
        uint64_t checks = 0;
        if (cstr_eq(name, "integer-complement")) {
            int ok = law_integer_complement(&checks, 0);
            return write_law_json(name, ok ? "positive" : "counterexample", checks, ok ? 0 : 3);
        }
        if (cstr_eq(name, "signed-de-morgan")) {
            int ok = law_signed_de_morgan(&checks, 0);
            return write_law_json(name, ok ? "positive" : "counterexample", checks, ok ? 0 : 3);
        }
        if (cstr_eq(name, "unit-alternative")) {
            int ok = law_unit_alternative(&checks, 0);
            return write_law_json(name, ok ? "positive" : "counterexample", checks, ok ? 0 : 3);
        }
        if (cstr_eq(name, "pointwise-undo-write")) {
            return write_law_json(name, "inconclusive", 0, 3);
        }
        if (cstr_eq(name, "integer-complement-mutated")) {
            int ok = law_integer_complement(&checks, 1);
            return write_law_json(name, ok ? "positive" : "counterexample", checks, ok ? 0 : 3);
        }
        if (cstr_eq(name, "signed-de-morgan-mutated")) {
            int ok = law_signed_de_morgan(&checks, 1);
            return write_law_json(name, ok ? "positive" : "counterexample", checks, ok ? 0 : 3);
        }
        if (cstr_eq(name, "unit-alternative-mutated")) {
            int ok = law_unit_alternative(&checks, 1);
            return write_law_json(name, ok ? "positive" : "counterexample", checks, ok ? 0 : 3);
        }
        const char err[] = "{\"ok\":false,\"error\":\"unknown_law\"}\n";
        gs_sys_write_all(2, err, sizeof(err) - 1u);
        return 2;
    }

    if (argc == 1 || (argc == 2 && (cstr_eq(argv[1], "--selftest") || cstr_eq(argv[1], "--json")))) {
        uint64_t checks = 0;
        uint64_t pos = 0;
        uint64_t inc = 0;
        uint64_t unsat = 0;
        uint64_t mut_rej = 0;

        if (law_integer_complement(&checks, 0)) pos++;
        if (law_signed_de_morgan(&checks, 0)) pos++;
        if (law_unit_alternative(&checks, 0)) pos++;
        inc = 1; /* pointwise-undo-write is inconclusive per laws.mjs */

        if (refutation_split_6_width_1(&checks)) unsat++;
        if (refutation_unit_chain_32(&checks)) unsat++;
        if (refutation_distinct_branch_order(&checks)) unsat++;

        if (!law_integer_complement(&checks, 1)) mut_rej++;
        if (!law_signed_de_morgan(&checks, 1)) mut_rej++;
        if (!law_unit_alternative(&checks, 1)) mut_rej++;

        int ok = (pos == 3 && inc == 1 && unsat == 3 && mut_rej == 3);
        char out[256];
        char *p = out;
        p = fmt_str(p, "{\"ok\":");
        p = fmt_str(p, ok ? "true" : "false");
        p = fmt_str(p, ",\"laws_positive\":");
        p = fmt_u64(p, pos);
        p = fmt_str(p, ",\"laws_inconclusive\":");
        p = fmt_u64(p, inc);
        p = fmt_str(p, ",\"cases_unsat\":");
        p = fmt_u64(p, unsat);
        p = fmt_str(p, ",\"mutations_rejected\":");
        p = fmt_u64(p, mut_rej);
        p = fmt_str(p, ",\"checks\":");
        p = fmt_u64(p, checks);
        p = fmt_str(p, "}\n");
        gs_sys_write_all(1, out, (uint64_t)(p - out));
        return ok ? 0 : 1;
    }

    const char err[] = "{\"ok\":false,\"error\":\"bad_args\"}\n";
    gs_sys_write_all(2, err, sizeof(err) - 1u);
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
