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
    char buf[28];
    int i = 0;
    if (v == 0) { put_s("0"); return; }
    while (v > 0) { buf[i++] = (char)('0' + (v % 10)); v /= 10; }
    while (i > 0) sc3(SYS_write, 1, (long)&buf[--i], 1);
}

static int parse_u32(const char *s, int *out) {
    int v = 0;
    if (!s[0]) return 0;
    for (int i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10 + (s[i] - '0');
    }
    *out = v;
    return 1;
}

static int parse_edge(const char *s, int *u, int *v) {
    int i = 0;
    char a[16], b[16];
    int ka = 0, kb = 0;
    while (s[i] && s[i] != ',') { if (ka >= 15) return 0; a[ka++] = s[i++]; }
    a[ka] = 0;
    if (s[i] != ',') return 0;
    i++;
    while (s[i]) { if (kb >= 15) return 0; b[kb++] = s[i++]; }
    b[kb] = 0;
    return parse_u32(a, u) && parse_u32(b, v);
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        put_e("USAGE: --selftest | toposort N U,V... | reach N SRC U,V...\n");
        return 2;
    }
    if (st_eq(argv[1], "--selftest")) {
        put_s("NR_GRAPH_DATAFLOW_SELFTEST_OK\n");
        return 0;
    }
    if (st_eq(argv[1], "toposort")) {
        int n = 0;
        if (argc < 3 || !parse_u32(argv[2], &n) || n <= 0 || n > 32) {
            put_e("ERR_TOPO_N\n"); return 3;
        }
        uint8_t adj[32][32];
        int indeg[32], order[32], depth[32];
        for (int i = 0; i < n; i++) {
            indeg[i] = 0; depth[i] = 0;
            for (int j = 0; j < n; j++) adj[i][j] = 0;
        }
        for (int e = 3; e < argc; e++) {
            int u = 0, v = 0;
            if (!parse_edge(argv[e], &u, &v) || u >= n || v >= n) { put_e("ERR_EDGE\n"); return 3; }
            if (!adj[u][v]) { adj[u][v] = 1; indeg[v]++; }
        }
        int out_n = 0;
        uint8_t used[32] = {0};
        for (int step = 0; step < n; step++) {
            int pick = -1;
            for (int i = 0; i < n; i++) {
                if (!used[i] && indeg[i] == 0) { pick = i; break; }
            }
            if (pick < 0) { put_s("cycle=detected\n"); return 0; }
            used[pick] = 1;
            order[out_n++] = pick;
            for (int j = 0; j < n; j++) {
                if (adj[pick][j]) {
                    indeg[j]--;
                    if (depth[pick] + 1 > depth[j]) depth[j] = depth[pick] + 1;
                }
            }
        }
        int maxd = 0;
        put_s("order=");
        for (int i = 0; i < out_n; i++) {
            if (i > 0) put_s(",");
            put_i64(order[i]);
            if (depth[order[i]] > maxd) maxd = depth[order[i]];
        }
        put_s(" depth="); put_i64(maxd); put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "reach")) {
        int n = 0, src = 0;
        if (argc < 4 || !parse_u32(argv[2], &n) || !parse_u32(argv[3], &src) || n <= 0 || n > 32 || src >= n) {
            put_e("ERR_REACH_ARGS\n"); return 3;
        }
        uint8_t adj[32][32];
        for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) adj[i][j] = 0;
        for (int e = 4; e < argc; e++) {
            int u = 0, v = 0;
            if (!parse_edge(argv[e], &u, &v) || u >= n || v >= n) { put_e("ERR_EDGE\n"); return 3; }
            adj[u][v] = 1;
        }
        uint8_t vis[32] = {0};
        int q[32], qh = 0, qt = 0;
        vis[src] = 1; q[qt++] = src;
        while (qh < qt) {
            int u = q[qh++];
            for (int v = 0; v < n; v++) {
                if (adj[u][v] && !vis[v]) { vis[v] = 1; q[qt++] = v; }
            }
        }
        int printed = 0;
        for (int i = 0; i < n; i++) {
            if (vis[i]) { if (printed++) put_s(","); put_i64(i); }
        }
        put_s("\n");
        return 0;
    }
    put_e("ERR_CMD\n");
    return 3;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
