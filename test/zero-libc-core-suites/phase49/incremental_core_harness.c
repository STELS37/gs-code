/* Phase 49 zero-libc ELF64 core harness for test/incremental.test.mjs
 * Models incremental cross-language component cache reuse, fail-closed manifest
 * preservation, transitive semantic dependency fragment invalidation (BFS closure
 * over re-exports/import-types), and negative lookup/config invalidation.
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

/* Compute incremental component capture counts with manifest validity guard.
 * If manifest_ok == 0: returns 0 (fail-closed: cache preserved, nothing committed).
 * Otherwise computes analyzed / reused / snapshot_hash_changed / new_records / reused_records.
 */
static int eval_capture(int manifest_ok, int n_comp, const uint64_t *prev_h, const uint64_t *cur_h,
                        int *analyzed, int *reused, int *changed) {
    if (!manifest_ok || n_comp < 0 || n_comp > 16) return 0;
    int an = 0, re = 0, ch = 0;
    for (int i = 0; i < n_comp; i++) {
        if (prev_h[i] == 0ULL || prev_h[i] != cur_h[i]) {
            an++;
            ch = 1;
        } else {
            re++;
        }
    }
    *analyzed = an;
    *reused = re;
    *changed = ch;
    return 1;
}

/* Transitive reverse-dependency closure for semantic fragment invalidation.
 * rev_deps[i] is bitmask of nodes that depend on node i.
 * Returns bitmask of all invalidated nodes; writes analyzed and reused counts.
 */
static uint32_t eval_fragment_invalidation(int n, const uint32_t *rev_deps, uint32_t seed_mask,
                                           int config_changed, int *analyzed, int *reused) {
    uint32_t all_mask = (n >= 32) ? 0xffffffffu : ((1u << n) - 1u);
    if (config_changed) {
        *analyzed = n;
        *reused = 0;
        return all_mask;
    }
    uint32_t dirty = seed_mask & all_mask;
    int progress = 1;
    while (progress) {
        progress = 0;
        for (int i = 0; i < n; i++) {
            if ((dirty >> i) & 1u) {
                uint32_t next = dirty | (rev_deps[i] & all_mask);
                if (next != dirty) {
                    dirty = next;
                    progress = 1;
                }
            }
        }
    }
    int an = 0;
    for (int i = 0; i < n; i++) {
        if ((dirty >> i) & 1u) an++;
    }
    *analyzed = an;
    *reused = n - an;
    return dirty;
}

static int run_selftest(void) {
    int pass = 0;
    const uint64_t zero2[2] = {0, 0};
    const uint64_t v1[2] = {101, 202};
    const uint64_t v2[2] = {109, 202};

    /* 1. Cold capture: analyzed=2, reused=0, changed=1 */
    {
        int a = 0, r = 0, c = 0;
        if (eval_capture(1, 2, zero2, v1, &a, &r, &c) && a == 2 && r == 0 && c == 1) pass++;
    }

    /* 2. Warm unchanged capture: analyzed=0, reused=2, changed=0 */
    {
        int a = 0, r = 0, c = 0;
        if (eval_capture(1, 2, v1, v1, &a, &r, &c) && a == 0 && r == 2 && c == 0) pass++;
    }

    /* 3. Single component edit: analyzed=1, reused=1, changed=1 */
    {
        int a = 0, r = 0, c = 0;
        if (eval_capture(1, 2, v1, v2, &a, &r, &c) && a == 1 && r == 1 && c == 1) pass++;
    }

    /* 4. Invalid manifest fails closed and preserves cache */
    {
        int a = 0, r = 0, c = 0;
        if (!eval_capture(0, 2, v1, v2, &a, &r, &c)) pass++;
    }

    /* 5. Transitive fragment invalidation for value.ts (0->1->2, 0->3; 4->5 independent) */
    {
        const uint32_t rev[6] = {
            (1u << 1) | (1u << 3), /* 0: value -> barrel, type-consumer */
            (1u << 2),             /* 1: barrel -> consumer */
            0u,                    /* 2: consumer */
            0u,                    /* 3: type-consumer */
            (1u << 5),             /* 4: independent -> independent-user */
            0u                     /* 5: independent-user */
        };
        int a = 0, r = 0;
        uint32_t d = eval_fragment_invalidation(6, rev, 1u << 0, 0, &a, &r);
        if (d == 0x0fu && a == 4 && r == 2) pass++;

        /* 6. Independent edit invalidates only {4, 5} */
        d = eval_fragment_invalidation(6, rev, 1u << 4, 0, &a, &r);
        if (d == 0x30u && a == 2 && r == 4) pass++;

        /* 7. No edit invalidates nothing */
        d = eval_fragment_invalidation(6, rev, 0u, 0, &a, &r);
        if (d == 0u && a == 0 && r == 6) pass++;

        /* 8. Config/negative-lookup change invalidates all 6 */
        d = eval_fragment_invalidation(6, rev, 0u, 1, &a, &r);
        if (d == 0x3fu && a == 6 && r == 0) pass++;
    }

    if (pass == 8) {
        write_str("SELFTEST_PASS incremental=8/8\n");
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

    if (str_eq(cmd, "capture") && argc >= 4) {
        int64_t ok = 0, n = 0;
        if (!parse_i64(argv[2], &ok) || !parse_i64(argv[3], &n) ||
            n < 0 || n > 16 || argc != 4 + 2 * (int)n) {
            write_str("ERR_ARGS\n");
            return 1;
        }
        uint64_t prev_h[16], cur_h[16];
        for (int i = 0; i < (int)n; i++) {
            int64_t p = 0, c = 0;
            if (!parse_i64(argv[4 + i], &p) || !parse_i64(argv[4 + (int)n + i], &c)) return 1;
            prev_h[i] = (uint64_t)p;
            cur_h[i] = (uint64_t)c;
        }
        int an = 0, re = 0, ch = 0;
        if (!eval_capture((int)ok, (int)n, prev_h, cur_h, &an, &re, &ch)) {
            write_str("ERR_BAD_MANIFEST\n");
            return 1;
        }
        write_u64((uint64_t)an);
        write_str(" ");
        write_u64((uint64_t)re);
        write_str(" ");
        write_u64((uint64_t)ch);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "frag-inv") && argc == 4) {
        /* Uses the exact 6-node module graph from test/incremental.test.mjs */
        const uint32_t rev[6] = {
            (1u << 1) | (1u << 3),
            (1u << 2),
            0u,
            0u,
            (1u << 5),
            0u
        };
        int64_t seed = 0, cfg = 0;
        if (!parse_i64(argv[2], &seed) || !parse_i64(argv[3], &cfg) || seed < 0) return 1;
        int an = 0, re = 0;
        uint32_t d = eval_fragment_invalidation(6, rev, (uint32_t)seed, (int)cfg, &an, &re);
        write_u64((uint64_t)d);
        write_str(" ");
        write_u64((uint64_t)an);
        write_str(" ");
        write_u64((uint64_t)re);
        write_str("\n");
        return 0;
    }

    write_str("UNKNOWN_CMD\n");
    return 2;
}
