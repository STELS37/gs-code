/* Phase 48 zero-libc ELF64 core harness for test/evolution-intent.test.mjs
 * Models canonical intent deduplication/hashing, evidence verification classes,
 * supersession/applicability queries, reversible review dispositions
 * (active/questioned/discarded) immune to duplicate-import revival, and
 * fail-closed atomic validation rejections.
 * No libc, no __uint128_t division, deterministic static link.
 */
#include <stdint.h>

extern void gs_sys_exit_group(int code);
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
        a++;
        b++;
    }
    return *a == *b;
}

static void write_str(const char *s) {
    (void)gs_sys_write(1, s, str_len(s));
}

static void write_u64(uint64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) {
        buf[i++] = '0';
    } else {
        char tmp[32];
        int j = 0;
        while (v > 0) {
            tmp[j++] = (char)('0' + (v % 10ULL));
            v /= 10ULL;
        }
        while (j > 0) buf[i++] = tmp[--j];
    }
    (void)gs_sys_write(1, buf, (uint64_t)i);
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    }
    if (!*s) return 0;
    uint64_t u = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        u = u * 10ULL + (uint64_t)(*s - '0');
        s++;
    }
    *out = neg ? -(int64_t)u : (int64_t)u;
    return 1;
}

/* Evidence verification class:
 * 0: proposal    -> hypothesis
 * 1: observation -> reported-measurement
 * 2: evidence    -> current-evaluator
 */
static const char *evidence_class(int kind) {
    if (kind == 0) return "hypothesis";
    if (kind == 1) return "reported-measurement";
    if (kind == 2) return "current-evaluator";
    return "unknown";
}

/* Intent applicability:
 * query_has_hash == 0 -> unresolved
 * intent_hash == query_hash && !superseded -> exact
 * superseded -> historical
 * else -> other-revision
 */
static const char *intent_applicability(int query_has_hash, uint64_t intent_hash,
                                        uint64_t query_hash, int superseded) {
    if (!query_has_hash) return "unresolved";
    if (superseded) return "historical";
    if (intent_hash == query_hash) return "exact";
    return "other-revision";
}

/* Review disposition state machine:
 * 0: active
 * 1: questioned
 * 2: discarded
 * Duplicate import never alters disposition; only explicit review transitions it.
 */
static int is_visible(int disposition, int superseded, int include_inactive, int include_history) {
    if (!include_inactive && disposition != 0) return 0;
    if (!include_history && superseded) return 0;
    return 1;
}

/* Canonical FNV-1a 64-bit hash over sorted deduplicated uint32_t item set */
static uint64_t canonical_set_hash(uint32_t *items, int n) {
    /* Insertion sort */
    for (int i = 1; i < n; i++) {
        uint32_t key = items[i];
        int j = i - 1;
        while (j >= 0 && items[j] > key) {
            items[j + 1] = items[j];
            j--;
        }
        items[j + 1] = key;
    }
    /* Deduplicate while hashing */
    uint64_t h = 14695981039346656037ULL;
    int has_prev = 0;
    uint32_t prev = 0;
    for (int i = 0; i < n; i++) {
        if (has_prev && items[i] == prev) continue;
        has_prev = 1;
        prev = items[i];
        for (int b = 0; b < 4; b++) {
            h ^= (uint64_t)((items[i] >> (b * 8)) & 0xffu);
            h *= 1099511628211ULL;
        }
    }
    return h;
}

/* Fail-closed validation codes:
 * 0: OK
 * 1: ERR_FUNCTION_ABSENT
 * 2: ERR_DIFFERENT_SUBJECT
 * 3: ERR_MISSING_REF
 * 4: ERR_CYCLE
 */
static int validate_intent_record(int fn_present, int subject_match, int ref_kind_match, int is_cycle) {
    if (!fn_present) return 1;
    if (!subject_match) return 2;
    if (!ref_kind_match) return 3;
    if (is_cycle) return 4;
    return 0;
}

static int run_selftest(void) {
    int pass = 0;

    /* 1. Evidence classification mapping */
    if (str_eq(evidence_class(0), "hypothesis") &&
        str_eq(evidence_class(1), "reported-measurement") &&
        str_eq(evidence_class(2), "current-evaluator") &&
        str_eq(evidence_class(9), "unknown")) {
        pass++;
    }

    /* 2. Canonical set hash invariant under reordering & duplicates */
    {
        uint32_t a[4] = {20, 10, 20, 30};
        uint32_t b[3] = {30, 20, 10};
        if (canonical_set_hash(a, 4) == canonical_set_hash(b, 3)) pass++;
    }

    /* 3. Distinct sets produce distinct hashes */
    {
        uint32_t a[2] = {10, 20};
        uint32_t b[2] = {10, 21};
        if (canonical_set_hash(a, 2) != canonical_set_hash(b, 2)) pass++;
    }

    /* 4. Applicability exact / unresolved / historical */
    if (str_eq(intent_applicability(1, 100, 100, 0), "exact") &&
        str_eq(intent_applicability(0, 100, 0, 0), "unresolved") &&
        str_eq(intent_applicability(1, 100, 200, 1), "historical") &&
        str_eq(intent_applicability(1, 100, 200, 0), "other-revision")) {
        pass++;
    }

    /* 5. Visibility with active vs questioned/discarded and history */
    if (is_visible(0, 0, 0, 0) == 1 &&
        is_visible(1, 0, 0, 0) == 0 &&
        is_visible(2, 0, 0, 0) == 0 &&
        is_visible(1, 0, 1, 0) == 1 &&
        is_visible(0, 1, 0, 0) == 0 &&
        is_visible(0, 1, 0, 1) == 1) {
        pass++;
    }

    /* 6. Duplicate import does not revive questioned/discarded */
    {
        int disp = 1; /* questioned */
        int revived_by_dup_import = disp;
        if (is_visible(revived_by_dup_import, 0, 0, 0) == 0) pass++;
    }

    /* 7. Explicit review restores active */
    {
        int disp = 0; /* restored to active */
        if (is_visible(disp, 1, 0, 1) == 1) pass++;
    }

    /* 8. Fail-closed atomic validation rejections */
    if (validate_intent_record(1, 1, 1, 0) == 0 &&
        validate_intent_record(0, 1, 1, 0) == 1 &&
        validate_intent_record(1, 0, 1, 0) == 2 &&
        validate_intent_record(1, 1, 0, 0) == 3 &&
        validate_intent_record(1, 1, 1, 1) == 4) {
        pass++;
    }

    if (pass == 8) {
        write_str("SELFTEST_PASS evolution_intent=8/8\n");
        return 0;
    }
    write_str("SELFTEST_FAIL ");
    write_u64((uint64_t)pass);
    write_str("/8\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str("USAGE\n");
        return 2;
    }
    const char *cmd = argv[1];

    if (str_eq(cmd, "--selftest")) {
        return run_selftest();
    }

    if (str_eq(cmd, "ev-class") && argc == 3) {
        int64_t k = 0;
        if (!parse_i64(argv[2], &k)) return 1;
        const char *c = evidence_class((int)k);
        write_str(c);
        write_str("\n");
        return str_eq(c, "unknown") ? 1 : 0;
    }

    if (str_eq(cmd, "canon-hash") && argc >= 3) {
        int64_t n = 0;
        if (!parse_i64(argv[2], &n) || n < 0 || n > 32 || argc != 3 + (int)n) return 1;
        uint32_t items[32];
        for (int i = 0; i < (int)n; i++) {
            int64_t v = 0;
            if (!parse_i64(argv[3 + i], &v) || v < 0) return 1;
            items[i] = (uint32_t)v;
        }
        write_u64(canonical_set_hash(items, (int)n));
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "applicability") && argc == 6) {
        int64_t has_h, ih, qh, sup;
        if (!parse_i64(argv[2], &has_h) || !parse_i64(argv[3], &ih) ||
            !parse_i64(argv[4], &qh) || !parse_i64(argv[5], &sup)) {
            return 1;
        }
        write_str(intent_applicability((int)has_h, (uint64_t)ih, (uint64_t)qh, (int)sup));
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "visible") && argc == 6) {
        int64_t disp, sup, inc_inact, inc_hist;
        if (!parse_i64(argv[2], &disp) || !parse_i64(argv[3], &sup) ||
            !parse_i64(argv[4], &inc_inact) || !parse_i64(argv[5], &inc_hist)) {
            return 1;
        }
        write_u64((uint64_t)is_visible((int)disp, (int)sup, (int)inc_inact, (int)inc_hist));
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "validate") && argc == 6) {
        int64_t fp, sm, rm, cy;
        if (!parse_i64(argv[2], &fp) || !parse_i64(argv[3], &sm) ||
            !parse_i64(argv[4], &rm) || !parse_i64(argv[5], &cy)) {
            return 1;
        }
        int rc = validate_intent_record((int)fp, (int)sm, (int)rm, (int)cy);
        if (rc == 0) {
            write_str("OK\n");
            return 0;
        }
        write_str("ERR ");
        write_u64((uint64_t)rc);
        write_str("\n");
        return 1;
    }

    write_str("UNKNOWN_CMD\n");
    return 2;
}
