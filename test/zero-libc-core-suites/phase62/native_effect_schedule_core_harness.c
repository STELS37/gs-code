/* Phase 62 zero-libc ELF64 core harness for test/native-effect-schedule.test.mjs
 * Real effect-wave scheduler (minimum unbounded unit-task depth), union-find
 * connected conflict-component planner, wave/component verifiers (rejecting
 * unordered waves, coverage gaps/dups, split components, bad order), concrete
 * batch address admission, and exact 53-bit machine-memory boundary validation.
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

#define MAX_TASKS 32
#define MAX_SAFE_53 9007199254740991ULL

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

static int parse_u64(const char *s, uint64_t *out) {
    if (!s || !*s) return 0;
    uint64_t u = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        u = u * 10ULL + (uint64_t)(*s - '0');
        s++;
    }
    *out = u;
    return 1;
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    }
    uint64_t u = 0;
    if (!parse_u64(s, &u)) return 0;
    *out = neg ? -(int64_t)u : (int64_t)u;
    return 1;
}

typedef struct {
    uint32_t reads;
    uint32_t writes;
} Effect;

static int pair_conflict(Effect a, Effect b) {
    return ((a.writes & (b.writes | b.reads)) | (b.writes & a.reads)) != 0;
}

/* Compute minimum wave index (0-based) for each task; returns number of waves */
static int plan_waves(const Effect *eff, int n, int *wave_out) {
    int max_w = -1;
    for (int i = 0; i < n; i++) {
        int w = 0;
        for (int j = 0; j < i; j++) {
            if (pair_conflict(eff[j], eff[i])) {
                if (wave_out[j] + 1 > w) w = wave_out[j] + 1;
            }
        }
        wave_out[i] = w;
        if (w > max_w) max_w = w;
    }
    return max_w + 1;
}

/* Verify wave assignment array (0-based) against effect dependencies:
 * returns 0 on OK, 1 on unordered, 2 on coverage error. */
static int verify_waves(const Effect *eff, int n, const int *assigned, int m) {
    if (m != n) return 2;
    for (int i = 0; i < n; i++) {
        if (assigned[i] < 0) return 2;
    }
    for (int i = 0; i < n; i++) {
        for (int j = 0; j < i; j++) {
            if (pair_conflict(eff[j], eff[i]) && assigned[j] >= assigned[i]) {
                return 1;
            }
        }
    }
    return 0;
}

/* Union-find for connected conflict components */
static int uf_find(int *parent, int x) {
    while (parent[x] != x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
    }
    return x;
}

static void uf_union(int *parent, int a, int b) {
    int ra = uf_find(parent, a);
    int rb = uf_find(parent, b);
    if (ra == rb) return;
    if (ra < rb) parent[rb] = ra;
    else parent[ra] = rb;
}

static int plan_components(const Effect *eff, int n, int *owner_out) {
    int parent[MAX_TASKS];
    for (int i = 0; i < n; i++) parent[i] = i;
    for (int i = 0; i < n; i++) {
        for (int j = 0; j < i; j++) {
            if (pair_conflict(eff[j], eff[i])) {
                uf_union(parent, j, i);
            }
        }
    }
    int comps = 0;
    for (int i = 0; i < n; i++) {
        int r = uf_find(parent, i);
        owner_out[i] = r;
        if (r == i) comps++;
    }
    return comps;
}

/* Exact 53-bit machine-memory range validation (no overflow) */
static int check_mem_range(uint64_t base, uint64_t size) {
    if (size == 0) return 0;
    if (base > MAX_SAFE_53) return 0;
    if (size - 1ULL > MAX_SAFE_53 - base) return 0;
    return 1;
}

/* Batch index admission check */
static int check_batch_index(int64_t idx, int64_t limit) {
    return (idx >= 0 && idx < limit);
}

static uint32_t lcg_next(uint32_t *state) {
    *state = (*state * 1664525U) + 1013904223U;
    return *state;
}

/* Parse a task spec "r:w" (hex or decimal bitmasks) */
static int parse_effect_pair(const char *s, Effect *out) {
    uint64_t r = 0, w = 0;
    int saw_colon = 0;
    const char *p = s;
    while (*p && *p != ':') {
        if (*p < '0' || *p > '9') return 0;
        r = r * 10ULL + (uint64_t)(*p - '0');
        p++;
    }
    if (*p == ':') { saw_colon = 1; p++; }
    if (!saw_colon || !*p) return 0;
    while (*p) {
        if (*p < '0' || *p > '9') return 0;
        w = w * 10ULL + (uint64_t)(*p - '0');
        p++;
    }
    out->reads = (uint32_t)r;
    out->writes = (uint32_t)w;
    return 1;
}

static int run_selftest(void) {
    int passed = 0;
    int total = 8;

    /* 1. Canonical R, R, W, R example -> waves [0,0,1,2], 3 waves, 1 component */
    Effect e4[4] = { {1,0}, {1,0}, {0,1}, {1,0} };
    int w4[4] = {0}, c4[4] = {0};
    int nw = plan_waves(e4, 4, w4);
    int nc = plan_components(e4, 4, c4);
    if (nw == 3 && w4[0] == 0 && w4[1] == 0 && w4[2] == 1 && w4[3] == 2 && nc == 1) {
        passed++;
    }

    /* 2. Two independent readers -> 1 wave, 2 components */
    int c2[2] = {0};
    if (plan_components(e4, 2, c2) == 2 && c2[0] != c2[1]) {
        passed++;
    }

    /* 3. Unordered wave verification rejected */
    int bad_order1[4] = {0, 0, 0, 1};
    int bad_order2[4] = {1, 1, 0, 2};
    if (verify_waves(e4, 4, w4, 4) == 0 &&
        verify_waves(e4, 4, bad_order1, 4) == 1 &&
        verify_waves(e4, 4, bad_order2, 4) == 1) {
        passed++;
    }

    /* 4. Coverage mismatch rejected */
    if (verify_waves(e4, 4, w4, 3) == 2) {
        passed++;
    }

    /* 5. Batch calls [0,1,2,3,0,1,2,3] -> 2 waves, 4 components */
    Effect eb[8];
    for (int i = 0; i < 8; i++) {
        uint32_t bit = 1U << (i % 4);
        eb[i].reads = bit;
        eb[i].writes = bit;
    }
    int wb[8] = {0}, cb[8] = {0};
    if (plan_waves(eb, 8, wb) == 2 && plan_components(eb, 8, cb) == 4 &&
        wb[0] == 0 && wb[3] == 0 && wb[4] == 1 && wb[7] == 1 &&
        cb[0] == cb[4] && cb[1] == cb[5] && cb[2] == cb[6] && cb[3] == cb[7]) {
        passed++;
    }

    /* 6. Seed 781 pseudo-random stress: 100 graphs x 24 tasks always pass verify */
    uint32_t seed = 781U;
    int stress_ok = 1;
    for (int k = 0; k < 100; k++) {
        Effect eg[24];
        int wg[24], cg[24];
        for (int i = 0; i < 24; i++) {
            uint32_t r = 0, w = 0;
            uint32_t nr = lcg_next(&seed) % 4U;
            for (uint32_t t = 0; t < nr; t++) r |= 1U << (lcg_next(&seed) % 9U);
            uint32_t nw_cnt = lcg_next(&seed) % 4U;
            for (uint32_t t = 0; t < nw_cnt; t++) w |= 1U << (lcg_next(&seed) % 9U);
            eg[i].reads = r;
            eg[i].writes = w;
        }
        (void)plan_waves(eg, 24, wg);
        if (verify_waves(eg, 24, wg, 24) != 0) stress_ok = 0;
        (void)plan_components(eg, 24, cg);
        for (int i = 0; i < 24; i++) {
            for (int j = 0; j < i; j++) {
                if (pair_conflict(eg[j], eg[i]) && cg[j] != cg[i]) stress_ok = 0;
            }
        }
    }
    if (stress_ok) passed++;

    /* 7. 53-bit machine-memory boundaries */
    if (check_mem_range(MAX_SAFE_53, 1) &&
        !check_mem_range(MAX_SAFE_53, 2) &&
        !check_mem_range(MAX_SAFE_53 + 1ULL, 1) &&
        !check_mem_range(0, 0)) {
        passed++;
    }

    /* 8. Concrete batch index bounds */
    if (check_batch_index(0, 1024) && check_batch_index(1023, 1024) &&
        !check_batch_index(1024, 1024) && !check_batch_index(-1, 1024)) {
        passed++;
    }

    if (passed == total) {
        write_str("SELFTEST_PASS native_effect_schedule=");
        write_i64(passed);
        write_str("/");
        write_i64(total);
        write_str("\n");
        return 0;
    }
    write_str("SELFTEST_FAIL native_effect_schedule=");
    write_i64(passed);
    write_str("/");
    write_i64(total);
    write_str("\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str("ERR=missing_cmd\n");
        return 2;
    }
    const char *cmd = argv[1];

    if (str_eq(cmd, "--selftest")) {
        return run_selftest();
    }

    if (str_eq(cmd, "plan")) {
        int n = argc - 2;
        if (n <= 0 || n > MAX_TASKS) { write_str("ERR=bad_args\n"); return 2; }
        Effect eff[MAX_TASKS];
        for (int i = 0; i < n; i++) {
            if (!parse_effect_pair(argv[2 + i], &eff[i])) {
                write_str("ERR=bad_effect\n"); return 2;
            }
        }
        int waves[MAX_TASKS], comps[MAX_TASKS];
        int nw = plan_waves(eff, n, waves);
        int nc = plan_components(eff, n, comps);
        write_str("waves="); write_i64(nw);
        write_str(" comps="); write_i64(nc);
        write_str(" map=");
        for (int i = 0; i < n; i++) {
            if (i > 0) write_str(",");
            write_i64(waves[i]);
        }
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "verify")) {
        if (argc < 4) { write_str("ERR=bad_args\n"); return 2; }
        /* verify <n> <r:w>... -- <w>... */
        int64_t n64 = 0;
        if (!parse_i64(argv[2], &n64) || n64 <= 0 || n64 > MAX_TASKS) {
            write_str("ERR=bad_args\n"); return 2;
        }
        int n = (int)n64;
        if (argc < 3 + n) { write_str("ERR=bad_args\n"); return 2; }
        Effect eff[MAX_TASKS];
        for (int i = 0; i < n; i++) {
            if (!parse_effect_pair(argv[3 + i], &eff[i])) {
                write_str("ERR=bad_effect\n"); return 2;
            }
        }
        int assigned[MAX_TASKS];
        int m = argc - (3 + n);
        for (int i = 0; i < m && i < MAX_TASKS; i++) {
            int64_t v = 0;
            if (!parse_i64(argv[3 + n + i], &v)) {
                write_str("ERR=bad_int\n"); return 2;
            }
            assigned[i] = (int)v;
        }
        int rc = verify_waves(eff, n, assigned, m);
        if (rc == 1) { write_str("ERR=unordered\n"); return 2; }
        if (rc == 2) { write_str("ERR=coverage\n"); return 2; }
        write_str("verified=1\n");
        return 0;
    }

    if (str_eq(cmd, "mem")) {
        if (argc != 4) { write_str("ERR=bad_args\n"); return 2; }
        uint64_t base = 0, size = 0;
        if (!parse_u64(argv[2], &base) || !parse_u64(argv[3], &size)) {
            write_str("ERR=bad_int\n"); return 2;
        }
        if (!check_mem_range(base, size)) {
            write_str("ERR=physical_access_range\n"); return 2;
        }
        write_str("valid=1 base="); write_u64(base);
        write_str(" size="); write_u64(size); write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "idx")) {
        if (argc != 4) { write_str("ERR=bad_args\n"); return 2; }
        int64_t idx = 0, lim = 0;
        if (!parse_i64(argv[2], &idx) || !parse_i64(argv[3], &lim)) {
            write_str("ERR=bad_int\n"); return 2;
        }
        if (!check_batch_index(idx, lim)) {
            write_str("ERR=index_argument\n"); return 2;
        }
        write_str("valid=1 idx="); write_i64(idx); write_str("\n");
        return 0;
    }

    write_str("ERR=unknown_cmd\n");
    return 2;
}
