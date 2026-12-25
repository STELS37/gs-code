#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define SYS_exit  60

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

static uint64_t g_pass = 0, g_fail = 0;
#define CHECK(cond) do { if (cond) g_pass++; else { g_fail++; put_s("FAIL line "); put_u64(__LINE__); put_s("\n"); } } while (0)

/* 1. Ring buffer FIFO */
typedef struct { uint32_t q[8]; int h, t, c; } ring8;
static int rb_push(ring8 *r, uint32_t v) { if (r->c == 8) return 0; r->q[r->t] = v; r->t = (r->t + 1) & 7; r->c++; return 1; }
static int rb_pop(ring8 *r, uint32_t *v) { if (r->c == 0) return 0; *v = r->q[r->h]; r->h = (r->h + 1) & 7; r->c--; return 1; }

/* 2. IPv4 CIDR subnet match */
static uint32_t ip4(uint32_t a, uint32_t b, uint32_t c, uint32_t d) { return (a<<24)|(b<<16)|(c<<8)|d; }
static int cidr_match(uint32_t ip, uint32_t net, int bits) {
    if (bits < 0 || bits > 32) return 0;
    if (bits == 0) return 1;
    uint32_t mask = 0xFFFFFFFFU << (32 - bits);
    return (ip & mask) == (net & mask);
}

/* 3. Token bucket rate limiter */
static int tb_take(int *tokens, int cap, int refill, int cost) {
    *tokens += refill; if (*tokens > cap) *tokens = cap;
    if (*tokens < cost) return 0;
    *tokens -= cost; return 1;
}

/* 4. Glob match (* and ?) */
static int glob_match(const char *p, const char *s) {
    if (!*p) return !*s;
    if (*p == '*') return glob_match(p + 1, s) || (*s && glob_match(p, s + 1));
    if (*p == '?' || *p == *s) return *s && glob_match(p + 1, s + 1);
    return 0;
}

/* 5. JSON minimal balanced structural validator */
static int json_balanced(const char *s) {
    char st[64]; int sp = 0, in_str = 0, esc = 0;
    for (size_t i = 0; s[i]; i++) {
        char c = s[i];
        if (in_str) {
            if (esc) esc = 0;
            else if (c == '\\') esc = 1;
            else if (c == '"') in_str = 0;
            continue;
        }
        if (c == '"') { in_str = 1; continue; }
        if (c == '{' || c == '[') { if (sp >= 64) return 0; st[sp++] = c; }
        else if (c == '}' || c == ']') {
            if (sp <= 0) return 0;
            char o = st[--sp];
            if ((c == '}' && o != '{') || (c == ']' && o != '[')) return 0;
        }
    }
    return !in_str && sp == 0;
}

/* 6. Hex encode/decode roundtrip */
static int hex_val(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}
static void hex_enc(const uint8_t *in, size_t n, char *out) {
    static const char h[] = "0123456789abcdef";
    for (size_t i = 0; i < n; i++) { out[i*2] = h[in[i]>>4]; out[i*2+1] = h[in[i]&15]; }
    out[n*2] = 0;
}
static int hex_dec(const char *in, uint8_t *out, size_t maxn) {
    size_t n = s_len(in);
    if ((n & 1) || n / 2 > maxn) return -1;
    for (size_t i = 0; i < n / 2; i++) {
        int hi = hex_val(in[i*2]), lo = hex_val(in[i*2+1]);
        if (hi < 0 || lo < 0) return -1;
        out[i] = (uint8_t)((hi << 4) | lo);
    }
    return (int)(n / 2);
}

/* 7. Binary search on sorted int64 array */
static int bsearch_i64(const int64_t *a, int n, int64_t key) {
    int lo = 0, hi = n - 1;
    while (lo <= hi) {
        int mid = lo + ((hi - lo) >> 1);
        if (a[mid] == key) return mid;
        if (a[mid] < key) lo = mid + 1; else hi = mid - 1;
    }
    return -1;
}

/* 8. Bitset popcount */
static int popcnt64(uint64_t x) {
    int c = 0; while (x) { x &= x - 1; c++; } return c;
}

int main(void) {
    /* Ring buffer FIFO & overflow/underflow boundaries */
    ring8 rb = {0}; uint32_t v = 0;
    CHECK(rb_pop(&rb, &v) == 0);
    for (uint32_t i = 1; i <= 8; i++) CHECK(rb_push(&rb, i) == 1);
    CHECK(rb_push(&rb, 9) == 0); /* full reject */
    for (uint32_t i = 1; i <= 8; i++) { CHECK(rb_pop(&rb, &v) == 1 && v == i); }
    CHECK(rb_pop(&rb, &v) == 0);

    /* CIDR matching */
    CHECK(cidr_match(ip4(10,67,0,1), ip4(10,67,0,0), 24) == 1);
    CHECK(cidr_match(ip4(10,66,1,1), ip4(10,67,0,0), 24) == 0);
    CHECK(cidr_match(ip4(192,168,1,5), ip4(192,168,0,0), 16) == 1);
    CHECK(cidr_match(ip4(1,2,3,4), ip4(1,2,3,4), 33) == 0);

    /* Token bucket rate limiter */
    int tok = 5;
    CHECK(tb_take(&tok, 10, 0, 3) == 1 && tok == 2);
    CHECK(tb_take(&tok, 10, 0, 5) == 0 && tok == 2);
    CHECK(tb_take(&tok, 10, 20, 6) == 1 && tok == 4);

    /* Glob match */
    CHECK(glob_match("*.test.mjs", "native-utf8.test.mjs") == 1);
    CHECK(glob_match("gs_?.elf", "gs_a.elf") == 1);
    CHECK(glob_match("gs_?.elf", "gs_ab.elf") == 0);

    /* JSON structural validation & malformed fail-closed */
    CHECK(json_balanced("{\"ok\":true,\"arr\":[1,2,\"a\\\"\"]}") == 1);
    CHECK(json_balanced("{\"unclosed\":[1,2}") == 0);
    CHECK(json_balanced("{\"badstr\":\"abc") == 0);

    /* Hex roundtrip & invalid reject */
    uint8_t raw[4] = {0xde, 0xad, 0xbe, 0xef}, dec[4];
    char hex[16];
    hex_enc(raw, 4, hex);
    CHECK(s_eq(hex, "deadbeef"));
    CHECK(hex_dec(hex, dec, 4) == 4 && dec[0]==0xde && dec[3]==0xef);
    CHECK(hex_dec("zz", dec, 4) == -1);
    CHECK(hex_dec("abc", dec, 4) == -1);

    /* Binary search & popcount */
    static const int64_t arr[6] = {-10, 0, 7, 42, 99, 1000};
    CHECK(bsearch_i64(arr, 6, 42) == 3);
    CHECK(bsearch_i64(arr, 6, 43) == -1);
    CHECK(popcnt64(0ULL) == 0);
    CHECK(popcnt64(0xFF00ULL) == 8);
    CHECK(popcnt64(~0ULL) == 64);

    put_s("gs_behav_native_core_exec pass="); put_u64(g_pass);
    put_s(" fail="); put_u64(g_fail); put_s("\n");
    return g_fail == 0 ? 0 : 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile("call main\nmov %rax, %rdi\nmov $60, %eax\nsyscall\n");
}
