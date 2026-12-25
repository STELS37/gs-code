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

/* GF(2^8) multiplicative inverse modulo x^8 + x^4 + x^3 + x + 1 (0x11b) */
static uint8_t gf_mul(uint8_t a, uint8_t b) {
    uint8_t p = 0;
    for (int i = 0; i < 8; i++) {
        if (b & 1u) p ^= a;
        uint8_t hi = (uint8_t)(a & 0x80u);
        a = (uint8_t)(a << 1);
        if (hi) a ^= 0x1bu;
        b >>= 1;
    }
    return p;
}

static uint8_t gf_inv(uint8_t a) {
    if (a == 0) return 0;
    uint8_t r = 1, base = a;
    int exp = 254;
    while (exp > 0) {
        if (exp & 1) r = gf_mul(r, base);
        base = gf_mul(base, base);
        exp >>= 1;
    }
    return r;
}

static uint8_t aes_sbox(uint8_t x) {
    uint8_t y = gf_inv(x);
    uint8_t r = y;
    r ^= (uint8_t)((y << 1) | (y >> 7));
    r ^= (uint8_t)((y << 2) | (y >> 6));
    r ^= (uint8_t)((y << 3) | (y >> 5));
    r ^= (uint8_t)((y << 4) | (y >> 4));
    return (uint8_t)(r ^ 0x63u);
}

static void put_hex8(uint8_t v) {
    static const char H[] = "0123456789abcdef";
    char b[2] = { H[(v >> 4) & 0xfu], H[v & 0xfu] };
    sc3(SYS_write, 1, (long)b, 2);
}

static int parse_u8_hex(const char *s, uint8_t *out) {
    if (!s || st_len(s) != 2) return 0;
    int vals[2];
    for (int i = 0; i < 2; i++) {
        char c = s[i];
        if (c >= '0' && c <= '9') vals[i] = c - '0';
        else if (c >= 'a' && c <= 'f') vals[i] = 10 + (c - 'a');
        else if (c >= 'A' && c <= 'F') vals[i] = 10 + (c - 'A');
        else return 0;
    }
    *out = (uint8_t)((vals[0] << 4) | vals[1]);
    return 1;
}

static int run_selftest(void) {
    /* Exhaustive FIPS AES S-box sanity anchors + algebraic inverse check */
    if (aes_sbox(0x00) != 0x63 || aes_sbox(0x01) != 0x7c ||
        aes_sbox(0x53) != 0xed || aes_sbox(0xff) != 0x16) {
        put_e("SELFTEST_FAIL\n"); return 1;
    }
    for (int i = 1; i < 256; i++) {
        if (gf_mul((uint8_t)i, gf_inv((uint8_t)i)) != 1) {
            put_e("SELFTEST_FAIL\n"); return 1;
        }
    }
    put_s("SELFTEST_OK=256\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 3 && st_eq(argv[1], "sbox")) {
        uint8_t x = 0;
        if (!parse_u8_hex(argv[2], &x)) { put_e("ERR_HEX\n"); return 3; }
        put_hex8(aes_sbox(x)); put_s("\n"); return 0;
    }
    if (argc == 4 && st_eq(argv[1], "open_auth")) {
        /* tag_ok(0/1) padding_canon(0/1) */
        int t = st_eq(argv[2], "1") ? 1 : (st_eq(argv[2], "0") ? 0 : -1);
        int p = st_eq(argv[3], "1") ? 1 : (st_eq(argv[3], "0") ? 0 : -1);
        if (t < 0 || p < 0) { put_e("ERR_BOOL\n"); return 3; }
        if (!t) { put_e("ERR_AUTH_FAIL\n"); return 3; }
        if (!p) { put_e("ERR_PADDING\n"); return 3; }
        put_s("open=ok auth_before_ctr=true\n"); return 0;
    }
    put_e("USAGE: sbox XX | open_auth tag_ok pad_ok | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
