/* Phase 86 zero-libc ELF64 core harness for test/native-parser-graph.test.mjs
 * Models linear expression continuation graph geometry (workspace = 23 + 20*nodes,
 * unified output bytes = 4*(15 + 7*toks + 8 + 5*nodes)), token buffer capacity
 * checks, deep parenthesis nesting depth without extra nodes, and basic
 * parenthesis balance validation.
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

static uint64_t chain_nodes(uint64_t terms) {
    return (terms == 0) ? 0ULL : (2ULL * terms - 1ULL);
}

static uint64_t workspace_words(uint64_t nodes) {
    return 23ULL + 20ULL * nodes;
}

static uint64_t frontend_bytes(uint64_t toks, uint64_t nodes) {
    return 4ULL * (15ULL + 7ULL * toks + 8ULL + 5ULL * nodes);
}

static uint64_t token_buf_min(uint64_t toks) {
    return 8ULL + 7ULL * (toks + 1ULL);
}

/* Validate balanced parens and compute max nesting depth. Returns 1 if valid. */
static int check_parens(const char *s, uint64_t *max_depth, uint64_t *empty_group) {
    uint64_t depth = 0, md = 0, eg = 0;
    char prev = 0;
    for (uint64_t i = 0; s[i]; i++) {
        char c = s[i];
        if (c == '(') {
            depth++;
            if (depth > md) md = depth;
        } else if (c == ')') {
            if (depth == 0) { *max_depth = md; *empty_group = eg; return 0; }
            if (prev == '(') eg = 1;
            depth--;
        }
        prev = c;
    }
    *max_depth = md;
    *empty_group = eg;
    return (depth == 0) && (eg == 0) && (s[0] != 0);
}

static int run_selftest(void) {
    int ok = 0;
    /* 1. 4096-term linear sum: 8191 nodes, workspace 23+20*8191 = 163843 */
    uint64_t nodes = chain_nodes(4096ULL);
    if (nodes == 8191ULL && workspace_words(nodes) == 163843ULL) ok++;
    /* 2. Unified frontend bytes formula */
    if (frontend_bytes(3ULL, 2ULL) == 4ULL * (15ULL + 21ULL + 8ULL + 10ULL)) ok++;
    /* 3. Token buffer minimum capacity */
    if (token_buf_min(0ULL) == 15ULL && token_buf_min(2ULL) == 29ULL) ok++;
    /* 4. Nested parens depth=3 */
    uint64_t md = 0, eg = 0;
    if (check_parens("(((x)))", &md, &eg) && md == 3 && eg == 0) ok++;
    /* 5. Unclosed paren rejected */
    if (!check_parens("(x", &md, &eg)) ok++;
    /* 6. Unmatched close paren rejected */
    if (!check_parens("x)", &md, &eg)) ok++;
    /* 7. Empty group rejected */
    if (!check_parens("()", &md, &eg) && eg == 1) ok++;
    /* 8. Empty input rejected */
    if (!check_parens("", &md, &eg)) ok++;

    write_str("SELFTEST_PASS ");
    write_u64((uint64_t)ok);
    write_str("/8\n");
    return (ok == 8) ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 3 && str_eq(argv[1], "chain")) {
        uint64_t terms = 0;
        if (!parse_u64(argv[2], &terms) || terms == 0) {
            write_str("ERR\n");
            return 2;
        }
        uint64_t nodes = chain_nodes(terms);
        uint64_t ws = workspace_words(nodes);
        uint64_t toks = nodes;
        uint64_t fbytes = frontend_bytes(toks, nodes);
        write_str("nodes="); write_u64(nodes);
        write_str(" workspace="); write_u64(ws);
        write_str(" frontend_bytes="); write_u64(fbytes);
        write_str("\n");
        return 0;
    }
    if (argc == 4 && str_eq(argv[1], "tokcap")) {
        uint64_t toks = 0, cap = 0;
        if (!parse_u64(argv[2], &toks) || !parse_u64(argv[3], &cap)) {
            write_str("ERR\n");
            return 2;
        }
        uint64_t need = token_buf_min(toks);
        int ok = (cap >= need);
        write_str("need="); write_u64(need);
        write_str(" ok="); write_u64((uint64_t)ok);
        write_str(" status="); write_u64(ok ? 1ULL : 3ULL);
        write_str("\n");
        return ok ? 0 : 2;
    }
    if (argc == 3 && str_eq(argv[1], "parens")) {
        uint64_t md = 0, eg = 0;
        int ok = check_parens(argv[2], &md, &eg);
        write_str("ok="); write_u64((uint64_t)ok);
        write_str(" depth="); write_u64(md);
        write_str(" empty_group="); write_u64(eg);
        write_str("\n");
        return ok ? 0 : 2;
    }
    write_str("USAGE: --selftest | chain <terms> | tokcap <toks> <cap> | parens <expr>\n");
    return 2;
}
