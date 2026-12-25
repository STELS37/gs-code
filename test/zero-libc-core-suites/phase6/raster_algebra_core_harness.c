#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN 128

typedef __int128 i128;

static uint8_t g_in[MAX_IN];

static void print_fd(int fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) gs_sys_write_all(fd, s, n);
}

static int str_eq(const char *a, const char *b) {
    uint64_t i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static uint64_t read_all_stdin(void) {
    uint64_t total = 0;
    for (;;) {
        if (total >= MAX_IN) gs_sys_exit_group(3);
        int64_t r = gs_sys_read(0, g_in + total, MAX_IN - total);
        if (r < 0) gs_sys_exit_group(2);
        if (r == 0) break;
        total += (uint64_t)r;
    }
    return total;
}

static int64_t load_i64_le(const uint8_t *p) {
    uint64_t v = 0;
    for (int i = 0; i < 8; i++) v |= ((uint64_t)p[i]) << (8 * i);
    return (int64_t)v;
}

static void write_i64_tuple(const int64_t *vals, uint64_t count) {
    uint8_t buf[64];
    if (count > 8) gs_sys_exit_group(4);
    for (uint64_t c = 0; c < count; c++) {
        uint64_t u = (uint64_t)vals[c];
        for (int i = 0; i < 8; i++) {
            buf[c * 8 + i] = (uint8_t)((u >> (8 * i)) & 0xffU);
        }
    }
    if (gs_sys_write_all(1, buf, count * 8) < 0) gs_sys_exit_group(2);
}

/* Pure integer raster algebra matching test/native-raster.test.mjs */
static int raster_over(int64_t s, int64_t d, int64_t a, int64_t *out) {
    if (s < 0 || s > 255 || d < 0 || d > 255 || a < 0 || a > 255) return 3;
    int64_t n = s * a + d * (255 - a);
    if (n < 0 || n > 65025) return 4;
    *out = n;
    return 0;
}

static int raster_blend_u8(int64_t s, int64_t d, int64_t a, int64_t *out) {
    int64_t n = 0;
    int rc = raster_over(s, d, a, &n);
    if (rc != 0) return rc;
    /* 255 is odd so (n + 127) / 255 equals exact round(n / 255) */
    *out = (n + 127) / 255;
    if (*out < 0 || *out > 255) return 4;
    return 0;
}

static int raster_gradient_t(int64_t x, int64_t y,
                             int64_t x0, int64_t y0,
                             int64_t x1, int64_t y1,
                             int64_t *out) {
    i128 dx = (i128)x1 - (i128)x0;
    i128 dy = (i128)y1 - (i128)y0;
    i128 d = dx * dx + dy * dy;
    i128 n = ((i128)x - (i128)x0) * dx + ((i128)y - (i128)y0) * dy;
    if (d == 0 || n <= 0) {
        *out = 0;
    } else if (n >= d) {
        *out = 255;
    } else {
        /* Exact floor((n * 255 + d / 2) / d) via binary search — no __divti3 */
        i128 num = n * 255 + (d >> 1);
        int64_t lo = 0, hi = 255;
        while (lo < hi) {
            int64_t mid = (lo + hi + 1) >> 1;
            if ((i128)mid * d <= num) lo = mid;
            else hi = mid - 1;
        }
        *out = lo;
    }
    if (*out < 0 || *out > 255) return 4;
    return 0;
}

static int raster_rect_covered(int64_t x, int64_t y,
                               int64_t a, int64_t b,
                               int64_t d, int64_t e,
                               int64_t *out) {
    *out = (a <= x && x < d && b <= y && y < e) ? 1 : 0;
    return 0;
}

static int raster_ellipse_covered(int64_t x, int64_t y,
                                  int64_t a, int64_t b,
                                  int64_t d, int64_t e,
                                  int64_t *out) {
    i128 w = (i128)d - (i128)a;
    i128 h = (i128)e - (i128)b;
    if (w <= 0 || h <= 0) {
        *out = 0;
        return 0;
    }
    i128 tx = (2 * (i128)x - (i128)a - (i128)d) * h;
    i128 ty = (2 * (i128)y - (i128)b - (i128)e) * w;
    i128 lhs = tx * tx + ty * ty;
    i128 wh = w * h;
    i128 rhs = wh * wh;
    *out = (lhs <= rhs) ? 1 : 0;
    return 0;
}

static int raster_resolve_4x(int64_t sr, int64_t sg, int64_t sb, int64_t sa, int64_t out[4]) {
    if (sr < 0 || sg < 0 || sb < 0 || sa < 0 || sa > 1020 ||
        sr > 1020 || sg > 1020 || sb > 1020) return 3;
    int64_t alpha = (sa + 2) / 4;
    if (alpha > 255) alpha = 255;
    out[3] = alpha;
    int64_t sums[3] = { sr, sg, sb };
    for (int i = 0; i < 3; i++) {
        if (alpha == 0) {
            out[i] = 0;
        } else {
            int64_t v = (sums[i] * 255 + sa / 2) / sa;
            if (v > 255) v = 255;
            out[i] = v;
        }
    }
    return 0;
}

static int run_selftest(void) {
    int64_t v = 0, rgba[4] = {0, 0, 0, 0};
    int pass = 0;
    if (raster_over(255, 0, 255, &v) == 0 && v == 65025) pass++;
    if (raster_over(0, 255, 0, &v) == 0 && v == 65025) pass++;
    if (raster_over(255, 0, 256, &v) == 3) pass++;
    if (raster_blend_u8(255, 0, 128, &v) == 0 && v == 128) pass++;
    if (raster_gradient_t(128, 0, 0, 0, 256, 0, &v) == 0 && v == 128) pass++;
    if (raster_rect_covered(1, 1, 0, 0, 2, 2, &v) == 0 && v == 1 &&
        raster_rect_covered(2, 1, 0, 0, 2, 2, &v) == 0 && v == 0) pass++;
    if (raster_ellipse_covered(2, 2, 0, 0, 4, 4, &v) == 0 && v == 1 &&
        raster_ellipse_covered(0, 0, 0, 0, 4, 4, &v) == 0 && v == 0) pass++;
    if (raster_resolve_4x(1020, 0, 0, 1020, rgba) == 0 &&
        rgba[0] == 255 && rgba[1] == 0 && rgba[2] == 0 && rgba[3] == 255) pass++;
    if (pass != 8) {
        print_fd(2, "SELFTEST_FAIL\n");
        return 1;
    }
    print_fd(1, "SELFTEST_PASS=8/8\n");
    return 0;
}

int c_main(int64_t argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc < 3 || !str_eq(argv[1], "--op")) {
        print_fd(2, "usage: --selftest | --op <name>\n");
        return 2;
    }
    const char *op = argv[2];
    uint64_t n = read_all_stdin();
    int64_t out = 0;

    if (str_eq(op, "over")) {
        if (n != 24) return 2;
        int rc = raster_over(load_i64_le(g_in), load_i64_le(g_in + 8), load_i64_le(g_in + 16), &out);
        if (rc != 0) return rc;
        write_i64_tuple(&out, 1);
        return 0;
    }
    if (str_eq(op, "blend_u8")) {
        if (n != 24) return 2;
        int rc = raster_blend_u8(load_i64_le(g_in), load_i64_le(g_in + 8), load_i64_le(g_in + 16), &out);
        if (rc != 0) return rc;
        write_i64_tuple(&out, 1);
        return 0;
    }
    if (str_eq(op, "gradient_t")) {
        if (n != 48) return 2;
        int rc = raster_gradient_t(load_i64_le(g_in), load_i64_le(g_in + 8),
                                   load_i64_le(g_in + 16), load_i64_le(g_in + 24),
                                   load_i64_le(g_in + 32), load_i64_le(g_in + 40), &out);
        if (rc != 0) return rc;
        write_i64_tuple(&out, 1);
        return 0;
    }
    if (str_eq(op, "rect_covered")) {
        if (n != 48) return 2;
        int rc = raster_rect_covered(load_i64_le(g_in), load_i64_le(g_in + 8),
                                     load_i64_le(g_in + 16), load_i64_le(g_in + 24),
                                     load_i64_le(g_in + 32), load_i64_le(g_in + 40), &out);
        if (rc != 0) return rc;
        write_i64_tuple(&out, 1);
        return 0;
    }
    if (str_eq(op, "ellipse_covered")) {
        if (n != 48) return 2;
        int rc = raster_ellipse_covered(load_i64_le(g_in), load_i64_le(g_in + 8),
                                        load_i64_le(g_in + 16), load_i64_le(g_in + 24),
                                        load_i64_le(g_in + 32), load_i64_le(g_in + 40), &out);
        if (rc != 0) return rc;
        write_i64_tuple(&out, 1);
        return 0;
    }
    if (str_eq(op, "resolve_4x")) {
        if (n != 32) return 2;
        int64_t rgba[4] = {0, 0, 0, 0};
        int rc = raster_resolve_4x(load_i64_le(g_in), load_i64_le(g_in + 8),
                                   load_i64_le(g_in + 16), load_i64_le(g_in + 24), rgba);
        if (rc != 0) return rc;
        write_i64_tuple(rgba, 4);
        return 0;
    }

    print_fd(2, "unknown --op\n");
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
