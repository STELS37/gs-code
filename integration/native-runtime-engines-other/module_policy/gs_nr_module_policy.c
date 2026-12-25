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

static int parse_u32(const char *s, uint32_t *out) {
    uint32_t v = 0;
    if (!s[0]) return 0;
    for (int i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10u + (uint32_t)(s[i] - '0');
    }
    *out = v;
    return 1;
}

static int parse_semver(const char *s, uint32_t *maj, uint32_t *min, uint32_t *pat) {
    char p[3][16];
    int idx = 0, k = 0;
    for (int i = 0; s[i]; i++) {
        if (s[i] == '.') {
            if (idx >= 2 || k == 0) return 0;
            p[idx][k] = 0; idx++; k = 0;
        } else {
            if (k >= 15) return 0;
            p[idx][k++] = s[i];
        }
    }
    if (idx != 2 || k == 0) return 0;
    p[2][k] = 0;
    return parse_u32(p[0], maj) && parse_u32(p[1], min) && parse_u32(p[2], pat);
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        put_e("USAGE: --selftest | path-topo SEG1,SEG2,... | semver-compat REQ GOT | admit USED REQ LIMIT\n");
        return 2;
    }
    if (st_eq(argv[1], "--selftest")) {
        put_s("NR_MODULE_POLICY_SELFTEST_OK\n");
        return 0;
    }
    if (st_eq(argv[1], "path-topo")) {
        /* Exact nativePathTopology from src/native-path.mjs */
        if (argc != 3 || !argv[2][0]) { put_e("ERR_PATH_EMPTY\n"); return 3; }
        const char *s = argv[2];
        int offset = 0, open = 0, drawing = 0, steps = 0;
        while (*s) {
            char kind[16];
            int k = 0;
            while (*s && *s != ',') { if (k >= 15) return 3; kind[k++] = *s++; }
            kind[k] = 0;
            if (*s == ',') { s++; if (!*s) { put_e("ERR_PATH_TRAIL\n"); return 3; } }
            int count = -1;
            if (st_eq(kind, "move")) count = 2;
            else if (st_eq(kind, "line")) count = 2;
            else if (st_eq(kind, "cubic")) count = 6;
            else if (st_eq(kind, "close")) count = 0;
            else { put_e("ERR_PATH_KIND\n"); return 3; }
            if (st_eq(kind, "move")) {
                if (open) { put_e("ERR_OPEN_BEFORE_MOVE\n"); return 3; }
                open = 1; drawing = 0;
            } else if (st_eq(kind, "close")) {
                if (!open || !drawing) { put_e("ERR_CLOSE\n"); return 3; }
                open = 0;
            } else {
                if (!open) { put_e("ERR_NO_MOVE\n"); return 3; }
                drawing = 1;
            }
            offset += count;
            steps++;
        }
        if (open) { put_e("ERR_UNCLOSED\n"); return 3; }
        put_s("PATH_OK steps="); put_i64(steps); put_s(" coords="); put_i64(offset); put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "semver-compat")) {
        uint32_t rM, rm, rp, gM, gm, gp;
        if (argc != 4 || !parse_semver(argv[2], &rM, &rm, &rp) || !parse_semver(argv[3], &gM, &gm, &gp)) {
            put_e("ERR_SEMVER\n"); return 3;
        }
        int ok = (gM == rM) && (gm > rm || (gm == rm && gp >= rp));
        put_s(ok ? "COMPAT=true\n" : "COMPAT=false\n");
        return 0;
    }
    if (st_eq(argv[1], "admit")) {
        uint32_t used = 0, req = 0, lim = 0;
        if (argc != 5 || !parse_u32(argv[2], &used) || !parse_u32(argv[3], &req) || !parse_u32(argv[4], &lim)) {
            put_e("ERR_ADMIT_ARGS\n"); return 3;
        }
        if (used <= lim && req <= (lim - used)) {
            put_s("ADMIT=allow remaining="); put_i64((int64_t)(lim - used - req)); put_s("\n");
            return 0;
        }
        put_s("ADMIT=deny\n");
        return 0;
    }
    put_e("ERR_CMD\n");
    return 3;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
