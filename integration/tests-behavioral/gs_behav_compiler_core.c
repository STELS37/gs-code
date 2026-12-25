#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define SYS_open  2
#define SYS_close 3
#define SYS_exit  60
#define O_RDONLY   0
#define O_NOFOLLOW 0400000

static inline long sc1(long n, long a) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a) : "rcx", "r11", "memory");
    return r;
}
static inline long sc3(long n, long a, long b, long c) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b), "d"(c) : "rcx", "r11", "memory");
    return r;
}
static size_t s_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)s_len(s)); }
static void put_u64(uint64_t v) {
    char b[32]; int i = 0;
    if (v == 0) { put_s("0"); return; }
    while (v > 0) { b[i++] = (char)('0' + (v % 10)); v /= 10; }
    char o[32]; for (int j = 0; j < i; j++) o[j] = b[i - 1 - j];
    sc3(SYS_write, 1, (long)o, (long)i);
}

static uint64_t g_pass = 0, g_fail = 0;
#define CHECK(cond) do { if (cond) g_pass++; else { g_fail++; put_s("FAIL line "); put_u64(__LINE__); put_s("\n"); } } while (0)

/* Balanced delimiter AST check */
static int balanced(const char *s) {
    char st[64]; int sp = 0;
    for (size_t i = 0; s[i]; i++) {
        char c = s[i];
        if (c=='(' || c=='[' || c=='{') { if (sp >= 64) return 0; st[sp++] = c; }
        else if (c==')' || c==']' || c=='}') {
            if (sp <= 0) return 0;
            char o = st[--sp];
            if ((c==')'&&o!='(')||(c==']'&&o!='[')||(c=='}'&&o!='{')) return 0;
        }
    }
    return sp == 0;
}

/* Kahn topological sort cycle detector (N <= 16) */
static int dag_has_cycle(int n, const uint8_t adj[16][16]) {
    int indeg[16] = {0};
    for (int u = 0; u < n; u++)
        for (int v = 0; v < n; v++)
            if (adj[u][v]) indeg[v]++;
    int q[16], qh = 0, qt = 0, seen = 0;
    for (int i = 0; i < n; i++) if (indeg[i] == 0) q[qt++] = i;
    while (qh < qt) {
        int u = q[qh++]; seen++;
        for (int v = 0; v < n; v++) {
            if (adj[u][v]) { indeg[v]--; if (indeg[v] == 0) q[qt++] = v; }
        }
    }
    return seen != n;
}

/* Path traversal guard (fail-closed) */
static int safe_rel_path(const char *p) {
    if (!p || !*p || p[0] == '/') return 0;
    for (size_t i = 0; p[i]; i++) {
        if (p[i] == '.' && p[i+1] == '.' && (p[i+2] == '/' || p[i+2] == 0)) return 0;
    }
    return 1;
}

/* UTF-8 validator */
static int valid_utf8(const uint8_t *s, size_t n) {
    size_t i = 0;
    while (i < n) {
        uint8_t c = s[i];
        if (c < 0x80) i++;
        else if ((c & 0xE0) == 0xC0) {
            if (i + 1 >= n || (s[i+1] & 0xC0) != 0x80 || c < 0xC2) return 0;
            i += 2;
        } else if ((c & 0xF0) == 0xE0) {
            if (i + 2 >= n || (s[i+1] & 0xC0) != 0x80 || (s[i+2] & 0xC0) != 0x80) return 0;
            i += 3;
        } else if ((c & 0xF8) == 0xF0) {
            if (i + 3 >= n || (s[i+1] & 0xC0) != 0x80 || (s[i+2] & 0xC0) != 0x80 || (s[i+3] & 0xC0) != 0x80) return 0;
            i += 4;
        } else return 0;
    }
    return 1;
}

/* Checked int64 add overflow detection */
static int checked_add(int64_t a, int64_t b, int64_t *out) {
    if ((b > 0 && a > INT64_MAX - b) || (b < 0 && a < INT64_MIN - b)) return 0;
    *out = a + b; return 1;
}

/* Interval overlap check */
static int intervals_overlap(int64_t a0, int64_t a1, int64_t b0, int64_t b1) {
    return a0 <= b1 && b0 <= a1;
}

/* Semver compare: returns -1, 0, +1 */
static int semver_cmp(int a0, int a1, int a2, int b0, int b1, int b2) {
    if (a0 != b0) return a0 < b0 ? -1 : 1;
    if (a1 != b1) return a1 < b1 ? -1 : 1;
    if (a2 != b2) return a2 < b2 ? -1 : 1;
    return 0;
}

int main(void) {
    /* Balanced delimiter & AST invariants */
    CHECK(balanced("fn f(x:[int]) -> {a:1}") == 1);
    CHECK(balanced("fn f(x:[int)]") == 0);
    CHECK(balanced("{{{}}") == 0);
    CHECK(balanced("") == 1);

    /* DAG cycle detection */
    uint8_t dag[16][16] = {0};
    dag[0][1] = 1; dag[1][2] = 1;
    CHECK(dag_has_cycle(3, dag) == 0);
    dag[2][0] = 1;
    CHECK(dag_has_cycle(3, dag) == 1);

    /* Path traversal fail-closed */
    CHECK(safe_rel_path("src/selfhost/main.gs") == 1);
    CHECK(safe_rel_path("/etc/passwd") == 0);
    CHECK(safe_rel_path("src/../secret") == 0);
    CHECK(safe_rel_path("../escape") == 0);

    /* UTF-8 decoding boundaries */
    CHECK(valid_utf8((const uint8_t *)"hello", 5) == 1);
    CHECK(valid_utf8((const uint8_t *)"\xd0\x9f\xd1\x80", 4) == 1); /* Пр */
    CHECK(valid_utf8((const uint8_t *)"\xc0\xaf", 2) == 0); /* overlong reject */
    CHECK(valid_utf8((const uint8_t *)"\xff", 1) == 0);

    /* Checked arithmetic overflow */
    int64_t sum = 0;
    CHECK(checked_add(100, 200, &sum) == 1 && sum == 300);
    CHECK(checked_add(INT64_MAX, 1, &sum) == 0);
    CHECK(checked_add(INT64_MIN, -1, &sum) == 0);

    /* Intervals & semver */
    CHECK(intervals_overlap(1, 5, 4, 9) == 1);
    CHECK(intervals_overlap(1, 3, 4, 6) == 0);
    CHECK(semver_cmp(1, 2, 3, 1, 2, 4) == -1);
    CHECK(semver_cmp(2, 0, 0, 1, 9, 9) == 1);
    CHECK(semver_cmp(1, 2, 3, 1, 2, 3) == 0);

    /* O_NOFOLLOW negative check: nonexistent path fails cleanly */
    int fd = (int)sc3(SYS_open, (long)"/tmp/__gs_no_such_file_behav__", O_RDONLY | O_NOFOLLOW, 0);
    CHECK(fd < 0);
    if (fd >= 0) sc1(SYS_close, fd);

    put_s("gs_behav_compiler_core pass="); put_u64(g_pass);
    put_s(" fail="); put_u64(g_fail); put_s("\n");
    return g_fail == 0 ? 0 : 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile("call main\nmov %rax, %rdi\nmov $60, %eax\nsyscall\n");
}
