#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t st_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int st_eq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)st_len(s)); }
static void put_e(const char *s) { sc3(SYS_write, 2, (long)s, (long)st_len(s)); }

static void put_i64(int64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) { put_s("0"); return; }
    uint64_t u = v < 0 ? (uint64_t)(-v) : (uint64_t)v;
    if (v < 0) put_s("-");
    while (u > 0) { buf[i++] = (char)('0' + (u % 10)); u /= 10; }
    while (i > 0) sc3(SYS_write, 1, (long)&buf[--i], 1);
}

static int parse_i64_step(const char **sp, int64_t *out) {
    const char *s = *sp;
    if (!s || !*s) return 0;
    int64_t sign = 1, v = 0;
    if (*s == '-') { sign = -1; s++; }
    if (*s < '0' || *s > '9') return 0;
    while (*s >= '0' && *s <= '9') {
        v = v * 10 + (*s - '0');
        s++;
    }
    *out = sign * v;
    *sp = s;
    return 1;
}

/* Bellman-Ford solver for difference constraints x[u] - x[v] <= w
 * Relax edge: dist[u] <= dist[v] + w
 */
typedef struct { int u, v; int64_t w; } edge_t;
#define MAX_V 64
#define MAX_E 256

static int bf_solve(int n, const edge_t *edges, int m, int64_t *dist) {
    for (int i = 0; i < n; i++) dist[i] = 0;
    for (int iter = 0; iter < n - 1; iter++) {
        int changed = 0;
        for (int e = 0; e < m; e++) {
            int64_t cand = dist[edges[e].v] + edges[e].w;
            if (cand < dist[edges[e].u]) {
                dist[edges[e].u] = cand;
                changed = 1;
            }
        }
        if (!changed) break;
    }
    for (int e = 0; e < m; e++) {
        if (dist[edges[e].v] + edges[e].w < dist[edges[e].u]) return 0; /* negative cycle */
    }
    return 1;
}

static int run_selftest(void) {
    edge_t sat_e[3] = {{0, 1, 1}, {1, 2, 1}, {2, 0, 0}};
    edge_t uns_e[3] = {{0, 1, 0}, {1, 2, 0}, {2, 0, -1}};
    int64_t d[3];
    if (!bf_solve(3, sat_e, 3, d)) { put_e("SELFTEST_FAIL\n"); return 1; }
    if (bf_solve(3, uns_e, 3, d)) { put_e("SELFTEST_FAIL\n"); return 1; }
    put_s("PROOF_LINEAR_SELFTEST_OK=2\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc >= 3 && st_eq(argv[1], "solve")) {
        int64_t n64 = 0;
        const char *np = argv[2];
        if (!parse_i64_step(&np, &n64) || *np != '\0' || n64 <= 0 || n64 > MAX_V) {
            put_e("ERR_NVARS\n"); return 3;
        }
        int n = (int)n64;
        edge_t edges[MAX_E];
        int m = 0;
        for (int i = 3; i < argc; i++) {
            if (m >= MAX_E) { put_e("ERR_TOO_MANY_EDGES\n"); return 3; }
            const char *p = argv[i];
            int64_t u = 0, v = 0, w = 0;
            if (!parse_i64_step(&p, &u) || *p != ',') { put_e("ERR_EDGE\n"); return 3; }
            p++;
            if (!parse_i64_step(&p, &v) || *p != ',') { put_e("ERR_EDGE\n"); return 3; }
            p++;
            if (!parse_i64_step(&p, &w) || *p != '\0') { put_e("ERR_EDGE\n"); return 3; }
            if (u < 0 || u >= n || v < 0 || v >= n) { put_e("ERR_VAR_RANGE\n"); return 3; }
            edges[m].u = (int)u; edges[m].v = (int)v; edges[m].w = w;
            m++;
        }
        int64_t dist[MAX_V];
        if (bf_solve(n, edges, m, dist)) {
            put_s("status=sat");
            for (int i = 0; i < n; i++) {
                put_s(" x"); put_i64(i); put_s("="); put_i64(dist[i]);
            }
            put_s("\n");
            return 0;
        }
        put_s("status=unsat cycle=detected\n");
        return 0;
    }
    if (argc == 3 && st_eq(argv[1], "classify")) {
        const char *p = argv[2];
        int pos1 = 0, neg1 = 0, other = 0, total = 0;
        for (;;) {
            int64_t c = 0;
            if (!parse_i64_step(&p, &c)) { put_e("ERR_ROW\n"); return 3; }
            total++;
            if (c == 1) pos1++;
            else if (c == -1) neg1++;
            else if (c != 0) other++;
            if (*p == ',') { p++; continue; }
            if (*p == '\0') break;
            put_e("ERR_ROW\n"); return 3;
        }
        if (total == 0) { put_e("ERR_ROW\n"); return 3; }
        if (other == 0 && pos1 == 1 && neg1 == 1) { put_s("fragment=difference\n"); return 0; }
        if (other == 0 && (pos1 + neg1) == 1) { put_s("fragment=bound\n"); return 0; }
        put_s("fragment=general\n");
        return 0;
    }
    put_e("USAGE: --selftest | solve N u,v,w ... | classify c0,c1,...\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
