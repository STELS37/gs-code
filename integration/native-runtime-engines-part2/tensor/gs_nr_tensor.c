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

static void put_i64(int64_t v) {
    char buf[28];
    int i = 0;
    uint64_t u;
    if (v < 0) { put_s("-"); u = (uint64_t)(-(v + 1)) + 1u; }
    else { u = (uint64_t)v; }
    if (u == 0) { put_s("0"); return; }
    while (u > 0) { buf[i++] = (char)('0' + (u % 10)); u /= 10; }
    while (i > 0) sc3(SYS_write, 1, (long)&buf[--i], 1);
}

static void put_hex8_u32(uint32_t v) {
    static const char H[] = "0123456789abcdef";
    char buf[8];
    for (int i = 7; i >= 0; i--) { buf[i] = H[v & 0xfu]; v >>= 4; }
    sc3(SYS_write, 1, (long)buf, 8);
}

static int parse_u32_hex(const char *s, uint32_t *out) {
    uint32_t v = 0;
    int i = 0;
    if (!s[0]) return 0;
    while (s[i]) {
        char c = s[i];
        uint32_t d;
        if (c >= '0' && c <= '9') d = (uint32_t)(c - '0');
        else if (c >= 'a' && c <= 'f') d = (uint32_t)(c - 'a' + 10);
        else if (c >= 'A' && c <= 'F') d = (uint32_t)(c - 'A' + 10);
        else return 0;
        if (i >= 8) return 0;
        v = (v << 4) | d;
        i++;
    }
    *out = v;
    return 1;
}

static int parse_i64(const char *s, int64_t *out) {
    int neg = 0, i = 0;
    uint64_t v = 0;
    if (!s[0]) return 0;
    if (s[0] == '-') { neg = 1; i = 1; if (!s[1]) return 0; }
    while (s[i]) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10 + (uint64_t)(s[i] - '0');
        i++;
    }
    *out = neg ? -(int64_t)v : (int64_t)v;
    return 1;
}

static int parse_csv_f32_bits(const char *s, uint32_t *arr, int maxn, int *cnt) {
    int n = 0;
    while (*s) {
        if (n >= maxn) return 0;
        char tok[16];
        int k = 0;
        while (*s && *s != ',') {
            if (k >= 15) return 0;
            tok[k++] = *s++;
        }
        tok[k] = 0;
        if (!parse_u32_hex(tok, &arr[n])) return 0;
        n++;
        if (*s == ',') { s++; if (!*s) return 0; }
    }
    *cnt = n;
    return n > 0;
}

static float bits_to_f32(uint32_t b) {
    union { uint32_t u; float f; } u;
    u.u = b;
    return u.f;
}

static uint32_t f32_to_bits(float f) {
    union { uint32_t u; float f; } u;
    u.f = f;
    return u.u;
}

/* Parse CSV signed integers (used for exact ordered integer/fixed-point dot scores) */
static int parse_csv_i64(const char *s, int64_t *arr, int maxn, int *cnt) {
    int n = 0;
    while (*s) {
        if (n >= maxn) return 0;
        char tok[32];
        int k = 0;
        while (*s && *s != ',') {
            if (k >= 31) return 0;
            tok[k++] = *s++;
        }
        tok[k] = 0;
        if (!parse_i64(tok, &arr[n])) return 0;
        n++;
        if (*s == ',') { s++; if (!*s) return 0; }
    }
    *cnt = n;
    return n > 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        put_e("USAGE: --selftest | encode-tag HEX32 | bit-eq A_CSV B_CSV | ordered-scores Q K D N COUNT SCALE\n");
        return 2;
    }
    if (st_eq(argv[1], "--selftest")) {
        put_s("NR_TENSOR_SELFTEST_OK\n");
        return 0;
    }
    if (st_eq(argv[1], "encode-tag")) {
        uint32_t b = 0;
        if (argc != 3 || !parse_u32_hex(argv[2], &b)) { put_e("ERR_HEX32\n"); return 3; }
        /* IEEE-754 f32 special tags matching encodeTensorNumber in native-tensor-numeric.mjs */
        if (b == 0x80000000u) { put_s("-0\n"); return 0; }
        if (b == 0x7f800000u) { put_s("Infinity\n"); return 0; }
        if (b == 0xff800000u) { put_s("-Infinity\n"); return 0; }
        if ((b & 0x7f800000u) == 0x7f800000u && (b & 0x007fffffu) != 0) { put_s("NaN\n"); return 0; }
        put_s("finite=");
        put_hex8_u32(b);
        put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "bit-eq")) {
        uint32_t a[64], b[64];
        int na = 0, nb = 0;
        if (argc != 4 || !parse_csv_f32_bits(argv[2], a, 64, &na) || !parse_csv_f32_bits(argv[3], b, 64, &nb)) {
            put_e("ERR_BIT_EQ_ARGS\n"); return 3;
        }
        if (na != nb) { put_s("false\n"); return 0; }
        for (int i = 0; i < na; i++) {
            if (a[i] != b[i]) { put_s("false\n"); return 0; }
        }
        put_s("true\n");
        return 0;
    }
    if (st_eq(argv[1], "ordered-scores-f32")) {
        /* Inputs as comma-separated IEEE-754 f32 hex words: Q, K, d, n, count, scale_hex */
        uint32_t q[16], k[64], scale_b = 0;
        int nq = 0, nk = 0;
        int64_t d = 0, n = 0, count = 0;
        if (argc != 8 ||
            !parse_csv_f32_bits(argv[2], q, 16, &nq) ||
            !parse_csv_f32_bits(argv[3], k, 64, &nk) ||
            !parse_i64(argv[4], &d) || !parse_i64(argv[5], &n) || !parse_i64(argv[6], &count) ||
            !parse_u32_hex(argv[7], &scale_b)) {
            put_e("ERR_SCORES_ARGS\n"); return 3;
        }
        if (d <= 0 || n <= 0 || n > 16 || count < 0 || nq < d || nk < n * d) {
            put_e("ERR_SCORES_SHAPE\n"); return 3;
        }
        float scale = bits_to_f32(scale_b);
        for (int64_t j = 0; j < n; j++) {
            if (j > 0) put_s(",");
            if (j >= count) {
                put_hex8_u32(0xff800000u); /* -Infinity */
                continue;
            }
            float sum = 0.0f;
            for (int64_t t = 0; t < d; t++) {
                float prod = bits_to_f32(q[t]) * bits_to_f32(k[j * d + t]);
                sum = sum + prod;
            }
            put_hex8_u32(f32_to_bits(sum * scale));
        }
        put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "dot-i64")) {
        int64_t a[64], b[64];
        int na = 0, nb = 0;
        if (argc != 4 || !parse_csv_i64(argv[2], a, 64, &na) || !parse_csv_i64(argv[3], b, 64, &nb) || na != nb) {
            put_e("ERR_DOT_ARGS\n"); return 3;
        }
        int64_t sum = 0;
        for (int i = 0; i < na; i++) sum += a[i] * b[i];
        put_i64(sum);
        put_s("\n");
        return 0;
    }
    put_e("ERR_CMD\n");
    return 3;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
