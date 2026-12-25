/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-crypto-stream.mjs
 * Mirrors /srv/projects/green_chat/server/src/core/crypto.ts (streaming SHA-256 + normalizeBackupCode)
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_read  0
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

#include "../../../selfhost-pure-gs/gates/gs_gate_common.h"
typedef struct { gs_sha256_ctx ctx; } sha256_ctx;
static inline void sha256_init(sha256_ctx *c) { gs_sha256_init(&c->ctx); }
static inline void sha256_update(sha256_ctx *c, const uint8_t *d, size_t n) { gs_sha256_update(&c->ctx, d, (u64)n); }
static inline void sha256_final_hex(sha256_ctx *c, char out[65]) {
    uint8_t dig[32];
    gs_sha256_final(&c->ctx, dig);
    gs_bytes_to_hex32(dig, out);
}

static int is_backup_skip(uint8_t c) {
    return c == '-' || c == ' ' || c == '\t' || c == '\r' || c == '\n' || c == '\v' || c == '\f';
}

static void stream_sha256(int normalize_backup, char out[65]) {
    sha256_ctx c; sha256_init(&c);
    uint8_t in[4096], norm[4096];
    for (;;) {
        long r = sc3(SYS_read, 0, (long)in, (long)sizeof(in));
        if (r <= 0) break;
        if (!normalize_backup) {
            sha256_update(&c, in, (size_t)r);
        } else {
            size_t m = 0;
            for (long i = 0; i < r; i++) {
                uint8_t ch = in[i];
                if (is_backup_skip(ch)) continue;
                if (ch >= 'A' && ch <= 'Z') ch = (uint8_t)(ch + 32);
                norm[m++] = ch;
            }
            if (m > 0) sha256_update(&c, norm, m);
        }
    }
    sha256_final_hex(&c, out);
}

static int run_selftest(void) {
    sha256_ctx c; char h[65];
    int ok = 0;
    sha256_init(&c); sha256_final_hex(&c, h);
    if (my_streq(h, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")) ok++;
    sha256_init(&c); sha256_update(&c, (const uint8_t *)"abc", 3); sha256_final_hex(&c, h);
    if (my_streq(h, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")) ok++;
    /* Partition invariance: 1-byte feed */
    const char *m = "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq";
    sha256_init(&c);
    for (size_t i = 0; m[i]; i++) sha256_update(&c, (const uint8_t *)(m + i), 1);
    sha256_final_hex(&c, h);
    if (my_streq(h, "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1")) ok++;
    if (ok == 3) { write_str(1, "SELFTEST_OK=3/3\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--sha256-stdin")) {
        char h[65]; stream_sha256(0, h); write_str(1, h); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--backup-sha256-stdin")) {
        char h[65]; stream_sha256(1, h); write_str(1, h); write_str(1, "\n"); return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
