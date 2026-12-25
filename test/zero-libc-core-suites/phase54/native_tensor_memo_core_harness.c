/* Phase 54 zero-libc ELF64 core harness for test/native-tensor-memo.test.mjs
 * Models raw IEEE-754 f32 semantic memoization keys (+0 vs -0 bit-exact, order-sensitive),
 * exceptional (Inf/NaN) shared-contraction scoping, bounded-identity indexed utility
 * priority queue (priority, insertion_order), and adaptive byte-budget admission/eviction.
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

static void write_hex64(uint64_t v) {
    static const char hex[] = "0123456789abcdef";
    char buf[16];
    for (int i = 15; i >= 0; i--) {
        buf[i] = hex[v & 0xFULL];
        v >>= 4;
    }
    (void)gs_sys_write(1, buf, 16ULL);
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

static uint64_t fnv1a_u32(uint64_t h, uint32_t v) {
    for (int i = 0; i < 4; i++) {
        h ^= (uint64_t)(v & 0xFFU);
        h *= 1099511628211ULL;
        v >>= 8;
    }
    return h;
}

static int is_finite_f32(uint32_t bits) {
    return ((bits >> 23) & 0xFFU) != 0xFFU;
}

static uint64_t memo_key(uint32_t op, uint32_t a_bits, uint32_t b_bits) {
    uint64_t h = 14695981039346656037ULL;
    h = fnv1a_u32(h, op);
    h = fnv1a_u32(h, a_bits);
    h = fnv1a_u32(h, b_bits);
    return h;
}

#define Q_KEYS 97

typedef struct {
    int present[Q_KEYS];
    uint32_t prio[Q_KEYS];
    uint64_t order[Q_KEYS];
    uint64_t next_order;
    uint32_t size;
} util_queue_t;

static void q_init(util_queue_t *q) {
    for (int i = 0; i < Q_KEYS; i++) {
        q->present[i] = 0;
        q->prio[i] = 0;
        q->order[i] = 0;
    }
    q->next_order = 0;
    q->size = 0;
}

static void q_set(util_queue_t *q, uint32_t key, uint32_t prio) {
    if (!q->present[key]) {
        q->present[key] = 1;
        q->size++;
    }
    q->prio[key] = prio;
    q->order[key] = ++q->next_order;
}

static void q_remove(util_queue_t *q, uint32_t key) {
    if (q->present[key]) {
        q->present[key] = 0;
        q->size--;
    }
}

static int q_pop(util_queue_t *q, uint32_t *out_key, uint32_t *out_prio) {
    int best = -1;
    for (int i = 0; i < Q_KEYS; i++) {
        if (!q->present[i]) continue;
        if (best < 0 ||
            q->prio[i] < q->prio[best] ||
            (q->prio[i] == q->prio[best] && q->order[i] < q->order[best])) {
            best = i;
        }
    }
    if (best < 0) return 0;
    *out_key = (uint32_t)best;
    *out_prio = q->prio[best];
    q->present[best] = 0;
    q->size--;
    return 1;
}

static void run_queue_stress(uint32_t steps, uint32_t seed,
                             uint32_t *out_size, uint32_t *out_pops, uint64_t *out_hash) {
    util_queue_t q;
    q_init(&q);
    uint64_t h = 14695981039346656037ULL;
    uint32_t pops = 0;
    for (uint32_t i = 0; i < steps; i++) {
        seed = seed * 1664525U + 1013904223U;
        uint32_t key = seed % Q_KEYS;
        seed = seed * 1664525U + 1013904223U;
        uint32_t op = seed % 3U;
        if (op == 0U) {
            seed = seed * 1664525U + 1013904223U;
            uint32_t prio = seed % 33U;
            q_set(&q, key, prio);
        } else if (op == 1U) {
            q_remove(&q, key);
        } else {
            uint32_t pk = 0, pp = 0;
            if (q_pop(&q, &pk, &pp)) {
                pops++;
                h = fnv1a_u32(h, pk);
                h = fnv1a_u32(h, pp);
            } else {
                h = fnv1a_u32(h, 0xFFFFFFFFU);
            }
        }
    }
    *out_size = q.size;
    *out_pops = pops;
    *out_hash = h;
}

/* Return codes:
 * 0: ADMIT (fits within max_bytes)
 * 1: EVICT_ADMIT (candidate cost > min_evict_cost and cand_bytes <= max_bytes)
 * 2: REJECT_LOW_DENSITY (cost <= min_evict_cost)
 * 3: REJECT_BUDGET (cand_bytes > max_bytes or max_bytes == 0)
 */
static int eval_admit(uint64_t max_bytes, uint64_t used_bytes, uint64_t cand_bytes,
                      uint64_t cand_cost, uint64_t min_evict_cost) {
    if (max_bytes == 0 || cand_bytes > max_bytes) return 3;
    if (used_bytes + cand_bytes <= max_bytes) return 0;
    if (cand_cost > min_evict_cost) return 1;
    return 2;
}

static int run_selftest(void) {
    int pass = 0;

    /* 1. Signed zero distinctness (+0.0 = 0, -0.0 = 0x80000000) */
    if (memo_key(1, 0U, 0x3F800000U) != memo_key(1, 0x80000000U, 0x3F800000U)) pass++;

    /* 2. Operand order sensitivity */
    if (memo_key(2, 0x3F800000U, 0x40000000U) != memo_key(2, 0x40000000U, 0x3F800000U)) pass++;

    /* 3. Finite vs Inf/NaN scoping */
    if (is_finite_f32(0x3F800000U) == 1 &&
        is_finite_f32(0x7F800000U) == 0 &&
        is_finite_f32(0xFF800000U) == 0 &&
        is_finite_f32(0x7FC00000U) == 0) {
        pass++;
    }

    /* 4. Queue FIFO tie-breaking on equal priority */
    util_queue_t q;
    q_init(&q);
    q_set(&q, 10, 5);
    q_set(&q, 3, 5);
    q_set(&q, 7, 2);
    uint32_t pk = 0, pp = 0;
    int ok = 1;
    ok &= q_pop(&q, &pk, &pp) && pk == 7 && pp == 2;
    ok &= q_pop(&q, &pk, &pp) && pk == 10 && pp == 5;
    ok &= q_pop(&q, &pk, &pp) && pk == 3 && pp == 5;
    ok &= !q_pop(&q, &pk, &pp) && q.size == 0;
    if (ok) pass++;

    /* 5. Queue update moves key to later order */
    q_set(&q, 1, 5);
    q_set(&q, 2, 5);
    q_set(&q, 1, 5);
    ok = q_pop(&q, &pk, &pp) && pk == 2;
    if (ok) pass++;

    /* 6. Queue deterministic stress check */
    uint32_t sz1, pops1, sz2, pops2;
    uint64_t h1, h2;
    run_queue_stress(200, 31, &sz1, &pops1, &h1);
    run_queue_stress(200, 31, &sz2, &pops2, &h2);
    if (sz1 == sz2 && pops1 == pops2 && h1 == h2) pass++;

    /* 7. Adaptive admission fits / low-density reject / high-value evict */
    if (eval_admit(6500, 2000, 1024, 1000000, 0) == 0 &&
        eval_admit(6500, 6000, 4096, 10000, 1000000) == 2 &&
        eval_admit(6500, 6000, 4096, 100000000, 1000000) == 1) {
        pass++;
    }

    /* 8. Budget 0 or oversized candidate rejected */
    if (eval_admit(0, 0, 16, 100, 0) == 3 &&
        eval_admit(100, 0, 200, 1000000, 0) == 3) {
        pass++;
    }

    if (pass == 8) {
        write_str("SELFTEST_PASS native_tensor_memo=8/8\n");
        return 0;
    }
    write_str("SELFTEST_FAIL native_tensor_memo=");
    write_i64(pass);
    write_str("/8\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 5 && str_eq(argv[1], "key")) {
        uint64_t op, a, b;
        if (!parse_u64(argv[2], &op) || !parse_u64(argv[3], &a) || !parse_u64(argv[4], &b)) {
            write_str("ERROR invalid args\n");
            return 2;
        }
        uint32_t ab = (uint32_t)a, bb = (uint32_t)b;
        int shared = (is_finite_f32(ab) && is_finite_f32(bb)) ? 1 : 0;
        write_str("KEY hash="); write_hex64(memo_key((uint32_t)op, ab, bb));
        write_str(" shared="); write_i64(shared);
        write_str("\n");
        return 0;
    }
    if (argc == 4 && str_eq(argv[1], "queue")) {
        uint64_t steps, seed;
        if (!parse_u64(argv[2], &steps) || !parse_u64(argv[3], &seed)) {
            write_str("ERROR invalid args\n");
            return 2;
        }
        uint32_t sz = 0, pops = 0;
        uint64_t h = 0;
        run_queue_stress((uint32_t)steps, (uint32_t)seed, &sz, &pops, &h);
        write_str("QUEUE steps="); write_u64(steps);
        write_str(" final_size="); write_u64(sz);
        write_str(" pops="); write_u64(pops);
        write_str(" checksum="); write_hex64(h);
        write_str("\n");
        return 0;
    }
    if (argc == 7 && str_eq(argv[1], "admit")) {
        uint64_t max_b, used_b, cand_b, cand_c, min_c;
        if (!parse_u64(argv[2], &max_b) || !parse_u64(argv[3], &used_b) ||
            !parse_u64(argv[4], &cand_b) || !parse_u64(argv[5], &cand_c) ||
            !parse_u64(argv[6], &min_c)) {
            write_str("ERROR invalid args\n");
            return 2;
        }
        int rc = eval_admit(max_b, used_b, cand_b, cand_c, min_c);
        if (rc == 0) { write_str("ADMIT\n"); return 0; }
        if (rc == 1) { write_str("EVICT_ADMIT\n"); return 0; }
        if (rc == 2) { write_str("REJECT reason=low_density\n"); return 1; }
        write_str("REJECT reason=budget\n");
        return 1;
    }
    write_str("USAGE: --selftest | key ... | queue ... | admit ...\n");
    return 2;
}
