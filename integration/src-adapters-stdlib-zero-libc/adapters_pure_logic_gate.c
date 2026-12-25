#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc ELF64 pure-logic gate for src/adapters/:
 *   1. typescript-fragments.mjs invariants:
 *      - Merkle snapshot header guard (producer=="typescript", hasFlow, identity=="merkle")
 *      - Duplicate restored source identity rejection
 *      - Nonlocal declaration evidence rejection
 *      - Missing persisted file declaration rejection
 *      - Canonical lexicographical ordering of owned records
 *      - Cross-file flow edge evidence partitioning
 *   2. typescript-lexical.mjs invariants:
 *      - Packed lexical plan format validator:
 *        [childOrdinal, kind, pos, end, selected, subtreeWordCount, ...children]
 *      - Subtree bounds, pos<=end, strictly increasing childOrdinal, exact length
 *      - Cache weight formula: words_len * 4 + key_len * 2 + 256
 *      - LRU byte-budget eviction simulation
 *
 * Modes:
 *   --selftest
 *   --validate-plan <csv-int32-words>
 *   --calc-weight <words_len> <key_len>
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   201 = invalid lexical plan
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

static int parse_i32_csv(const char *s, int32_t *buf, uint64_t cap, uint64_t *out_len) {
    uint64_t len = 0;
    if (gs_cstr_len(s) == 0) {
        *out_len = 0;
        return 1;
    }
    const char *p = s;
    for (;;) {
        int neg = 0;
        if (*p == '-') { neg = 1; p++; }
        if (*p < '0' || *p > '9') return 0;
        uint64_t v = 0;
        while (*p >= '0' && *p <= '9') {
            uint64_t d = (uint64_t)(*p - '0');
            if (v > 2147483648ULL) return 0;
            v = v * 10u + d;
            p++;
        }
        if (neg) {
            if (v > 2147483648ULL) return 0;
        } else {
            if (v > 2147483647ULL) return 0;
        }
        if (len >= cap) return 0;
        buf[len++] = neg ? (int32_t)(-(int64_t)v) : (int32_t)v;
        if (*p == '\0') break;
        if (*p != ',') return 0;
        p++;
    }
    *out_len = len;
    return 1;
}

/* ---- Lexical plan validator (mirrors typescript-lexical.mjs) ---- */

static int validate_node_rec(const int32_t *w, uint64_t len, uint64_t *at_io, int32_t prev_ord, int32_t *out_ord) {
    uint64_t at = *at_io;
    if (at + 6 > len) return 0;
    int32_t child_ord = w[at + 0];
    int32_t kind      = w[at + 1];
    int32_t pos       = w[at + 2];
    int32_t end       = w[at + 3];
    int32_t selected  = w[at + 4];
    int32_t sub_words = w[at + 5];

    if (child_ord < 0 || child_ord <= prev_ord) return 0;
    if (kind < 0) return 0;
    if (pos < 0 || end < pos) return 0;
    if (selected != 0 && selected != 1) return 0;
    if (sub_words < 6) return 0;
    uint64_t sub_end = at + (uint64_t)sub_words;
    if (sub_end > len) return 0;

    uint64_t child_at = at + 6;
    int32_t last_child_ord = -1;
    int has_child = 0;
    while (child_at < sub_end) {
        int32_t cur_ord = -1;
        if (!validate_node_rec(w, sub_end, &child_at, last_child_ord, &cur_ord)) return 0;
        last_child_ord = cur_ord;
        has_child = 1;
    }
    if (child_at != sub_end) return 0;
    if (!selected && !has_child) return 0; /* Unselected leaves are never retained */

    *out_ord = child_ord;
    *at_io = sub_end;
    return 1;
}

static int validate_plan(const int32_t *w, uint64_t len) {
    if (len == 0) return 1;
    uint64_t at = 0;
    int32_t last_ord = -1;
    while (at < len) {
        int32_t cur_ord = -1;
        if (!validate_node_rec(w, len, &at, last_ord, &cur_ord)) return 0;
        last_ord = cur_ord;
    }
    return at == len;
}

static uint64_t calc_lexical_weight(uint64_t words_len, uint64_t key_len) {
    return words_len * 4u + key_len * 2u + 256u;
}

/* ---- Fragment invariants (mirrors typescript-fragments.mjs) ---- */

static int frag_header_valid(const char *producer, int has_flow, const char *identity) {
    return cstr_eq(producer, "typescript") && has_flow != 0 && cstr_eq(identity, "merkle");
}

static int frag_unique_sources(const int32_t *ids, uint64_t n) {
    for (uint64_t i = 0; i < n; i++) {
        for (uint64_t j = i + 1; j < n; j++) {
            if (ids[i] == ids[j]) return 0;
        }
    }
    return 1;
}

static int frag_edge_local(const int32_t *ev_files, uint64_t n) {
    if (n == 0) return 1;
    int32_t f0 = ev_files[0];
    for (uint64_t i = 1; i < n; i++) {
        if (ev_files[i] != f0) return 0;
    }
    return 1;
}

static uint64_t frag_partition_count(const int32_t *ev_files, uint64_t n, int32_t target_file) {
    uint64_t c = 0;
    for (uint64_t i = 0; i < n; i++) {
        if (ev_files[i] == target_file) c++;
    }
    return c;
}

static int frag_has_file_decl(const int32_t *node_kinds, const int32_t *node_files, uint64_t n, int32_t file_id) {
    for (uint64_t i = 0; i < n; i++) {
        if (node_kinds[i] == 1 && node_files[i] == file_id) return 1;
    }
    return 0;
}

typedef struct {
    int32_t owner;
    int32_t kind;
    int32_t file;
    int32_t start;
    int32_t end;
} owned_rec;

static int cmp_owned(const owned_rec *a, const owned_rec *b) {
    if (a->owner != b->owner) return (a->owner < b->owner) ? -1 : 1;
    if (a->kind  != b->kind)  return (a->kind  < b->kind)  ? -1 : 1;
    if (a->file  != b->file)  return (a->file  < b->file)  ? -1 : 1;
    if (a->start != b->start) return (a->start < b->start) ? -1 : 1;
    if (a->end   != b->end)   return (a->end   < b->end)   ? -1 : 1;
    return 0;
}

static int run_selftest(void) {
    uint64_t pass = 0, fail = 0;

    /* 1. Header guard positive */
    if (frag_header_valid("typescript", 1, "merkle")) pass++; else fail++;
    /* 2. Header guard rejects non-merkle / wrong producer / no flow */
    if (!frag_header_valid("python", 1, "merkle") &&
        !frag_header_valid("typescript", 0, "merkle") &&
        !frag_header_valid("typescript", 1, "hash")) pass++; else fail++;
    /* 3. Unique source identities positive */
    { int32_t ids[] = {10, 20, 30}; if (frag_unique_sources(ids, 3)) pass++; else fail++; }
    /* 4. Duplicate source identity rejected */
    { int32_t ids[] = {10, 20, 10}; if (!frag_unique_sources(ids, 3)) pass++; else fail++; }
    /* 5. Local declaration evidence positive */
    { int32_t ev[] = {7, 7, 7}; if (frag_edge_local(ev, 3)) pass++; else fail++; }
    /* 6. Nonlocal declaration evidence rejected */
    { int32_t ev[] = {7, 8, 7}; if (!frag_edge_local(ev, 3)) pass++; else fail++; }
    /* 7. Cross-file flow evidence partitioning */
    {
        int32_t ev[] = {1, 2, 1, 3, 1};
        if (frag_partition_count(ev, 5, 1) == 3 &&
            frag_partition_count(ev, 5, 2) == 1 &&
            frag_partition_count(ev, 5, 4) == 0) pass++; else fail++;
    }
    /* 8. File declaration presence & absence */
    {
        int32_t nk[] = {0, 1, 0};
        int32_t nf[] = {5, 5, 6};
        if (frag_has_file_decl(nk, nf, 3, 5) && !frag_has_file_decl(nk, nf, 3, 6)) pass++; else fail++;
    }
    /* 9. Canonical ordering of owned records */
    {
        owned_rec a = {1, 2, 3, 10, 20};
        owned_rec b = {1, 2, 3, 15, 20};
        if (cmp_owned(&a, &b) < 0 && cmp_owned(&b, &a) > 0 && cmp_owned(&a, &a) == 0) pass++; else fail++;
    }
    /* 10. Valid nested lexical plan */
    {
        /* Root (ord=0, kind=262, pos=0, end=100, sel=0, words=12) -> Child (ord=1, kind=264, pos=10, end=50, sel=1, words=6) */
        int32_t plan[] = {0, 262, 0, 100, 0, 12,  1, 264, 10, 50, 1, 6};
        if (validate_plan(plan, 12)) pass++; else fail++;
    }
    /* 11. Reject unselected leaf */
    {
        int32_t plan[] = {0, 262, 0, 100, 0, 6};
        if (!validate_plan(plan, 6)) pass++; else fail++;
    }
    /* 12. Reject non-increasing sibling ordinal */
    {
        int32_t plan[] = {1, 264, 0, 10, 1, 6,  1, 264, 12, 20, 1, 6};
        if (!validate_plan(plan, 12)) pass++; else fail++;
    }
    /* 13. Reject subtree word count overflow & pos>end */
    {
        int32_t p1[] = {0, 264, 0, 10, 1, 12};
        int32_t p2[] = {0, 264, 20, 10, 1, 6};
        if (!validate_plan(p1, 6) && !validate_plan(p2, 6)) pass++; else fail++;
    }
    /* 14. Exact lexical weight formula + LRU eviction */
    {
        uint64_t w1 = calc_lexical_weight(12, 64); /* 48 + 128 + 256 = 432 */
        uint64_t w2 = calc_lexical_weight(0, 0);   /* 256 */
        /* Simulate 3 entries (A=400, B=400, C=400), total=1200, target=800 -> evict oldest 1 */
        uint64_t bytes = 1200, target = 800, evictions = 0;
        uint64_t entry_w[3] = {400, 400, 400};
        for (int i = 0; i < 3 && bytes > target; i++) { bytes -= entry_w[i]; evictions++; }
        if (w1 == 432 && w2 == 256 && bytes == 800 && evictions == 1) pass++; else fail++;
    }

    write_cstr(1, "ADAPTERS_PURE_LOGIC_SELFTEST=");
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

    if (cstr_eq(cmd, "--validate-plan") && argc == 3) {
        int32_t words[256];
        uint64_t n = 0;
        if (!parse_i32_csv(argv[2], words, 256, &n)) return 2;
        if (!validate_plan(words, n)) {
            write_cstr(2, "PLAN_INVALID=1\n");
            return 201;
        }
        write_cstr(1, "PLAN_VALID=1 words=");
        write_u64(1, n);
        write_cstr(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "--calc-weight") && argc == 4) {
        uint64_t wlen = 0, klen = 0;
        if (!parse_u64(argv[2], &wlen) || !parse_u64(argv[3], &klen)) return 2;
        write_u64(1, calc_lexical_weight(wlen, klen));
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
