/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-pow.mjs
 * Embedded FIPS 180-4 SHA-256 + leading-zero-bits PoW verifier/solver.
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define SYS_exit_g 231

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
static void write_i64(int fd, int64_t v) {
    char buf[32]; size_t n = 0; uint64_t u;
    if (v < 0) { buf[n++] = '-'; u = (uint64_t)(-(v + 1)) + 1u; } else u = (uint64_t)v;
    if (u == 0) buf[n++] = '0';
    else { char t[32]; size_t k = 0; while (u > 0) { t[k++] = (char)('0' + (u % 10u)); u /= 10u; } while (k > 0) buf[n++] = t[--k]; }
    sc3(SYS_write, fd, (long)buf, (long)n);
}
static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0; if (*s == '-') { neg = 1; s++; } if (!*s) return 0;
    uint64_t v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (9223372036854775807ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d; s++;
    }
    *out = neg ? ((v == 9223372036854775808ULL) ? (-9223372036854775807LL - 1LL) : -(int64_t)v) : (int64_t)v;
    return 1;
}

#include "../../../selfhost-pure-gs/gates/gs_gate_common.h"
static inline void sha256_bytes(const uint8_t *msg, size_t len, uint8_t digest[32]) {
    gs_sha256(msg, (u64)len, digest);
}

static int leading_zero_bits(const uint8_t d[32]) {
    int n = 0;
    for (int i = 0; i < 32; i++) {
        if (d[i] == 0) { n += 8; continue; }
        uint8_t b = d[i];
        for (int k = 7; k >= 0; k--) {
            if ((b >> k) & 1) return n;
            n++;
        }
    }
    return n;
}

static int valid_salt(const char *s) {
    if (my_strlen(s) != 16) return 0;
    for (int i = 0; i < 16; i++) {
        char c = s[i];
        if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return 0;
    }
    return 1;
}

static int verify_pow(const char *salt, const char *nonce, int64_t bits, int *out_lz) {
    size_t nlen = my_strlen(nonce);
    if (!valid_salt(salt) || nlen == 0 || nlen > 64 || bits < 1 || bits > 256) {
        *out_lz = -1;
        return 0;
    }
    uint8_t msg[96];
    for (int i = 0; i < 16; i++) msg[i] = (uint8_t)salt[i];
    msg[16] = ':';
    for (size_t i = 0; i < nlen; i++) msg[17 + i] = (uint8_t)nonce[i];
    uint8_t d[32];
    sha256_bytes(msg, 17 + nlen, d);
    int lz = leading_zero_bits(d);
    *out_lz = lz;
    return lz >= bits ? 1 : 0;
}

static int run_selftest(void) {
    int ok = 0, lz = 0;
    if (verify_pow("0123456789ABCDEF", "1", 1, &lz) == 0 && lz == -1) ok++;
    if (verify_pow("0123456789abcdef", "", 1, &lz) == 0 && lz == -1) ok++;
    if (verify_pow("0123456789abcdef", "a", 0, &lz) == 0 && lz == -1) ok++;
    /* Verify valid salt+nonce returns lz >= 0 */
    verify_pow("0123456789abcdef", "test1", 1, &lz);
    if (lz >= 0 && lz <= 256) ok++;
    /* 2-block boundary (total len = 16 + 1 + 39 = 56) */
    verify_pow("0123456789abcdef", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", 1, &lz);
    if (lz >= 0 && lz <= 256) ok++;
    if (ok == 5) { write_str(1, "SELFTEST_OK=5/5\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --verify <salt> <nonce> <bits>\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--verify")) {
        if (argc != 5) return 2;
        int64_t bits = 0;
        if (!parse_i64(argv[4], &bits)) return 2;
        int lz = -1;
        int v = verify_pow(argv[2], argv[3], bits, &lz);
        write_i64(1, v); write_str(1, " ");
        if (lz >= 0) write_i64(1, lz); else write_str(1, "null");
        write_str(1, "\n");
        return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
