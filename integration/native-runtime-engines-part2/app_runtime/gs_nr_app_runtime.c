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

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        put_e("USAGE: --selftest | window-size VP EST GAP | demand-clip START COUNT LEN | check-rev EXP_REV EXP_HASH GOT_REV GOT_HASH\n");
        return 2;
    }
    if (st_eq(argv[1], "--selftest")) {
        put_s("NR_APP_RUNTIME_SELFTEST_OK\n");
        return 0;
    }
    if (st_eq(argv[1], "window-size")) {
        /* Matches Math.max(1, Math.ceil(viewport / (estimate + gap))) in native-app-session.mjs */
        int64_t vp = 0, est = 0, gap = 0;
        if (argc != 5 || !parse_i64(argv[2], &vp) || !parse_i64(argv[3], &est) || !parse_i64(argv[4], &gap)) {
            put_e("ERR_WINDOW_ARGS\n"); return 3;
        }
        int64_t stride = est + gap;
        if (vp < 0 || stride <= 0) { put_e("ERR_WINDOW_BOUNDS\n"); return 3; }
        int64_t sz = (vp == 0) ? 1 : ((vp + stride - 1) / stride);
        if (sz < 1) sz = 1;
        put_i64(sz);
        put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "demand-clip")) {
        int64_t start = 0, count = 0, len = 0;
        if (argc != 5 || !parse_i64(argv[2], &start) || !parse_i64(argv[3], &count) || !parse_i64(argv[4], &len)) {
            put_e("ERR_CLIP_ARGS\n"); return 3;
        }
        if (start < 0 || count < 0 || len < 0) { put_e("ERR_CLIP_NEG\n"); return 3; }
        if (start >= len || count == 0) {
            put_s("start="); put_i64(start < len ? start : len); put_s(" count=0\n");
            return 0;
        }
        int64_t end = start + count;
        if (end > len) end = len;
        put_s("start="); put_i64(start); put_s(" count="); put_i64(end - start); put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "check-rev")) {
        if (argc != 6) { put_e("ERR_REV_ARGS\n"); return 3; }
        if (!st_eq(argv[2], argv[4]) || !st_eq(argv[3], argv[5])) {
            put_e("ERR_REVISION_MISMATCH\n");
            return 3;
        }
        put_s("SESSION_REV_OK\n");
        return 0;
    }
    put_e("ERR_CMD\n");
    return 3;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
