#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define SYS_exit  60

static inline long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}

static size_t s_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int s_eq(const char *a, const char *b) {
    size_t i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}
static void put_s(const char *s) { (void)sc3(SYS_write, 1, (long)s, (long)s_len(s)); }
static void put_u64(uint64_t v) {
    char b[24], o[24];
    int i = 0;
    if (v == 0) b[i++] = '0';
    else while (v > 0) { b[i++] = (char)('0' + (v % 10)); v /= 10; }
    for (int j = 0; j < i; j++) o[j] = b[i - 1 - j];
    (void)sc3(SYS_write, 1, (long)o, i);
}

/* Exact behavioral port of integration/native-visual-zero-libc/gs_visual_parity.gs
 * plus std/png.gs, std/raster-image.gs, and std/sha256.gs. */
static int64_t std_max(int64_t a, int64_t b) { return a >= b ? a : b; }
static int64_t std_png_sig_bytes(void) { return 8; }
static int64_t std_png_ihdr_bytes(void) { return 13; }
static int64_t std_raster_rgba_bytes(void) { return 4; }
static int64_t std_png_row_stride(int64_t w, int64_t bpp) {
    return 1 + std_max(0, w) * std_max(1, bpp);
}
static int64_t std_raster_buffer_bytes(int64_t w, int64_t h) {
    return std_max(0, w) * std_max(0, h) * std_raster_rgba_bytes();
}
static int64_t std_sha256_padded_bytes(int64_t msg_bytes) {
    int64_t safe = std_max(0, msg_bytes);
    return ((safe + 72) / 64) * 64;
}
static int64_t visual_app_main(int64_t w, int64_t h) {
    int64_t sig = std_png_sig_bytes();
    int64_t ihdr = std_png_ihdr_bytes();
    int64_t bpp = std_raster_rgba_bytes();
    int64_t stride = std_png_row_stride(w, bpp);
    int64_t rgba = std_raster_buffer_bytes(w, h);
    int64_t sha_pad = std_sha256_padded_bytes(rgba);
    return sig + ihdr + stride + rgba + sha_pad;
}

static uint64_t g_pass = 0, g_fail = 0;
static void check_eq(const char *name, int64_t got, int64_t exp) {
    if (got == exp) {
        g_pass++;
    } else {
        g_fail++;
        put_s("FAIL "); put_s(name); put_s("\n");
    }
}

int main(int argc, char **argv) {
    if (argc >= 2 && !s_eq(argv[1], "--selftest")) {
        put_s("USAGE: --selftest\n");
        return 2;
    }

    /* Contract constants */
    check_eq("png_sig", std_png_sig_bytes(), 8);
    check_eq("png_ihdr", std_png_ihdr_bytes(), 13);
    check_eq("rgba_bpp", std_raster_rgba_bytes(), 4);

    /* Stride & clamping */
    check_eq("stride_0", std_png_row_stride(0, 4), 1);
    check_eq("stride_neg", std_png_row_stride(-10, 0), 1);
    check_eq("stride_16", std_png_row_stride(16, 4), 65);

    /* Buffer bytes & SHA-256 block padding */
    check_eq("rgba_0x10", std_raster_buffer_bytes(0, 10), 0);
    check_eq("rgba_neg", std_raster_buffer_bytes(-5, 8), 0);
    check_eq("rgba_4x4", std_raster_buffer_bytes(4, 4), 64);
    check_eq("sha_pad_0", std_sha256_padded_bytes(0), 64);
    check_eq("sha_pad_55", std_sha256_padded_bytes(55), 64);
    check_eq("sha_pad_56", std_sha256_padded_bytes(56), 128);
    check_eq("sha_pad_64", std_sha256_padded_bytes(64), 128);

    /* Full visual_app_main(w, h) parity vectors */
    check_eq("app_0x0",    visual_app_main(0, 0),       8 + 13 + 1 + 0 + 64);
    check_eq("app_1x1",    visual_app_main(1, 1),       8 + 13 + 5 + 4 + 64);
    check_eq("app_4x4",    visual_app_main(4, 4),       8 + 13 + 17 + 64 + 128);
    check_eq("app_16x16",  visual_app_main(16, 16),     8 + 13 + 65 + 1024 + 1088);
    check_eq("app_64x64",  visual_app_main(64, 64),     8 + 13 + 257 + 16384 + 16448);
    check_eq("app_neg",    visual_app_main(-3, -7),     visual_app_main(0, 0));

    put_s("GS_VISUAL_PARITY_GATE pass=");
    put_u64(g_pass);
    put_s(" fail=");
    put_u64(g_fail);
    put_s("\n");
    return g_fail == 0 ? 0 : 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call main\n"
        "mov %rax, %rdi\n"
        "mov $60, %eax\n"
        "syscall\n"
    );
}
