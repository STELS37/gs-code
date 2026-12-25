/* Phase 78 zero-libc ELF64 core harness for test/native-constructive-difference.test.mjs
 * Models difference-constraint systems (v <= u + w) via Bellman-Ford relaxation,
 * negative-cycle infeasibility detection, normalized zero-anchor output,
 * bounded schedule synthesis, and sparse acyclic chain construction.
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

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    } else if (*s == '+') {
        s++;
    }
    if (!*s) return 0;
    uint64_t v = 0;
    uint64_t limit = neg ? (1ULL << 63) : ((1ULL << 63) - 1ULL);
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (limit - d) / 10ULL) return 0;
        v = v * 10ULL + d;
        s++;
    }
    if (neg) {
        if (v == (1ULL << 63)) *out = (-9223372036854775807LL - 1LL);
        else *out = -(int64_t)v;
    } else {
        *out = (int64_t)v;
    }
    return 1;
}

static void write_i64(int64_t v) {
    char buf[32];
    int i = 0;
    uint64_t u;
    if (v < 0) {
        write_str("-");
        u = (uint64_t)(-(v + 1)) + 1ULL;
    } else {
        u = (uint64_t)v;
    }
    if (u == 0) {
        buf[i++] = '0';
    } else {
        while (u > 0) {
            buf[i++] = (char)('0' + (u % 10ULL));
            u /= 10ULL;
        }
    }
    char rev[32];
    for (int j = 0; j < i; j++) rev[j] = buf[i - 1 - j];
    (void)gs_sys_write(1, rev, (uint64_t)i);
}

typedef struct {
    int u;
    int v;
    int64_t w;
} Edge;

/* Returns 1 if feasible (no negative cycle), 0 if infeasible.
 * n = number of variables; virtual zero anchor node index = n.
 */
static int bellman_ford(int n, const int64_t *prior, int m, const Edge *edges, int64_t *out) {
    int64_t dist[129];
    for (int i = 0; i < n; i++) dist[i] = prior ? prior[i] : 0;
    dist[n] = 0;

    for (int pass = 0; pass < n; pass++) {
        int changed = 0;
        for (int j = 0; j < m; j++) {
            int u = edges[j].u;
            int v = edges[j].v;
            int64_t cand = dist[u] + edges[j].w;
            if (cand < dist[v]) {
                dist[v] = cand;
                changed = 1;
            }
        }
        if (!changed) break;
    }
    for (int j = 0; j < m; j++) {
        int u = edges[j].u;
        int v = edges[j].v;
        if (dist[u] + edges[j].w < dist[v]) return 0;
    }
    int64_t anchor = dist[n];
    for (int i = 0; i < n; i++) out[i] = dist[i] - anchor;
    return 1;
}

static int verify_edges(int n, const int64_t *vals, int m, const Edge *edges) {
    for (int j = 0; j < m; j++) {
        int64_t vu = (edges[j].u == n) ? 0 : vals[edges[j].u];
        int64_t vv = (edges[j].v == n) ? 0 : vals[edges[j].v];
        if (vv > vu + edges[j].w) return 0;
    }
    return 1;
}

static int run_selftest(void) {
    int ok = 0;
    int64_t out[128];

    /* 1. Bounded schedule t=0: start>=0, end>=start+5, end<=10 */
    Edge sched0[3] = {{0, 2, 0}, {1, 0, -5}, {2, 1, 10}};
    if (bellman_ford(2, 0, 3, sched0, out) && verify_edges(2, out, 3, sched0) && out[0] >= 0 && out[1] >= out[0] + 5 && out[1] <= 10) ok++;

    /* 2. Bounded schedule t=-100 */
    Edge sched1[3] = {{0, 2, 100}, {1, 0, -5}, {2, 1, -90}};
    if (bellman_ford(2, 0, 3, sched1, out) && verify_edges(2, out, 3, sched1) && out[0] >= -100 && out[1] >= out[0] + 5 && out[1] <= -90) ok++;

    /* 3. Cycle feasible: start>=0, end>=start+5, start>=end-10 */
    Edge cyc[3] = {{0, 2, 0}, {1, 0, -5}, {0, 1, 10}};
    if (bellman_ford(2, 0, 3, cyc, out) && verify_edges(2, out, 3, cyc)) ok++;

    /* 4. Infeasible cycle: a>=b+1 (b->a,-1), b>=a (a->b,0) */
    Edge bad[2] = {{1, 0, -1}, {0, 1, 0}};
    if (!bellman_ford(2, 0, 2, bad, out)) ok++;

    /* 5. Strict normalization: a>10 => a>=11 (a->2,-11), b>a+2 => b>=a+3 (b->a,-3) */
    Edge strict[2] = {{0, 2, -11}, {1, 0, -3}};
    if (bellman_ford(2, 0, 2, strict, out) && verify_edges(2, out, 2, strict) && out[0] >= 11 && out[1] >= out[0] + 3) ok++;

    /* 6. Sparse acyclic chain of length 96: edges (i, i+1, -1) -> v[i] = -i */
    Edge chain96[95];
    for (int i = 0; i < 95; i++) { chain96[i].u = i; chain96[i].v = i + 1; chain96[i].w = -1; }
    if (bellman_ford(96, 0, 95, chain96, out) && out[0] == 0 && out[95] == -95) ok++;

    /* 7. Prior preserved when already feasible */
    int64_t prior[2] = {3, 10};
    Edge feas[2] = {{0, 2, -2}, {1, 0, -5}};
    if (bellman_ford(2, prior, 2, feas, out) && out[0] == 3 && out[1] == 10) ok++;

    /* 8. 8-node graph from test/native-constructive-difference.test.mjs */
    int64_t p8[8] = {7, 8, 8, -3, 7, 6, 0, -1};
    Edge e8[17] = {
        {0,1,3},{1,2,1},{2,3,14},{3,4,-10},{4,5,-5},{5,6,13},{6,7,-1},
        {1,0,0},{4,0,-3},{3,0,-14},{6,2,-7},{5,1,7},{0,5,1},{7,4,-3},{2,6,7},{8,0,-7},{7,8,1}
    };
    if (bellman_ford(8, p8, 17, e8, out) && verify_edges(8, out, 17, e8)) ok++;

    write_str("SELFTEST_PASS ");
    write_i64((int64_t)ok);
    write_str("/8\n");
    return (ok == 8) ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 3 && str_eq(argv[1], "schedule")) {
        int64_t t = 0;
        if (!parse_i64(argv[2], &t)) { write_str("ERR\n"); return 2; }
        /* Bounds: start>=t, end>=start+5, end<=t+10 */
        Edge edges[3] = {{0, 2, -t}, {1, 0, -5}, {2, 1, t + 10}};
        int64_t prior[2] = {t, t + 5};
        int64_t out[2];
        int ok = bellman_ford(2, prior, 3, edges, out) && verify_edges(2, out, 3, edges);
        write_str("start="); write_i64(out[0]);
        write_str(" end="); write_i64(out[1]);
        write_str(" ok="); write_i64(ok ? 1 : 0);
        write_str("\n");
        return ok ? 0 : 2;
    }
    if (argc == 4 && str_eq(argv[1], "chain")) {
        int64_t n = 0, step = 0;
        if (!parse_i64(argv[2], &n) || !parse_i64(argv[3], &step) || n < 1 || n > 128) {
            write_str("ERR\n");
            return 2;
        }
        Edge edges[127];
        for (int64_t i = 0; i < n - 1; i++) {
            edges[i].u = (int)i;
            edges[i].v = (int)(i + 1);
            edges[i].w = -step;
        }
        int64_t out[128];
        int ok = bellman_ford((int)n, 0, (int)(n - 1), edges, out) && verify_edges((int)n, out, (int)(n - 1), edges);
        write_str("n="); write_i64(n);
        write_str(" first="); write_i64(out[0]);
        write_str(" last="); write_i64(out[n - 1]);
        write_str(" ok="); write_i64(ok ? 1 : 0);
        write_str("\n");
        return ok ? 0 : 2;
    }
    if (argc >= 4 && str_eq(argv[1], "bf")) {
        int64_t n = 0, m = 0;
        if (!parse_i64(argv[2], &n) || !parse_i64(argv[3], &m) || n < 1 || n > 16 || m < 0 || m > 64) {
            write_str("ERR\n");
            return 2;
        }
        if (argc != 4 + (int)(m * 3)) {
            write_str("ERR\n");
            return 2;
        }
        Edge edges[64];
        for (int64_t j = 0; j < m; j++) {
            int64_t u = 0, v = 0, w = 0;
            if (!parse_i64(argv[4 + j * 3], &u) ||
                !parse_i64(argv[5 + j * 3], &v) ||
                !parse_i64(argv[6 + j * 3], &w) ||
                u < 0 || u > n || v < 0 || v > n) {
                write_str("ERR\n");
                return 2;
            }
            edges[j].u = (int)u;
            edges[j].v = (int)v;
            edges[j].w = w;
        }
        int64_t out[16];
        if (!bellman_ford((int)n, 0, (int)m, edges, out)) {
            write_str("feasible=0\n");
            return 2;
        }
        write_str("feasible=1");
        for (int64_t i = 0; i < n; i++) {
            write_str(" d"); write_i64(i); write_str("="); write_i64(out[i]);
        }
        write_str("\n");
        return 0;
    }
    write_str("USAGE: --selftest | schedule <t> | chain <n> <step> | bf <n> <m> [u v w]...\n");
    return 2;
}
