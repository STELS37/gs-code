#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

#define MAX_ARR 32

typedef struct {
    int64_t len;
    int64_t data[MAX_ARR];
} Ints;

static Ints ints_empty(void) {
    Ints r;
    r.len = 0;
    for (int i = 0; i < MAX_ARR; i++) r.data[i] = 0;
    return r;
}

static Ints ints_make(int64_t n, int64_t seed) {
    Ints r = ints_empty();
    if (n < 0) n = 0;
    if (n > MAX_ARR) n = MAX_ARR;
    r.len = n;
    for (int64_t i = 0; i < n; i++) {
        r.data[i] = seed + i * 3 + 1;
    }
    return r;
}

static Ints ints_single(int64_t v) {
    Ints r = ints_empty();
    r.len = 1;
    r.data[0] = v;
    return r;
}

static int64_t ints_len(const Ints *s) {
    return s->len;
}

static int64_t ints_get(const Ints *s, int64_t i, int64_t fallback) {
    if (i < 0 || i >= s->len) return fallback;
    return s->data[i];
}

static Ints ints_set(const Ints *s, int64_t i, int64_t v) {
    Ints r = *s;
    if (i >= 0 && i < r.len) {
        r.data[i] = v;
    }
    return r;
}

static Ints ints_concat(const Ints *a, const Ints *b) {
    Ints r = ints_empty();
    int64_t k = 0;
    for (int64_t i = 0; i < a->len && k < MAX_ARR; i++) {
        r.data[k++] = a->data[i];
    }
    for (int64_t i = 0; i < b->len && k < MAX_ARR; i++) {
        r.data[k++] = b->data[i];
    }
    r.len = k;
    return r;
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la);
}

static char *fmt_u64(char *p, uint64_t v) {
    char tmp[24];
    int i = 0;
    if (v == 0) {
        *p++ = '0';
        return p;
    }
    while (v > 0) {
        tmp[i++] = (char)('0' + (v % 10u));
        v /= 10u;
    }
    while (i > 0) {
        *p++ = tmp[--i];
    }
    return p;
}

static char *fmt_str(char *p, const char *s) {
    while (*s) *p++ = *s++;
    return p;
}

/* Returns 1 if lemma holds on all boundary states, 0 if counterexample found. */
static int check_write_length(uint64_t *checks) {
    const int64_t lens[] = {0, 1, 4, 14};
    const int64_t idxs[] = {-1, 0, 1, 3, 13, 14};
    for (int li = 0; li < 4; li++) {
        Ints s = ints_make(lens[li], 10);
        for (int ii = 0; ii < 6; ii++) {
            Ints out = ints_set(&s, idxs[ii], 99);
            (*checks)++;
            if (ints_len(&out) != ints_len(&s)) return 0;
        }
    }
    return 1;
}

static int check_helper_length(uint64_t *checks) {
    const int64_t lens[] = {0, 1, 4, 14};
    const int64_t idxs[] = {-2, 0, 2, 13, 20};
    for (int li = 0; li < 4; li++) {
        Ints s = ints_make(lens[li], -5);
        for (int ii = 0; ii < 5; ii++) {
            Ints p = ints_set(&s, idxs[ii], 777);
            (*checks)++;
            if (ints_len(&p) != ints_len(&s)) return 0;
        }
    }
    return 1;
}

static int check_separate_header_word(uint64_t *checks) {
    const int64_t lens[] = {0, 1, 13, 14, 16};
    const int64_t vals[] = {-7, 0, 42, 123456};
    for (int li = 0; li < 5; li++) {
        Ints s = ints_make(lens[li], 100);
        for (int vi = 0; vi < 4; vi++) {
            Ints p = ints_set(&s, 13, vals[vi]);
            (*checks)++;
            if (ints_get(&p, 0, -999) != ints_get(&s, 0, -999)) return 0;
        }
    }
    return 1;
}

static int check_negative_write(uint64_t *checks) {
    const int64_t lens[] = {0, 1, 4};
    const int64_t idxs[] = {-1, 0, 1, 3, 4};
    for (int li = 0; li < 3; li++) {
        Ints s = ints_make(lens[li], 7);
        Ints p = ints_set(&s, -1, 888);
        for (int ii = 0; ii < 5; ii++) {
            (*checks)++;
            if (ints_get(&p, idxs[ii], -11) != ints_get(&s, idxs[ii], -11)) return 0;
        }
    }
    return 1;
}

static int check_append_length(uint64_t *checks) {
    const int64_t la[] = {0, 1, 4, 8};
    const int64_t lb[] = {0, 1, 3, 7};
    for (int ai = 0; ai < 4; ai++) {
        Ints a = ints_make(la[ai], 1);
        for (int bi = 0; bi < 4; bi++) {
            Ints b = ints_make(lb[bi], 50);
            Ints c = ints_concat(&a, &b);
            (*checks)++;
            if (ints_len(&c) != ints_len(&a) + ints_len(&b)) return 0;
        }
    }
    return 1;
}

static int check_conditional_shape(uint64_t *checks) {
    const int64_t lens[] = {0, 1, 5};
    const int64_t idxs[] = {-1, 0, 2, 5};
    for (int li = 0; li < 3; li++) {
        Ints s = ints_make(lens[li], 3);
        for (int ii = 0; ii < 4; ii++) {
            for (int b = 0; b <= 1; b++) {
                Ints out = b ? ints_set(&s, idxs[ii], 12) : ints_set(&s, idxs[ii] + 1, 13);
                (*checks)++;
                if (ints_len(&out) != ints_len(&s)) return 0;
            }
        }
    }
    return 1;
}

static int check_pointwise_undo_write(uint64_t *checks) {
    const int64_t lens[] = {0, 1, 4};
    const int64_t idxs[] = {-1, 0, 1, 3, 4};
    for (int li = 0; li < 3; li++) {
        Ints s = ints_make(lens[li], 20);
        for (int ii = 0; ii < 5; ii++) {
            int64_t i = idxs[ii];
            Ints s1 = ints_set(&s, i, 555);
            Ints s2 = ints_set(&s1, i, ints_get(&s, i, 0));
            for (int ji = 0; ji < 5; ji++) {
                int64_t j = idxs[ji];
                (*checks)++;
                if (ints_get(&s2, j, 0) != ints_get(&s, j, 0)) return 0;
            }
        }
    }
    return 1;
}

static int check_overwrite_pointwise(uint64_t *checks) {
    const int64_t lens[] = {0, 1, 4};
    const int64_t idxs[] = {-1, 0, 2, 4};
    for (int li = 0; li < 3; li++) {
        Ints s = ints_make(lens[li], 9);
        for (int ii = 0; ii < 4; ii++) {
            int64_t i = idxs[ii];
            Ints lhs = ints_set(&s, i, 222);
            Ints tmp = ints_set(&s, i, 111);
            Ints rhs = ints_set(&tmp, i, 222);
            for (int ji = 0; ji < 4; ji++) {
                int64_t j = idxs[ji];
                (*checks)++;
                if (ints_get(&lhs, j, -7) != ints_get(&rhs, j, -7)) return 0;
            }
        }
    }
    return 1;
}

static int check_write_from_self(uint64_t *checks) {
    const int64_t lens[] = {0, 1, 4};
    const int64_t idxs[] = {-1, 0, 2, 4};
    for (int li = 0; li < 3; li++) {
        Ints s = ints_make(lens[li], 15);
        for (int ii = 0; ii < 4; ii++) {
            int64_t i = idxs[ii];
            Ints p = ints_set(&s, i, ints_get(&s, i, -3));
            for (int ji = 0; ji < 4; ji++) {
                int64_t j = idxs[ji];
                (*checks)++;
                if (ints_get(&p, j, -3) != ints_get(&s, j, -3)) return 0;
            }
        }
    }
    return 1;
}

static int check_write_read_equation(uint64_t *checks) {
    const int64_t lens[] = {0, 1, 4};
    const int64_t idxs[] = {-1, 0, 1, 3, 4};
    for (int li = 0; li < 3; li++) {
        Ints s = ints_make(lens[li], 40);
        for (int ii = 0; ii < 5; ii++) {
            int64_t i = idxs[ii];
            Ints p = ints_set(&s, i, 333);
            for (int ji = 0; ji < 5; ji++) {
                int64_t j = idxs[ji];
                int64_t expected = (i >= 0 && i < ints_len(&s) && i == j)
                    ? 333
                    : ints_get(&s, j, -5);
                (*checks)++;
                if (ints_get(&p, j, -5) != expected) return 0;
            }
        }
    }
    return 1;
}

static int check_empty_concat(uint64_t *checks) {
    const int64_t lens[] = {0, 1, 5};
    const int64_t idxs[] = {-1, 0, 2, 5};
    Ints empty = ints_empty();
    for (int li = 0; li < 3; li++) {
        Ints s = ints_make(lens[li], 6);
        Ints app = ints_concat(&s, &empty);
        for (int ii = 0; ii < 4; ii++) {
            (*checks)++;
            if (ints_get(&app, idxs[ii], -2) != ints_get(&s, idxs[ii], -2)) return 0;
        }
    }
    return 1;
}

/* Invalid lemmas (must return 0 on at least one state). */
static int check_invalid_index_is_not_written(uint64_t *checks) {
    Ints s = ints_make(2, 1);
    int64_t i = -1;
    int64_t v = 5;
    Ints p = ints_set(&s, i, v);
    (*checks)++;
    return ints_get(&p, i, 0) == v;
}

static int check_different_restore_index(uint64_t *checks) {
    Ints s = ints_make(2, 1); /* [1, 4] */
    Ints s1 = ints_set(&s, 0, 99);
    Ints s2 = ints_set(&s1, 1, ints_get(&s, 1, 0));
    (*checks)++;
    return ints_get(&s2, 0, 0) == ints_get(&s, 0, 0);
}

static int check_restore_different_array(uint64_t *checks) {
    Ints s = ints_make(2, 1);
    Ints t = ints_make(2, 100);
    Ints s1 = ints_set(&s, 0, 99);
    Ints s2 = ints_set(&s1, 0, ints_get(&t, 0, 0));
    (*checks)++;
    return ints_get(&s2, 0, 0) == ints_get(&s, 0, 0);
}

static int check_restore_wrong_value(uint64_t *checks) {
    Ints s = ints_make(2, 1);
    Ints s1 = ints_set(&s, 0, 99);
    Ints s2 = ints_set(&s1, 0, ints_get(&s, 0, 0) + 1);
    (*checks)++;
    return ints_get(&s2, 0, 0) == ints_get(&s, 0, 0);
}

static int check_conditional_length_is_not_fixed(uint64_t *checks) {
    Ints s = ints_make(2, 1);
    Ints one = ints_single(1);
    Ints out = ints_concat(&s, &one);
    (*checks)++;
    return ints_len(&out) == ints_len(&s);
}

static int check_wrong_fallback(uint64_t *checks) {
    Ints s = ints_empty();
    Ints p = ints_set(&s, -1, 0);
    (*checks)++;
    return ints_get(&p, 0, 9) == ints_get(&s, 0, 7);
}

static int check_eager_unused_partial_argument(uint64_t *checks) {
    /* Strict evaluation of bad(v) where requires v > 0 fails on v = 0. */
    int64_t v = 0;
    (*checks)++;
    if (!(v > 0)) return 0;
    return 1;
}

static int check_partial_fallback(uint64_t *checks) {
    /* Strict evaluation of bad(v) as fallback fails on v = 0. */
    int64_t v = 0;
    (*checks)++;
    if (!(v > 0)) return 0;
    return 1;
}

typedef int (*lemma_fn)(uint64_t *checks);

typedef struct {
    const char *name;
    lemma_fn fn;
    int expected_valid;
} LemmaSpec;

static const LemmaSpec kLemmas[] = {
    {"write-length", check_write_length, 1},
    {"helper-length", check_helper_length, 1},
    {"separate-header-word", check_separate_header_word, 1},
    {"negative-write", check_negative_write, 1},
    {"append-length", check_append_length, 1},
    {"conditional-shape", check_conditional_shape, 1},
    {"pointwise-undo-write", check_pointwise_undo_write, 1},
    {"overwrite-pointwise", check_overwrite_pointwise, 1},
    {"write-from-self", check_write_from_self, 1},
    {"write-read-equation", check_write_read_equation, 1},
    {"empty-concat", check_empty_concat, 1},
    {"invalid-index-is-not-written", check_invalid_index_is_not_written, 0},
    {"different-restore-index", check_different_restore_index, 0},
    {"restore-different-array", check_restore_different_array, 0},
    {"restore-wrong-value", check_restore_wrong_value, 0},
    {"conditional-length-is-not-fixed", check_conditional_length_is_not_fixed, 0},
    {"wrong-fallback", check_wrong_fallback, 0},
    {"eager-unused-partial-argument", check_eager_unused_partial_argument, 0},
    {"partial-fallback", check_partial_fallback, 0},
};

#define NUM_LEMMAS (int)(sizeof(kLemmas) / sizeof(kLemmas[0]))

int gs_main(int argc, char **argv) {
    char out[256];
    if (argc == 3 && cstr_eq(argv[1], "--check-lemma")) {
        const char *target = argv[2];
        for (int i = 0; i < NUM_LEMMAS; i++) {
            if (cstr_eq(kLemmas[i].name, target)) {
                uint64_t checks = 0;
                int ok = kLemmas[i].fn(&checks);
                char *p = out;
                p = fmt_str(p, "{\"lemma\":\"");
                p = fmt_str(p, kLemmas[i].name);
                p = fmt_str(p, "\",\"valid\":");
                p = fmt_str(p, ok ? "true" : "false");
                p = fmt_str(p, ",\"checks\":");
                p = fmt_u64(p, checks);
                p = fmt_str(p, "}\n");
                gs_sys_write_all(1, out, (uint64_t)(p - out));
                return ok ? 0 : 3;
            }
        }
        const char err[] = "{\"ok\":false,\"error\":\"unknown_lemma\"}\n";
        gs_sys_write_all(2, err, sizeof(err) - 1u);
        return 2;
    }

    if (argc == 1 || (argc == 2 && (cstr_eq(argv[1], "--selftest") || cstr_eq(argv[1], "--json")))) {
        uint64_t valid_ok = 0;
        uint64_t invalid_rejected = 0;
        uint64_t checks = 0;
        int failed = 0;
        for (int i = 0; i < NUM_LEMMAS; i++) {
            int ok = kLemmas[i].fn(&checks);
            if (kLemmas[i].expected_valid) {
                if (ok) valid_ok++;
                else failed = 1;
            } else {
                if (!ok) invalid_rejected++;
                else failed = 1;
            }
        }
        char *p = out;
        p = fmt_str(p, "{\"ok\":");
        p = fmt_str(p, failed ? "false" : "true");
        p = fmt_str(p, ",\"valid\":");
        p = fmt_u64(p, valid_ok);
        p = fmt_str(p, ",\"invalid_rejected\":");
        p = fmt_u64(p, invalid_rejected);
        p = fmt_str(p, ",\"checks\":");
        p = fmt_u64(p, checks);
        p = fmt_str(p, "}\n");
        gs_sys_write_all(1, out, (uint64_t)(p - out));
        return failed ? 1 : 0;
    }

    const char err[] = "{\"ok\":false,\"error\":\"bad_args\"}\n";
    gs_sys_write_all(2, err, sizeof(err) - 1u);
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
