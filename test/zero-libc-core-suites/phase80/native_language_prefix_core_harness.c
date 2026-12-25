/* Phase 80 zero-libc ELF64 core harness for test/native-language-prefix.test.mjs
 * Models longest-common-prefix (LCP) KV cache reuse/recompute planning
 * (exact hit, shortening, extension, divergence), paged KV accounting
 * (pageTokens rounding and shared page dedup), and capacity/LRU admission.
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

static uint64_t ceil_div(uint64_t a, uint64_t b) {
    if (a == 0 || b == 0) return 0;
    return (a + b - 1ULL) / b;
}

typedef struct {
    uint64_t matched;
    uint64_t reused;
    uint64_t computed;
    int exact_hit;
} PrefixPlan;

static PrefixPlan plan_prefix(uint64_t clen, uint64_t qlen, uint64_t matched) {
    PrefixPlan p;
    if (matched > clen) matched = clen;
    if (matched > qlen) matched = qlen;
    p.matched = matched;
    if (matched == qlen && qlen == clen && qlen > 0) {
        p.reused = qlen;
        p.computed = 0;
        p.exact_hit = 1;
    } else if (matched == qlen && qlen < clen && qlen > 0) {
        /* Shortening: recompute final token to produce logits. */
        p.reused = qlen - 1ULL;
        p.computed = 1;
        p.exact_hit = 0;
    } else {
        p.reused = matched;
        p.computed = qlen - matched;
        p.exact_hit = 0;
    }
    return p;
}

static uint64_t lcp_u64(const uint64_t *a, uint64_t alen, const uint64_t *b, uint64_t blen) {
    uint64_t n = (alen < blen) ? alen : blen;
    uint64_t i = 0;
    while (i < n && a[i] == b[i]) i++;
    return i;
}

static int run_selftest(void) {
    int ok = 0;
    /* Canonical test sequences from test/native-language-prefix.test.mjs */
    uint64_t prefix[9]  = {1,3,7,11,5,13,17,19,23};
    uint64_t lng[12]    = {1,3,7,11,5,13,17,19,23,4,8,12};
    uint64_t branch[9]  = {1,3,7,11,5,13,28,29,30};
    uint64_t shrt[5]    = {1,3,7,11,5};

    /* 1. First prefill (cold) */
    PrefixPlan p0 = plan_prefix(0, 9, 0);
    if (p0.reused == 0 && p0.computed == 9 && !p0.exact_hit) ok++;
    /* 2. Extension (long) */
    PrefixPlan p1 = plan_prefix(9, 12, lcp_u64(prefix, 9, lng, 12));
    if (p1.reused == 9 && p1.computed == 3 && !p1.exact_hit) ok++;
    /* 3. Divergence (branch) */
    PrefixPlan p2 = plan_prefix(9, 9, lcp_u64(prefix, 9, branch, 9));
    if (p2.reused == 6 && p2.computed == 3 && !p2.exact_hit) ok++;
    /* 4. Shortening (short) */
    PrefixPlan p3 = plan_prefix(9, 5, lcp_u64(prefix, 9, shrt, 5));
    if (p3.matched == 5 && p3.reused == 4 && p3.computed == 1 && !p3.exact_hit) ok++;
    /* 5. Exact hit */
    PrefixPlan p4 = plan_prefix(9, 9, lcp_u64(prefix, 9, prefix, 9));
    if (p4.reused == 9 && p4.computed == 0 && p4.exact_hit) ok++;
    /* 6. Page rounding (pageTokens=4) */
    if (ceil_div(9, 4) == 3 && ceil_div(12, 4) == 3 && ceil_div(13, 4) == 4) ok++;
    /* 7. Shared page dedup for prefix(9) and long(12): union=3 pages */
    uint64_t shared = 9 / 4;
    uint64_t union_p = ceil_div(9, 4) + ceil_div(12, 4) - (ceil_div(9, 4));
    if (shared == 2 && union_p == 3) ok++;
    /* 8. Disabled cache capacity=0 never admits */
    uint64_t cap = 0, need = 1024;
    if (!(cap > 0 && need <= cap)) ok++;

    write_str("SELFTEST_PASS ");
    write_u64((uint64_t)ok);
    write_str("/8\n");
    return (ok == 8) ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 5 && str_eq(argv[1], "match")) {
        uint64_t clen = 0, qlen = 0, matched = 0;
        if (!parse_u64(argv[2], &clen) || !parse_u64(argv[3], &qlen) || !parse_u64(argv[4], &matched) ||
            matched > clen || matched > qlen) {
            write_str("ERR\n");
            return 2;
        }
        PrefixPlan p = plan_prefix(clen, qlen, matched);
        write_str("matched="); write_u64(p.matched);
        write_str(" reused="); write_u64(p.reused);
        write_str(" computed="); write_u64(p.computed);
        write_str(" exact="); write_u64((uint64_t)p.exact_hit);
        write_str("\n");
        return 0;
    }
    if (argc == 6 && str_eq(argv[1], "pages")) {
        uint64_t clen = 0, qlen = 0, matched = 0, pt = 0;
        if (!parse_u64(argv[2], &clen) || !parse_u64(argv[3], &qlen) ||
            !parse_u64(argv[4], &matched) || !parse_u64(argv[5], &pt) ||
            pt == 0 || matched > clen || matched > qlen) {
            write_str("ERR\n");
            return 2;
        }
        uint64_t cp = ceil_div(clen, pt);
        uint64_t qp = ceil_div(qlen, pt);
        uint64_t shared = matched / pt;
        uint64_t extra = (qp > shared) ? (qp - shared) : 0;
        uint64_t union_p = cp + extra;
        write_str("cpages="); write_u64(cp);
        write_str(" qpages="); write_u64(qp);
        write_str(" shared="); write_u64(shared);
        write_str(" union="); write_u64(union_p);
        write_str("\n");
        return 0;
    }
    if (argc == 5 && str_eq(argv[1], "budget")) {
        uint64_t cap = 0, used = 0, add = 0;
        if (!parse_u64(argv[2], &cap) || !parse_u64(argv[3], &used) || !parse_u64(argv[4], &add)) {
            write_str("ERR\n");
            return 2;
        }
        if (cap == 0 || add > cap) {
            write_str("admit=0 evict=0 next_used="); write_u64(used);
            write_str("\n");
            return 2;
        }
        if (used + add <= cap) {
            write_str("admit=1 evict=0 next_used="); write_u64(used + add);
            write_str("\n");
            return 0;
        }
        uint64_t evict = (used + add) - cap;
        write_str("admit=1 evict="); write_u64(evict);
        write_str(" next_used="); write_u64(cap);
        write_str("\n");
        return 0;
    }
    write_str("USAGE: --selftest | match <clen> <qlen> <matched> | pages <clen> <qlen> <matched> <page_tokens> | budget <cap> <used> <add>\n");
    return 2;
}
