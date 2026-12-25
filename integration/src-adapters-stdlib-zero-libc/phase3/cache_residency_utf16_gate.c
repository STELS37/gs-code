#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc ELF64 quantitative helper gate for:
 *   1. src/adapters/typescript-cache.mjs residency estimate:
 *        estimatedBytes = sourceUtf16Bytes
 *                       + syntaxNodes * 192
 *                       + lexicalDeclarations * 256
 *                       + compilerInputs * 4096
 *                       + dependencyBytes
 *   2. src/adapters/python_ast.py UTF-8 -> UTF-16 code unit length:
 *        matches len(text.encode("utf-16-le")) // 2
 *        with strict UTF-8 sequence validation (fail-closed exit 201).
 *
 * Modes:
 *   --selftest
 *   --residency <compilerInputs> <syntaxNodes> <sourceUtf16Bytes> <lexicalDeclarations> <dependencyBytes>
 *   --utf16-len <utf8-string>
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   201 = invalid UTF-8 sequence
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

static int parse_u64(const char *s, uint64_t *out) {
    uint64_t n = gs_cstr_len(s);
    if (n == 0) return 0;
    uint64_t v = 0;
    for (uint64_t i = 0; i < n; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (v > (UINT64_MAX - d) / 10u) return 0;
        v = v * 10u + d;
    }
    *out = v;
    return 1;
}

static uint64_t calc_residency(uint64_t inputs, uint64_t nodes, uint64_t utf16_bytes,
                               uint64_t decls, uint64_t dep_bytes) {
    return utf16_bytes + nodes * 192u + decls * 256u + inputs * 4096u + dep_bytes;
}

/* Strict UTF-8 decoder counting UTF-16 code units.
 * Returns 1 on valid UTF-8, 0 on invalid/truncated/overlong/surrogate bytes.
 */
static int utf8_to_utf16_len(const uint8_t *s, uint64_t n, uint64_t *out_units) {
    uint64_t i = 0, units = 0;
    while (i < n) {
        uint8_t b0 = s[i];
        if (b0 < 0x80u) {
            units += 1u;
            i += 1u;
        } else if ((b0 & 0xE0u) == 0xC0u) {
            if (i + 1u >= n) return 0;
            uint8_t b1 = s[i + 1u];
            if ((b1 & 0xC0u) != 0x80u) return 0;
            uint32_t cp = ((uint32_t)(b0 & 0x1Fu) << 6) | (uint32_t)(b1 & 0x3Fu);
            if (cp < 0x80u) return 0; /* overlong */
            units += 1u;
            i += 2u;
        } else if ((b0 & 0xF0u) == 0xE0u) {
            if (i + 2u >= n) return 0;
            uint8_t b1 = s[i + 1u], b2 = s[i + 2u];
            if ((b1 & 0xC0u) != 0x80u || (b2 & 0xC0u) != 0x80u) return 0;
            uint32_t cp = ((uint32_t)(b0 & 0x0Fu) << 12) |
                          ((uint32_t)(b1 & 0x3Fu) << 6) |
                          (uint32_t)(b2 & 0x3Fu);
            if (cp < 0x800u || (cp >= 0xD800u && cp <= 0xDFFFu)) return 0;
            units += 1u;
            i += 3u;
        } else if ((b0 & 0xF8u) == 0xF0u) {
            if (i + 3u >= n) return 0;
            uint8_t b1 = s[i + 1u], b2 = s[i + 2u], b3 = s[i + 3u];
            if ((b1 & 0xC0u) != 0x80u || (b2 & 0xC0u) != 0x80u || (b3 & 0xC0u) != 0x80u) return 0;
            uint32_t cp = ((uint32_t)(b0 & 0x07u) << 18) |
                          ((uint32_t)(b1 & 0x3Fu) << 12) |
                          ((uint32_t)(b2 & 0x3Fu) << 6) |
                          (uint32_t)(b3 & 0x3Fu);
            if (cp < 0x10000u || cp > 0x10FFFFu) return 0;
            units += 2u; /* UTF-16 surrogate pair */
            i += 4u;
        } else {
            return 0;
        }
    }
    *out_units = units;
    return 1;
}

static int run_selftest(void) {
    uint64_t pass = 0, fail = 0;
    uint64_t u = 0;

    /* 1. Zero residency */
    if (calc_residency(0, 0, 0, 0, 0) == 0) pass++; else fail++;
    /* 2. Exact residency formula */
    /* 2*4096 + 10*192 + 500 + 3*256 + 128 = 8192 + 1920 + 500 + 768 + 128 = 11508 */
    if (calc_residency(2, 10, 500, 3, 128) == 11508u) pass++; else fail++;
    /* 3. Empty UTF-8 */
    if (utf8_to_utf16_len((const uint8_t *)"", 0, &u) && u == 0) pass++; else fail++;
    /* 4. ASCII */
    if (utf8_to_utf16_len((const uint8_t *)"hello", 5, &u) && u == 5) pass++; else fail++;
    /* 5. 2-byte UTF-8: e-acute U+00E9 (C3 A9) -> 1 unit */
    { const uint8_t b[] = {0xC3, 0xA9}; if (utf8_to_utf16_len(b, 2, &u) && u == 1) pass++; else fail++; }
    /* 6. 3-byte UTF-8: Euro sign U+20AC (E2 82 AC) -> 1 unit */
    { const uint8_t b[] = {0xE2, 0x82, 0xAC}; if (utf8_to_utf16_len(b, 3, &u) && u == 1) pass++; else fail++; }
    /* 7. 4-byte UTF-8: U+1F600 (F0 9F 98 80) -> 2 UTF-16 units (surrogate pair) */
    { const uint8_t b[] = {0xF0, 0x9F, 0x98, 0x80}; if (utf8_to_utf16_len(b, 4, &u) && u == 2) pass++; else fail++; }
    /* 8. Mixed: "a" + e-acute + euro + emoji = 1 + 1 + 1 + 2 = 5 units */
    { const uint8_t b[] = {'a', 0xC3, 0xA9, 0xE2, 0x82, 0xAC, 0xF0, 0x9F, 0x98, 0x80};
      if (utf8_to_utf16_len(b, 10, &u) && u == 5) pass++; else fail++; }
    /* 9. Reject truncated 2-byte sequence */
    { const uint8_t b[] = {0xC3}; if (!utf8_to_utf16_len(b, 1, &u)) pass++; else fail++; }
    /* 10. Reject overlong ASCII encoding (C0 AF) */
    { const uint8_t b[] = {0xC0, 0xAF}; if (!utf8_to_utf16_len(b, 2, &u)) pass++; else fail++; }
    /* 11. Reject UTF-16 surrogate half in UTF-8 (ED A0 80) */
    { const uint8_t b[] = {0xED, 0xA0, 0x80}; if (!utf8_to_utf16_len(b, 3, &u)) pass++; else fail++; }
    /* 12. Reject invalid continuation byte */
    { const uint8_t b[] = {0xE2, 0x28, 0xA1}; if (!utf8_to_utf16_len(b, 3, &u)) pass++; else fail++; }

    write_cstr(1, "CACHE_RESIDENCY_UTF16_SELFTEST=");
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
    if (cstr_eq(cmd, "--residency") && argc == 7) {
        uint64_t a, b, c, d, e;
        if (!parse_u64(argv[2], &a) || !parse_u64(argv[3], &b) ||
            !parse_u64(argv[4], &c) || !parse_u64(argv[5], &d) ||
            !parse_u64(argv[6], &e)) return 2;
        write_u64(1, calc_residency(a, b, c, d, e));
        write_cstr(1, "\n");
        return 0;
    }
    if (cstr_eq(cmd, "--utf16-len") && argc == 3) {
        uint64_t units = 0;
        const uint8_t *raw = (const uint8_t *)argv[2];
        uint64_t n = gs_cstr_len(argv[2]);
        if (!utf8_to_utf16_len(raw, n, &units)) {
            write_cstr(2, "UTF8_INVALID=1\n");
            return 201;
        }
        write_u64(1, units);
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
