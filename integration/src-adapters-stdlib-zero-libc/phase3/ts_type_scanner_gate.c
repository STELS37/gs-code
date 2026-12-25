#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc ELF64 TypeScript type-expression scanner gate.
 * Mirrors the zero-dependency scanner core in src/adapters/typescript-types.mjs:
 *   - identifier boundary check (A-Z, a-z, 0-9, '_', '$')
 *   - line and block comments (with unclosed block comment rejection)
 *   - single/double-quoted strings (with backslash escapes and unclosed check)
 *   - template literals with nested ${...} expressions
 *   - balanced delimiter groups: (), [], {}, <>
 *   - top-level union member counting (splits on depth-0 '|')
 *
 * Modes:
 *   --selftest
 *   --check-balanced <type-expr>
 *   --count-unions <type-expr>
 *
 * Exit codes:
 *   0   = PASS / balanced
 *   2   = usage error
 *   30  = selftest failure
 *   201 = unbalanced or malformed type expression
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

static int is_ident_char(char ch) {
    return (ch >= 'A' && ch <= 'Z') ||
           (ch >= 'a' && ch <= 'z') ||
           (ch >= '0' && ch <= '9') ||
           ch == '_' || ch == '$';
}

static int match_kw_at(const char *s, uint64_t n, uint64_t i, const char *kw) {
    uint64_t kl = gs_cstr_len(kw);
    if (i + kl > n) return 0;
    if (!gs_mem_eq(s + i, kw, kl)) return 0;
    if (i > 0 && is_ident_char(s[i - 1])) return 0;
    if (i + kl < n && is_ident_char(s[i + kl])) return 0;
    return 1;
}

static char closing_for(char open) {
    if (open == '(') return ')';
    if (open == '[') return ']';
    if (open == '{') return '}';
    return '>';
}

static int is_open_delim(char ch) {
    return ch == '(' || ch == '[' || ch == '{' || ch == '<';
}

static int is_close_delim(char ch) {
    return ch == ')' || ch == ']' || ch == '}' || ch == '>';
}

/* Scans src[0..n). Returns 1 if balanced/valid, 0 if malformed.
 * Sets *out_unions = number of top-level union members (1 + depth-0 '|' count),
 * and *out_has_extends = 1 if top-level 'extends' keyword appeared.
 */
static int scan_type_expr(const char *src, uint64_t n, uint64_t *out_unions, int *out_has_extends) {
    uint64_t i = 0;
    uint64_t pipes = 0;
    int has_extends = 0;
    uint64_t kw_hits = 0;
    char stack[128];
    int sp = 0;

    while (i < n) {
        char ch = src[i];
        /* Line comment */
        if (ch == '/' && i + 1 < n && src[i + 1] == '/') {
            i += 2;
            while (i < n && src[i] != '\n' && src[i] != '\r') i++;
            continue;
        }
        /* Block comment */
        if (ch == '/' && i + 1 < n && src[i + 1] == '*') {
            i += 2;
            int closed = 0;
            while (i + 1 < n) {
                if (src[i] == '*' && src[i + 1] == '/') { i += 2; closed = 1; break; }
                i++;
            }
            if (!closed) return 0;
            continue;
        }
        /* Quoted string literal */
        if (ch == '"' || ch == '\'') {
            char q = ch;
            i++;
            int closed = 0;
            while (i < n) {
                if (src[i] == '\\') { i += 2; continue; }
                if (src[i] == q) { i++; closed = 1; break; }
                i++;
            }
            if (!closed) return 0;
            continue;
        }
        /* Template literal with ${...} expressions */
        if (ch == '`') {
            i++;
            int closed = 0;
            while (i < n) {
                if (src[i] == '\\') { i += 2; continue; }
                if (src[i] == '$' && i + 1 < n && src[i + 1] == '{') {
                    int depth = 1;
                    i += 2;
                    while (i < n && depth > 0) {
                        if (src[i] == '\\') { i += 2; continue; }
                        if (src[i] == '"' || src[i] == '\'') {
                            char q = src[i++];
                            int qc = 0;
                            while (i < n) {
                                if (src[i] == '\\') { i += 2; continue; }
                                if (src[i] == q) { i++; qc = 1; break; }
                                i++;
                            }
                            if (!qc) return 0;
                            continue;
                        }
                        if (src[i] == '{') depth++;
                        else if (src[i] == '}') depth--;
                        i++;
                    }
                    if (depth != 0) return 0;
                    continue;
                }
                if (src[i] == '`') { i++; closed = 1; break; }
                i++;
            }
            if (!closed) return 0;
            continue;
        }
        /* Arrow token '=>' must not consume '>' as closing angle bracket */
        if (ch == '=' && i + 1 < n && src[i + 1] == '>') {
            i += 2;
            continue;
        }
        if (is_open_delim(ch)) {
            if (sp >= 128) return 0;
            stack[sp++] = closing_for(ch);
            i++;
            continue;
        }
        if (is_close_delim(ch)) {
            if (sp <= 0 || stack[sp - 1] != ch) return 0;
            sp--;
            i++;
            continue;
        }
        if (sp == 0) {
            if (ch == '|') pipes++;
            if (match_kw_at(src, n, i, "extends")) { has_extends = 1; kw_hits++; i += 7; continue; }
            if (match_kw_at(src, n, i, "in")) { kw_hits++; i += 2; continue; }
        }
        i++;
    }
    if (sp != 0) return 0;
    (void)kw_hits;
    if (out_unions) *out_unions = (n == 0) ? 0 : (pipes + 1);
    if (out_has_extends) *out_has_extends = has_extends;
    return 1;
}

static int run_selftest(void) {
    uint64_t pass = 0, fail = 0;
    uint64_t u = 0;
    int ext = 0;

    /* 1. Simple union */
    if (scan_type_expr("string | number | boolean", 25, &u, &ext) && u == 3 && !ext) pass++; else fail++;
    /* 2. Nested generic union ignored at top level */
    { const char *s = "Array<string | number>"; if (scan_type_expr(s, gs_cstr_len(s), &u, &ext) && u == 1) pass++; else fail++; }
    /* 3. Arrow function '=>' inside parens */
    { const char *s = "(x: string | null) => boolean | undefined"; if (scan_type_expr(s, gs_cstr_len(s), &u, &ext) && u == 2) pass++; else fail++; }
    /* 4. Pipe inside string literal ignored */
    { const char *s = "\"a|b\" | 'c|d'"; if (scan_type_expr(s, gs_cstr_len(s), &u, &ext) && u == 2) pass++; else fail++; }
    /* 5. Escaped quote inside string literal */
    { const char *s = "\"a\\\"|b\" | number"; if (scan_type_expr(s, gs_cstr_len(s), &u, &ext) && u == 2) pass++; else fail++; }
    /* 6. Template literal with nested ${...} */
    { const char *s = "`prefix_${string | number}` | null"; if (scan_type_expr(s, gs_cstr_len(s), &u, &ext) && u == 2) pass++; else fail++; }
    /* 7. Block comment containing pipe ignored */
    { const char *s = "string /* | hidden */ | number"; if (scan_type_expr(s, gs_cstr_len(s), &u, &ext) && u == 2) pass++; else fail++; }
    /* 8. Top-level extends keyword detected */
    { const char *s = "T extends string ? number : boolean"; if (scan_type_expr(s, gs_cstr_len(s), &u, &ext) && ext == 1 && u == 1) pass++; else fail++; }
    /* 9. 'myextends' does not match keyword boundary */
    { const char *s = "myextends | null"; if (scan_type_expr(s, gs_cstr_len(s), &u, &ext) && ext == 0 && u == 2) pass++; else fail++; }
    /* 10. Reject mismatched bracket */
    { const char *s = "Array<string)"; if (!scan_type_expr(s, gs_cstr_len(s), &u, &ext)) pass++; else fail++; }
    /* 11. Reject unclosed bracket */
    { const char *s = "{ a: string | number"; if (!scan_type_expr(s, gs_cstr_len(s), &u, &ext)) pass++; else fail++; }
    /* 12. Reject unclosed string literal */
    { const char *s = "\"unterminated"; if (!scan_type_expr(s, gs_cstr_len(s), &u, &ext)) pass++; else fail++; }
    /* 13. Reject unclosed block comment */
    { const char *s = "string /* open"; if (!scan_type_expr(s, gs_cstr_len(s), &u, &ext)) pass++; else fail++; }
    /* 14. Reject unclosed template expression brace */
    { const char *s = "`${a`"; if (!scan_type_expr(s, gs_cstr_len(s), &u, &ext)) pass++; else fail++; }

    write_cstr(1, "TS_TYPE_SCANNER_SELFTEST=");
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
    if (cstr_eq(cmd, "--check-balanced") && argc == 3) {
        uint64_t unions = 0;
        if (!scan_type_expr(argv[2], gs_cstr_len(argv[2]), &unions, 0)) {
            write_cstr(2, "BALANCED=0\n");
            return 201;
        }
        write_cstr(1, "BALANCED=1 unions=");
        write_u64(1, unions);
        write_cstr(1, "\n");
        return 0;
    }
    if (cstr_eq(cmd, "--count-unions") && argc == 3) {
        uint64_t unions = 0;
        if (!scan_type_expr(argv[2], gs_cstr_len(argv[2]), &unions, 0)) {
            write_cstr(2, "BALANCED=0\n");
            return 201;
        }
        write_u64(1, unions);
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
