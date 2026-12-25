#ifndef GS_VALIDATE_H
#define GS_VALIDATE_H

/*
 * Canonical GlobalSystem zero-libc validation helpers (ABI v1).
 * Shared across pure-GS / freestanding C zero-libc ELF64 ports.
 * Compile with: -ffreestanding -fno-builtin -Wall -Wextra -Werror
 * Zero libc dependencies, no UB, strict overflow checks.
 */

#include <stdint.h>

static inline uint64_t gs_val_strlen(const char *s) {
    if (!s) return 0;
    uint64_t n = 0;
    while (s[n] != '\0') n++;
    return n;
}

static inline int gs_val_streq(const char *a, const char *b) {
    if (!a || !b) return 0;
    uint64_t i = 0;
    while (a[i] != '\0' && b[i] != '\0') {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

/* Exact 64-character lowercase hexadecimal SHA-256 digest. */
static inline int is_sha256_lower(const char *s) {
    if (!s) return 0;
    uint64_t i = 0;
    for (; s[i] != '\0'; i++) {
        unsigned char c = (unsigned char)s[i];
        int ok = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
        if (!ok || i >= 64) return 0;
    }
    return i == 64;
}

/* At least 32 lowercase hex characters, exact prefix match optional (strict hex). */
static inline int is_hex32_prefix(const char *s) {
    if (!s) return 0;
    uint64_t i = 0;
    for (; i < 32; i++) {
        unsigned char c = (unsigned char)s[i];
        if (c == '\0') return 0;
        int ok = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
        if (!ok) return 0;
    }
    return 1;
}

/* Strict base-10 unsigned 64-bit integer parser (no leading '+', '-', whitespace, or overflow). */
static inline int parse_u64_strict(const char *s, uint64_t *out) {
    if (!s || !out) return 0;
    uint64_t n = gs_val_strlen(s);
    if (n == 0 || n > 20) return 0;
    uint64_t v = 0;
    const uint64_t max_u64 = 18446744073709551615ULL;
    for (uint64_t i = 0; i < n; i++) {
        unsigned char c = (unsigned char)s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (v > (max_u64 - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    *out = v;
    return 1;
}

/* Deterministic unsigned 64-bit decimal formatter. Returns bytes written (excluding NUL), or 0 if buf too small. */
static inline uint64_t fmt_u64(uint64_t v, char *buf, uint64_t cap) {
    if (!buf || cap < 2) return 0;
    char tmp[21];
    uint64_t len = 0;
    if (v == 0) {
        tmp[len++] = '0';
    } else {
        while (v > 0) {
            tmp[len++] = (char)('0' + (v % 10ULL));
            v /= 10ULL;
        }
    }
    if (len + 1 > cap) return 0;
    for (uint64_t i = 0; i < len; i++) {
        buf[i] = tmp[len - 1 - i];
    }
    buf[len] = '\0';
    return len;
}

/* Positive decimal integer string: starts with '1'..'9', all digits, fits in u64. */
static inline int is_pos_int_str(const char *s) {
    if (!s || s[0] < '1' || s[0] > '9') return 0;
    uint64_t v = 0;
    if (!parse_u64_strict(s, &v)) return 0;
    return v > 0;
}

/* Exact string match against a NULL-terminated array of allowed enum values. */
static inline int eq_any_enum(const char *s, const char *const *allowed, uint64_t count) {
    if (!s || !allowed) return 0;
    for (uint64_t i = 0; i < count; i++) {
        if (allowed[i] && gs_val_streq(s, allowed[i])) return 1;
    }
    return 0;
}

#endif /* GS_VALIDATE_H */
