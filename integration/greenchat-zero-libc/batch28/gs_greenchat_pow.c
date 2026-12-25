/*
 * Standalone zero-libc ELF64 kernel for GreenChat pow.ts
 * (batch28 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/pow.gs (SHA-256 PoW verifier + solver).
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out_str(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static void out_u64(u64 v) {
    char buf[32]; int i = 0;
    if (v == 0) buf[i++] = '0';
    else while (v > 0) { buf[i++] = (char)('0' + (v % 10)); v /= 10; }
    char rev[32];
    for (int j = 0; j < i; j++) rev[j] = buf[i - 1 - j];
    gs_sys_write_all(1, rev, (u64)i);
}
static int streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}
static int parse_u32(const char *s, u32 *out) {
    if (!s || !s[0]) return 0;
    u64 v = 0;
    for (u64 i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10ULL + (u64)(s[i] - '0');
        if (v > 0xFFFFFFFFULL) return 0;
    }
    *out = (u32)v;
    return 1;
}

#include "../../../selfhost-pure-gs/gates/gs_gate_common.h"
static void sha256_msg(const u8 *msg, u64 len, u32 h[8]) {
    u8 d[32];
    gs_sha256(msg, len, d);
    for (int i = 0; i < 8; i++) {
        h[i] = ((u32)d[4*i] << 24) | ((u32)d[4*i+1] << 16) | ((u32)d[4*i+2] << 8) | (u32)d[4*i+3];
    }
}

static int salt_valid(const char *s) {
    if (gs_cstr_len(s) != 16) return 0;
    for (int i = 0; i < 16; i++) {
        char c = s[i];
        if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return 0;
    }
    return 1;
}

static u32 clz32(u32 x) {
    if (x == 0) return 32;
    u32 n = 0;
    if ((x >> 16) == 0) { n += 16; x <<= 16; }
    if ((x >> 24) == 0) { n += 8; x <<= 8; }
    if ((x >> 28) == 0) { n += 4; x <<= 4; }
    if ((x >> 30) == 0) { n += 2; x <<= 2; }
    if ((x >> 31) == 0) { n += 1; }
    return n;
}

static u32 leading_zeros(const u32 h[8]) {
    u32 tot = 0;
    for (int i = 0; i < 8; i++) {
        if (h[i] == 0) tot += 32;
        else { tot += clz32(h[i]); break; }
    }
    return tot;
}

static int pow_eval_verify(const char *salt, const char *nonce, u32 bits, u32 *out_lz) {
    u64 nlen = gs_cstr_len(nonce);
    if (!salt_valid(salt) || nlen < 1 || nlen > 64 || bits < 1 || bits > 256) return -1;
    u8 msg[96];
    for (int i = 0; i < 16; i++) msg[i] = (u8)salt[i];
    msg[16] = ':';
    for (u64 i = 0; i < nlen; i++) msg[17 + i] = (u8)nonce[i];
    u32 h[8];
    sha256_msg(msg, 17 + nlen, h);
    u32 lz = leading_zeros(h);
    *out_lz = lz;
    return lz >= bits ? 1 : 0;
}

static u64 fmt_u32(u32 v, char buf[16]) {
    char tmp[16]; int i = 0;
    if (v == 0) tmp[i++] = '0';
    else while (v > 0) { tmp[i++] = (char)('0' + (v % 10)); v /= 10; }
    for (int j = 0; j < i; j++) buf[j] = tmp[i - 1 - j];
    buf[i] = 0;
    return (u64)i;
}

static int run_selftest(void) {
    u32 lz = 0;
    /* Verify NIST "abc" SHA-256 */
    u32 h[8];
    sha256_msg((const u8 *)"abc", 3, h);
    if (h[0] != 0xba7816bfu || h[7] != 0xf20015adu) { out_str("SELFTEST_FAIL\n"); return 1; }
    /* Verify salt rejection */
    if (pow_eval_verify("0123", "1", 1, &lz) != -1) { out_str("SELFTEST_FAIL\n"); return 1; }
    if (pow_eval_verify("0123456789ABCDEF", "1", 1, &lz) != -1) { out_str("SELFTEST_FAIL\n"); return 1; }
    /* Verify solve+verify roundtrip for 8 bits */
    const char *salt = "0123456789abcdef";
    int found = 0;
    for (u32 n = 0; n < 5000; n++) {
        char nb[16]; fmt_u32(n, nb);
        if (pow_eval_verify(salt, nb, 8, &lz) == 1 && lz >= 8) { found = 1; break; }
    }
    if (!found) { out_str("SELFTEST_FAIL\n"); return 1; }
    out_str("SELFTEST_OK=4/4\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { out_str("ERR_USAGE\n"); return 2; }
    if (streq(argv[1], "--selftest")) return run_selftest();

    if (streq(argv[1], "verify")) {
        u32 bits = 0, lz = 0;
        if (argc != 5 || !parse_u32(argv[4], &bits)) { out_str("ERR_ARGS\n"); return 2; }
        int rc = pow_eval_verify(argv[2], argv[3], bits, &lz);
        if (rc < 0) { out_str("INVALID\n"); return 1; }
        out_u64((u64)rc); out_str(","); out_u64(lz); out_str("\n");
        return 0;
    }
    if (streq(argv[1], "solve")) {
        u32 bits = 0, start = 0, max_iters = 0, lz = 0;
        if (argc != 6 || !parse_u32(argv[3], &bits) || !parse_u32(argv[4], &start) || !parse_u32(argv[5], &max_iters)) {
            out_str("ERR_ARGS\n"); return 2;
        }
        if (!salt_valid(argv[2]) || bits < 1 || bits > 32) { out_str("INVALID\n"); return 1; }
        for (u32 i = 0; i < max_iters; i++) {
            u32 nonce = start + i;
            char nb[16]; fmt_u32(nonce, nb);
            if (pow_eval_verify(argv[2], nb, bits, &lz) == 1) {
                out_str("1,"); out_u64(nonce); out_str(","); out_u64(lz); out_str("\n");
                return 0;
            }
        }
        out_str("0,0,0\n");
        return 0;
    }
    out_str("ERR_OP\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %eax, %edi\n"
        "call gs_sys_exit_group\n"
    );
}
