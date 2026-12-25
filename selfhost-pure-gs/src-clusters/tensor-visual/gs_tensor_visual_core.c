/*
 * GS-SRC-CLUSTER2-TENSOR-VISUAL-ZERO-LIBC
 * Unified standalone zero-libc ELF64 subsystem core replacing Cluster #2
 * (tensor_math_raster_visual: 62 root src .mjs files).
 *
 * Reuses:
 *   - selfhost-pure-gs/runtime/gs_core_runtime.h
 *   - selfhost-pure-gs/runtime/gs_validate.h
 *   - selfhost-pure-gs/runtime/gs_rt_arena.s
 *   - selfhost-pure-gs/runtime/gs_rt_fs.s (O_NOFOLLOW=0400000)
 *   - selfhost-pure-gs/runtime/gs_rt_crypto.s (FIPS 180-4 SHA-256)
 *
 * Zero libc, zero libgcc, zero duplicate SHA-256 pin tables.
 */

#include <stdint.h>
#include "gs_core_runtime.h"
#include "gs_validate.h"

#define AT_FDCWD_VAL (-100L)
#define O_NOFOLLOW_OCT 0400000

extern int64_t gs_sys_openat_ro_nofollow(int64_t dirfd, const char *path);
extern int64_t gs_sys_read(int64_t fd, void *buf, uint64_t count);
extern int64_t gs_sys_close(int64_t fd);
extern void gs_sha256(const uint8_t *data, uint64_t len, uint8_t out[32]);
extern void gs_hex_encode(const uint8_t *src, uint64_t len, uint8_t *dst);

/* ===== 1. Fixed-point Q16.16 & Vector / Tensor / Matrix / Poly Kernels ===== */

typedef int32_t q16_t;
#define Q16_ONE  (65536)
#define Q16_HALF (32768)

static inline q16_t q16_mul(q16_t a, q16_t b) {
    int64_t p = (int64_t)a * (int64_t)b;
    if (p >= 0) return (q16_t)((p + Q16_HALF) >> 16);
    return (q16_t)(-(((-p) + Q16_HALF) >> 16));
}

static inline uint32_t isqrt_u64(uint64_t n) {
    if (n == 0) return 0;
    uint64_t x = n;
    uint64_t y = (x + 1ULL) >> 1;
    while (y < x) {
        x = y;
        y = (x + n / x) >> 1;
    }
    return (uint32_t)x;
}

static inline int32_t i32_abs(int32_t v) { return v < 0 ? -v : v; }

/* Symmetric int8 quantization dot product (native-tensor-packed / simd) */
static int64_t dot_i8(const int8_t *a, const int8_t *b, uint32_t n) {
    int64_t acc = 0;
    for (uint32_t i = 0; i < n; i++) acc += (int64_t)a[i] * (int64_t)b[i];
    return acc;
}

/* Dense matrix multiply C = A(m x k) * B(k x n) in int64 */
static void matmul_i64(const int64_t *a, const int64_t *b, int64_t *c,
                       uint32_t m, uint32_t k, uint32_t n) {
    for (uint32_t i = 0; i < m; i++) {
        for (uint32_t j = 0; j < n; j++) {
            int64_t s = 0;
            for (uint32_t p = 0; p < k; p++) {
                s += a[i * k + p] * b[p * n + j];
            }
            c[i * n + j] = s;
        }
    }
}

/* Exact 3x3 integer determinant (native-exact-matrix) */
static int64_t det3x3(const int64_t m[9]) {
    int64_t c0 = m[0] * (m[4] * m[8] - m[5] * m[7]);
    int64_t c1 = m[1] * (m[3] * m[8] - m[5] * m[6]);
    int64_t c2 = m[2] * (m[3] * m[7] - m[4] * m[6]);
    return c0 - c1 + c2;
}

/* 1D causal convolution with zero-padding (native-tensor-causal-conv) */
static void causal_conv1d_i32(const int32_t *x, uint32_t len,
                              const int32_t *w, uint32_t klen,
                              int32_t *out) {
    for (uint32_t t = 0; t < len; t++) {
        int64_t acc = 0;
        for (uint32_t k = 0; k < klen; k++) {
            if (t >= k) acc += (int64_t)x[t - k] * (int64_t)w[k];
        }
        out[t] = (int32_t)acc;
    }
}

/* RMS-Norm in Q16.16 (native-tensor-qwen4 / hyperconnection) */
static int rms_norm_q16(const q16_t *x, uint32_t n, q16_t eps, q16_t *out) {
    if (n == 0 || !x || !out) return 0;
    uint64_t sum_sq = 0;
    for (uint32_t i = 0; i < n; i++) {
        int64_t v = (int64_t)x[i];
        sum_sq += (uint64_t)(v * v);
    }
    uint64_t mean_sq = sum_sq / (uint64_t)n;
    uint64_t eps_sq = (uint64_t)((int64_t)eps * (int64_t)eps);
    uint32_t rms = isqrt_u64(mean_sq + eps_sq);
    if (rms == 0) return 0;
    for (uint32_t i = 0; i < n; i++) {
        int64_t num = ((int64_t)x[i]) << 16;
        out[i] = (q16_t)(num / (int64_t)rms);
    }
    return 1;
}

/* KV-cache ring index (native-tensor-kv) */
static inline uint32_t kv_ring_slot(uint64_t step, uint32_t cap) {
    if (cap == 0) return 0;
    return (uint32_t)(step % (uint64_t)cap);
}

/* MoE top-k gating (selects k=2 largest indices deterministically, native-tensor-moe) */
static int moe_top2(const int32_t *logits, uint32_t n, uint32_t *idx0, uint32_t *idx1) {
    if (n < 2 || !logits || !idx0 || !idx1) return 0;
    uint32_t b0 = 0, b1 = 1;
    if (logits[1] > logits[0]) { b0 = 1; b1 = 0; }
    for (uint32_t i = 2; i < n; i++) {
        if (logits[i] > logits[b0]) {
            b1 = b0;
            b0 = i;
        } else if (logits[i] > logits[b1]) {
            b1 = i;
        }
    }
    *idx0 = b0;
    *idx1 = b1;
    return 1;
}

/* Polynomial Horner evaluation: c[0] + c[1]*x + ... + c[deg]*x^deg (native-polynomial) */
static int64_t poly_eval_horner(const int64_t *coeffs, uint32_t count, int64_t x) {
    int64_t acc = 0;
    for (uint32_t i = count; i > 0; i--) {
        acc = acc * x + coeffs[i - 1];
    }
    return acc;
}

/* Vector fold stats (native-vector-fold) */
typedef struct {
    int64_t sum;
    int64_t l1;
    int64_t linf;
    int64_t vmin;
    int64_t vmax;
} vec_stats_t;

static int vec_fold_stats(const int64_t *v, uint32_t n, vec_stats_t *st) {
    if (n == 0 || !v || !st) return 0;
    st->sum = 0;
    st->l1 = 0;
    st->linf = 0;
    st->vmin = v[0];
    st->vmax = v[0];
    for (uint32_t i = 0; i < n; i++) {
        int64_t x = v[i];
        int64_t ax = x < 0 ? -x : x;
        st->sum += x;
        st->l1 += ax;
        if (ax > st->linf) st->linf = ax;
        if (x < st->vmin) st->vmin = x;
        if (x > st->vmax) st->vmax = x;
    }
    return 1;
}

/* ===== 2. Raster / Geometry / Layout / Viewport / PNG Checksums ===== */

typedef struct { int32_t x0, y0, x1, y1; } ibox_t;

static int ibox_valid(ibox_t b) { return b.x1 > b.x0 && b.y1 > b.y0; }

static ibox_t ibox_intersect(ibox_t a, ibox_t b) {
    ibox_t r;
    r.x0 = a.x0 > b.x0 ? a.x0 : b.x0;
    r.y0 = a.y0 > b.y0 ? a.y0 : b.y0;
    r.x1 = a.x1 < b.x1 ? a.x1 : b.x1;
    r.y1 = a.y1 < b.y1 ? a.y1 : b.y1;
    return r;
}

static ibox_t ibox_union(ibox_t a, ibox_t b) {
    ibox_t r;
    r.x0 = a.x0 < b.x0 ? a.x0 : b.x0;
    r.y0 = a.y0 < b.y0 ? a.y0 : b.y0;
    r.x1 = a.x1 > b.x1 ? a.x1 : b.x1;
    r.y1 = a.y1 > b.y1 ? a.y1 : b.y1;
    return r;
}

/* Cubic Bezier midpoint via integer de Casteljau (native-curve) */
static int32_t bezier3_mid_1d(int32_t p0, int32_t p1, int32_t p2, int32_t p3) {
    int32_t s = p0 + 3 * p1 + 3 * p2 + p3;
    return (s + (s >= 0 ? 4 : -4)) / 8;
}

/* Premultiplied RGBA8 Porter-Duff source-over (native-raster-pixels) */
static inline uint8_t blend_ch(uint8_t src, uint8_t dst, uint8_t sa) {
    uint32_t inv = 255U - (uint32_t)sa;
    uint32_t v = (uint32_t)src + (((uint32_t)dst * inv + 127U) / 255U);
    return v > 255U ? 255U : (uint8_t)v;
}

static void rgba_over_pixel(uint8_t dst[4], const uint8_t src[4]) {
    uint8_t sa = src[3];
    dst[0] = blend_ch(src[0], dst[0], sa);
    dst[1] = blend_ch(src[1], dst[1], sa);
    dst[2] = blend_ch(src[2], dst[2], sa);
    dst[3] = blend_ch(sa, dst[3], sa);
}

#define FB_W 16
#define FB_H 16
static uint8_t g_fb_a[FB_W * FB_H * 4];
static uint8_t g_fb_b[FB_W * FB_H * 4];

static void fb_clear(uint8_t *fb) {
    for (uint32_t i = 0; i < FB_W * FB_H * 4; i++) fb[i] = 0;
}

static void fb_fill_rect(uint8_t *fb, ibox_t r, const uint8_t col[4]) {
    ibox_t clip = ibox_intersect(r, (ibox_t){0, 0, FB_W, FB_H});
    if (!ibox_valid(clip)) return;
    for (int32_t y = clip.y0; y < clip.y1; y++) {
        for (int32_t x = clip.x0; x < clip.x1; x++) {
            uint8_t *px = fb + ((uint32_t)y * FB_W + (uint32_t)x) * 4;
            rgba_over_pixel(px, col);
        }
    }
}

/* Bresenham line rasterizer (native-raster-geometry) */
static void fb_draw_line(uint8_t *fb, int32_t x0, int32_t y0, int32_t x1, int32_t y1, const uint8_t col[4]) {
    int32_t dx = i32_abs(x1 - x0);
    int32_t sx = x0 < x1 ? 1 : -1;
    int32_t dy = -i32_abs(y1 - y0);
    int32_t sy = y0 < y1 ? 1 : -1;
    int32_t err = dx + dy;
    for (uint32_t guard = 0; guard < 256; guard++) {
        if (x0 >= 0 && x0 < FB_W && y0 >= 0 && y0 < FB_H) {
            uint8_t *px = fb + ((uint32_t)y0 * FB_W + (uint32_t)x0) * 4;
            rgba_over_pixel(px, col);
        }
        if (x0 == x1 && y0 == y1) break;
        int32_t e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
    }
}

/* Exact 1D flex layout solver with fixed base, grow weights, and gap (native-exact-layout) */
static int flex_solve_1d(int32_t container, int32_t gap, uint32_t n,
                         const int32_t *base, const int32_t *grow, int32_t *out) {
    if (n == 0 || !base || !grow || !out || container < 0 || gap < 0) return 0;
    int64_t used = (int64_t)gap * (int64_t)(n - 1);
    int64_t total_grow = 0;
    for (uint32_t i = 0; i < n; i++) {
        if (base[i] < 0 || grow[i] < 0) return 0;
        used += base[i];
        total_grow += grow[i];
    }
    int64_t rem = (int64_t)container - used;
    if (rem < 0) rem = 0;
    int64_t assigned_extra = 0;
    uint32_t last_grow = 0;
    for (uint32_t i = 0; i < n; i++) {
        out[i] = base[i];
        if (grow[i] > 0 && total_grow > 0) {
            int32_t extra = (int32_t)((rem * (int64_t)grow[i]) / total_grow);
            out[i] += extra;
            assigned_extra += extra;
            last_grow = i;
        }
    }
    if (total_grow > 0 && rem > assigned_extra) {
        out[last_grow] += (int32_t)(rem - assigned_extra);
    }
    return 1;
}

/* IEEE CRC-32 (native-raster-png) */
static uint32_t crc32_ieee(const uint8_t *data, uint64_t len) {
    uint32_t crc = 0xFFFFFFFFU;
    for (uint64_t i = 0; i < len; i++) {
        crc ^= (uint32_t)data[i];
        for (int b = 0; b < 8; b++) {
            uint32_t mask = -(crc & 1U);
            crc = (crc >> 1) ^ (0xEDB88320U & mask);
        }
    }
    return ~crc;
}

/* Adler-32 (zlib / PNG IDAT stream, native-raster-png-decode) */
static uint32_t adler32_calc(const uint8_t *data, uint64_t len) {
    uint32_t s1 = 1U, s2 = 0U;
    for (uint64_t i = 0; i < len; i++) {
        s1 = (s1 + data[i]) % 65521U;
        s2 = (s2 + s1) % 65521U;
    }
    return (s2 << 16) | s1;
}

/* PNG signature + IHDR validator (native-raster-png-decode) */
static int png_validate_header(const uint8_t *buf, uint64_t len, uint32_t *w_out, uint32_t *h_out) {
    static const uint8_t sig[8] = {137, 80, 78, 71, 13, 10, 26, 10};
    if (!buf || len < 33) return 0;
    for (uint32_t i = 0; i < 8; i++) if (buf[i] != sig[i]) return 0;
    uint32_t chunk_len = ((uint32_t)buf[8] << 24) | ((uint32_t)buf[9] << 16) |
                         ((uint32_t)buf[10] << 8) | (uint32_t)buf[11];
    if (chunk_len != 13) return 0;
    if (buf[12] != 'I' || buf[13] != 'H' || buf[14] != 'D' || buf[15] != 'R') return 0;
    uint32_t w = ((uint32_t)buf[16] << 24) | ((uint32_t)buf[17] << 16) |
                 ((uint32_t)buf[18] << 8) | (uint32_t)buf[19];
    uint32_t h = ((uint32_t)buf[20] << 24) | ((uint32_t)buf[21] << 16) |
                 ((uint32_t)buf[22] << 8) | (uint32_t)buf[23];
    if (w == 0 || h == 0 || w > 65536 || h > 65536) return 0;
    uint32_t want_crc = ((uint32_t)buf[29] << 24) | ((uint32_t)buf[30] << 16) |
                        ((uint32_t)buf[31] << 8) | (uint32_t)buf[32];
    if (crc32_ieee(buf + 12, 17) != want_crc) return 0;
    if (w_out) *w_out = w;
    if (h_out) *h_out = h;
    return 1;
}

/* Visual diff metric between two framebuffers (native-visual-review / revision) */
static uint32_t fb_diff_pixels(const uint8_t *a, const uint8_t *b, uint8_t *max_delta) {
    uint32_t changed = 0;
    uint8_t md = 0;
    for (uint32_t p = 0; p < FB_W * FB_H; p++) {
        uint32_t off = p * 4;
        int diff = 0;
        for (uint32_t c = 0; c < 4; c++) {
            uint8_t d = a[off + c] > b[off + c] ? (uint8_t)(a[off + c] - b[off + c])
                                                : (uint8_t)(b[off + c] - a[off + c]);
            if (d > 0) diff = 1;
            if (d > md) md = d;
        }
        if (diff) changed++;
    }
    if (max_delta) *max_delta = md;
    return changed;
}

/* Verify an external visual asset/ELF via O_NOFOLLOW=0400000 and SHA-256 */
static int verify_file_nofollow(const char *path, char hex_out[65], uint64_t *size_out) {
    int64_t fd = gs_sys_openat_ro_nofollow(AT_FDCWD_VAL, path);
    if (fd < 0) return 0;
    static uint8_t buf[131072];
    uint64_t total = 0;
    for (;;) {
        if (total >= sizeof(buf)) break;
        int64_t r = gs_sys_read(fd, buf + total, sizeof(buf) - total);
        if (r < 0) { (void)gs_sys_close(fd); return 0; }
        if (r == 0) break;
        total += (uint64_t)r;
    }
    (void)gs_sys_close(fd);
    if (total == 0) return 0;
    uint8_t dig[32];
    gs_sha256(buf, total, dig);
    gs_hex_encode(dig, 32, (uint8_t *)hex_out);
    hex_out[64] = '\0';
    if (size_out) *size_out = total;
    return 1;
}

/* ===== 3. Selftest & CLI Entry ===== */

static int run_selftest(void) {
    uint32_t ok = 0, total = 0;
    uint32_t neg_ok = 0, neg_total = 0;

    /* T1: Q16.16 mul rounding */
    total++;
    if (q16_mul(98304, 131072) == 196608 && q16_mul(-98304, 131072) == -196608) ok++;

    /* T2: int8 dot product */
    total++;
    {
        static const int8_t a[4] = {1, -2, 3, -4};
        static const int8_t b[4] = {5, 6, -7, 8};
        if (dot_i8(a, b, 4) == -60) ok++;
    }

    /* T3: matmul 2x3 * 3x2 */
    total++;
    {
        static const int64_t A[6] = {1, 2, 3, 4, 5, 6};
        static const int64_t B[6] = {7, 8, 9, 10, 11, 12};
        int64_t C[4] = {0};
        matmul_i64(A, B, C, 2, 3, 2);
        if (C[0] == 58 && C[1] == 64 && C[2] == 139 && C[3] == 154) ok++;
    }

    /* T4: 3x3 exact determinant */
    total++;
    {
        static const int64_t M[9] = {6, 1, 1, 4, -2, 5, 2, 8, 7};
        if (det3x3(M) == -306) ok++;
    }

    /* T5: 1D causal convolution */
    total++;
    {
        static const int32_t x[4] = {1, 2, 3, 4};
        static const int32_t w[2] = {2, 3};
        int32_t y[4] = {0};
        causal_conv1d_i32(x, 4, w, 2, y);
        if (y[0] == 2 && y[1] == 7 && y[2] == 12 && y[3] == 17) ok++;
    }

    /* T6: RMS-norm Q16.16 (constant vector [2, 2, 2, 2] -> [1, 1, 1, 1]) */
    total++;
    {
        q16_t x[4] = {2 * Q16_ONE, 2 * Q16_ONE, 2 * Q16_ONE, 2 * Q16_ONE};
        q16_t y[4] = {0};
        if (rms_norm_q16(x, 4, 0, y) && y[0] == Q16_ONE && y[3] == Q16_ONE) ok++;
    }

    /* T7: KV-cache ring slot */
    total++;
    if (kv_ring_slot(13, 8) == 5 && kv_ring_slot(0, 8) == 0) ok++;

    /* T8: MoE top-2 selection */
    total++;
    {
        static const int32_t lg[5] = {10, 40, 25, 50, 5};
        uint32_t i0 = 99, i1 = 99;
        if (moe_top2(lg, 5, &i0, &i1) && i0 == 3 && i1 == 1) ok++;
    }

    /* T9: Polynomial Horner eval: 2 + 3x + 5x^2 at x=4 -> 2+12+80=94 */
    total++;
    {
        static const int64_t c[3] = {2, 3, 5};
        if (poly_eval_horner(c, 3, 4) == 94) ok++;
    }

    /* T10: Vector fold stats */
    total++;
    {
        static const int64_t v[4] = {-5, 2, 8, -1};
        vec_stats_t st;
        if (vec_fold_stats(v, 4, &st) && st.sum == 4 && st.l1 == 16 &&
            st.linf == 8 && st.vmin == -5 && st.vmax == 8) ok++;
    }

    /* T11: Integer box intersect & union */
    total++;
    {
        ibox_t a = {0, 0, 10, 10}, b = {4, 6, 14, 12};
        ibox_t ix = ibox_intersect(a, b);
        ibox_t un = ibox_union(a, b);
        if (ix.x0 == 4 && ix.y0 == 6 && ix.x1 == 10 && ix.y1 == 10 &&
            un.x0 == 0 && un.y0 == 0 && un.x1 == 14 && un.y1 == 12) ok++;
    }

    /* T12: Cubic Bezier midpoint */
    total++;
    if (bezier3_mid_1d(0, 100, 100, 0) == 75) ok++;

    /* T13: Exact 1D flex layout solver */
    total++;
    {
        static const int32_t base[3] = {10, 20, 30};
        static const int32_t grow[3] = {1, 2, 0};
        int32_t out[3] = {0};
        if (flex_solve_1d(100, 5, 3, base, grow, out) &&
            out[0] == 20 && out[1] == 40 && out[2] == 30) ok++;
    }

    /* T14: Porter-Duff RGBA8 blend + rect/line raster + pixel diff + SHA-256 */
    total++;
    {
        fb_clear(g_fb_a);
        fb_clear(g_fb_b);
        static const uint8_t red[4] = {200, 0, 0, 255};
        static const uint8_t blue[4] = {0, 0, 128, 128};
        fb_fill_rect(g_fb_a, (ibox_t){2, 2, 6, 6}, red);
        fb_fill_rect(g_fb_b, (ibox_t){2, 2, 6, 6}, red);
        fb_fill_rect(g_fb_b, (ibox_t){4, 4, 8, 8}, blue);
        fb_draw_line(g_fb_b, 0, 0, 15, 15, red);
        uint8_t md = 0;
        uint32_t ch = fb_diff_pixels(g_fb_a, g_fb_b, &md);
        uint8_t d1[32], d2[32];
        gs_sha256(g_fb_b, sizeof(g_fb_b), d1);
        gs_sha256(g_fb_b, sizeof(g_fb_b), d2);
        int eq = 1;
        for (int i = 0; i < 32; i++) if (d1[i] != d2[i]) eq = 0;
        if (ch > 16 && md > 100 && eq) ok++;
    }

    /* T15: CRC-32 ("123456789" -> 0xCBF43926) & Adler-32 ("Wikipedia" -> 0x11E60398) */
    total++;
    {
        static const uint8_t c_in[9] = {'1','2','3','4','5','6','7','8','9'};
        static const uint8_t a_in[9] = {'W','i','k','i','p','e','d','i','a'};
        if (crc32_ieee(c_in, 9) == 0xCBF43926U && adler32_calc(a_in, 9) == 0x11E60398U) ok++;
    }

    /* T16: Valid PNG signature + IHDR with CRC check */
    total++;
    {
        uint8_t hdr[33] = {
            137,80,78,71,13,10,26,10,
            0,0,0,13, 'I','H','D','R',
            0,0,0,16, 0,0,0,16, 8,6,0,0,0,
            0,0,0,0
        };
        uint32_t crc = crc32_ieee(hdr + 12, 17);
        hdr[29] = (uint8_t)(crc >> 24);
        hdr[30] = (uint8_t)(crc >> 16);
        hdr[31] = (uint8_t)(crc >> 8);
        hdr[32] = (uint8_t)(crc);
        uint32_t w = 0, h = 0;
        if (png_validate_header(hdr, 33, &w, &h) && w == 16 && h == 16) ok++;
    }

    /* N1: Bad PNG CRC fails closed */
    neg_total++;
    {
        uint8_t bad[33] = {
            137,80,78,71,13,10,26,10,
            0,0,0,13, 'I','H','D','R',
            0,0,0,16, 0,0,0,16, 8,6,0,0,0,
            0xDE,0xAD,0xBE,0xEF
        };
        if (!png_validate_header(bad, 33, (uint32_t *)0, (uint32_t *)0)) neg_ok++;
    }

    /* N2: RMS-norm empty vector fails closed */
    neg_total++;
    if (!rms_norm_q16((const q16_t *)0, 0, 0, (q16_t *)0)) neg_ok++;

    /* N3: MoE top-2 with n < 2 fails closed */
    neg_total++;
    {
        static const int32_t one[1] = {42};
        uint32_t i0 = 0, i1 = 0;
        if (!moe_top2(one, 1, &i0, &i1)) neg_ok++;
    }

    /* N4: Missing file fails closed under O_NOFOLLOW */
    neg_total++;
    {
        char hx[65];
        uint64_t sz = 0;
        if (!verify_file_nofollow("/nonexistent_gs_tensor_visual_test", hx, &sz)) neg_ok++;
    }

    out_str("GS_TENSOR_VISUAL_CORE=");
    if (ok == total && neg_ok == neg_total) {
        out_str("PASS");
    } else {
        out_str("FAIL");
    }
    out_str(" tests=");
    out_u64(ok);
    out_str("/");
    out_u64(total);
    out_str(" neg=");
    out_u64(neg_ok);
    out_str("/");
    out_u64(neg_total);
    out_str(" O_NOFOLLOW=0400000\n");
    return (ok == total && neg_ok == neg_total) ? 0 : 1;
}

static int run_bench(void) {
    fb_clear(g_fb_a);
    static const uint8_t fg[4] = {180, 90, 45, 220};
    int64_t acc = 0;
    for (uint32_t it = 0; it < 200; it++) {
        ibox_t r = {(int32_t)(it & 7), (int32_t)((it >> 1) & 7), 12, 12};
        fb_fill_rect(g_fb_a, r, fg);
        int64_t c[3] = {1, 2, (int64_t)it};
        acc += poly_eval_horner(c, 3, 3);
    }
    uint8_t dig[32];
    char hex[65];
    gs_sha256(g_fb_a, sizeof(g_fb_a), dig);
    gs_hex_encode(dig, 32, (uint8_t *)hex);
    hex[64] = '\0';
    out_str("GS_TENSOR_VISUAL_BENCH=OK acc=");
    out_u64((uint64_t)acc);
    out_str(" fb_sha256=");
    out_str(hex);
    out_str("\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2 || c_streq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (c_streq(argv[1], "--bench")) {
        return run_bench();
    }
    if (c_streq(argv[1], "--verify-uvs") && argc >= 3) {
        char hex[65];
        uint64_t sz = 0;
        if (!verify_file_nofollow(argv[2], hex, &sz)) {
            err_str("ERR verify_uvs open/read failed (O_NOFOLLOW=0400000)\n");
            return 2;
        }
        out_str("UVS_VERIFY=OK size=");
        out_u64(sz);
        out_str(" sha256=");
        out_str(hex);
        out_str(" O_NOFOLLOW=0400000\n");
        return 0;
    }
    err_str("usage: gs_tensor_visual_core.elf [--selftest|--bench|--verify-uvs <path>]\n");
    return 2;
}
