#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc ELF64 gate for Python migration exact-type
 * normalization, constraint lattice conflict detection, and operator
 * allowlists from src/adapters/python_migration.py.
 *
 * Modes:
 *   --selftest
 *   --norm-type <type_name>
 *   --check-op <op_symbol>
 *
 * Exit codes:
 *   0   = PASS / valid
 *   2   = usage error
 *   30  = selftest failure
 *   201 = python-exact-type-required / unsupported operator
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

static const char *normalize_py_type(const char *name) {
    if (cstr_eq(name, "int")) return "int";
    if (cstr_eq(name, "bool")) return "bool";
    if (cstr_eq(name, "str") || cstr_eq(name, "text")) return "text";
    if (cstr_eq(name, "ints") || cstr_eq(name, "list[int]") || cstr_eq(name, "List[int]")) return "ints";
    return 0;
}

static const char *classify_py_op(const char *op) {
    if (cstr_eq(op, "+") || cstr_eq(op, "-") || cstr_eq(op, "*")) return "BIN";
    if (cstr_eq(op, "==") || cstr_eq(op, "!=") || cstr_eq(op, "<") ||
        cstr_eq(op, "<=") || cstr_eq(op, ">") || cstr_eq(op, ">=")) return "CMP";
    return 0;
}

/* Simple fixed-point variable constraint lattice mirroring constrain() */
typedef struct {
    int  has_type;
    int  conflict;
    const char *typ;
} var_slot;

static int constrain_slot(var_slot *s, const char *typ) {
    if (!typ) { s->conflict = 1; return 0; }
    if (!s->has_type) {
        s->has_type = 1;
        s->typ = typ;
        return 1;
    }
    if (!cstr_eq(s->typ, typ)) {
        s->conflict = 1;
        return 0;
    }
    return 0;
}

static int run_selftest(void) {
    uint64_t pass = 0, fail = 0;

    if (cstr_eq(normalize_py_type("int"), "int")) pass++; else fail++;
    if (cstr_eq(normalize_py_type("bool"), "bool")) pass++; else fail++;
    if (cstr_eq(normalize_py_type("str"), "text")) pass++; else fail++;
    if (cstr_eq(normalize_py_type("text"), "text")) pass++; else fail++;
    if (cstr_eq(normalize_py_type("list[int]"), "ints") &&
        cstr_eq(normalize_py_type("List[int]"), "ints") &&
        cstr_eq(normalize_py_type("ints"), "ints")) pass++; else fail++;
    if (normalize_py_type("float") == 0 && normalize_py_type("Any") == 0 &&
        normalize_py_type("dict[str,int]") == 0) pass++; else fail++;
    if (cstr_eq(classify_py_op("+"), "BIN") && cstr_eq(classify_py_op("-"), "BIN") &&
        cstr_eq(classify_py_op("*"), "BIN")) pass++; else fail++;
    if (cstr_eq(classify_py_op("=="), "CMP") && cstr_eq(classify_py_op("!="), "CMP") &&
        cstr_eq(classify_py_op("<="), "CMP") && cstr_eq(classify_py_op(">="), "CMP")) pass++; else fail++;
    if (classify_py_op("/") == 0 && classify_py_op("**") == 0 && classify_py_op("is") == 0) pass++; else fail++;
    {
        var_slot v = {0, 0, 0};
        if (constrain_slot(&v, "int") == 1 && !v.conflict && cstr_eq(v.typ, "int")) pass++; else fail++;
        if (constrain_slot(&v, "int") == 0 && !v.conflict) pass++; else fail++;
        if (constrain_slot(&v, "text") == 0 && v.conflict) pass++; else fail++;
    }

    write_cstr(1, "PY_MIGRATION_TYPE_SELFTEST=");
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
    if (cstr_eq(cmd, "--norm-type") && argc == 3) {
        const char *t = normalize_py_type(argv[2]);
        if (!t) {
            write_cstr(2, "python-exact-type-required\n");
            return 201;
        }
        write_cstr(1, t);
        write_cstr(1, "\n");
        return 0;
    }
    if (cstr_eq(cmd, "--check-op") && argc == 3) {
        const char *k = classify_py_op(argv[2]);
        if (!k) {
            write_cstr(2, "OP_UNSUPPORTED=1\n");
            return 201;
        }
        write_cstr(1, k);
        write_cstr(1, "\n");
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
