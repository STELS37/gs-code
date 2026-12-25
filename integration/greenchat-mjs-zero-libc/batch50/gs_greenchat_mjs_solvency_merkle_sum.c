/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-solvency-merkle-sum.mjs
 * Mirrors /srv/projects/green_chat/server/src/core/solvency_merkle_sum.ts
 * Pure FIPS 180-4 SHA-256 + decimal bigint addition + domain-separated Merkle-Sum tree.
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

#include "../../../selfhost-pure-gs/gates/gs_gate_common.h"
typedef struct { gs_sha256_ctx ctx; } sha256_ctx;
static inline void sha256_init(sha256_ctx *c) { gs_sha256_init(&c->ctx); }
static inline void sha256_update(sha256_ctx *c, const uint8_t *d, size_t n) { gs_sha256_update(&c->ctx, d, (u64)n); }
static inline void sha256_final_hex(sha256_ctx *c, char out[65]) {
    uint8_t dig[32];
    gs_sha256_final(&c->ctx, dig);
    gs_bytes_to_hex32(dig, out);
}

static void sha256_hex_str(const char *s, char out[65]) {
    sha256_ctx c; sha256_init(&c);
    sha256_update(&c, (const uint8_t *)s, my_strlen(s));
    sha256_final_hex(&c, out);
}

static int valid_id(const char *s) {
    size_t n = my_strlen(s);
    if (n == 0 || n > 160) return 0;
    char c0 = s[0];
    if (!((c0>='a'&&c0<='z')||(c0>='A'&&c0<='Z')||(c0>='0'&&c0<='9'))) return 0;
    for (size_t i = 0; i < n; i++) {
        char ch = s[i];
        if (!((ch>='a'&&ch<='z')||(ch>='A'&&ch<='Z')||(ch>='0'&&ch<='9')||ch=='.'||ch=='_'||ch==':'||ch=='@'||ch=='/'||ch=='-'))
            return 0;
    }
    return 1;
}

static int valid_hash(const char *s) {
    if (my_strlen(s) != 64) return 0;
    for (int i = 0; i < 64; i++) {
        char c = s[i];
        if (!((c>='0'&&c<='9')||(c>='a'&&c<='f'))) return 0;
    }
    return 1;
}

static int valid_dec(const char *s, int allow_zero) {
    size_t n = my_strlen(s);
    if (n == 0 || n > 100) return 0;
    if (n == 1 && s[0] == '0') return allow_zero;
    if (s[0] < '1' || s[0] > '9') return 0;
    for (size_t i = 1; i < n; i++) if (s[i] < '0' || s[i] > '9') return 0;
    return 1;
}

static int dec_add(const char *a, const char *b, char out[128]) {
    size_t la = my_strlen(a), lb = my_strlen(b);
    if (la == 0 || lb == 0) return 0;
    char rev[128]; size_t r = 0; int carry = 0;
    while (la > 0 || lb > 0 || carry > 0) {
        int da = (la > 0) ? (a[--la] - '0') : 0;
        int db = (lb > 0) ? (b[--lb] - '0') : 0;
        int s = da + db + carry;
        rev[r++] = (char)('0' + (s % 10));
        carry = s / 10;
        if (r >= 127) return 0;
    }
    for (size_t i = 0; i < r; i++) out[i] = rev[r - 1 - i];
    out[r] = '\0';
    return 1;
}

static void leaf_hash(const char *asset_id, const char *leaf_commit, const char *amt, char out[65]) {
    sha256_ctx c; sha256_init(&c);
    static const char p1[] = "GREENCHAT-SOLVENCY-LIABILITY-LEAF-V1\n{\"version\":1,\"asset_id\":\"";
    static const char p2[] = "\",\"leaf_commitment\":\"";
    static const char p3[] = "\",\"amount_nano\":\"";
    static const char p4[] = "\"}";
    sha256_update(&c, (const uint8_t *)p1, sizeof(p1)-1);
    sha256_update(&c, (const uint8_t *)asset_id, my_strlen(asset_id));
    sha256_update(&c, (const uint8_t *)p2, sizeof(p2)-1);
    sha256_update(&c, (const uint8_t *)leaf_commit, my_strlen(leaf_commit));
    sha256_update(&c, (const uint8_t *)p3, sizeof(p3)-1);
    sha256_update(&c, (const uint8_t *)amt, my_strlen(amt));
    sha256_update(&c, (const uint8_t *)p4, sizeof(p4)-1);
    sha256_final_hex(&c, out);
}

static void node_hash(const char *lh, const char *ls, const char *rh, const char *rs, char out[65]) {
    sha256_ctx c; sha256_init(&c);
    static const char p1[] = "GREENCHAT-SOLVENCY-LIABILITY-NODE-V1\n{\"version\":1,\"left_hash\":\"";
    static const char p2[] = "\",\"left_sum\":\"";
    static const char p3[] = "\",\"right_hash\":\"";
    static const char p4[] = "\",\"right_sum\":\"";
    static const char p5[] = "\"}";
    sha256_update(&c, (const uint8_t *)p1, sizeof(p1)-1);
    sha256_update(&c, (const uint8_t *)lh, my_strlen(lh));
    sha256_update(&c, (const uint8_t *)p2, sizeof(p2)-1);
    sha256_update(&c, (const uint8_t *)ls, my_strlen(ls));
    sha256_update(&c, (const uint8_t *)p3, sizeof(p3)-1);
    sha256_update(&c, (const uint8_t *)rh, my_strlen(rh));
    sha256_update(&c, (const uint8_t *)p4, sizeof(p4)-1);
    sha256_update(&c, (const uint8_t *)rs, my_strlen(rs));
    sha256_update(&c, (const uint8_t *)p5, sizeof(p5)-1);
    sha256_final_hex(&c, out);
}

static void unary_hash(const char *ch, const char *cs, char out[65]) {
    sha256_ctx c; sha256_init(&c);
    static const char p1[] = "GREENCHAT-SOLVENCY-LIABILITY-UNARY-V1\n{\"version\":1,\"child_hash\":\"";
    static const char p2[] = "\",\"child_sum\":\"";
    static const char p3[] = "\"}";
    sha256_update(&c, (const uint8_t *)p1, sizeof(p1)-1);
    sha256_update(&c, (const uint8_t *)ch, my_strlen(ch));
    sha256_update(&c, (const uint8_t *)p2, sizeof(p2)-1);
    sha256_update(&c, (const uint8_t *)cs, my_strlen(cs));
    sha256_update(&c, (const uint8_t *)p3, sizeof(p3)-1);
    sha256_final_hex(&c, out);
}

static int run_selftest(void) {
    char h[65], sum[128];
    int ok = 0;
    sha256_hex_str("abc", h);
    if (my_streq(h, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")) ok++;
    if (dec_add("999999999999999999999999999999", "1", sum) && my_streq(sum, "1000000000000000000000000000000")) ok++;
    if (valid_id("GUSD:mainnet/v1")) ok++;
    if (!valid_id("-bad")) ok++;
    if (valid_dec("12345", 0) && !valid_dec("0", 0) && valid_dec("0", 1) && !valid_dec("01500", 1)) ok++;
    if (ok == 5) { write_str(1, "SELFTEST_OK=5/5\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--leaf")) {
        if (argc != 5) return 2;
        if (!valid_id(argv[2]) || !valid_hash(argv[3]) || !valid_dec(argv[4], 0)) { write_str(1, "ERR\n"); return 0; }
        char h[65]; leaf_hash(argv[2], argv[3], argv[4], h);
        write_str(1, h); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--node")) {
        if (argc != 6) return 2;
        if (!valid_hash(argv[2]) || !valid_dec(argv[3], 0) || !valid_hash(argv[4]) || !valid_dec(argv[5], 0)) {
            write_str(1, "ERR\n"); return 0;
        }
        char h[65], s[128];
        if (!dec_add(argv[3], argv[5], s)) { write_str(1, "ERR\n"); return 0; }
        node_hash(argv[2], argv[3], argv[4], argv[5], h);
        write_str(1, h); write_str(1, ":"); write_str(1, s); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--unary")) {
        if (argc != 4) return 2;
        if (!valid_hash(argv[2]) || !valid_dec(argv[3], 0)) { write_str(1, "ERR\n"); return 0; }
        char h[65]; unary_hash(argv[2], argv[3], h);
        write_str(1, h); write_str(1, ":"); write_str(1, argv[3]); write_str(1, "\n"); return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
