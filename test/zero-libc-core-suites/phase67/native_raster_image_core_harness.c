/* Phase 67 zero-libc ELF64 core harness for test/native-raster-image.test.mjs
 * Models exact Q16 bilinear axis mapping, half-up rational rounding, all 8 EXIF
 * orientations, nearest-neighbor resize coordinate mapping, premultiplied-alpha
 * bilinear sampling (64-bit exact, max < 2^49), and Porter-Duff source-over
 * compositing with opacity.
 * No libc, no __uint128_t division, deterministic static link.
 */
#include <stdint.h>

extern void gs_sys_exit_group(int code);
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
        a++;
        b++;
    }
    return *a == *b;
}

static void write_str(const char *s) {
    (void)gs_sys_write(1, s, str_len(s));
}

static void write_u64(uint64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) {
        buf[i++] = '0';
    } else {
        char tmp[32];
        int j = 0;
        while (v > 0) {
            tmp[j++] = (char)('0' + (v % 10ULL));
            v /= 10ULL;
        }
        while (j > 0) buf[i++] = tmp[--j];
    }
    (void)gs_sys_write(1, buf, (uint64_t)i);
}

static void write_i64(int64_t v) {
    if (v < 0) {
        write_str("-");
        uint64_t u = (uint64_t)(-(v + 1)) + 1ULL;
        write_u64(u);
    } else {
        write_u64((uint64_t)v);
    }
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    }
    if (!*s) return 0;
    uint64_t u = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        u = u * 10ULL + (uint64_t)(*s - '0');
        s++;
    }
    *out = neg ? -(int64_t)u : (int64_t)u;
    return 1;
}

static uint64_t round_div_u64(uint64_t num, uint64_t den) {
    return (2ULL * num + den) / (2ULL * den);
}

/* 1. Bilinear Q16 axis mapping matching test/native-raster-image.test.mjs */
static int eval_axis_q16(int64_t x, int64_t src, int64_t dst, int64_t *idx, uint64_t *frac) {
    if (src < 1 || dst < 1 || x < 0 || x >= dst) return 0;
    int64_t n = (2 * x + 1) * src - dst;
    int64_t d = 2 * dst;
    if (n <= 0) {
        *idx = 0;
        *frac = 0;
        return 1;
    }
    if (n >= (src - 1) * d) {
        *idx = src - 1;
        *frac = 0;
        return 1;
    }
    *idx = n / d;
    *frac = ((uint64_t)(n % d) * 65536ULL) / (uint64_t)d;
    return 1;
}

/* 2. EXIF 1..8 orientation inverse mapping: oriented (ox, oy) -> source (sx, sy) */
static int eval_orient(int64_t w, int64_t h, int64_t orient, int64_t ox, int64_t oy, int64_t *sx, int64_t *sy) {
    if (w < 1 || h < 1 || orient < 1 || orient > 8) return 0;
    int64_t ow = (orient >= 5) ? h : w;
    int64_t oh = (orient >= 5) ? w : h;
    if (ox < 0 || ox >= ow || oy < 0 || oy >= oh) return 0;
    switch (orient) {
        case 1: *sx = ox;           *sy = oy;           break;
        case 2: *sx = w - 1 - ox;   *sy = oy;           break;
        case 3: *sx = w - 1 - ox;   *sy = h - 1 - oy;   break;
        case 4: *sx = ox;           *sy = h - 1 - oy;   break;
        case 5: *sx = oy;           *sy = ox;           break;
        case 6: *sx = oy;           *sy = h - 1 - ox;   break;
        case 7: *sx = w - 1 - oy;   *sy = h - 1 - ox;   break;
        case 8: *sx = w - 1 - oy;   *sy = ox;           break;
        default: return 0;
    }
    return 1;
}

/* 3. Nearest-neighbor resize + EXIF orientation coordinate mapping */
static int eval_nearest(int64_t sw, int64_t sh, int64_t tw, int64_t th, int64_t orient, int64_t tx, int64_t ty, int64_t *sx, int64_t *sy) {
    if (sw < 1 || sh < 1 || tw < 1 || th < 1 || orient < 1 || orient > 8) return 0;
    if (tx < 0 || tx >= tw || ty < 0 || ty >= th) return 0;
    int64_t ow = (orient >= 5) ? sh : sw;
    int64_t oh = (orient >= 5) ? sw : sh;
    int64_t ox = ((2 * tx + 1) * ow) / (2 * tw);
    int64_t oy = ((2 * ty + 1) * oh) / (2 * th);
    return eval_orient(sw, sh, orient, ox, oy, sx, sy);
}

/* 4. Exact premultiplied-alpha bilinear blend (single channel + alpha) */
static int eval_bilinear(
    int64_t c0, int64_t a0, int64_t c1, int64_t a1,
    int64_t c2, int64_t a2, int64_t c3, int64_t a3,
    int64_t fx, int64_t fy,
    uint64_t *out_c, uint64_t *out_a
) {
    if (c0 < 0 || c0 > 255 || c1 < 0 || c1 > 255 || c2 < 0 || c2 > 255 || c3 < 0 || c3 > 255) return 0;
    if (a0 < 0 || a0 > 255 || a1 < 0 || a1 > 255 || a2 < 0 || a2 > 255 || a3 < 0 || a3 > 255) return 0;
    if (fx < 0 || fx > 65536 || fy < 0 || fy > 65536) return 0;

    uint64_t ux = (uint64_t)fx;
    uint64_t uy = (uint64_t)fy;
    uint64_t w0 = (65536ULL - ux) * (65536ULL - uy);
    uint64_t w1 = ux * (65536ULL - uy);
    uint64_t w2 = (65536ULL - ux) * uy;
    uint64_t w3 = ux * uy;

    uint64_t alpha = (uint64_t)a0 * w0 + (uint64_t)a1 * w1 + (uint64_t)a2 * w2 + (uint64_t)a3 * w3;
    uint64_t a = round_div_u64(alpha, 4294967296ULL);
    if (a == 0) {
        *out_c = 0;
        *out_a = 0;
        return 1;
    }
    uint64_t col =
        (uint64_t)(c0 * a0) * w0 +
        (uint64_t)(c1 * a1) * w1 +
        (uint64_t)(c2 * a2) * w2 +
        (uint64_t)(c3 * a3) * w3;
    *out_c = round_div_u64(col, alpha);
    *out_a = a;
    return 1;
}

/* 5. Porter-Duff source-over composite (single channel + alpha + opacity) */
static int eval_composite(int64_t sc, int64_t sa, int64_t dc, int64_t da, int64_t opacity, uint64_t *out_c, uint64_t *out_a) {
    if (sc < 0 || sc > 255 || sa < 0 || sa > 255 || dc < 0 || dc > 255 || da < 0 || da > 255) return 0;
    if (opacity < 0 || opacity > 255) return 0;
    uint64_t coverage = (uint64_t)(sa * opacity);
    if (coverage == 0) {
        *out_c = (uint64_t)dc;
        *out_a = (uint64_t)da;
        return 1;
    }
    uint64_t total = coverage * 255ULL + (uint64_t)da * (65025ULL - coverage);
    uint64_t a = round_div_u64(total, 65025ULL);
    if (a == 0) {
        *out_c = 0;
        *out_a = 0;
        return 1;
    }
    uint64_t num = (uint64_t)sc * coverage * 255ULL + (uint64_t)(dc * da) * (65025ULL - coverage);
    *out_c = round_div_u64(num, total);
    *out_a = a;
    return 1;
}

static int run_selftest(void) {
    int passed = 0;
    int64_t idx = 0, sx = 0, sy = 0;
    uint64_t frac = 0, c = 0, a = 0;
    if (eval_axis_q16(0, 4, 4, &idx, &frac) && idx == 0 && frac == 0) passed++;
    if (eval_axis_q16(1, 2, 4, &idx, &frac) && idx == 0 && frac == 16384) passed++;
    if (eval_orient(5, 3, 6, 0, 0, &sx, &sy) && sx == 0 && sy == 2) passed++;
    if (eval_orient(5, 3, 8, 0, 0, &sx, &sy) && sx == 4 && sy == 0) passed++;
    if (eval_nearest(4, 2, 2, 4, 5, 1, 2, &sx, &sy) && sx == 2 && sy == 1) passed++;
    if (eval_bilinear(100, 255, 200, 255, 100, 255, 200, 255, 32768, 32768, &c, &a) && c == 150 && a == 255) passed++;
    if (eval_bilinear(255, 0, 255, 0, 255, 0, 255, 0, 32768, 32768, &c, &a) && c == 0 && a == 0) passed++;
    if (eval_composite(200, 255, 50, 255, 128, &c, &a) && c == 125 && a == 255) passed++;
    write_str("SELFTEST_PASS native_raster_image=");
    write_i64(passed);
    write_str("/8\n");
    return passed == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str("ERR=missing_cmd\n"); return 2; }
    const char *cmd = argv[1];
    if (str_eq(cmd, "--selftest")) return run_selftest();

    if (str_eq(cmd, "axis_q16")) {
        if (argc != 5) { write_str("ERR=bad_args\n"); return 2; }
        int64_t x = 0, src = 0, dst = 0, idx = 0;
        uint64_t frac = 0;
        if (!parse_i64(argv[2], &x) || !parse_i64(argv[3], &src) || !parse_i64(argv[4], &dst) ||
            !eval_axis_q16(x, src, dst, &idx, &frac)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        write_str("PASS idx=");
        write_i64(idx);
        write_str(" frac=");
        write_u64(frac);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "orient")) {
        if (argc != 7) { write_str("ERR=bad_args\n"); return 2; }
        int64_t w = 0, h = 0, ori = 0, ox = 0, oy = 0, sx = 0, sy = 0;
        if (!parse_i64(argv[2], &w) || !parse_i64(argv[3], &h) || !parse_i64(argv[4], &ori) ||
            !parse_i64(argv[5], &ox) || !parse_i64(argv[6], &oy) ||
            !eval_orient(w, h, ori, ox, oy, &sx, &sy)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        write_str("PASS sx=");
        write_i64(sx);
        write_str(" sy=");
        write_i64(sy);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "nearest")) {
        if (argc != 9) { write_str("ERR=bad_args\n"); return 2; }
        int64_t sw = 0, sh = 0, tw = 0, th = 0, ori = 0, tx = 0, ty = 0, sx = 0, sy = 0;
        if (!parse_i64(argv[2], &sw) || !parse_i64(argv[3], &sh) ||
            !parse_i64(argv[4], &tw) || !parse_i64(argv[5], &th) ||
            !parse_i64(argv[6], &ori) || !parse_i64(argv[7], &tx) || !parse_i64(argv[8], &ty) ||
            !eval_nearest(sw, sh, tw, th, ori, tx, ty, &sx, &sy)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        write_str("PASS sx=");
        write_i64(sx);
        write_str(" sy=");
        write_i64(sy);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "bilinear")) {
        if (argc != 12) { write_str("ERR=bad_args\n"); return 2; }
        int64_t v[10];
        for (int i = 0; i < 10; i++) {
            if (!parse_i64(argv[2 + i], &v[i])) { write_str("ERR=bad_args\n"); return 2; }
        }
        uint64_t c = 0, a = 0;
        if (!eval_bilinear(v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8], v[9], &c, &a)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        write_str("PASS c=");
        write_u64(c);
        write_str(" a=");
        write_u64(a);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "composite")) {
        if (argc != 7) { write_str("ERR=bad_args\n"); return 2; }
        int64_t sc = 0, sa = 0, dc = 0, da = 0, op = 0;
        uint64_t c = 0, a = 0;
        if (!parse_i64(argv[2], &sc) || !parse_i64(argv[3], &sa) ||
            !parse_i64(argv[4], &dc) || !parse_i64(argv[5], &da) ||
            !parse_i64(argv[6], &op) ||
            !eval_composite(sc, sa, dc, da, op, &c, &a)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        write_str("PASS c=");
        write_u64(c);
        write_str(" a=");
        write_u64(a);
        write_str("\n");
        return 0;
    }

    write_str("ERR=unknown_cmd\n");
    return 2;
}
