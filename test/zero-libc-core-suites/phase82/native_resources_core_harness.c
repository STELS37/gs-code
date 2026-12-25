/* Phase 82 zero-libc ELF64 core harness for test/native-resources.test.mjs
 * Models shared resource pool accounting: budget enforcement, pinned vs
 * reclaimable bytes, over-budget tracking during active staging/reads, and
 * priority-ordered reclamation (relation-index reclaimed before compact
 * reusable proof-evidence and relation-result caches).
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

typedef struct {
    uint64_t total_after;
    uint64_t reclaimed;
    uint64_t over_budget;
    uint64_t idx_after;
    uint64_t pack_after;
    uint64_t res_after;
    uint64_t ev_after;
} ReclaimPlan;

/* Reclaim priority: relation-index -> proof-pack-decode -> relation-result -> proof-evidence.
 * Pinned bytes cannot be reclaimed.
 */
static ReclaimPlan reclaim_pool(uint64_t budget, uint64_t pinned,
                                uint64_t idx, uint64_t pack, uint64_t res, uint64_t ev) {
    ReclaimPlan r;
    r.idx_after = idx;
    r.pack_after = pack;
    r.res_after = res;
    r.ev_after = ev;
    r.reclaimed = 0;

    uint64_t reclaimable = idx + pack + res + ev;
    uint64_t total = pinned + reclaimable;
    if (total > budget) {
        uint64_t need = total - budget;
        uint64_t take;

        take = (r.idx_after < need) ? r.idx_after : need;
        r.idx_after -= take; need -= take; r.reclaimed += take;

        take = (r.pack_after < need) ? r.pack_after : need;
        r.pack_after -= take; need -= take; r.reclaimed += take;

        take = (r.res_after < need) ? r.res_after : need;
        r.res_after -= take; need -= take; r.reclaimed += take;

        take = (r.ev_after < need) ? r.ev_after : need;
        r.ev_after -= take; need -= take; r.reclaimed += take;
    }
    r.total_after = pinned + r.idx_after + r.pack_after + r.res_after + r.ev_after;
    r.over_budget = (r.total_after > budget) ? (r.total_after - budget) : 0;
    return r;
}

static int run_selftest(void) {
    int ok = 0;
    ReclaimPlan r;

    /* 1. Under budget: nothing reclaimed */
    r = reclaim_pool(1000, 100, 200, 100, 50, 50);
    if (r.reclaimed == 0 && r.total_after == 500 && r.over_budget == 0) ok++;
    /* 2. Zero budget with no pins: everything reclaimed */
    r = reclaim_pool(0, 0, 200, 100, 50, 50);
    if (r.reclaimed == 400 && r.total_after == 0 && r.over_budget == 0) ok++;
    /* 3. Zero budget with pinned bytes: pins survive, over_budget = pinned */
    r = reclaim_pool(0, 300, 200, 100, 50, 50);
    if (r.reclaimed == 400 && r.total_after == 300 && r.over_budget == 300) ok++;
    /* 4. Priority: relation-index reclaimed before proof-evidence/relation-result */
    r = reclaim_pool(200, 0, 300, 50, 50, 100);
    if (r.idx_after == 0 && r.pack_after == 50 && r.res_after == 50 && r.ev_after == 100 && r.over_budget == 0) ok++;
    /* 5. Spill into proof-pack-decode after relation-index exhausted */
    r = reclaim_pool(160, 0, 300, 50, 50, 100);
    if (r.idx_after == 0 && r.pack_after == 10 && r.res_after == 50 && r.ev_after == 100) ok++;
    /* 6. Spill into relation-result while keeping proof-evidence */
    r = reclaim_pool(120, 0, 300, 50, 50, 100);
    if (r.idx_after == 0 && r.pack_after == 0 && r.res_after == 20 && r.ev_after == 100) ok++;
    /* 7. Partial proof-evidence reclaim only as last resort */
    r = reclaim_pool(40, 0, 100, 100, 100, 100);
    if (r.idx_after == 0 && r.pack_after == 0 && r.res_after == 0 && r.ev_after == 40) ok++;
    /* 8. Exact budget match: zero over_budget, zero reclaim */
    r = reclaim_pool(500, 100, 100, 100, 100, 100);
    if (r.reclaimed == 0 && r.total_after == 500 && r.over_budget == 0) ok++;

    write_str("SELFTEST_PASS ");
    write_u64((uint64_t)ok);
    write_str("/8\n");
    return (ok == 8) ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 8 && str_eq(argv[1], "reclaim")) {
        uint64_t budget = 0, pinned = 0, idx = 0, pack = 0, res = 0, ev = 0;
        if (!parse_u64(argv[2], &budget) || !parse_u64(argv[3], &pinned) ||
            !parse_u64(argv[4], &idx) || !parse_u64(argv[5], &pack) ||
            !parse_u64(argv[6], &res) || !parse_u64(argv[7], &ev)) {
            write_str("ERR\n");
            return 2;
        }
        ReclaimPlan r = reclaim_pool(budget, pinned, idx, pack, res, ev);
        write_str("total="); write_u64(r.total_after);
        write_str(" reclaimed="); write_u64(r.reclaimed);
        write_str(" over="); write_u64(r.over_budget);
        write_str(" left="); write_u64(r.idx_after);
        write_str(","); write_u64(r.pack_after);
        write_str(","); write_u64(r.res_after);
        write_str(","); write_u64(r.ev_after);
        write_str("\n");
        return 0;
    }
    write_str("USAGE: --selftest | reclaim <budget> <pinned> <idx> <pack> <res> <ev>\n");
    return 2;
}
