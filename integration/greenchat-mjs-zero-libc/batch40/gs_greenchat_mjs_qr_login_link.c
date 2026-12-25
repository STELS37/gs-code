/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-qr-login-link.mjs
 * Mirrors /srv/projects/green_chat/clients/core/src/qr_login_link.ts
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define QR_TOKEN_LEN 96

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t my_strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int my_streq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static int starts_with(const char *s, const char *p) {
    while (*p) { if (*s != *p) return 0; s++; p++; } return 1;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }
static char ascii_lower(char c) { return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : c; }
static int is_hex(char c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
}

static int is_ascii_ws(char c) {
    return c == ' ' || c == '\t' || c == '\r' || c == '\n' || c == '\v' || c == '\f';
}

static size_t trim_view(const char *s, const char **out_start) {
    while (*s && is_ascii_ws(*s)) s++;
    size_t n = my_strlen(s);
    while (n > 0 && is_ascii_ws(s[n - 1])) n--;
    *out_start = s;
    return n;
}

static int norm_token_slice(const char *s, size_t n, char out[QR_TOKEN_LEN + 1]) {
    if (n != QR_TOKEN_LEN) return 0;
    for (size_t i = 0; i < QR_TOKEN_LEN; i++) {
        if (!is_hex(s[i])) return 0;
        out[i] = ascii_lower(s[i]);
    }
    out[QR_TOKEN_LEN] = '\0';
    return 1;
}

static int qr_token_verified(const char *raw, char out[QR_TOKEN_LEN + 1]) {
    const char *p = NULL;
    size_t n = trim_view(raw, &p);
    const char *prefix = "https://greenchat.globalsystem.cc/auth/qr#token=";
    size_t plen = my_strlen(prefix);
    if (n != plen + QR_TOKEN_LEN) return 0;
    for (size_t i = 0; i < plen; i++) if (p[i] != prefix[i]) return 0;
    return norm_token_slice(p + plen, QR_TOKEN_LEN, out);
}

static int qr_token_any(const char *raw, char out[QR_TOKEN_LEN + 1]) {
    const char *p = NULL;
    size_t n = trim_view(raw, &p);
    if (norm_token_slice(p, n, out)) return 1;
    if (qr_token_verified(raw, out)) return 1;
    /* greenchat://auth/qr/<96hex>/? */
    const char *gp = "greenchat://auth/qr/";
    size_t gplen = my_strlen(gp);
    if (n >= gplen + QR_TOKEN_LEN) {
        int m = 1;
        for (size_t i = 0; i < gplen; i++) if (p[i] != gp[i]) { m = 0; break; }
        if (m) {
            size_t rem = n - gplen;
            if (rem == QR_TOKEN_LEN || (rem == QR_TOKEN_LEN + 1 && p[gplen + QR_TOKEN_LEN] == '/')) {
                return norm_token_slice(p + gplen, QR_TOKEN_LEN, out);
            }
            return 0;
        }
    }
    /* http(s)://<host>/...#/auth/qr/<96hex>(/?(\?.*)?)? */
    int is_http = 0;
    if (n > 8) {
        const char *h1 = "https://", *h2 = "http://";
        int m1 = 1, m2 = 1;
        for (int i = 0; i < 8; i++) if (p[i] != h1[i]) m1 = 0;
        for (int i = 0; i < 7; i++) if (p[i] != h2[i]) m2 = 0;
        is_http = m1 || m2;
    }
    if (is_http) {
        const char *needle = "#/auth/qr/";
        size_t nlen = my_strlen(needle);
        for (size_t i = 0; i + nlen <= n; i++) {
            int m = 1;
            for (size_t j = 0; j < nlen; j++) if (p[i + j] != needle[j]) { m = 0; break; }
            if (m) {
                const char *t = p + i + nlen;
                size_t rem = n - (i + nlen);
                if (rem < QR_TOKEN_LEN) return 0;
                if (!norm_token_slice(t, QR_TOKEN_LEN, out)) return 0;
                size_t after = rem - QR_TOKEN_LEN;
                if (after == 0) return 1;
                if (t[QR_TOKEN_LEN] == '/' && (after == 1 || t[QR_TOKEN_LEN + 1] == '?')) return 1;
                if (t[QR_TOKEN_LEN] == '?') return 1;
                return 0;
            }
        }
    }
    return 0;
}

static int run_selftest(void) {
    int ok = 0;
    const char *tok = "a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4";
    const char *vurl = "https://greenchat.globalsystem.cc/auth/qr#token=a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4";
    const char *durl = "greenchat://auth/qr/A1B2C3D4A1B2C3D4A1B2C3D4A1B2C3D4A1B2C3D4A1B2C3D4A1B2C3D4A1B2C3D4A1B2C3D4A1B2C3D4A1B2C3D4A1B2C3D4/";
    const char *lurl = "http://localhost:8080/#/auth/qr/a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4/?from=cam";
    char out[QR_TOKEN_LEN + 1];
    if (qr_token_any(tok, out) && my_streq(out, tok)) ok++;
    if (qr_token_verified(vurl, out) && my_streq(out, tok)) ok++;
    if (qr_token_any(durl, out) && my_streq(out, tok)) ok++;
    if (qr_token_any(lurl, out) && my_streq(out, tok)) ok++;
    if (!qr_token_verified(tok, out)) ok++;
    if (!qr_token_any("ftp://example.org/#/auth/qr/a1b2c3d4", out)) ok++;
    if (!qr_token_any("not-a-url", out)) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--token")) {
        if (argc != 3) return 2;
        char out[QR_TOKEN_LEN + 1];
        if (qr_token_any(argv[2], out)) { write_str(1, out); write_str(1, "\n"); }
        else write_str(1, "NULL\n");
        return 0;
    }
    if (my_streq(argv[1], "--verified")) {
        if (argc != 3) return 2;
        char out[QR_TOKEN_LEN + 1];
        if (qr_token_verified(argv[2], out)) { write_str(1, out); write_str(1, "\n"); }
        else write_str(1, "NULL\n");
        return 0;
    }
    (void)starts_with;
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
