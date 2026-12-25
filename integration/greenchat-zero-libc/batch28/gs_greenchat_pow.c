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

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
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

static const u32 K256[64] = {
    0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
    0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
    0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
    0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
    0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
    0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
    0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
    0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffau,0xa4506cebu,0xbef9a3f7u,0xc67178f2u
};

static u32 ror32(u32 x, u32 n) { return (x >> n) | (x << (32 - n)); }

static void sha256_compress(u32 h[8], const u8 blk[64]) {
    u32 w[64];
    for (int i = 0; i < 16; i++) {
        w[i] = ((u32)blk[4*i] << 24) | ((u32)blk[4*i+1] << 16) | ((u32)blk[4*i+2] << 8) | (u32)blk[4*i+3];
    }
    for (int i = 16; i < 64; i++) {
        u32 s0 = ror32(w[i-15], 7) ^ ror32(w[i-15], 18) ^ (w[i-15] >> 3);
        u32 s1 = ror32(w[i-2], 17) ^ ror32(w[i-2], 19) ^ (w[i-2] >> 10);
        w[i] = w[i-16] + s0 + w[i-7] + s1;
    }
    u32 a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
    for (int i = 0; i < 64; i++) {
        u32 S1 = ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25);
        u32 ch = (e & f) ^ ((~e) & g);
        u32 t1 = hh + S1 + ch + K256[i] + w[i];
        u32 S0 = ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22);
        u32 maj = (a & b) ^ (a & c) ^ (b & c);
        u32 t2 = S0 + maj;
        hh = g; g = f; f = e; e = d + t1; d = c; c = b; b = a; a = t1 + t2;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d;
    h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
}

static void sha256_msg(const u8 *msg, u64 len, u32 h[8]) {
    h[0] = 0x6a09e667u; h[1] = 0xbb67ae85u; h[2] = 0x3c6ef372u; h[3] = 0xa54ff53au;
    h[4] = 0x510e527fu; h[5] = 0x9b05688cu; h[6] = 0x1f83d9abu; h[7] = 0x5be0cd19u;
    u8 blk[64];
    u64 off = 0;
    while (off + 64 <= len) {
        for (int i = 0; i < 64; i++) blk[i] = msg[off + i];
        sha256_compress(h, blk);
        off += 64;
    }
    u64 rem = len - off;
    for (int i = 0; i < 64; i++) blk[i] = 0;
    for (u64 i = 0; i < rem; i++) blk[i] = msg[off + i];
    blk[rem] = 0x80;
    if (rem > 55) {
        sha256_compress(h, blk);
        for (int i = 0; i < 64; i++) blk[i] = 0;
    }
    u64 bits = len * 8;
    for (int i = 0; i < 8; i++) blk[63 - i] = (u8)((bits >> (i * 8)) & 0xFFu);
    sha256_compress(h, blk);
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
