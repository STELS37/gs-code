#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc ELF64 pure-logic gate for HTTP method & shape rules
 * shared by src/adapters/typescript-http.mjs and src/adapters/python_http.py.
 *
 * Modes:
 *   --selftest
 *   --normalize-method <raw>
 *   --check-fastapi-method <attr>
 *   --check-kwarg <name>
 *
 * Exit codes:
 *   0   = PASS / valid
 *   2   = usage error
 *   30  = selftest failure
 *   201 = rejected (invalid method / non-lowercase / shape-altering kwarg)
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

static const char *const HTTP_METHODS[] = {
    "GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "TRACE", "CONNECT"
};
#define N_HTTP_METHODS ((uint64_t)(sizeof(HTTP_METHODS) / sizeof(HTTP_METHODS[0])))

static const char *const SHAPE_ALTERING_KWARGS[] = {
    "response_model",
    "response_class",
    "response_model_include",
    "response_model_exclude",
    "response_model_exclude_unset",
    "response_model_exclude_defaults",
    "response_model_exclude_none"
};
#define N_SHAPE_KWARGS ((uint64_t)(sizeof(SHAPE_ALTERING_KWARGS) / sizeof(SHAPE_ALTERING_KWARGS[0])))

static char to_upper_ascii(char c) {
    if (c >= 'a' && c <= 'z') return (char)(c - ('a' - 'A'));
    return c;
}

static int normalize_http_method(const char *raw, char *out, uint64_t cap) {
    uint64_t n = gs_cstr_len(raw);
    if (n == 0 || n >= cap) return 0;
    for (uint64_t i = 0; i < n; i++) out[i] = to_upper_ascii(raw[i]);
    out[n] = '\0';
    for (uint64_t i = 0; i < N_HTTP_METHODS; i++) {
        if (cstr_eq(out, HTTP_METHODS[i])) return 1;
    }
    return 0;
}

static int check_fastapi_method(const char *attr, char *out, uint64_t cap) {
    uint64_t n = gs_cstr_len(attr);
    if (n == 0 || n >= cap) return 0;
    /* python_http.py requires exact lowercase attr matching an allowed method */
    for (uint64_t i = 0; i < n; i++) {
        if (attr[i] < 'a' || attr[i] > 'z') return 0;
    }
    return normalize_http_method(attr, out, cap);
}

static int is_kwarg_shape_safe(const char *kw) {
    /* Empty string represents **kwargs (kw.arg is None in Python AST) */
    if (gs_cstr_len(kw) == 0) return 0;
    for (uint64_t i = 0; i < N_SHAPE_KWARGS; i++) {
        if (cstr_eq(kw, SHAPE_ALTERING_KWARGS[i])) return 0;
    }
    return 1;
}

/* Primitive kind encoding matching both typescript-http.mjs and python_http.py:
 *   0=unknown, 1=boolean, 2=string, 3=number, 4=null
 */
static const char *primitive_name(int code) {
    switch (code) {
        case 1:  return "boolean";
        case 2:  return "string";
        case 3:  return "number";
        case 4:  return "null";
        default: return "unknown";
    }
}

static int run_selftest(void) {
    uint64_t pass = 0, fail = 0;
    char buf[16];

    /* 1. All 9 canonical uppercase methods accepted */
    {
        int ok = 1;
        for (uint64_t i = 0; i < N_HTTP_METHODS; i++) {
            if (!normalize_http_method(HTTP_METHODS[i], buf, sizeof(buf)) ||
                !cstr_eq(buf, HTTP_METHODS[i])) ok = 0;
        }
        if (ok) pass++; else fail++;
    }
    /* 2. Lowercase normalization */
    if (normalize_http_method("post", buf, sizeof(buf)) && cstr_eq(buf, "POST")) pass++; else fail++;
    /* 3. Mixed-case normalization */
    if (normalize_http_method("PaTcH", buf, sizeof(buf)) && cstr_eq(buf, "PATCH")) pass++; else fail++;
    /* 4. Unknown method rejected */
    if (!normalize_http_method("BREW", buf, sizeof(buf))) pass++; else fail++;
    /* 5. Empty method rejected */
    if (!normalize_http_method("", buf, sizeof(buf))) pass++; else fail++;
    /* 6. Method with whitespace rejected */
    if (!normalize_http_method("GET ", buf, sizeof(buf))) pass++; else fail++;
    /* 7. FastAPI lowercase decorator accepted */
    if (check_fastapi_method("get", buf, sizeof(buf)) && cstr_eq(buf, "GET")) pass++; else fail++;
    /* 8. FastAPI delete decorator accepted */
    if (check_fastapi_method("delete", buf, sizeof(buf)) && cstr_eq(buf, "DELETE")) pass++; else fail++;
    /* 9. FastAPI uppercase decorator rejected */
    if (!check_fastapi_method("GET", buf, sizeof(buf))) pass++; else fail++;
    /* 10. FastAPI mixed-case decorator rejected */
    if (!check_fastapi_method("Post", buf, sizeof(buf))) pass++; else fail++;
    /* 11. All 7 named shape-altering kwargs rejected */
    {
        int ok = 1;
        for (uint64_t i = 0; i < N_SHAPE_KWARGS; i++) {
            if (is_kwarg_shape_safe(SHAPE_ALTERING_KWARGS[i])) ok = 0;
        }
        if (ok) pass++; else fail++;
    }
    /* 12. **kwargs (empty kwarg name) rejected */
    if (!is_kwarg_shape_safe("")) pass++; else fail++;
    /* 13. Benign kwargs (path, tags, summary) accepted */
    if (is_kwarg_shape_safe("path") && is_kwarg_shape_safe("tags") && is_kwarg_shape_safe("summary"))
        pass++; else fail++;
    /* 14. Primitive name mapping */
    if (cstr_eq(primitive_name(1), "boolean") &&
        cstr_eq(primitive_name(2), "string") &&
        cstr_eq(primitive_name(3), "number") &&
        cstr_eq(primitive_name(4), "null") &&
        cstr_eq(primitive_name(99), "unknown")) pass++; else fail++;

    write_cstr(1, "HTTP_METHOD_SHAPE_SELFTEST=");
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
    char buf[16];

    if (cstr_eq(cmd, "--selftest") && argc == 2) {
        return run_selftest();
    }
    if (cstr_eq(cmd, "--normalize-method") && argc == 3) {
        if (!normalize_http_method(argv[2], buf, sizeof(buf))) {
            write_cstr(2, "METHOD_INVALID=1\n");
            return 201;
        }
        write_cstr(1, buf);
        write_cstr(1, "\n");
        return 0;
    }
    if (cstr_eq(cmd, "--check-fastapi-method") && argc == 3) {
        if (!check_fastapi_method(argv[2], buf, sizeof(buf))) {
            write_cstr(2, "FASTAPI_METHOD_INVALID=1\n");
            return 201;
        }
        write_cstr(1, buf);
        write_cstr(1, "\n");
        return 0;
    }
    if (cstr_eq(cmd, "--check-kwarg") && argc == 3) {
        if (!is_kwarg_shape_safe(argv[2])) {
            write_cstr(1, "COMPLETE=0\n");
            return 201;
        }
        write_cstr(1, "COMPLETE=1\n");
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
