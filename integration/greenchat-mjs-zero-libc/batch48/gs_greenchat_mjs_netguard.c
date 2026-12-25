/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-netguard.mjs
 * Mirrors /srv/projects/green_chat/server/src/core/netguard.ts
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

static int parse_v4_slice(const char *s, size_t len, uint32_t *out) {
    if (len == 0) return 0;
    uint32_t n = 0;
    int parts = 0;
    size_t i = 0;
    while (i < len) {
        if (parts >= 4) return 0;
        size_t start = i;
        while (i < len && s[i] != '.') {
            if (s[i] < '0' || s[i] > '9') return 0;
            i++;
        }
        size_t plen = i - start;
        if (plen == 0 || plen > 3) return 0;
        if (plen > 1 && s[start] == '0') return 0;
        uint32_t b = 0;
        for (size_t k = start; k < i; k++) b = b * 10u + (uint32_t)(s[k] - '0');
        if (b > 255u) return 0;
        n = (n << 8) | b;
        parts++;
        if (i < len && s[i] == '.') { i++; if (i == len) return 0; }
    }
    if (parts != 4) return 0;
    *out = n;
    return 1;
}

static int hex_val(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}

static int push_v6_groups(const char *s, size_t len, uint8_t *out, size_t *out_len) {
    if (len == 0) { *out_len = 0; return 1; }
    size_t n = 0, i = 0;
    while (i < len) {
        size_t start = i;
        int has_dot = 0;
        while (i < len && s[i] != ':') {
            if (s[i] == '.') has_dot = 1;
            i++;
        }
        size_t glen = i - start;
        if (glen == 0) return 0;
        if (has_dot) {
            if (i != len) return 0; /* IPv4 tail only allowed as final group */
            uint32_t v4 = 0;
            if (!parse_v4_slice(s + start, glen, &v4)) return 0;
            if (n + 4 > 16) return 0;
            out[n++] = (uint8_t)((v4 >> 24) & 0xffu);
            out[n++] = (uint8_t)((v4 >> 16) & 0xffu);
            out[n++] = (uint8_t)((v4 >> 8) & 0xffu);
            out[n++] = (uint8_t)(v4 & 0xffu);
        } else {
            if (glen > 4) return 0;
            uint32_t v = 0;
            for (size_t k = start; k < i; k++) {
                int hv = hex_val(s[k]);
                if (hv < 0) return 0;
                v = (v << 4) | (uint32_t)hv;
            }
            if (n + 2 > 16) return 0;
            out[n++] = (uint8_t)((v >> 8) & 0xffu);
            out[n++] = (uint8_t)(v & 0xffu);
        }
        if (i < len && s[i] == ':') { i++; if (i == len) return 0; }
    }
    *out_len = n;
    return 1;
}

static int parse_v6(const char *raw, uint8_t b[16]) {
    size_t len = my_strlen(raw);
    for (size_t i = 0; i < len; i++) {
        if (raw[i] == '%') { len = i; break; }
    }
    if (len == 0) return 0;
    int compress_pos = -1;
    for (size_t i = 0; i + 1 < len; i++) {
        if (raw[i] == ':' && raw[i + 1] == ':') {
            if (compress_pos >= 0) return 0;
            compress_pos = (int)i;
            i++;
        }
    }
    uint8_t head[16], tail[16];
    size_t hl = 0, tl = 0;
    if (compress_pos >= 0) {
        if (!push_v6_groups(raw, (size_t)compress_pos, head, &hl)) return 0;
        size_t tstart = (size_t)compress_pos + 2;
        if (!push_v6_groups(raw + tstart, len - tstart, tail, &tl)) return 0;
        if (hl + tl > 16) return 0;
        /* Ensure :: actually replaces at least 2 bytes (RFC 4291 / Node net.isIP) */
        if (hl + tl == 16) return 0;
        for (size_t i = 0; i < 16; i++) b[i] = 0;
        for (size_t i = 0; i < hl; i++) b[i] = head[i];
        size_t off = 16 - tl;
        for (size_t i = 0; i < tl; i++) b[off + i] = tail[i];
        return 1;
    } else {
        if (!push_v6_groups(raw, len, head, &hl)) return 0;
        if (hl != 16) return 0;
        for (size_t i = 0; i < 16; i++) b[i] = head[i];
        return 1;
    }
}

static int is_forbidden_v4(uint32_t n) {
    static const uint32_t bases[14] = {
        0x00000000u, 0x0a000000u, 0x64400000u, 0x7f000000u,
        0xa9fe0000u, 0xac100000u, 0xc0000000u, 0xc0000200u,
        0xc0a80000u, 0xc6120000u, 0xc6336400u, 0xcb007100u,
        0xe0000000u, 0xf0000000u
    };
    static const uint8_t prefs[14] = { 8, 8, 10, 8, 16, 12, 24, 24, 16, 15, 24, 24, 4, 4 };
    for (int i = 0; i < 14; i++) {
        uint32_t mask = (prefs[i] == 0) ? 0u : (~0u << (32 - prefs[i]));
        if ((n & mask) == (bases[i] & mask)) return 1;
    }
    return 0;
}

static int all_zero(const uint8_t *b, int from, int to) {
    for (int i = from; i < to; i++) if (b[i] != 0) return 0;
    return 1;
}

static uint32_t v4_from_bytes(const uint8_t *b, int off) {
    return ((uint32_t)b[off] << 24) | ((uint32_t)b[off+1] << 16) | ((uint32_t)b[off+2] << 8) | (uint32_t)b[off+3];
}

static int has_v6_prefix(const uint8_t *a, const uint8_t *p, int bits) {
    int wb = bits / 8;
    for (int i = 0; i < wb; i++) if (a[i] != p[i]) return 0;
    int rem = bits % 8;
    if (rem == 0) return 1;
    uint8_t mask = (uint8_t)((0xffu << (8 - rem)) & 0xffu);
    return (a[wb] & mask) == (p[wb] & mask);
}

static int is_forbidden_v6(const uint8_t b[16]) {
    if (all_zero(b, 0, 16)) return 1;
    if (all_zero(b, 0, 15) && b[15] == 1) return 1;
    if (b[0] == 0xfe && (b[1] & 0xc0) == 0x80) return 1;
    if ((b[0] & 0xfe) == 0xfc) return 1;
    if (b[0] == 0xff) return 1;
    static const uint8_t p1[8] = {0x01,0x00,0x00,0x00,0x00,0x00,0x00,0x00};
    static const uint8_t p2[6] = {0x00,0x64,0xff,0x9b,0x00,0x01};
    static const uint8_t p3[6] = {0x20,0x01,0x00,0x02,0x00,0x00};
    static const uint8_t p4[4] = {0x20,0x01,0x0d,0xb8};
    static const uint8_t p5[4] = {0x20,0x01,0x00,0x20};
    static const uint8_t p6[2] = {0xfe,0xc0};
    if (has_v6_prefix(b, p1, 64)) return 1;
    if (has_v6_prefix(b, p2, 48)) return 1;
    if (has_v6_prefix(b, p3, 48)) return 1;
    if (has_v6_prefix(b, p4, 32)) return 1;
    if (has_v6_prefix(b, p5, 28)) return 1;
    if (has_v6_prefix(b, p6, 10)) return 1;
    if (b[0] == 0x20 && b[1] == 0x02) return is_forbidden_v4(v4_from_bytes(b, 2));
    if (all_zero(b, 0, 10) && b[10] == 0xff && b[11] == 0xff) return is_forbidden_v4(v4_from_bytes(b, 12));
    if (b[0] == 0x00 && b[1] == 0x64 && b[2] == 0xff && b[3] == 0x9b && all_zero(b, 4, 12)) return is_forbidden_v4(v4_from_bytes(b, 12));
    if (all_zero(b, 0, 12)) return is_forbidden_v4(v4_from_bytes(b, 12));
    return 0;
}

static int is_forbidden_ip(const char *ip) {
    if (!ip || !*ip) return 1;
    int has_colon = 0;
    for (const char *p = ip; *p; p++) if (*p == ':') { has_colon = 1; break; }
    if (!has_colon) {
        uint32_t v4 = 0;
        if (!parse_v4_slice(ip, my_strlen(ip), &v4)) return 1;
        return is_forbidden_v4(v4);
    }
    uint8_t b[16];
    if (!parse_v6(ip, b)) return 1;
    return is_forbidden_v6(b);
}

static int run_selftest(void) {
    int ok = 0;
    if (is_forbidden_ip("8.8.8.8") == 0) ok++;
    if (is_forbidden_ip("127.0.0.1") == 1) ok++;
    if (is_forbidden_ip("169.254.169.254") == 1) ok++;
    if (is_forbidden_ip("2001:4860:4860::8888") == 0) ok++;
    if (is_forbidden_ip("2002:a9fe:a9fe::1") == 1) ok++;
    if (is_forbidden_ip("::ffff:8.8.8.8") == 0) ok++;
    if (is_forbidden_ip("01.2.3.4") == 1) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--check")) {
        if (argc != 3) return 2;
        write_str(1, is_forbidden_ip(argv[2]) ? "1\n" : "0\n");
        return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
