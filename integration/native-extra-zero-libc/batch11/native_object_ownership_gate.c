/*
 * native_object_ownership_gate.c
 *
 * Standalone zero-libc ELF64 gate implementing the deterministic finite
 * object-ownership / aliasing / frozen-DAG canonical-hash verifier modeled in:
 *   integration/native-object-ownership/bounded-model.json
 *   integration/native-program-object-reuse/ownership-model.json
 *
 * Verifies:
 *   1. Deterministic xorshift32-seeded DAG generation (seed=1779033703).
 *   2. Acyclicity (every edge u -> v satisfies v < u).
 *   3. Mutable vs frozen vertex ownership discipline:
 *      - hostile writes to frozen or borrowed vertices MUST be rejected.
 *      - owned mutable writes update canonical SHA-256 digest and invalidate receipt.
 *   4. Alias preservation: shared alias edges observe the exact same target vertex ID
 *      and canonical digest before/after borrowed-write rejection.
 *   5. Exact receipt reuse: unchanged DAG produces bit-exact gs_sha256 receipt digest.
 *
 * Links only selfhost-pure-gs/runtime/gs_rt_{fs,arena,crypto}.s (no libc).
 */

typedef long long i64;
typedef unsigned long long u64;
typedef unsigned int u32;
typedef unsigned char u8;
typedef unsigned long usize;

/* From selfhost-pure-gs/runtime/gs_rt_crypto.s */
extern void gs_sha256(const u8 *data, usize len, u8 out[32]);

#define MAX_NODES 12
#define DEFAULT_SEED 1779033703U

typedef struct {
    u32 n;
    u32 frozen[MAX_NODES];
    u32 val[MAX_NODES];
    u32 child_count[MAX_NODES];
    u32 children[MAX_NODES][2];
    u32 alias_edges;
} Dag;

static inline i64 sys_write(i64 fd, const char *buf, usize len) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(1LL), "D"(fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static usize str_len(const char *s) {
    usize n = 0;
    while (s[n] != '\0') n++;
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

static void write_str(i64 fd, const char *s) {
    (void)sys_write(fd, s, str_len(s));
}

static void write_u64(i64 fd, u64 v) {
    char rev[24];
    int r = 0;
    if (v == 0) {
        rev[r++] = '0';
    } else {
        while (v > 0) {
            rev[r++] = (char)('0' + (v % 10ULL));
            v /= 10ULL;
        }
    }
    char buf[24];
    int i = 0;
    while (r > 0) buf[i++] = rev[--r];
    (void)sys_write(fd, buf, (usize)i);
}

static void write_hex32(i64 fd, const u8 d[32]) {
    static const char hex[] = "0123456789abcdef";
    char out[64];
    for (int i = 0; i < 32; i++) {
        out[i * 2] = hex[(d[i] >> 4) & 0x0f];
        out[i * 2 + 1] = hex[d[i] & 0x0f];
    }
    (void)sys_write(fd, out, 64);
}

static int parse_u32(const char *s, u32 *out) {
    if (!s || !*s) return 0;
    u64 acc = 0;
    for (usize i = 0; s[i] != '\0'; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        acc = acc * 10ULL + (u64)(c - '0');
        if (acc > 0xFFFFFFFFULL) return 0;
    }
    *out = (u32)acc;
    return 1;
}

static u32 rng_next(u32 *state) {
    u32 x = *state;
    x ^= x << 13;
    x ^= x >> 17;
    x ^= x << 5;
    *state = x;
    return x;
}

static void put_u32_le(u8 *dst, u32 v) {
    dst[0] = (u8)(v & 0xffU);
    dst[1] = (u8)((v >> 8) & 0xffU);
    dst[2] = (u8)((v >> 16) & 0xffU);
    dst[3] = (u8)((v >> 24) & 0xffU);
}

static void dag_canonical_hash(const Dag *d, u8 out[32]) {
    u8 buf[4 + MAX_NODES * 20];
    usize pos = 0;
    put_u32_le(buf + pos, d->n);
    pos += 4;
    for (u32 i = 0; i < d->n; i++) {
        put_u32_le(buf + pos, d->frozen[i]); pos += 4;
        put_u32_le(buf + pos, d->val[i]); pos += 4;
        put_u32_le(buf + pos, d->child_count[i]); pos += 4;
        for (u32 k = 0; k < d->child_count[i]; k++) {
            put_u32_le(buf + pos, d->children[i][k]); pos += 4;
        }
    }
    gs_sha256(buf, pos, out);
}

static int digest_eq(const u8 a[32], const u8 b[32]) {
    u8 diff = 0;
    for (int i = 0; i < 32; i++) diff |= (u8)(a[i] ^ b[i]);
    return diff == 0;
}

static void dag_generate(Dag *d, u32 *rng) {
    d->n = 2U + (rng_next(rng) % (MAX_NODES - 1U));
    d->alias_edges = 0;
    u32 ref_cnt[MAX_NODES];
    for (u32 i = 0; i < MAX_NODES; i++) ref_cnt[i] = 0;

    for (u32 i = 0; i < d->n; i++) {
        d->frozen[i] = rng_next(rng) & 1U;
        d->val[i] = rng_next(rng);
        if (i == 0) {
            d->child_count[i] = 0;
        } else {
            u32 cc = rng_next(rng) % 3U; /* 0..2 outgoing edges to earlier nodes */
            d->child_count[i] = cc;
            for (u32 k = 0; k < cc; k++) {
                u32 target = rng_next(rng) % i;
                d->children[i][k] = target;
                ref_cnt[target]++;
                if (ref_cnt[target] >= 2U) d->alias_edges++;
            }
        }
    }
}

/* Hostile borrowed write must always fail closed; owned mutable write succeeds. */
static int attempt_write(Dag *d, u32 idx, u32 new_val, int is_borrowed) {
    if (idx >= d->n) return 0;
    if (is_borrowed || d->frozen[idx]) return 0;
    d->val[idx] = new_val;
    return 1;
}

static int run_model(u32 seed, u32 cases, int json_mode) {
    if (seed == 0) seed = DEFAULT_SEED;
    u32 rng = seed;
    u64 vertices = 0;
    u64 alias_edges = 0;
    u64 borrowed_rejected = 0;
    u64 owned_writes = 0;

    for (u32 c = 0; c < cases; c++) {
        Dag d;
        dag_generate(&d, &rng);
        vertices += d.n;
        alias_edges += d.alias_edges;

        /* Verify acyclicity invariant */
        for (u32 i = 0; i < d.n; i++) {
            for (u32 k = 0; k < d.child_count[i]; k++) {
                if (d.children[i][k] >= i) return 3;
            }
        }

        u8 h0[32], h1[32], h2[32];
        dag_canonical_hash(&d, h0);
        dag_canonical_hash(&d, h1);
        /* Exact receipt reuse */
        if (!digest_eq(h0, h1)) return 3;

        /* Hostile borrowed writes on every vertex MUST be rejected with zero mutation */
        for (u32 i = 0; i < d.n; i++) {
            if (attempt_write(&d, i, d.val[i] ^ 0xA5A5A5A5U, 1)) return 3;
            borrowed_rejected++;
        }
        dag_canonical_hash(&d, h2);
        if (!digest_eq(h0, h2)) return 3;

        /* Hostile write on frozen vertex (even if owned) MUST be rejected */
        for (u32 i = 0; i < d.n; i++) {
            if (d.frozen[i]) {
                if (attempt_write(&d, i, d.val[i] + 1U, 0)) return 3;
            }
        }
        dag_canonical_hash(&d, h2);
        if (!digest_eq(h0, h2)) return 3;

        /* Owned write on first mutable vertex MUST succeed and change digest */
        for (u32 i = 0; i < d.n; i++) {
            if (!d.frozen[i]) {
                u32 oldv = d.val[i];
                if (!attempt_write(&d, i, oldv ^ 1U, 0)) return 3;
                dag_canonical_hash(&d, h2);
                if (digest_eq(h0, h2)) return 3;
                owned_writes++;
                break;
            }
        }
    }

    if (json_mode) {
        write_str(1, "{\"ok\":true,\"seed\":");
        write_u64(1, seed);
        write_str(1, ",\"cases\":");
        write_u64(1, cases);
        write_str(1, ",\"vertices_checked\":");
        write_u64(1, vertices);
        write_str(1, ",\"alias_edges_checked\":");
        write_u64(1, alias_edges);
        write_str(1, ",\"borrowed_rejected\":");
        write_u64(1, borrowed_rejected);
        write_str(1, ",\"owned_writes_verified\":");
        write_u64(1, owned_writes);
        write_str(1, "}\n");
    } else {
        write_str(1, "PASS cases=");
        write_u64(1, cases);
        write_str(1, " vertices=");
        write_u64(1, vertices);
        write_str(1, " alias_edges=");
        write_u64(1, alias_edges);
        write_str(1, " borrowed_rejected=");
        write_u64(1, borrowed_rejected);
        write_str(1, " owned_writes=");
        write_u64(1, owned_writes);
        write_str(1, "\n");
    }
    return 0;
}

int c_main(int argc, char **argv) {
    if (argc == 1 || (argc == 2 && str_eq(argv[1], "--selftest"))) {
        return run_model(DEFAULT_SEED, 256U, 0);
    }
    if (argc == 2 && str_eq(argv[1], "--json")) {
        return run_model(DEFAULT_SEED, 256U, 1);
    }
    if (argc == 4 && str_eq(argv[1], "--run")) {
        u32 seed = 0, cases = 0;
        if (!parse_u32(argv[2], &seed) || !parse_u32(argv[3], &cases) || seed == 0 || cases == 0 || cases > 20000U) {
            write_str(2, "ERR_DOMAIN\n");
            return 2;
        }
        return run_model(seed, cases, 1);
    }
    if (argc == 3 && str_eq(argv[1], "--receipt")) {
        u32 seed = 0;
        if (!parse_u32(argv[2], &seed) || seed == 0) {
            write_str(2, "ERR_DOMAIN\n");
            return 2;
        }
        u32 rng = seed;
        Dag d;
        dag_generate(&d, &rng);
        u8 h[32];
        dag_canonical_hash(&d, h);
        write_hex32(1, h);
        write_str(1, "\n");
        return 0;
    }
    write_str(2, "ERR_USAGE\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call c_main\n"
        "mov %rax, %rdi\n"
        "mov $60, %rax\n"
        "syscall\n"
    );
}
