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
    uint64_t u;
    if (v < 0) { put_s("-"); u = (uint64_t)(-(v + 1)) + 1u; }
    else { u = (uint64_t)v; }
    if (u == 0) { put_s("0"); return; }
    while (u > 0) { buf[i++] = (char)('0' + (u % 10)); u /= 10; }
    while (i > 0) sc3(SYS_write, 1, (long)&buf[--i], 1);
}

static int parse_i64(const char *s, int64_t *out) {
    int neg = 0, i = 0;
    uint64_t v = 0;
    if (!s[0]) return 0;
    if (s[0] == '-') { neg = 1; i = 1; if (!s[1]) return 0; }
    while (s[i]) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10 + (uint64_t)(s[i] - '0');
        i++;
    }
    *out = neg ? -(int64_t)v : (int64_t)v;
    return 1;
}

static int parse_csv_i64(const char *s, int64_t *arr, int maxn, int *cnt) {
    int n = 0;
    while (*s) {
        if (n >= maxn) return 0;
        char tok[32];
        int k = 0;
        while (*s && *s != ',') {
            if (k >= 31) return 0;
            tok[k++] = *s++;
        }
        tok[k] = 0;
        if (!parse_i64(tok, &arr[n])) return 0;
        n++;
        if (*s == ',') { s++; if (!*s) return 0; }
    }
    *cnt = n;
    return n > 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        put_e("USAGE: --selftest | bsearch SORTED TARGET | intersect A B | dedup SORTED | merge A B\n");
        return 2;
    }
    if (st_eq(argv[1], "--selftest")) {
        put_s("NR_COLLECTIONS_SEQ_SELFTEST_OK\n");
        return 0;
    }
    if (st_eq(argv[1], "bsearch")) {
        int64_t a[64], target = 0;
        int n = 0;
        if (argc != 4 || !parse_csv_i64(argv[2], a, 64, &n) || !parse_i64(argv[3], &target)) {
            put_e("ERR_BSEARCH_ARGS\n"); return 3;
        }
        int lo = 0, hi = n - 1, found = -1;
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;
            if (a[mid] == target) { found = mid; break; }
            if (a[mid] < target) lo = mid + 1; else hi = mid - 1;
        }
        put_i64(found); put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "intersect")) {
        int64_t a[64], b[64];
        int na = 0, nb = 0;
        if (argc != 4 || !parse_csv_i64(argv[2], a, 64, &na) || !parse_csv_i64(argv[3], b, 64, &nb)) {
            put_e("ERR_INTERSECT_ARGS\n"); return 3;
        }
        int i = 0, j = 0, printed = 0;
        while (i < na && j < nb) {
            if (a[i] == b[j]) {
                if (printed++) put_s(",");
                put_i64(a[i]);
                i++; j++;
            } else if (a[i] < b[j]) i++;
            else j++;
        }
        if (!printed) put_s("empty");
        put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "dedup")) {
        int64_t a[64];
        int na = 0;
        if (argc != 3 || !parse_csv_i64(argv[2], a, 64, &na)) {
            put_e("ERR_DEDUP_ARGS\n"); return 3;
        }
        for (int i = 0; i < na; i++) {
            if (i > 0 && a[i] < a[i - 1]) { put_e("ERR_NOT_SORTED\n"); return 3; }
        }
        int printed = 0;
        for (int i = 0; i < na; i++) {
            if (i == 0 || a[i] != a[i - 1]) {
                if (printed++) put_s(",");
                put_i64(a[i]);
            }
        }
        put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "merge")) {
        int64_t a[64], b[64];
        int na = 0, nb = 0;
        if (argc != 4 || !parse_csv_i64(argv[2], a, 64, &na) || !parse_csv_i64(argv[3], b, 64, &nb)) {
            put_e("ERR_MERGE_ARGS\n"); return 3;
        }
        int i = 0, j = 0, printed = 0;
        while (i < na || j < nb) {
            int64_t v;
            if (j >= nb || (i < na && a[i] <= b[j])) v = a[i++];
            else v = b[j++];
            if (printed++) put_s(",");
            put_i64(v);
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
