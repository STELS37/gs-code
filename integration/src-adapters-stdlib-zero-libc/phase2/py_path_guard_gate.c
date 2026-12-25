#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc ELF64 pure-logic gate for canonical relative .py
 * source path validation (src/adapters/python.mjs) and Python migration
 * metadata (src/adapters/python-migration.mjs).
 *
 * Modes:
 *   --selftest
 *   --check-py-path <path>
 *   --emit-meta
 *
 * Exit codes:
 *   0   = PASS / valid
 *   2   = usage error
 *   30  = selftest failure
 *   201 = non-canonical or unsafe .py path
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

/* Matches python.mjs sources() guard:
 *   - non-empty, not absolute, no backslash, no control chars
 *   - ends with ".py" (basename length > 3)
 *   - no empty segments ("//"), no trailing "/", no "." or ".." segments
 */
static int is_canonical_py_path(const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n < 4) return 0;
    if (s[0] == '/' || s[n - 1] == '/') return 0;
    if (s[n - 3] != '.' || s[n - 2] != 'p' || s[n - 1] != 'y') return 0;

    uint64_t seg_start = 0;
    for (uint64_t i = 0; i <= n; i++) {
        char c = (i < n) ? s[i] : '/';
        if (c == '\\' || (i < n && (unsigned char)c < 0x20u)) return 0;
        if (c == '/') {
            uint64_t seg_len = i - seg_start;
            if (seg_len == 0) return 0;
            if (seg_len == 1 && s[seg_start] == '.') return 0;
            if (seg_len == 2 && s[seg_start] == '.' && s[seg_start + 1] == '.') return 0;
            seg_start = i + 1;
        }
    }
    /* Reject bare ".py" with no stem */
    if (n - seg_start == 3) return 0;
    /* Check last segment is not literally ".py" */
    uint64_t last_slash = 0;
    int has_slash = 0;
    for (uint64_t i = 0; i < n; i++) {
        if (s[i] == '/') { last_slash = i; has_slash = 1; }
    }
    uint64_t base_start = has_slash ? (last_slash + 1) : 0;
    if (n - base_start == 3) return 0;
    return 1;
}

static int run_selftest(void) {
    uint64_t pass = 0, fail = 0;

    if (is_canonical_py_path("app.py")) pass++; else fail++;
    if (is_canonical_py_path("pkg/sub/module.py")) pass++; else fail++;
    if (is_canonical_py_path("a_b-c.test.py")) pass++; else fail++;
    if (!is_canonical_py_path("/abs/app.py")) pass++; else fail++;
    if (!is_canonical_py_path("../escape.py")) pass++; else fail++;
    if (!is_canonical_py_path("pkg/../app.py")) pass++; else fail++;
    if (!is_canonical_py_path("./app.py")) pass++; else fail++;
    if (!is_canonical_py_path("pkg/./app.py")) pass++; else fail++;
    if (!is_canonical_py_path("pkg//app.py")) pass++; else fail++;
    if (!is_canonical_py_path("pkg\\app.py")) pass++; else fail++;
    if (!is_canonical_py_path("app.js")) pass++; else fail++;
    if (!is_canonical_py_path(".py")) pass++; else fail++;

    write_cstr(1, "PY_PATH_GUARD_SELFTEST=");
    write_cstr(1, (fail == 0) ? "PASS:" : "FAIL:");
    write_u64(1, pass);
    write_cstr(1, " FAIL:");
    write_u64(1, fail);
    write_cstr(1, "\n");
    return (fail == 0) ? 0 : 30;
}

static void emit_meta(void) {
    write_cstr(1, "{\"translator\":\"python-closed-scalar-v2\",\"schema\":\"gs-code/migration-file-v1\",\"http_methods\":9,\"fastapi_shape_kwargs\":8}\n");
}

int64_t gs_main(int64_t argc, char **argv) {
    if (argc < 2) return 2;
    const char *cmd = argv[1];

    if (cstr_eq(cmd, "--selftest") && argc == 2) {
        return run_selftest();
    }
    if (cstr_eq(cmd, "--check-py-path") && argc == 3) {
        if (!is_canonical_py_path(argv[2])) {
            write_cstr(2, "PATH_INVALID=1\n");
            return 201;
        }
        write_cstr(1, "PATH_OK=1\n");
        return 0;
    }
    if (cstr_eq(cmd, "--emit-meta") && argc == 2) {
        emit_meta();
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
