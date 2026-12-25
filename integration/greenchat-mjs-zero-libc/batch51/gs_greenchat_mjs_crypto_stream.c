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

typedef struct {
    uint32_t h[8];
    uint64_t total;
    uint8_t buf[64];
    size_t blen;
} sha256_ctx;

static const uint32_t K256[64] = {
    0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
    0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
    0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
    0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
    0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
    0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
    0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
    0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffau,0xa4506cebu,0xbef9a3f7u,0xc67178f2u
};

static uint32_t rotr(uint32_t x, int n) { return (x >> n) | (x << (32 - n)); }

static void sha256_init(sha256_ctx *c) {
    c->h[0]=0x6a09e667u; c->h[1]=0xbb67ae85u; c->h[2]=0x3c6ef372u; c->h[3]=0xa54ff53au;
    c->h[4]=0x510e527fu; c->h[5]=0x9b05688cu; c->h[6]=0x1f83d9abu; c->h[7]=0x5be0cd19u;
    c->total = 0; c->blen = 0;
}

static void sha256_compress(sha256_ctx *c, const uint8_t b[64]) {
    uint32_t w[64];
    for (int i = 0; i < 16; i++)
        w[i] = ((uint32_t)b[i*4]<<24)|((uint32_t)b[i*4+1]<<16)|((uint32_t)b[i*4+2]<<8)|(uint32_t)b[i*4+3];
    for (int i = 16; i < 64; i++) {
        uint32_t s0 = rotr(w[i-15],7)^rotr(w[i-15],18)^(w[i-15]>>3);
        uint32_t s1 = rotr(w[i-2],17)^rotr(w[i-2],19)^(w[i-2]>>10);
        w[i] = w[i-16] + s0 + w[i-7] + s1;
    }
    uint32_t a=c->h[0],b0=c->h[1],cc=c->h[2],d=c->h[3],e=c->h[4],f=c->h[5],g=c->h[6],hh=c->h[7];
    for (int i = 0; i < 64; i++) {
        uint32_t S1 = rotr(e,6)^rotr(e,11)^rotr(e,25);
        uint32_t ch = (e&f)^((~e)&g);
        uint32_t t1 = hh + S1 + ch + K256[i] + w[i];
        uint32_t S0 = rotr(a,2)^rotr(a,13)^rotr(a,22);
        uint32_t maj = (a&b0)^(a&cc)^(b0&cc);
        uint32_t t2 = S0 + maj;
        hh=g; g=f; f=e; e=d+t1; d=cc; cc=b0; b0=a; a=t1+t2;
    }
    c->h[0]+=a; c->h[1]+=b0; c->h[2]+=cc; c->h[3]+=d;
    c->h[4]+=e; c->h[5]+=f; c->h[6]+=g; c->h[7]+=hh;
}

static void sha256_update(sha256_ctx *c, const uint8_t *d, size_t n) {
    c->total += n;
    for (size_t i = 0; i < n; i++) {
        c->buf[c->blen++] = d[i];
        if (c->blen == 64) { sha256_compress(c, c->buf); c->blen = 0; }
    }
}

static void sha256_final_hex(sha256_ctx *c, char out[65]) {
    uint64_t bits = c->total * 8ULL;
    uint8_t pad = 0x80; sha256_update(c, &pad, 1);
    pad = 0; while (c->blen != 56) sha256_update(c, &pad, 1);
    uint8_t lb[8];
    for (int i = 0; i < 8; i++) lb[i] = (uint8_t)(bits >> (56 - i * 8));
    sha256_update(c, lb, 8);
    static const char hx[] = "0123456789abcdef";
    for (int i = 0; i < 8; i++)
        for (int s = 28; s >= 0; s -= 4) *out++ = hx[(c->h[i] >> s) & 0xf];
    *out = '\0';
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
