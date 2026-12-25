/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-message-contract.mjs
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

static char ascii_lower(char c) {
    return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : c;
}

static int starts_with_ci_ascii(const char *s, const char *prefix) {
    for (size_t i = 0; prefix[i]; i++) {
        if (!s[i] || ascii_lower(s[i]) != prefix[i]) return 0;
    }
    return 1;
}

static const char *physical_message_kind(const char *k) {
    if (my_streq(k, "text") || my_streq(k, "note") || my_streq(k, "contact") || my_streq(k, "location")) return "text";
    if (my_streq(k, "audio") || my_streq(k, "file") || my_streq(k, "photo") ||
        my_streq(k, "video") || my_streq(k, "voice") || my_streq(k, "sticker")) return k;
    if (my_streq(k, "poll")) return "poll";
    return "unknown";
}

static const char *assert_kind_mime(const char *kind, const char *mime) {
    if (my_streq(kind, "photo")) return starts_with_ci_ascii(mime, "image/") ? "OK" : "ERR_IMAGE";
    if (my_streq(kind, "video")) return starts_with_ci_ascii(mime, "video/") ? "OK" : "ERR_VIDEO";
    if (my_streq(kind, "voice") || my_streq(kind, "audio")) return starts_with_ci_ascii(mime, "audio/") ? "OK" : "ERR_AUDIO";
    return "OK";
}

static int binary64_positive_safe_integer(uint32_t hi, uint32_t lo) {
    if (hi & 0x80000000u) return 0;
    uint32_t exp = (hi >> 20) & 0x7FFu;
    if (exp < 1023u || exp > 1075u) return 0;
    uint32_t shift = 1075u - exp;
    uint64_t mant = (((uint64_t)(hi & 0x000FFFFFu)) << 32) | (uint64_t)lo;
    if (shift == 0) return 1;
    uint64_t mask = (1ULL << shift) - 1ULL;
    return (mant & mask) == 0ULL ? 1 : 0;
}

static int run_selftest(void) {
    int ok = 0;
    if (my_streq(physical_message_kind("note"), "text")) ok++;
    if (my_streq(physical_message_kind("voice"), "voice")) ok++;
    if (my_streq(physical_message_kind("NOTE"), "unknown")) ok++;
    if (my_streq(assert_kind_mime("photo", "IMAGE/JPEG"), "OK")) ok++;
    if (my_streq(assert_kind_mime("photo", "video/mp4"), "ERR_IMAGE")) ok++;
    if (binary64_positive_safe_integer(0x3FF00000u, 0x00000000u) == 1) ok++;
    if (binary64_positive_safe_integer(0x433FFFFFu, 0xFFFFFFFFu) == 1 &&
        binary64_positive_safe_integer(0x43400000u, 0x00000000u) == 0 &&
        binary64_positive_safe_integer(0x3FF80000u, 0x00000000u) == 0) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--phys")) {
        if (argc != 3) return 2;
        write_str(1, physical_message_kind(argv[2])); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--mime")) {
        if (argc != 4) return 2;
        write_str(1, assert_kind_mime(argv[2], argv[3])); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--b64pos")) {
        if (argc != 4) return 2;
        uint32_t hi = 0, lo = 0;
        if (!parse_u32(argv[2], &hi) || !parse_u32(argv[3], &lo)) return 2;
        write_u64(1, (uint64_t)binary64_positive_safe_integer(hi, lo)); write_str(1, "\n"); return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
