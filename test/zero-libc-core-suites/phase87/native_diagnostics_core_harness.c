/* Phase 87 zero-libc ELF64 core harness for test/native-diagnostics.test.mjs
 * Models 1-based offsetToLocation (line, column, caret), Levenshtein edit
 * distance for typo suggestion ranking (e.g. amout->amount, vl->val),
 * canonical type-alias mapping (string/str->text, number/integer->int,
 * boolean->bool), and outline compression accounting.
 * No libc, deterministic static link.
 */
#include <stdint.h>

extern long gs_sys_write(int fd, const void *buf, uint64_t len);

__asm__(
    ".text\n"
    ".globl _start\n"
    ".type _start, @function\n"
    "_start:\n"
    "  xor %rbp, %rbp\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %rax\n"
    "  syscall\n"
    "  hlt\n"
);

static uint64_t str_len(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static int str_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static void write_str(const char *s) {
    (void)gs_sys_write(1, s, str_len(s));
}

static int parse_u64(const char *s, uint64_t *out) {
    uint64_t v = 0;
    if (!s || !*s) return 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (0xFFFFFFFFFFFFFFFFULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
        s++;
    }
    *out = v;
    return 1;
}

static void write_u64(uint64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) buf[i++] = '0';
    else while (v > 0) { buf[i++] = (char)('0' + (v % 10ULL)); v /= 10ULL; }
    char rev[32];
    for (int j = 0; j < i; j++) rev[j] = buf[i - 1 - j];
    (void)gs_sys_write(1, rev, (uint64_t)i);
}

static void offset_to_loc(const char *src, uint64_t off, uint64_t *line, uint64_t *col) {
    uint64_t l = 1, c = 1;
    for (uint64_t i = 0; i < off && src[i]; i++) {
        if (src[i] == '\n') { l++; c = 1; }
        else { c++; }
    }
    *line = l;
    *col = c;
}

static uint64_t levenshtein(const char *a, const char *b) {
    uint64_t la = str_len(a), lb = str_len(b);
    if (la > 64) la = 64;
    if (lb > 64) lb = 64;
    uint64_t prev[65], curr[65];
    for (uint64_t j = 0; j <= lb; j++) prev[j] = j;
    for (uint64_t i = 1; i <= la; i++) {
        curr[0] = i;
        for (uint64_t j = 1; j <= lb; j++) {
            uint64_t cost = (a[i - 1] == b[j - 1]) ? 0ULL : 1ULL;
            uint64_t del = prev[j] + 1ULL;
            uint64_t ins = curr[j - 1] + 1ULL;
            uint64_t sub = prev[j - 1] + cost;
            uint64_t m = (del < ins) ? del : ins;
            curr[j] = (sub < m) ? sub : m;
        }
        for (uint64_t j = 0; j <= lb; j++) prev[j] = curr[j];
    }
    return prev[lb];
}

static const char *resolve_alias(const char *t) {
    if (str_eq(t, "string") || str_eq(t, "str")) return "text";
    if (str_eq(t, "number") || str_eq(t, "integer")) return "int";
    if (str_eq(t, "boolean")) return "bool";
    if (str_eq(t, "text") || str_eq(t, "int") || str_eq(t, "bool")) return t;
    return 0;
}

static int run_selftest(void) {
    int ok = 0;
    uint64_t line = 0, col = 0;
    /* 1. Multi-line offset from test/native-diagnostics.test.mjs */
    const char *src = "fn a(x:int)->int=x+1;\nfn b(y:string)->int=y;\n";
    offset_to_loc(src, 29ULL, &line, &col);
    if (line == 2 && col == 8) ok++;
    /* 2. Offset 0 -> line 1, col 1 */
    offset_to_loc(src, 0ULL, &line, &col);
    if (line == 1 && col == 1) ok++;
    /* 3. Typo distance amout -> amount == 1 */
    if (levenshtein("amout", "amount") == 1ULL) ok++;
    /* 4. Typo distance vl -> val == 1 */
    if (levenshtein("vl", "val") == 1ULL) ok++;
    /* 5. Exact match distance == 0 */
    if (levenshtein("fee_bps", "fee_bps") == 0ULL) ok++;
    /* 6. Type alias normalization */
    if (resolve_alias("string") && str_eq(resolve_alias("string"), "text") &&
        resolve_alias("number") && str_eq(resolve_alias("number"), "int") &&
        resolve_alias("boolean") && str_eq(resolve_alias("boolean"), "bool")) ok++;
    /* 7. Unknown type returns NULL */
    if (resolve_alias("mystery") == 0) ok++;
    /* 8. Compression pct calculation */
    uint64_t src_b = 1000, out_b = 650;
    uint64_t pct = ((src_b - out_b) * 100ULL) / src_b;
    if (pct == 35ULL && pct > 20ULL) ok++;

    write_str("SELFTEST_PASS ");
    write_u64((uint64_t)ok);
    write_str("/8\n");
    return (ok == 8) ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 4 && str_eq(argv[1], "loc")) {
        uint64_t off = 0, l = 0, c = 0;
        if (!parse_u64(argv[3], &off)) { write_str("ERR\n"); return 2; }
        offset_to_loc(argv[2], off, &l, &c);
        write_str("line="); write_u64(l);
        write_str(" col="); write_u64(c);
        write_str(" caret_spaces="); write_u64(c - 1ULL);
        write_str("\n");
        return 0;
    }
    if (argc == 4 && str_eq(argv[1], "dist")) {
        uint64_t d = levenshtein(argv[2], argv[3]);
        write_str("dist="); write_u64(d);
        write_str("\n");
        return 0;
    }
    if (argc == 3 && str_eq(argv[1], "alias")) {
        const char *res = resolve_alias(argv[2]);
        if (!res) { write_str("unknown=1\n"); return 2; }
        write_str("canonical="); write_str(res);
        write_str("\n");
        return 0;
    }
    if (argc == 4 && str_eq(argv[1], "compress")) {
        uint64_t sb = 0, ob = 0;
        if (!parse_u64(argv[2], &sb) || !parse_u64(argv[3], &ob) || sb == 0 || ob > sb) {
            write_str("ERR\n");
            return 2;
        }
        uint64_t pct = ((sb - ob) * 100ULL) / sb;
        write_str("pct="); write_u64(pct);
        write_str(" ok="); write_u64((pct > 20ULL) ? 1ULL : 0ULL);
        write_str("\n");
        return 0;
    }
    write_str("USAGE: --selftest | loc <src> <offset> | dist <a> <b> | alias <type> | compress <src_bytes> <outline_bytes>\n");
    return 2;
}
