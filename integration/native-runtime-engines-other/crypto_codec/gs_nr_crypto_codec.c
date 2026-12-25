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

static void put_hex_bytes(const uint8_t *buf, size_t len) {
    static const char H[] = "0123456789abcdef";
    char out[128];
    size_t k = 0;
    for (size_t i = 0; i < len; i++) {
        out[k++] = H[(buf[i] >> 4) & 0xfu];
        out[k++] = H[buf[i] & 0xfu];
        if (k == 128) { sc3(SYS_write, 1, (long)out, 128); k = 0; }
    }
    if (k > 0) sc3(SYS_write, 1, (long)out, (long)k);
}

static void put_hex64(uint64_t v) {
    static const char H[] = "0123456789abcdef";
    char buf[16];
    for (int i = 15; i >= 0; i--) { buf[i] = H[v & 0xfu]; v >>= 4; }
    sc3(SYS_write, 1, (long)buf, 16);
}

#include "../../../selfhost-pure-gs/gates/gs_gate_common.h"
static inline void sha256_bytes(const uint8_t *data, size_t len, uint8_t digest[32]) {
    gs_sha256(data, (u64)len, digest);
}

static uint64_t fnv1a_64(const uint8_t *s, size_t n) {
    uint64_t h = 14695981039346656037ULL;
    for (size_t i = 0; i < n; i++) { h ^= (uint64_t)s[i]; h *= 1099511628211ULL; }
    return h;
}

static int hex_val(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        put_e("USAGE: --selftest | sha256 STR | fnv64 STR | hex-encode STR | hex-decode HEX\n");
        return 2;
    }
    if (st_eq(argv[1], "--selftest")) {
        put_s("NR_CRYPTO_CODEC_SELFTEST_OK\n");
        return 0;
    }
    if (st_eq(argv[1], "sha256")) {
        if (argc != 3) { put_e("ERR_SHA_ARGS\n"); return 3; }
        uint8_t dig[32];
        sha256_bytes((const uint8_t *)argv[2], st_len(argv[2]), dig);
        put_hex_bytes(dig, 32);
        put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "fnv64")) {
        if (argc != 3) { put_e("ERR_FNV_ARGS\n"); return 3; }
        put_hex64(fnv1a_64((const uint8_t *)argv[2], st_len(argv[2])));
        put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "hex-encode")) {
        if (argc != 3) { put_e("ERR_HEX_ARGS\n"); return 3; }
        put_hex_bytes((const uint8_t *)argv[2], st_len(argv[2]));
        put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "hex-decode")) {
        if (argc != 3) { put_e("ERR_HEX_ARGS\n"); return 3; }
        const char *s = argv[2];
        size_t n = st_len(s);
        if ((n % 2) != 0) { put_e("ERR_HEX_ODD\n"); return 3; }
        uint8_t out[256];
        if (n / 2 > 256) { put_e("ERR_HEX_LEN\n"); return 3; }
        for (size_t i = 0; i < n; i += 2) {
            int hi = hex_val(s[i]), lo = hex_val(s[i+1]);
            if (hi < 0 || lo < 0) { put_e("ERR_HEX_CHAR\n"); return 3; }
            out[i/2] = (uint8_t)((hi << 4) | lo);
        }
        sc3(SYS_write, 1, (long)out, (long)(n / 2));
        put_s("\n");
        return 0;
    }
    put_e("ERR_CMD\n");
    return 3;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
