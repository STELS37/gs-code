#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc ELF64 pure-logic gate for operator, escape, and
 * result-type tables from src/adapters/typescript-migration-proof.mjs.
 *
 * Modes:
 *   --selftest
 *   --map-op <token>
 *   --decode-escape <char>
 *   --emit-meta
 *
 * Exit codes:
 *   0   = PASS / valid
 *   2   = usage error
 *   30  = selftest failure
 *   201 = unknown operator token
 */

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

static void write_u64(int64_t fd, uint64_t u) {
    char tmp[32], out[32];
    uint64_t k = 0, o = 0;
    if (u == 0) {
        out[o++] = '0';
        (void)gs_sys_write_all(fd, out, o);
        return;
    }
    while (u > 0) {
        tmp[k++] = (char)('0' + (int)(u % 10u));
        u /= 10u;
    }
    while (k > 0) out[o++] = tmp[--k];
    (void)gs_sys_write_all(fd, out, o);
}

typedef struct {
    const char *tok;
    const char *ir;
} op_map;

static const op_map OPS[] = {
    { "+",   "add" },
    { "-",   "sub" },
    { "*",   "mul" },
    { "/",   "int_div" },
    { "%",   "int_rem" },
    { "<",   "lt" },
    { "<=",  "lte" },
    { ">",   "gt" },
    { ">=",  "gte" },
    { "===", "eq" },
    { "!==", "ne" },
    { "&&",  "and" },
    { "||",  "or" }
};
#define N_OPS ((uint64_t)(sizeof(OPS) / sizeof(OPS[0])))

static const char *lookup_op(const char *tok) {
    for (uint64_t i = 0; i < N_OPS; i++) {
        if (cstr_eq(tok, OPS[i].tok)) return OPS[i].ir;
    }
    return 0;
}

static uint8_t decode_escape(char ch) {
    switch (ch) {
        case 'n': return 10u;
        case 'r': return 13u;
        case 't': return 9u;
        case 'b': return 8u;
        case 'f': return 12u;
        case 'v': return 11u;
        case '0': return 0u;
        default:  return (uint8_t)ch;
    }
}

static const char *term_result_type(const char *op, const char *if_branch_type) {
    if (cstr_eq(op, "if")) return if_branch_type ? if_branch_type : "unknown";
    if (cstr_eq(op, "text_concat")) return "text";
    if (cstr_eq(op, "ints") || cstr_eq(op, "ints_concat")) return "ints";
    if (cstr_eq(op, "add") || cstr_eq(op, "sub") || cstr_eq(op, "mul") ||
        cstr_eq(op, "neg") || cstr_eq(op, "int_div") || cstr_eq(op, "int_rem")) {
        return "int";
    }
    return "bool";
}

static int run_selftest(void) {
    uint64_t pass = 0, fail = 0;

    if (N_OPS == 13) pass++; else fail++;
    if (cstr_eq(lookup_op("+"), "add")) pass++; else fail++;
    if (cstr_eq(lookup_op("/"), "int_div")) pass++; else fail++;
    if (cstr_eq(lookup_op("%"), "int_rem")) pass++; else fail++;
    if (cstr_eq(lookup_op("==="), "eq")) pass++; else fail++;
    if (cstr_eq(lookup_op("!=="), "ne")) pass++; else fail++;
    if (cstr_eq(lookup_op("&&"), "and") && cstr_eq(lookup_op("||"), "or")) pass++; else fail++;
    if (lookup_op("==") == 0 && lookup_op("??") == 0) pass++; else fail++;
    if (decode_escape('n') == 10u && decode_escape('r') == 13u && decode_escape('t') == 9u) pass++; else fail++;
    if (decode_escape('b') == 8u && decode_escape('f') == 12u && decode_escape('v') == 11u && decode_escape('0') == 0u) pass++; else fail++;
    if (decode_escape('x') == (uint8_t)'x') pass++; else fail++;
    if (cstr_eq(term_result_type("add", 0), "int") && cstr_eq(term_result_type("neg", 0), "int")) pass++; else fail++;
    if (cstr_eq(term_result_type("text_concat", 0), "text") && cstr_eq(term_result_type("ints_concat", 0), "ints")) pass++; else fail++;
    if (cstr_eq(term_result_type("if", "text"), "text") && cstr_eq(term_result_type("lt", 0), "bool")) pass++; else fail++;

    write_cstr(1, "MIGRATION_PROOF_OP_SELFTEST=");
    write_cstr(1, (fail == 0) ? "PASS:" : "FAIL:");
    write_u64(1, pass);
    write_cstr(1, " FAIL:");
    write_u64(1, fail);
    write_cstr(1, "\n");
    return (fail == 0) ? 0 : 30;
}

int64_t gs_main(int64_t argc, char **argv) {
    if (argc < 2) return 2;
    const char *cmd = argv[1];

    if (cstr_eq(cmd, "--selftest") && argc == 2) {
        return run_selftest();
    }
    if (cstr_eq(cmd, "--map-op") && argc == 3) {
        const char *ir = lookup_op(argv[2]);
        if (!ir) {
            write_cstr(2, "OP_INVALID=1\n");
            return 201;
        }
        write_cstr(1, ir);
        write_cstr(1, "\n");
        return 0;
    }
    if (cstr_eq(cmd, "--decode-escape") && argc == 3) {
        if (gs_cstr_len(argv[2]) != 1) return 2;
        write_u64(1, (uint64_t)decode_escape(argv[2][0]));
        write_cstr(1, "\n");
        return 0;
    }
    if (cstr_eq(cmd, "--emit-meta") && argc == 2) {
        write_cstr(1, "{\"version\":\"typescript-data-path-reference-v2\",\"operators\":13,\"escapes\":7}\n");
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
