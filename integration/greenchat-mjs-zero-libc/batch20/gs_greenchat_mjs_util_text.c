/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-util-text.mjs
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
static void write_i64(int fd, int64_t v) {
    char buf[32]; size_t n = 0; uint64_t u;
    if (v < 0) { buf[n++] = '-'; u = (uint64_t)(-(v + 1)) + 1u; } else u = (uint64_t)v;
    if (u == 0) buf[n++] = '0';
    else { char t[32]; size_t k = 0; while (u > 0) { t[k++] = (char)('0' + (u % 10u)); u /= 10u; } while (k > 0) buf[n++] = t[--k]; }
    sc3(SYS_write, fd, (long)buf, (long)n);
}
static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0; if (*s == '-') { neg = 1; s++; } if (!*s) return 0;
    uint64_t v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (9223372036854775807ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d; s++;
    }
    *out = neg ? ((v == 9223372036854775808ULL) ? (-9223372036854775807LL - 1LL) : -(int64_t)v) : (int64_t)v;
    return 1;
}

/* Strip C0 controls (except \t=9, \n=10, \r=13), DEL (0x7f), and bidi overrides U+202A..202E, U+2066..2069.
 * Preserve U+200E (LRM) and U+200F (RLM). */
static int is_stripped_cp(uint32_t cp) {
    if (cp == 0x09 || cp == 0x0A || cp == 0x0D) return 0;
    if (cp < 0x20 || cp == 0x7F) return 1;
    if (cp >= 0x202A && cp <= 0x202E) return 1;
    if (cp >= 0x2066 && cp <= 0x2069) return 1;
    return 0;
}

static int hex_val(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}

/* Parse hex UTF-16 code units separated by nothing (4 hex chars per unit). */
static int parse_hex_u16(const char *s, uint16_t *out, int max_n) {
    if (!s || !*s) return 0;
    size_t len = my_strlen(s);
    if (len % 4 != 0) return -1;
    int n = (int)(len / 4);
    if (n > max_n) return -1;
    for (int i = 0; i < n; i++) {
        int h0 = hex_val(s[i * 4]), h1 = hex_val(s[i * 4 + 1]), h2 = hex_val(s[i * 4 + 2]), h3 = hex_val(s[i * 4 + 3]);
        if (h0 < 0 || h1 < 0 || h2 < 0 || h3 < 0) return -1;
        out[i] = (uint16_t)((h0 << 12) | (h1 << 8) | (h2 << 4) | h3);
    }
    return n;
}

static int has_unpaired_surrogate(const uint16_t *u, int n) {
    for (int i = 0; i < n; i++) {
        uint16_t c = u[i];
        if (c >= 0xD800 && c <= 0xDBFF) {
            if (i + 1 >= n) return 1;
            uint16_t nx = u[i + 1];
            if (nx >= 0xDC00 && nx <= 0xDFFF) { i++; continue; }
            return 1;
        }
        if (c >= 0xDC00 && c <= 0xDFFF) return 1;
    }
    return 0;
}

static int truncate_cp_len(const uint16_t *u, int n, int max_cp) {
    if (max_cp <= 0) return 0;
    int cp = 0, i = 0;
    while (i < n && cp < max_cp) {
        uint16_t c = u[i];
        if (c >= 0xD800 && c <= 0xDBFF && i + 1 < n && u[i + 1] >= 0xDC00 && u[i + 1] <= 0xDFFF) i += 2;
        else i += 1;
        cp++;
    }
    return i;
}

static int run_selftest(void) {
    int ok = 0;
    if (is_stripped_cp(0x202E) == 1 && is_stripped_cp(0x2066) == 1) ok++;
    if (is_stripped_cp(0x200E) == 0 && is_stripped_cp(0x200F) == 0) ok++;
    if (is_stripped_cp(0x09) == 0 && is_stripped_cp(0x00) == 1 && is_stripped_cp(0x7F) == 1) ok++;
    uint16_t valid_pair[2] = {0xD83D, 0xDE80};
    if (has_unpaired_surrogate(valid_pair, 2) == 0) ok++;
    uint16_t lone[1] = {0xD83D};
    if (has_unpaired_surrogate(lone, 1) == 1) ok++;
    uint16_t two_emoji[4] = {0xD83D, 0xDE80, 0x2728, 0x0061};
    if (truncate_cp_len(two_emoji, 4, 1) == 2 && truncate_cp_len(two_emoji, 4, 2) == 3) ok++;
    if (ok == 6) { write_str(1, "SELFTEST_OK=6/6\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --strip <cp_int> | --surrogate <hex_u16> | --trunc <hex_u16> <max_cp>\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--strip")) {
        if (argc != 3) return 2;
        int64_t cp = 0;
        if (!parse_i64(argv[2], &cp) || cp < 0) return 2;
        write_i64(1, is_stripped_cp((uint32_t)cp)); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--surrogate")) {
        if (argc != 3) return 2;
        uint16_t buf[256];
        int n = parse_hex_u16(my_streq(argv[2], "-") ? "" : argv[2], buf, 256);
        if (n < 0) return 2;
        write_i64(1, has_unpaired_surrogate(buf, n)); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--trunc")) {
        if (argc != 4) return 2;
        uint16_t buf[256];
        int n = parse_hex_u16(my_streq(argv[2], "-") ? "" : argv[2], buf, 256);
        int64_t max_cp = 0;
        if (n < 0 || !parse_i64(argv[3], &max_cp)) return 2;
        write_i64(1, truncate_cp_len(buf, n, (int)max_cp)); write_str(1, "\n"); return 0;
    }
    write_str(2, "invalid_mode\n"); return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
