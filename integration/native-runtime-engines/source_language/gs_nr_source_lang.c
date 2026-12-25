#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t st_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int st_eq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)st_len(s)); }
static void put_e(const char *s) { sc3(SYS_write, 2, (long)s, (long)st_len(s)); }
static void put_buf(const char *s, size_t n) { sc3(SYS_write, 1, (long)s, (long)n); }

static void put_i64(int64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) { put_s("0"); return; }
    uint64_t u = v < 0 ? (uint64_t)(-v) : (uint64_t)v;
    if (v < 0) put_s("-");
    while (u > 0) { buf[i++] = (char)('0' + (u % 10)); u /= 10; }
    while (i > 0) sc3(SYS_write, 1, (long)&buf[--i], 1);
}

static int is_space(char c) { return c == ' ' || c == '\t' || c == '\n' || c == '\r'; }
static int is_alpha(char c) { return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_'; }
static int is_digit(char c) { return c >= '0' && c <= '9'; }
static int is_alnum(char c) { return is_alpha(c) || is_digit(c); }

static int lex_stream(const char *src) {
    const char *p = src;
    int first = 1;
    while (*p) {
        while (is_space(*p)) p++;
        if (!*p) break;
        if (!first) put_s("|");
        first = 0;
        if (is_alpha(*p)) {
            const char *s = p;
            while (is_alnum(*p)) p++;
            put_buf(s, (size_t)(p - s));
        } else if (is_digit(*p)) {
            const char *s = p;
            while (is_digit(*p)) p++;
            put_buf(s, (size_t)(p - s));
        } else if ((p[0] == '-' && p[1] == '>') ||
                   (p[0] == '=' && p[1] == '=') ||
                   (p[0] == '!' && p[1] == '=') ||
                   (p[0] == '<' && p[1] == '=') ||
                   (p[0] == '>' && p[1] == '=') ||
                   (p[0] == '&' && p[1] == '&') ||
                   (p[0] == '|' && p[1] == '|')) {
            put_buf(p, 2);
            p += 2;
        } else if (*p == '(' || *p == ')' || *p == ',' || *p == ':' || *p == ';' ||
                   *p == '=' || *p == '+' || *p == '-' || *p == '*' || *p == '/' ||
                   *p == '<' || *p == '>' || *p == '!' || *p == '?' || *p == '.') {
            put_buf(p, 1);
            p++;
        } else {
            put_e("ERR_LEX_CHAR\n");
            return 3;
        }
    }
    put_s("\n");
    return 0;
}

/* Simple recursive-descent evaluator for integer expressions (+, -, *, parens, unary -) */
static const char *ep;
static int e_err;

static void skip_ws(void) { while (is_space(*ep)) ep++; }
static int64_t parse_expr(void);

static int64_t parse_primary(void) {
    skip_ws();
    if (*ep == '-') { ep++; return -parse_primary(); }
    if (*ep == '+') { ep++; return parse_primary(); }
    if (*ep == '(') {
        ep++;
        int64_t v = parse_expr();
        skip_ws();
        if (*ep != ')') { e_err = 1; return 0; }
        ep++;
        return v;
    }
    if (!is_digit(*ep)) { e_err = 1; return 0; }
    int64_t v = 0;
    while (is_digit(*ep)) { v = v * 10 + (*ep - '0'); ep++; }
    return v;
}

static int64_t parse_mul(void) {
    int64_t v = parse_primary();
    for (;;) {
        skip_ws();
        if (*ep == '*') { ep++; v *= parse_primary(); }
        else break;
    }
    return v;
}

static int64_t parse_expr(void) {
    int64_t v = parse_mul();
    for (;;) {
        skip_ws();
        if (*ep == '+') { ep++; v += parse_mul(); }
        else if (*ep == '-') { ep++; v -= parse_mul(); }
        else break;
    }
    return v;
}

static int run_selftest(void) {
    ep = "2 + 3 * (4 - 1)";
    e_err = 0;
    if (parse_expr() != 11 || e_err) { put_e("SELFTEST_FAIL\n"); return 1; }
    put_s("SRC_LANG_SELFTEST_OK=3\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 3 && st_eq(argv[1], "lex")) return lex_stream(argv[2]);
    if (argc == 3 && st_eq(argv[1], "eval")) {
        ep = argv[2];
        e_err = 0;
        int64_t v = parse_expr();
        skip_ws();
        if (e_err || *ep != '\0') { put_e("ERR_PARSE\n"); return 3; }
        put_i64(v); put_s("\n");
        return 0;
    }
    if (argc == 3 && st_eq(argv[1], "infix")) {
        const char *op = argv[2];
        if (st_eq(op, "||")) { put_s("op=or prec=1 chain=false\n"); return 0; }
        if (st_eq(op, "&&")) { put_s("op=and prec=2 chain=false\n"); return 0; }
        if (st_eq(op, "==")) { put_s("op=eq prec=3 chain=false\n"); return 0; }
        if (st_eq(op, "!=")) { put_s("op=ne prec=3 chain=false\n"); return 0; }
        if (st_eq(op, "<"))  { put_s("op=lt prec=4 chain=true\n"); return 0; }
        if (st_eq(op, "<=")) { put_s("op=lte prec=4 chain=true\n"); return 0; }
        if (st_eq(op, ">"))  { put_s("op=gt prec=4 chain=true\n"); return 0; }
        if (st_eq(op, ">=")) { put_s("op=gte prec=4 chain=true\n"); return 0; }
        if (st_eq(op, "+"))  { put_s("op=add prec=5 chain=false\n"); return 0; }
        if (st_eq(op, "-"))  { put_s("op=sub prec=5 chain=false\n"); return 0; }
        if (st_eq(op, "*"))  { put_s("op=mul prec=6 chain=false\n"); return 0; }
        put_e("ERR_UNKNOWN_OP\n"); return 3;
    }
    put_e("USAGE: --selftest | lex SRC | eval EXPR | infix OP\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
