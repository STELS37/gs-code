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

#ifdef GS_CORE_HARNESS_HELPERS
#include <stdint.h>

extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

static inline void print_fd(int fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) gs_sys_write_all(fd, s, n);
}

static inline int str_eq(const char *a, const char *b) {
    uint64_t i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static inline uint64_t gs_rt_read_all_stdin(uint8_t *buf, uint64_t max_in) {
    uint64_t total = 0;
    for (;;) {
        if (total >= max_in) gs_sys_exit_group(3);
        int64_t r = gs_sys_read(0, buf + total, max_in - total);
        if (r < 0) gs_sys_exit_group(2);
        if (r == 0) break;
        total += (uint64_t)r;
    }
    return total;
}

static inline uint64_t load_u64_le(const uint8_t *p) {
    uint64_t v = 0;
    for (int i = 0; i < 8; i++) v |= ((uint64_t)p[i]) << (8 * i);
    return v;
}

static inline void store_u64_le(uint8_t *p, uint64_t v) {
    for (int i = 0; i < 8; i++) p[i] = (uint8_t)((v >> (8 * i)) & 0xffU);
}
#endif /* GS_CORE_HARNESS_HELPERS */

#ifdef GS_CORE_P44_HELPERS
#include <stdint.h>

extern void gs_sys_exit_group(int code);
extern long gs_sys_write(int fd, const void *buf, uint64_t len);

static inline uint64_t str_len(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static inline int str_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static inline void write_str(const char *s) {
    (void)gs_sys_write(1, s, str_len(s));
}

static inline void write_u64(uint64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) {
        buf[i++] = '0';
    } else {
        char tmp[32];
        int j = 0;
        while (v > 0) {
            tmp[j++] = (char)('0' + (v % 10ULL));
            v /= 10ULL;
        }
        while (j > 0) buf[i++] = tmp[--j];
    }
    (void)gs_sys_write(1, buf, (uint64_t)i);
}

static inline void write_i64(int64_t v) {
    if (v < 0) {
        write_str("-");
        uint64_t u = (uint64_t)(-(v + 1)) + 1ULL;
        write_u64(u);
    } else {
        write_u64((uint64_t)v);
    }
}

static inline int gs_p44_parse_i64_dec(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') { neg = 1; s++; }
    if (!*s) return 0;
    uint64_t acc = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (acc > (0x7FFFFFFFFFFFFFFFULL + (uint64_t)neg - d) / 10ULL) return 0;
        acc = acc * 10ULL + d;
        s++;
    }
    *out = neg ? -(int64_t)acc : (int64_t)acc;
    return 1;
}

static inline int gs_p44_parse_u64_strict(const char *s, uint64_t *out) {
    uint64_t v = 0;
    if (!s || !*s) return 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (0xFFFFFFFFFFFFFFFFULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
        s++;
    }
    *out = v;
    return 1;
}
#endif /* GS_CORE_P44_HELPERS */

#ifdef GS_CORE_WAVE_ALIASES
#include <stdint.h>

extern long gs_sys_write(int fd, const void *buf, uint64_t len);
__asm__(".text\n.globl _start\n.type _start, @function\n_start:\n"
        " xor %rbp, %rbp\n mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n"
        " and $-16, %rsp\n call gs_main\n mov %rax, %rdi\n"
        " mov $231, %rax\n syscall\n hlt\n");

static inline uint64_t slen(const char *s) { return str_len(s); }
static inline int seq(const char *a, const char *b) { return str_eq(a, b); }
static inline void wstr(const char *s) { write_str(s); }
static inline void wu64(uint64_t v) { write_u64(v); }
static inline int pu64(const char *s, uint64_t *o) { return gs_p44_parse_u64_strict(s, o); }
#endif /* GS_CORE_WAVE_ALIASES */

#endif /* GS_CORE_RUNTIME_H */
