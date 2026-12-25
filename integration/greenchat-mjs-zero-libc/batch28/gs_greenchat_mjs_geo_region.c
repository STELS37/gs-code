/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-geo-region.mjs
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define SYS_exit_g 231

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
static void write_u64(int fd, uint64_t v) {
    char buf[24]; size_t n = 0;
    if (v == 0) buf[n++] = '0';
    else { char t[24]; size_t k = 0; while (v > 0) { t[k++] = (char)('0' + (v % 10u)); v /= 10u; } while (k > 0) buf[n++] = t[--k]; }
    sc3(SYS_write, fd, (long)buf, (long)n);
}
static int parse_u32(const char *s, uint32_t *out) {
    if (!s || !*s) return 0;
    uint64_t v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        v = v * 10ULL + (uint64_t)(*s - '0');
        if (v > 0xFFFFFFFFULL) return 0;
        s++;
    }
    *out = (uint32_t)v; return 1;
}
static char ascii_lower(char c) { return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : c; }

static int parse_ipv4(const char *raw, uint32_t *out) {
    if (!raw) return 0;
    while (*raw == ' ' || *raw == '\t' || *raw == '\r' || *raw == '\n') raw++;
    size_t len = my_strlen(raw);
    while (len > 0 && (raw[len - 1] == ' ' || raw[len - 1] == '\t' || raw[len - 1] == '\r' || raw[len - 1] == '\n')) len--;
    if (len == 0 || len > 64) return 0;
    char buf[68];
    size_t n = 0;
    for (size_t i = 0; i < len; i++) {
        if (raw[i] == '%') break;
        buf[n++] = raw[i];
    }
    buf[n] = '\0';
    const char *p = buf;
    const char *pfx = "::ffff:";
    int match = 1;
    for (int i = 0; i < 7; i++) {
        if (!p[i] || ascii_lower(p[i]) != pfx[i]) { match = 0; break; }
    }
    if (match) p += 7;

    uint32_t val = 0;
    for (int oct = 0; oct < 4; oct++) {
        if (*p < '0' || *p > '9') return 0;
        if (p[0] == '0' && p[1] >= '0' && p[1] <= '9') return 0;
        uint32_t part = 0;
        int digits = 0;
        while (*p >= '0' && *p <= '9') {
            part = part * 10u + (uint32_t)(*p - '0');
            if (part > 255u) return 0;
            digits++; p++;
        }
        if (digits == 0) return 0;
        val = (val << 8) | part;
        if (oct < 3) {
            if (*p != '.') return 0;
            p++;
        } else {
            if (*p != '\0') return 0;
        }
    }
    *out = val;
    return 1;
}

static int match_ipv4_cidr(const char *ip, uint32_t net, uint32_t bits) {
    if (bits > 32u) return 0;
    uint32_t v = 0;
    if (!parse_ipv4(ip, &v)) return 0;
    if (bits == 0u) return 1;
    uint32_t mask = (bits == 32u) ? 0xFFFFFFFFu : (0xFFFFFFFFu << (32u - bits));
    return (v & mask) == (net & mask) ? 1 : 0;
}

static int run_selftest(void) {
    int ok = 0;
    uint32_t v = 0;
    if (parse_ipv4("5.16.0.1", &v) && v == 0x05100001u) ok++;
    if (parse_ipv4("  ::FFFF:46.225.220.9%eth0  ", &v) && v == ((46u<<24)|(225u<<16)|(220u<<8)|9u)) ok++;
    if (!parse_ipv4("01.2.3.4", &v)) ok++;
    if (!parse_ipv4("256.1.1.1", &v)) ok++;
    if (!parse_ipv4("1.2.3", &v)) ok++;
    if (match_ipv4_cidr("5.31.255.255", 0x05100000u, 12) == 1) ok++;
    if (match_ipv4_cidr("5.32.0.0", 0x05100000u, 12) == 0) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--parse-v4")) {
        if (argc != 3) return 2;
        uint32_t v = 0;
        if (!parse_ipv4(argv[2], &v)) { write_str(1, "ERR\n"); return 0; }
        write_u64(1, (uint64_t)v); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--match-v4")) {
        if (argc != 5) return 2;
        uint32_t net = 0, bits = 0;
        if (!parse_u32(argv[3], &net) || !parse_u32(argv[4], &bits)) return 2;
        write_u64(1, (uint64_t)match_ipv4_cidr(argv[2], net, bits)); write_str(1, "\n"); return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
