#include <stdint.h>
#include <stddef.h>

#define SYS_read  0
#define SYS_write 1
#define SYS_open  2
#define SYS_close 3
#define SYS_exit  60
#define O_RDONLY   0
#define O_NOFOLLOW 0400000

static inline long sc1(long n, long a) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a) : "rcx", "r11", "memory");
    return r;
}
static inline long sc3(long n, long a, long b, long c) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b), "d"(c) : "rcx", "r11", "memory");
    return r;
}
static size_t s_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int s_eq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; }
    return *a == *b;
}
static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)s_len(s)); }
static void put_u64(uint64_t v) {
    char b[32]; int i = 0;
    if (v == 0) { put_s("0"); return; }
    while (v > 0) { b[i++] = (char)('0' + (v % 10)); v /= 10; }
    char o[32]; for (int j = 0; j < i; j++) o[j] = b[i - 1 - j];
    sc3(SYS_write, 1, (long)o, (long)i);
}

/* Freestanding SHA-256 via gs_gate_common.h */
#include "../../selfhost-pure-gs/gates/gs_gate_common.h"
typedef struct { gs_sha256_ctx inner; } sha256_ctx;
static inline void sha256_init(sha256_ctx *c) { gs_sha256_init(&c->inner); }
static inline void sha256_upd(sha256_ctx *c, const uint8_t *d, size_t n) { gs_sha256_update(&c->inner, d, (u64)n); }
static inline void sha256_fin(sha256_ctx *c, char hex[65]) {
    uint8_t dig[32];
    gs_sha256_final(&c->inner, dig);
    gs_bytes_to_hex32(dig, hex);
}

static uint8_t fbuf[16384];
static char mbuf[65536];

static int hash_file_nofollow(const char *path, char hex[65]) {
    int fd = (int)sc3(SYS_open, (long)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return -1;
    sha256_ctx ctx; sha256_init(&ctx);
    for (;;) {
        long r = sc3(SYS_read, fd, (long)fbuf, sizeof(fbuf));
        if (r < 0) { sc1(SYS_close, fd); return -1; }
        if (r == 0) break;
        sha256_upd(&ctx, fbuf, (size_t)r);
    }
    sc1(SYS_close, fd);
    sha256_fin(&ctx, hex);
    return 0;
}
static void join_path(char *out, const char *dir, const char *name) {
    size_t i = 0; while (dir[i]) { out[i] = dir[i]; i++; }
    if (i > 0 && out[i - 1] != '/') out[i++] = '/';
    size_t j = 0; while (name[j]) { out[i++] = name[j++]; }
    out[i] = 0;
}

int main(int argc, char **argv) {
    const char *dir = (argc >= 2) ? argv[1] : ".";
    char mpath[512]; join_path(mpath, dir, "SHA256SUMS");
    int fd = (int)sc3(SYS_open, (long)mpath, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) { put_s("GATE_FAIL missing SHA256SUMS\n"); return 2; }
    size_t mlen = 0;
    for (;;) {
        if (mlen >= sizeof(mbuf) - 1) break;
        long r = sc3(SYS_read, fd, (long)(mbuf + mlen), sizeof(mbuf) - 1 - mlen);
        if (r <= 0) break;
        mlen += (size_t)r;
    }
    sc1(SYS_close, fd); mbuf[mlen] = 0;
    uint64_t ok = 0, fail = 0;
    size_t pos = 0;
    while (pos < mlen) {
        size_t nl = pos; while (nl < mlen && mbuf[nl] != '\n') nl++;
        if (nl - pos >= 67 && mbuf[pos + 64] == ' ' && mbuf[pos + 65] == ' ') {
            char exp[65], got[65], name[256], full[512];
            for (int i = 0; i < 64; i++) {
                exp[i] = mbuf[pos + i];
            }
            exp[64] = 0;
            size_t ni = 0; for (size_t k = pos + 66; k < nl && ni < 255; k++) name[ni++] = mbuf[k]; name[ni] = 0;
            join_path(full, dir, name);
            if (hash_file_nofollow(full, got) == 0 && s_eq(exp, got)) ok++;
            else { fail++; put_s("FAIL "); put_s(name); put_s("\n"); }
        }
        pos = nl + 1;
    }
    put_s("gs_behav_master_gate verified="); put_u64(ok);
    put_s(" failed="); put_u64(fail); put_s("\n");
    return (fail == 0 && ok > 0) ? 0 : 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\nlea 8(%rsp), %rsi\nand $-16, %rsp\ncall main\n"
        "mov %rax, %rdi\nmov $60, %eax\nsyscall\n"
    );
}
