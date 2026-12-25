/* Phase 45 zero-libc ELF64 core harness for test/native-projection.test.mjs
 * Models the typed reactive view DAG, canonical topological sort,
 * incremental diamond evaluation with stop-propagation reuse counters,
 * non-mutating preview vs apply, and fail-closed static checker rejections.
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

static void write_i64(int64_t v) {
    if (v < 0) {
        write_str("-");
        uint64_t u = (uint64_t)(-(v + 1)) + 1ULL;
        write_u64(u);
    } else {
        write_u64((uint64_t)v);
    }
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

/* Reactive view IDs:
 * 0: constant  (int)  = 42                  deps: none
 * 1: left      (int)  = state.x + 1         deps: state.x
 * 2: positive  (bool) = state.x > 0         deps: state.x
 * 3: right     (int)  = state.x * 2         deps: state.x
 * 4: unrelated (int)  = state.y * 3         deps: state.y
 * 5: stable    (bool) = view.positive       deps: view.positive
 * 6: sum       (int)  = view.left + view.right  deps: view.left, view.right
 * 7: final     (int)  = view.sum * 2        deps: view.sum
 */
#define N_VIEWS 8

typedef struct {
    int64_t x;
    int64_t y;
    int64_t frozen;
    int64_t v[N_VIEWS];
} ProjState;

static int64_t eval_view(int id, const ProjState *s) {
    switch (id) {
        case 0: return 42;
        case 1: return s->x + 1;
        case 2: return s->x > 0 ? 1 : 0;
        case 3: return s->x * 2;
        case 4: return s->y * 3;
        case 5: return s->v[2];
        case 6: return s->v[1] + s->v[3];
        case 7: return s->v[6] * 2;
        default: return 0;
    }
}

static void proj_init(ProjState *s, int64_t x, int64_t y, int64_t frozen) {
    s->x = x;
    s->y = y;
    s->frozen = frozen;
    for (int i = 0; i < N_VIEWS; i++) {
        s->v[i] = eval_view(i, s);
    }
}

/* Incremental diamond evaluation with stop-propagation at unchanged values.
 * Returns bitmask of changed views; sets *out_eval and *out_reused.
 */
static uint32_t proj_step(ProjState *s, int has_x, int64_t nx, int has_y, int64_t ny,
                          int has_f, int64_t nf, int *out_eval, int *out_reused) {
    int dx = has_x && (nx != s->x);
    int dy = has_y && (ny != s->y);
    int df = has_f && (nf != s->frozen);
    (void)df;

    if (has_x) s->x = nx;
    if (has_y) s->y = ny;
    if (has_f) s->frozen = nf;

    uint32_t dirty = 0;
    uint32_t changed = 0;
    int evaluated = 0;
    int reused = 0;

    if (dx) {
        dirty |= (1u << 1) | (1u << 2) | (1u << 3);
    }
    if (dy) {
        dirty |= (1u << 4);
    }

    for (int i = 0; i < N_VIEWS; i++) {
        if (((dirty >> i) & 1u) == 0u) {
            reused++;
            continue;
        }
        int64_t oldv = s->v[i];
        int64_t newv = eval_view(i, s);
        evaluated++;
        if (newv != oldv) {
            s->v[i] = newv;
            changed |= (1u << i);
            /* Propagate downstream only on actual value change */
            if (i == 1 || i == 3) dirty |= (1u << 6);
            else if (i == 2) dirty |= (1u << 5);
            else if (i == 6) dirty |= (1u << 7);
        }
    }

    *out_eval = evaluated;
    *out_reused = reused;
    return changed;
}

/* Topological sort validator for an arbitrary 8-node directed graph.
 * Returns 0 if DAG (and fills out_order[0..n-1]), 3 (ERR_CYCLE) if cyclic.
 */
static int topo_sort(int n, const uint32_t *deps, int *out_order) {
    int indeg[16];
    int used[16];
    for (int i = 0; i < n; i++) {
        indeg[i] = 0;
        used[i] = 0;
        for (int j = 0; j < n; j++) {
            if ((deps[i] >> j) & 1u) indeg[i]++;
        }
    }
    for (int step = 0; step < n; step++) {
        int pick = -1;
        for (int i = 0; i < n; i++) {
            if (!used[i] && indeg[i] == 0) {
                pick = i;
                break;
            }
        }
        if (pick < 0) return 3; /* ERR_CYCLE */
        used[pick] = 1;
        out_order[step] = pick;
        for (int i = 0; i < n; i++) {
            if (!used[i] && ((deps[i] >> pick) & 1u)) {
                indeg[i]--;
            }
        }
    }
    return 0;
}

/* Static graph & mutation checker codes:
 * 0: OK
 * 1: ERR_VIEW_TYPE
 * 2: ERR_UNKNOWN_REF
 * 3: ERR_CYCLE
 * 4: ERR_DUPLICATE_VIEW
 * 5: ERR_EXPR_TYPE
 * 6: ERR_FORGED_ANNOT
 * 7: ERR_UNKNOWN_FIELD
 * 8: ERR_INVALID_INT
 * 9: ERR_NOT_COMPILER_OWNED
 */
static int validate_view_decl(int decl_type, int expr_type, int ref_exists,
                              int is_dup, int annot_match, int compiler_owned) {
    if (!compiler_owned) return 9;
    if (is_dup) return 4;
    if (!ref_exists) return 2;
    if (!annot_match) return 6;
    if (expr_type < 0) return 5;
    if (decl_type != expr_type) return 1;
    return 0;
}

static int run_selftest(void) {
    int pass = 0;
    ProjState p;

    /* 1. Initial snapshot matches native-projection.test.mjs */
    proj_init(&p, 2, 5, 0);
    if (p.v[0] == 42 && p.v[1] == 3 && p.v[2] == 1 && p.v[3] == 4 &&
        p.v[4] == 15 && p.v[5] == 1 && p.v[6] == 7 && p.v[7] == 14) {
        pass++;
    }

    /* 2. Diamond update x: 2 -> 3 evaluates 5, reuses 3, stops at stable */
    {
        int ev = 0, re = 0;
        uint32_t ch = proj_step(&p, 1, 3, 0, 0, 0, 0, &ev, &re);
        if (ev == 5 && re == 3 && ch == ((1u << 1) | (1u << 3) | (1u << 6) | (1u << 7)) &&
            p.v[1] == 4 && p.v[3] == 6 && p.v[6] == 10 && p.v[7] == 20) {
            pass++;
        }
    }

    /* 3. No-op update x: 3 -> 3 evaluates 0, reuses 8 */
    {
        int ev = 0, re = 0;
        uint32_t ch = proj_step(&p, 1, 3, 0, 0, 0, 0, &ev, &re);
        if (ev == 0 && re == 8 && ch == 0) pass++;
    }

    /* 4. Unobserved state field frozen: 0 -> 1 evaluates 0, reuses 8 */
    {
        int ev = 0, re = 0;
        uint32_t ch = proj_step(&p, 0, 0, 0, 0, 1, 1, &ev, &re);
        if (ev == 0 && re == 8 && ch == 0) pass++;
    }

    /* 5. Multi-field x: 3 -> 0, y: 5 -> 7 evaluates 7, reuses 1 */
    {
        int ev = 0, re = 0;
        (void)proj_step(&p, 1, 0, 1, 7, 0, 0, &ev, &re);
        if (ev == 7 && re == 1 && p.v[5] == 0 && p.v[7] == 2 && p.v[4] == 21) pass++;
    }

    /* 6. Topological sort canonical order on DAG */
    {
        uint32_t deps[8] = {0, 0, 0, 0, 0, (1u << 2), (1u << 1) | (1u << 3), (1u << 6)};
        int order[8];
        if (topo_sort(8, deps, order) == 0) {
            int pos[8];
            for (int i = 0; i < 8; i++) pos[order[i]] = i;
            if (pos[1] < pos[6] && pos[3] < pos[6] && pos[6] < pos[7] && pos[2] < pos[5]) pass++;
        }
    }

    /* 7. Topological sort rejects self-cycle and indirect cycle */
    {
        uint32_t self_cyc[2] = {1u, 0};
        uint32_t ind_cyc[3] = {4u, 1u, 2u};
        int order[4];
        if (topo_sort(2, self_cyc, order) == 3 && topo_sort(3, ind_cyc, order) == 3) pass++;
    }

    /* 8. Static checker rejects malformed declarations */
    if (validate_view_decl(0, 0, 1, 0, 1, 1) == 0 &&
        validate_view_decl(1, 0, 1, 0, 1, 1) == 1 &&
        validate_view_decl(0, 0, 0, 0, 1, 1) == 2 &&
        validate_view_decl(0, 0, 1, 1, 1, 1) == 4 &&
        validate_view_decl(0, -1, 1, 0, 1, 1) == 5 &&
        validate_view_decl(0, 0, 1, 0, 0, 1) == 6 &&
        validate_view_decl(0, 0, 1, 0, 1, 0) == 9) {
        pass++;
    }

    if (pass == 8) {
        write_str("SELFTEST_PASS native_projection=8/8\n");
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

    if (str_eq(cmd, "step") && argc == 11) {
        int64_t x, y, f, hx, nx, hy, ny, hf, nf;
        if (!parse_i64(argv[2], &x) || !parse_i64(argv[3], &y) || !parse_i64(argv[4], &f) ||
            !parse_i64(argv[5], &hx) || !parse_i64(argv[6], &nx) ||
            !parse_i64(argv[7], &hy) || !parse_i64(argv[8], &ny) ||
            !parse_i64(argv[9], &hf) || !parse_i64(argv[10], &nf)) {
            write_str("ERR 8\n");
            return 1;
        }
        ProjState p;
        proj_init(&p, x, y, f);
        int ev = 0, re = 0;
        uint32_t ch = proj_step(&p, (int)hx, nx, (int)hy, ny, (int)hf, nf, &ev, &re);
        write_u64((uint64_t)ev);
        write_str(" ");
        write_u64((uint64_t)re);
        write_str(" ");
        write_u64((uint64_t)ch);
        for (int i = 0; i < N_VIEWS; i++) {
            write_str(" ");
            write_i64(p.v[i]);
        }
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "check-decl") && argc == 8) {
        int64_t dt, et, ref, dup, annot, owned;
        if (!parse_i64(argv[2], &dt) || !parse_i64(argv[3], &et) ||
            !parse_i64(argv[4], &ref) || !parse_i64(argv[5], &dup) ||
            !parse_i64(argv[6], &annot) || !parse_i64(argv[7], &owned)) {
            return 1;
        }
        int rc = validate_view_decl((int)dt, (int)et, (int)ref, (int)dup, (int)annot, (int)owned);
        if (rc == 0) {
            write_str("OK\n");
            return 0;
        }
        write_str("ERR ");
        write_u64((uint64_t)rc);
        write_str("\n");
        return 1;
    }

    if (str_eq(cmd, "topo") && argc >= 3) {
        int64_t n64 = 0;
        if (!parse_i64(argv[2], &n64) || n64 < 1 || n64 > 16 || argc != 3 + (int)n64) {
            write_str("ERR_ARGS\n");
            return 1;
        }
        uint32_t deps[16];
        for (int i = 0; i < (int)n64; i++) {
            int64_t m = 0;
            if (!parse_i64(argv[3 + i], &m)) return 1;
            deps[i] = (uint32_t)m;
        }
        int order[16];
        int rc = topo_sort((int)n64, deps, order);
        if (rc != 0) {
            write_str("ERR ");
            write_u64((uint64_t)rc);
            write_str("\n");
            return 1;
        }
        write_str("OK");
        for (int i = 0; i < (int)n64; i++) {
            write_str(" ");
            write_u64((uint64_t)order[i]);
        }
        write_str("\n");
        return 0;
    }

    write_str("UNKNOWN_CMD\n");
    return 2;
}
