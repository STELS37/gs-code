/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-device-label.mjs
 * Mirrors /srv/projects/green_chat/server/src/core/username.ts (deviceLabel)
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t my_strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int my_streq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }
static char ascii_lo(char c) { return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : c; }

static int has_ci(const char *h, const char *n) {
    size_t hl = my_strlen(h), nl = my_strlen(n);
    if (nl == 0 || nl > hl) return 0;
    for (size_t i = 0; i + nl <= hl; i++) {
        size_t j = 0;
        while (j < nl && ascii_lo(h[i + j]) == ascii_lo(n[j])) j++;
        if (j == nl) return 1;
    }
    return 0;
}

static int has_mac_os(const char *h) {
    size_t hl = my_strlen(h);
    for (size_t i = 0; i + 5 <= hl; i++) {
        if (ascii_lo(h[i]) == 'm' && ascii_lo(h[i+1]) == 'a' && ascii_lo(h[i+2]) == 'c') {
            size_t k = i + 3;
            if (h[k] == ' ') k++;
            if (k + 2 <= hl && ascii_lo(h[k]) == 'o' && ascii_lo(h[k+1]) == 's') return 1;
        }
    }
    return 0;
}

static int is_ws_cp(uint32_t cp) {
    if (cp == 0x20 || cp == 0x09 || cp == 0x0A || cp == 0x0B || cp == 0x0C || cp == 0x0D) return 1;
    if (cp == 0x85 || cp == 0xA0 || cp == 0x1680 || cp == 0x2028 || cp == 0x2029 || cp == 0x202F || cp == 0x205F || cp == 0x3000) return 1;
    if (cp >= 0x2000 && cp <= 0x200A) return 1;
    return 0;
}

static int is_strip_cp(uint32_t cp) {
    if (cp <= 0x1F || (cp >= 0x7F && cp <= 0x9F && cp != 0x85)) return 1;
    if (cp == 0x061C || cp == 0x200B || cp == 0x200C || cp == 0x200D || cp == 0x200E || cp == 0x200F) return 1;
    if (cp >= 0x202A && cp <= 0x202E) return 1;
    if (cp == 0x2060 || (cp >= 0x2066 && cp <= 0x2069) || cp == 0xFEFF) return 1;
    return 0;
}

static size_t utf8_dec(const uint8_t *s, size_t len, uint32_t *cp) {
    if (len == 0) return 0;
    uint8_t b = s[0];
    if (b < 0x80) { *cp = b; return 1; }
    if ((b & 0xE0) == 0xC0 && len >= 2) { *cp = ((uint32_t)(b & 0x1F) << 6) | (s[1] & 0x3F); return 2; }
    if ((b & 0xF0) == 0xE0 && len >= 3) { *cp = ((uint32_t)(b & 0x0F) << 12) | ((uint32_t)(s[1] & 0x3F) << 6) | (s[2] & 0x3F); return 3; }
    if ((b & 0xF8) == 0xF0 && len >= 4) { *cp = ((uint32_t)(b & 0x07) << 18) | ((uint32_t)(s[1] & 0x3F) << 12) | ((uint32_t)(s[2] & 0x3F) << 6) | (s[3] & 0x3F); return 4; }
    *cp = b; return 1;
}

static size_t canonical_input(const char *in, char *out, size_t cap) {
    const uint8_t *p = (const uint8_t *)in;
    size_t len = my_strlen(in), i = 0, o = 0;
    int pending_sp = 0;
    while (i < len) {
        uint32_t cp = 0; size_t w = utf8_dec(p + i, len - i, &cp);
        if (is_strip_cp(cp)) { i += w; continue; }
        if (is_ws_cp(cp)) { if (o > 0) pending_sp = 1; i += w; continue; }
        if (pending_sp) { if (o + 1 < cap) out[o++] = ' '; pending_sp = 0; }
        for (size_t k = 0; k < w && o + 1 < cap; k++) out[o++] = (char)p[i + k];
        i += w;
    }
    out[o] = '\0';
    return o;
}

static size_t truncate_u16_64(const char *in, char *out) {
    const uint8_t *p = (const uint8_t *)in;
    size_t len = my_strlen(in), i = 0, o = 0, u16 = 0;
    while (i < len) {
        uint32_t cp = 0; size_t w = utf8_dec(p + i, len - i, &cp);
        size_t need = (cp > 0xFFFF) ? 2 : 1;
        if (u16 + need > 64) break;
        for (size_t k = 0; k < w; k++) out[o++] = (char)p[i + k];
        u16 += need;
        i += w;
    }
    out[o] = '\0';
    return o;
}

static void append_str(char *dst, size_t *pos, const char *src) {
    while (*src) dst[(*pos)++] = *src++;
    dst[*pos] = '\0';
}

static void device_label(const char *raw, char *out) {
    char s[1024];
    canonical_input(raw ? raw : "", s, sizeof(s));
    if (s[0] == '\0' || (my_strlen(s) == 7 && has_ci(s, "unknown"))) {
        size_t p = 0; append_str(out, &p, "Unknown device"); return;
    }
    const char *plat = "";
    if (has_ci(s, "iphone") || has_ci(s, "ipad") || has_ci(s, "ios")) plat = "iOS";
    else if (has_ci(s, "android")) plat = "Android";
    else if (has_ci(s, "windows") || has_ci(s, "win32") || has_ci(s, "win64")) plat = "Windows";
    else if (has_mac_os(s) || has_ci(s, "macintosh") || has_ci(s, "darwin")) plat = "macOS";
    else if (has_ci(s, "linux") || has_ci(s, "x11")) plat = "Linux";

    const char *cli = "";
    if (has_ci(s, "greenchat") || has_ci(s, "green chat")) cli = "Green Chat";
    else if (has_ci(s, "edg/")) cli = "Edge";
    else if (has_ci(s, "chrome") || has_ci(s, "crios")) cli = "Chrome";
    else if (has_ci(s, "firefox") || has_ci(s, "fxios")) cli = "Firefox";
    else if (has_ci(s, "safari")) cli = "Safari";

    char tmp[1024];
    size_t p = 0;
    if (cli[0] && plat[0]) { append_str(tmp, &p, cli); append_str(tmp, &p, " on "); append_str(tmp, &p, plat); }
    else if (plat[0]) append_str(tmp, &p, plat);
    else if (cli[0]) append_str(tmp, &p, cli);
    else append_str(tmp, &p, s);
    truncate_u16_64(tmp, out);
}

static int run_selftest(void) {
    char out[256];
    int ok = 0;
    device_label("", out); if (my_streq(out, "Unknown device")) ok++;
    device_label("UnKnOwN", out); if (my_streq(out, "Unknown device")) ok++;
    device_label("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604.1", out); if (my_streq(out, "Safari on iOS")) ok++;
    device_label("Mozilla/5.0 (Windows NT 10.0) Chrome/121 Edg/121.0", out); if (my_streq(out, "Edge on Windows")) ok++;
    device_label("GreenChat/2.1 (Darwin; arm64)", out); if (my_streq(out, "Green Chat on macOS")) ok++;
    device_label("X11", out); if (my_streq(out, "Linux")) ok++;
    device_label("curl/8.4.0", out); if (my_streq(out, "curl/8.4.0")) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--label")) {
        if (argc != 3) return 2;
        char out[512];
        device_label(argv[2], out);
        write_str(1, out); write_str(1, "\n");
        return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
