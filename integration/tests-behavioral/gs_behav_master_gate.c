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

/* Freestanding SHA-256 for in-process master gate verification */
static const uint32_t K[64] = {
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
};
typedef struct { uint32_t h[8]; uint64_t len; uint8_t buf[64]; uint32_t blen; } sha256_ctx;
static uint32_t rotr(uint32_t x, int n) { return (x >> n) | (x << (32 - n)); }
static void sha256_blk(sha256_ctx *c, const uint8_t b[64]) {
    uint32_t w[64];
    for (int i = 0; i < 16; i++)
        w[i] = ((uint32_t)b[i*4]<<24)|((uint32_t)b[i*4+1]<<16)|((uint32_t)b[i*4+2]<<8)|b[i*4+3];
    for (int i = 16; i < 64; i++) {
        uint32_t s0 = rotr(w[i-15],7)^rotr(w[i-15],18)^(w[i-15]>>3);
        uint32_t s1 = rotr(w[i-2],17)^rotr(w[i-2],19)^(w[i-2]>>10);
        w[i] = w[i-16]+s0+w[i-7]+s1;
    }
    uint32_t a=c->h[0],b0=c->h[1],cc=c->h[2],d=c->h[3],e=c->h[4],f=c->h[5],g=c->h[6],h=c->h[7];
    for (int i = 0; i < 64; i++) {
        uint32_t S1=rotr(e,6)^rotr(e,11)^rotr(e,25);
        uint32_t ch=(e&f)^((~e)&g);
        uint32_t t1=h+S1+ch+K[i]+w[i];
        uint32_t S0=rotr(a,2)^rotr(a,13)^rotr(a,22);
        uint32_t mj=(a&b0)^(a&cc)^(b0&cc);
        uint32_t t2=S0+mj;
        h=g; g=f; f=e; e=d+t1; d=cc; cc=b0; b0=a; a=t1+t2;
    }
    c->h[0]+=a; c->h[1]+=b0; c->h[2]+=cc; c->h[3]+=d;
    c->h[4]+=e; c->h[5]+=f; c->h[6]+=g; c->h[7]+=h;
}
static void sha256_init(sha256_ctx *c) {
    c->h[0]=0x6a09e667; c->h[1]=0xbb67ae85; c->h[2]=0x3c6ef372; c->h[3]=0xa54ff53a;
    c->h[4]=0x510e527f; c->h[5]=0x9b05688c; c->h[6]=0x1f83d9ab; c->h[7]=0x5be0cd19;
    c->len=0; c->blen=0;
}
static void sha256_upd(sha256_ctx *c, const uint8_t *d, size_t n) {
    c->len += n;
    for (size_t i = 0; i < n; i++) {
        c->buf[c->blen++] = d[i];
        if (c->blen == 64) { sha256_blk(c, c->buf); c->blen = 0; }
    }
}
static void sha256_fin(sha256_ctx *c, char hex[65]) {
    uint64_t bits = c->len * 8;
    c->buf[c->blen++] = 0x80;
    if (c->blen > 56) { while (c->blen < 64) c->buf[c->blen++] = 0; sha256_blk(c, c->buf); c->blen = 0; }
    while (c->blen < 56) c->buf[c->blen++] = 0;
    for (int i = 7; i >= 0; i--) c->buf[56 + (7 - i)] = (uint8_t)(bits >> (i * 8));
    sha256_blk(c, c->buf);
    static const char hx[] = "0123456789abcdef";
    for (int i = 0; i < 8; i++)
        for (int j = 0; j < 4; j++) {
            uint8_t byte = (uint8_t)(c->h[i] >> (24 - j * 8));
            hex[i*8 + j*2] = hx[byte >> 4];
            hex[i*8 + j*2 + 1] = hx[byte & 15];
        }
    hex[64] = 0;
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
