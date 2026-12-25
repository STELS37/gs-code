#ifndef GS_CORE_RUNTIME_H
#define GS_CORE_RUNTIME_H

/* Canonical zero-libc, zero-libgcc shared freestanding primitives for pure-GS ELF64 suites.
 * - Unsigned 128-bit division/modulo helpers (promoted from green_chat gs_u128_div.h)
 * - Minimal freestanding string/output/u64-parse helpers (zero overlap with gs_validate.h)
 * Requires: linking gs_rt_fs.s (provides gs_sys_write_all).
 */

extern long gs_sys_write_all(long fd, const void *buf, unsigned long count);

#ifndef GS_CORE_RUNTIME_NO_U128_DIV
__extension__ typedef unsigned __int128 u128_div_t;

static inline u128_div_t __gs_udivmodti4(u128_div_t n, u128_div_t d, u128_div_t *rem) {
    u128_div_t q = 0;
    u128_div_t r = 0;
    for (int i = 127; i >= 0; i--) {
        r = (r << 1) | ((n >> i) & (u128_div_t)1);
        if (r >= d) {
            r -= d;
            q |= ((u128_div_t)1) << i;
        }
    }
    if (rem) *rem = r;
    return q;
}

__attribute__((weak)) u128_div_t __udivmodti4(u128_div_t n, u128_div_t d, u128_div_t *rem) {
    return __gs_udivmodti4(n, d, rem);
}

__attribute__((weak)) u128_div_t __udivti3(u128_div_t n, u128_div_t d) {
    return __gs_udivmodti4(n, d, (u128_div_t *)0);
}

__attribute__((weak)) u128_div_t __umodti3(u128_div_t n, u128_div_t d) {
    u128_div_t r = 0;
    (void)__gs_udivmodti4(n, d, &r);
    return r;
}
#endif

static inline unsigned long c_strlen(const char *s) {
    unsigned long n = 0;
    while (s[n]) n++;
    return n;
}

static inline int c_streq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static inline void out_str(const char *s) {
    (void)gs_sys_write_all(1, s, c_strlen(s));
}

static inline void err_str(const char *s) {
    (void)gs_sys_write_all(2, s, c_strlen(s));
}

static inline void out_u64(unsigned long v) {
    char b[24];
    int p = 0;
    if (v == 0) {
        b[p++] = '0';
    } else {
        char r[24];
        int k = 0;
        while (v) {
            r[k++] = (char)('0' + (v % 10UL));
            v /= 10UL;
        }
        while (k) b[p++] = r[--k];
    }
    (void)gs_sys_write_all(1, b, (unsigned long)p);
}

static inline int parse_u64(const char *s, unsigned long *out) {
    if (!s || !s[0]) return 0;
    unsigned long v = 0;
    for (unsigned long i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        unsigned long d = (unsigned long)(s[i] - '0');
        if (v > (0xffffffffffffffffUL - d) / 10UL) return 0;
        v = v * 10UL + d;
    }
    *out = v;
    return 1;
}

#endif /* GS_CORE_RUNTIME_H */
