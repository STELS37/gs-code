#include <stdint.h>

extern int64_t gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 3:
 *  1. integration/native-compiler/greenchat.mjs (ascii_lower full int64 + 8-byte LE wire ABI)
 *  2. integration/native-compiler/verify.mjs (syscall counts, zero-child, EINTR/ENOMEM fault contract)
 *  3. Canonical answer contract: helper()=21, answer()=helper()+helper() == 42
 *
 * Exit codes:
 *   0  = PASS
 *   2  = usage / parse error
 *   3  = wire input length mismatch
 *   51 = compiler syscall/isolation contract violated
 *   52 = fault-injection contract violated
 *   53 = answer contract violated
 *   30 = selftest failure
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

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    uint64_t i = 0;
    if (s[0] == '-') {
        neg = 1;
        i = 1;
    } else if (s[0] == '+') {
        i = 1;
    }
    if (!s[i]) return 0;
    uint64_t acc = 0;
    uint64_t limit = neg ? ((uint64_t)1 << 63) : (((uint64_t)1 << 63) - 1u);
    for (; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (acc > (limit - d) / 10u) return 0;
        acc = acc * 10u + d;
    }
    if (neg) {
        if (acc == ((uint64_t)1 << 63)) {
            *out = (int64_t)acc;
        } else {
            *out = -(int64_t)acc;
        }
    } else {
        *out = (int64_t)acc;
    }
    return 1;
}

static void write_i64(int64_t fd, int64_t v) {
    char tmp[32];
    char out[32];
    uint64_t k = 0, o = 0;
    uint64_t u;
    if (v < 0) {
        out[o++] = '-';
        u = (uint64_t)(-(v + 1)) + 1u;
    } else {
        u = (uint64_t)v;
    }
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

static int64_t ascii_lower(int64_t x) {
    return (x >= 65 && x <= 90) ? (x + 32) : x;
}

static int64_t load_i64_le(const uint8_t *p) {
    uint64_t u = ((uint64_t)p[0]) |
                 ((uint64_t)p[1] << 8) |
                 ((uint64_t)p[2] << 16) |
                 ((uint64_t)p[3] << 24) |
                 ((uint64_t)p[4] << 32) |
                 ((uint64_t)p[5] << 40) |
                 ((uint64_t)p[6] << 48) |
                 ((uint64_t)p[7] << 56);
    return (int64_t)u;
}

static void store_i64_le(uint8_t *p, int64_t v) {
    uint64_t u = (uint64_t)v;
    for (int i = 0; i < 8; i++) p[i] = (uint8_t)((u >> (8 * i)) & 0xffu);
}

static int eval_compiler_contract(int64_t execve_n, int64_t openat_n, int64_t mmap_n,
                                  int64_t munmap_n, int64_t clones_n,
                                  int64_t exit_code, int64_t empty_root) {
    if (execve_n != 1 || openat_n != 1 || mmap_n != 2 || munmap_n != 1) return 51;
    if (clones_n != 0) return 51;
    if (exit_code != 0) return 51;
    if (empty_root != 1) return 51;
    return 0;
}

static int eval_fault_contract(int64_t eintr_same_image, int64_t enomem_rc) {
    if (eintr_same_image != 1) return 52;
    if (enomem_rc != 4) return 52;
    return 0;
}

static int eval_answer_contract(int64_t value) {
    return (value == 42) ? 0 : 53;
}

static int run_selftest(void) {
    int passed = 0;
    const int64_t min_i64 = (int64_t)((uint64_t)1 << 63);
    const int64_t max_i64 = (int64_t)(((uint64_t)1 << 63) - 1u);

    /* Exact 261-point sample set from integration/native-compiler/greenchat.mjs */
    if (ascii_lower(min_i64) == min_i64) passed++; else return 30;
    if (ascii_lower(-1) == -1) passed++; else return 30;
    for (int64_t i = 0; i < 256; i++) {
        int64_t exp = (i >= 65 && i <= 90) ? (i + 32) : i;
        if (ascii_lower(i) == exp) passed++; else return 30;
    }
    if (ascii_lower(65279) == 65279) passed++; else return 30;
    if (ascii_lower(1114111) == 1114111) passed++; else return 30;
    if (ascii_lower(max_i64) == max_i64) passed++; else return 30;

    /* Compiler syscall & isolation contract */
    if (eval_compiler_contract(1, 1, 2, 1, 0, 0, 1) == 0) passed++; else return 30;
    if (eval_compiler_contract(2, 1, 2, 1, 0, 0, 1) == 51) passed++; else return 30;
    if (eval_compiler_contract(1, 1, 2, 1, 1, 0, 1) == 51) passed++; else return 30;
    if (eval_compiler_contract(1, 1, 2, 1, 0, 0, 0) == 51) passed++; else return 30;

    /* Fault-injection contract */
    if (eval_fault_contract(1, 4) == 0) passed++; else return 30;
    if (eval_fault_contract(0, 4) == 52) passed++; else return 30;
    if (eval_fault_contract(1, 1) == 52) passed++; else return 30;

    /* Answer contract */
    if (eval_answer_contract(42) == 0) passed++; else return 30;
    if (eval_answer_contract(41) == 53) passed++; else return 30;

    write_cstr(1, "{\"ok\":true,\"passed\":");
    write_i64(1, passed);
    write_cstr(1, ",\"failed\":0}\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && cstr_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 3 && cstr_eq(argv[1], "--ascii-lower")) {
        int64_t x = 0;
        if (!parse_i64(argv[2], &x)) return 2;
        write_i64(1, ascii_lower(x));
        write_cstr(1, "\n");
        return 0;
    }
    if (argc == 2 && cstr_eq(argv[1], "--ascii-lower-wire")) {
        uint8_t buf[8];
        uint64_t got = 0;
        while (got < 8u) {
            int64_t n = gs_sys_read(0, buf + got, 8u - got);
            if (n == -4) continue;
            if (n <= 0) return 3;
            got += (uint64_t)n;
        }
        uint8_t extra = 0;
        if (gs_sys_read(0, &extra, 1u) > 0) return 3;
        int64_t out = ascii_lower(load_i64_le(buf));
        store_i64_le(buf, out);
        (void)gs_sys_write_all(1, buf, 8u);
        return 0;
    }
    if (argc == 9 && cstr_eq(argv[1], "--verify-compiler-contract")) {
        int64_t a, b, c, d, e, f, g;
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b) ||
            !parse_i64(argv[4], &c) || !parse_i64(argv[5], &d) ||
            !parse_i64(argv[6], &e) || !parse_i64(argv[7], &f) ||
            !parse_i64(argv[8], &g)) return 2;
        int rc = eval_compiler_contract(a, b, c, d, e, f, g);
        if (rc != 0) return rc;
        write_cstr(1, "{\"ok\":true}\n");
        return 0;
    }
    if (argc == 4 && cstr_eq(argv[1], "--verify-fault")) {
        int64_t a, b;
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b)) return 2;
        int rc = eval_fault_contract(a, b);
        if (rc != 0) return rc;
        write_cstr(1, "{\"ok\":true}\n");
        return 0;
    }
    if (argc == 3 && cstr_eq(argv[1], "--answer-contract")) {
        int64_t v = 0;
        if (!parse_i64(argv[2], &v)) return 2;
        int rc = eval_answer_contract(v);
        if (rc != 0) return rc;
        write_cstr(1, "{\"ok\":true,\"result\":42}\n");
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
