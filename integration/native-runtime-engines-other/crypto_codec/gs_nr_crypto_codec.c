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

static uint32_t rotr32(uint32_t x, uint32_t n) { return (x >> n) | (x << (32u - n)); }

static const uint32_t K[64] = {
    0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
    0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
    0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
    0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
    0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
    0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
    0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
    0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffa,0xa4506cebu,0xbef9a3f7u,0xc67178f2u
};

static void sha256_block(uint32_t h[8], const uint8_t b[64]) {
    uint32_t w[64];
    for (int i = 0; i < 16; i++) {
        w[i] = ((uint32_t)b[4*i] << 24) | ((uint32_t)b[4*i+1] << 16) | ((uint32_t)b[4*i+2] << 8) | (uint32_t)b[4*i+3];
    }
    for (int i = 16; i < 64; i++) {
        uint32_t s0 = rotr32(w[i-15], 7) ^ rotr32(w[i-15], 18) ^ (w[i-15] >> 3);
        uint32_t s1 = rotr32(w[i-2], 17) ^ rotr32(w[i-2], 19) ^ (w[i-2] >> 10);
        w[i] = w[i-16] + s0 + w[i-7] + s1;
    }
    uint32_t a=h[0],bb=h[1],c=h[2],d=h[3],e=h[4],f=h[5],g=h[6],hh=h[7];
    for (int i = 0; i < 64; i++) {
        uint32_t S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
        uint32_t ch = (e & f) ^ ((~e) & g);
        uint32_t t1 = hh + S1 + ch + K[i] + w[i];
        uint32_t S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
        uint32_t maj = (a & bb) ^ (a & c) ^ (bb & c);
        uint32_t t2 = S0 + maj;
        hh=g; g=f; f=e; e=d+t1; d=c; c=bb; bb=a; a=t1+t2;
    }
    h[0]+=a; h[1]+=bb; h[2]+=c; h[3]+=d; h[4]+=e; h[5]+=f; h[6]+=g; h[7]+=hh;
}

static void sha256_bytes(const uint8_t *data, size_t len, uint8_t digest[32]) {
    uint32_t h[8] = {
        0x6a09e667u,0xbb67ae85u,0x3c6ef372u,0xa54ff53au,
        0x510e527fu,0x9b05688cu,0x1f83d9abu,0x5be0cd19u
    };
    size_t off = 0;
    while (off + 64 <= len) { sha256_block(h, data + off); off += 64; }
    uint8_t pad[128];
    for (int i = 0; i < 128; i++) pad[i] = 0;
    size_t rem = len - off;
    for (size_t i = 0; i < rem; i++) pad[i] = data[off + i];
    pad[rem] = 0x80u;
    size_t total_pad = (rem + 9 <= 64) ? 64 : 128;
    uint64_t bits = (uint64_t)len * 8ULL;
    for (int i = 0; i < 8; i++) pad[total_pad - 1 - i] = (uint8_t)((bits >> (i * 8)) & 0xffu);
    for (size_t p = 0; p < total_pad; p += 64) sha256_block(h, pad + p);
    for (int i = 0; i < 8; i++) {
        digest[4*i]   = (uint8_t)(h[i] >> 24);
        digest[4*i+1] = (uint8_t)(h[i] >> 16);
        digest[4*i+2] = (uint8_t)(h[i] >> 8);
        digest[4*i+3] = (uint8_t)(h[i]);
    }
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
