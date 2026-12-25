#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc ELF64 pure-logic gate for flow port/edge invariants
 * shared by src/adapters/typescript-flow.mjs and src/adapters/python_flow.py.
 *
 * Modes:
 *   --selftest
 *   --check-port-kind <kind>
 *   --check-edge <from> <to>
 *   --emit-meta
 *
 * Exit codes:
 *   0   = PASS / valid
 *   2   = usage error
 *   30  = selftest failure
 *   201 = invalid port kind or suppressed edge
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

static int is_rebind_port_kind(const char *k) {
    return cstr_eq(k, "parameter") || cstr_eq(k, "return") || cstr_eq(k, "storage");
}

static int is_valid_edge(const char *src, const char *dst) {
    if (gs_cstr_len(src) == 0 || gs_cstr_len(dst) == 0) return 0;
    if (cstr_eq(src, dst)) return 0;
    return 1;
}

typedef struct {
    int32_t owner;
    int32_t kind;
    int32_t file;
    int32_t start;
    int32_t end;
} port_loc;

static int port_rebind_match(const port_loc *a, const port_loc *b) {
    return a->owner == b->owner && a->kind == b->kind &&
           a->file == b->file && a->start == b->start && a->end == b->end;
}

/* Python Scope.binding_scope resolution over a linear parent chain:
 *   sym_kind: 0=missing, 1=global, 2=local/param, 3=free/nonlocal
 *   scope_type[i]: 0=module, 1=function, 2=class
 *   has_local[i]: 1 if scope i has local/param binding for name
 * Returns resolved scope index, or -1 if unresolved.
 */
static int resolve_py_binding_scope(int depth, int cur_idx, int sym_kind,
                                    const int *scope_type, const int *has_local) {
    (void)depth;
    if (cur_idx == 0) return 0;
    if (sym_kind == 0) return -1;
    if (sym_kind == 1) return 0; /* module */
    if (sym_kind == 2) return cur_idx; /* self */
    if (sym_kind == 3) {
        for (int i = cur_idx - 1; i > 0; i--) {
            if (scope_type[i] != 2 && has_local[i]) return i;
        }
    }
    return -1;
}

static int run_selftest(void) {
    uint64_t pass = 0, fail = 0;

    if (is_rebind_port_kind("parameter")) pass++; else fail++;
    if (is_rebind_port_kind("return")) pass++; else fail++;
    if (is_rebind_port_kind("storage")) pass++; else fail++;
    if (!is_rebind_port_kind("call-result") && !is_rebind_port_kind("")) pass++; else fail++;
    if (is_valid_edge("flow:a", "flow:b")) pass++; else fail++;
    if (!is_valid_edge("flow:a", "flow:a")) pass++; else fail++;
    if (!is_valid_edge("", "flow:b") && !is_valid_edge("flow:a", "")) pass++; else fail++;
    {
        port_loc p1 = {10, 1, 2, 100, 120};
        port_loc p2 = {10, 1, 2, 100, 120};
        port_loc p3 = {10, 1, 2, 100, 121};
        if (port_rebind_match(&p1, &p2) && !port_rebind_match(&p1, &p3)) pass++; else fail++;
    }
    /* Python scope tests: [0]=module, [1]=outer_fn(has_local), [2]=class(has_local), [3]=inner_fn */
    {
        int st[] = {0, 1, 2, 1};
        int hl[] = {0, 1, 1, 0};
        if (resolve_py_binding_scope(4, 3, 1, st, hl) == 0) pass++; else fail++;   /* global -> module */
        if (resolve_py_binding_scope(4, 3, 2, st, hl) == 3) pass++; else fail++;   /* local -> self */
        if (resolve_py_binding_scope(4, 3, 3, st, hl) == 1) pass++; else fail++;   /* free skips class [2] -> outer_fn [1] */
        if (resolve_py_binding_scope(4, 3, 0, st, hl) == -1) pass++; else fail++;  /* missing -> -1 */
    }

    write_cstr(1, "FLOW_LAYOUT_SELFTEST=");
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
    if (cstr_eq(cmd, "--check-port-kind") && argc == 3) {
        if (!is_rebind_port_kind(argv[2])) {
            write_cstr(2, "PORT_KIND_INVALID=1\n");
            return 201;
        }
        write_cstr(1, "PORT_KIND_OK=1\n");
        return 0;
    }
    if (cstr_eq(cmd, "--check-edge") && argc == 4) {
        if (!is_valid_edge(argv[2], argv[3])) {
            write_cstr(1, "EDGE_SUPPRESSED=1\n");
            return 201;
        }
        write_cstr(1, "EDGE_KEEP=1\n");
        return 0;
    }
    if (cstr_eq(cmd, "--emit-meta") && argc == 2) {
        write_cstr(1, "{\"schema\":\"gs-code/flow-v1\",\"port_kinds\":3,\"certainty\":\"candidate\"}\n");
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
