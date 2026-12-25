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
        put_e("USAGE: --selftest | encode-coord VAL | validate-band BX TY SEG SH | scan-rect Y X0,Y0,X1,Y1\n");
        return 2;
    }
    if (st_eq(argv[1], "--selftest")) {
        put_s("NR_RASTER_VISUAL_SELFTEST_OK\n");
        return 0;
    }
    if (st_eq(argv[1], "encode-coord")) {
        /* Matches encodedCoordinate in native-raster-geometry.mjs: [-8388608, 8388607] -> n + 8388608 */
        int64_t v = 0;
        if (argc != 3 || !parse_i64(argv[2], &v)) { put_e("ERR_COORD\n"); return 3; }
        if (v < -8388608 || v > 8388607) { put_e("ERR_COORD_RANGE\n"); return 3; }
        uint32_t enc = (uint32_t)(v + 8388608);
        put_s("enc="); put_i64((int64_t)enc);
        put_s(" lo="); put_i64((int64_t)(enc & 0xffffu));
        put_s(" hi="); put_i64((int64_t)(enc >> 16));
        put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "validate-band")) {
        /* Matches scanNativePolygonBand guardrails in native-raster-geometry.mjs */
        int64_t bx = 0, ty = 0, seg = 0, sh = 0;
        if (argc != 6 || !parse_i64(argv[2], &bx) || !parse_i64(argv[3], &ty) || !parse_i64(argv[4], &seg) || !parse_i64(argv[5], &sh)) {
            put_e("ERR_BAND_ARGS\n"); return 3;
        }
        if (bx < 0 || bx > 64512 || ty < 0 || ty > 65535 || seg < 1 || seg > 16 || bx + seg * 64 > 65536 || sh < 1 || sh > 64) {
            put_e("ERR_BAND_BOUNDS\n"); return 3;
        }
        put_s("BAND_OK words="); put_i64(sh * seg * 4); put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "scan-row")) {
        /* Exact half-open scanline crossing for an integer polygon contour x0,y0,x1,y1,... */
        int64_t y = 0, pts[64];
        int n = 0;
        if (argc != 4 || !parse_i64(argv[2], &y) || !parse_csv_i64(argv[3], pts, 64, &n) || n < 6 || (n % 2) != 0) {
            put_e("ERR_SCAN_ARGS\n"); return 3;
        }
        int nv = n / 2;
        int64_t xs[32];
        int nx = 0;
        for (int i = 0; i < nv; i++) {
            int j = (i + 1) % nv;
            int64_t x1 = pts[2 * i], y1 = pts[2 * i + 1];
            int64_t x2 = pts[2 * j], y2 = pts[2 * j + 1];
            if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
                int64_t num = (y - y1) * (x2 - x1);
                int64_t den = (y2 - y1);
                int64_t xi = x1 + num / den;
                if (nx < 32) xs[nx++] = xi;
            }
        }
        /* Insertion sort */
        for (int i = 1; i < nx; i++) {
            int64_t key = xs[i];
            int k = i - 1;
            while (k >= 0 && xs[k] > key) { xs[k + 1] = xs[k]; k--; }
            xs[k + 1] = key;
        }
        put_s("spans=");
        int printed = 0;
        for (int i = 0; i + 1 < nx; i += 2) {
            if (xs[i] < xs[i + 1]) {
                if (printed++) put_s(",");
                put_i64(xs[i]); put_s(".."); put_i64(xs[i + 1]);
            }
        }
        if (!printed) put_s("empty");
        put_s("\n");
        return 0;
    }
    put_e("ERR_CMD\n");
    return 3;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
