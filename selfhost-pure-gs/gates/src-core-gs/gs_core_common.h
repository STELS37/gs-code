#ifndef GS_CORE_COMMON_H
#define GS_CORE_COMMON_H

/* Shared freestanding zero-libc helpers linked against gs_rt_{fs,proc,arena,json,crypto}.o */
#define AT_FDCWD (-100)
#define O_RDONLY 0
#define O_NOFOLLOW 0400000
#define STDIN_FD 0
#define STDOUT_FD 1
#define STDERR_FD 2
#define MAX_FILE_BYTES (512 * 1024)

typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;
typedef unsigned long size_t;

extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 len);
extern i64 gs_sys_write(i64 fd, const void *buf, u64 len);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_fstat(i64 fd, void *st);
extern void gs_sys_exit_group(i64 code) __attribute__((noreturn));

extern void gs_sha256(const void *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *in, u64 len, char *out);
extern i64 gs_hex_decode(const char *in, u64 len, u8 *out);

extern u64 gs_cstr_len(const char *s);
extern i64 gs_mem_eq(const void *a, const void *b, u64 n);
extern void gs_mem_copy(void *dst, const void *src, u64 n);

static inline u64 gc_slen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static inline int gc_seq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static inline int gc_scmp(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) {
        if ((u8)a[i] != (u8)b[i]) return ((int)(u8)a[i]) - ((int)(u8)b[i]);
        i++;
    }
    return ((int)(u8)a[i]) - ((int)(u8)b[i]);
}

static inline int gc_contains(const char *hay, const char *needle) {
    u64 hl = gc_slen(hay), nl = gc_slen(needle);
    if (nl == 0) return 1;
    if (nl > hl) return 0;
    for (u64 i = 0; i <= hl - nl; i++) {
        u64 j = 0;
        while (j < nl && hay[i + j] == needle[j]) j++;
        if (j == nl) return 1;
    }
    return 0;
}

static inline void gc_write(int fd, const char *s) {
    gs_sys_write_all(fd, s, gc_slen(s));
}

static inline void gc_write_u64(int fd, u64 v) {
    char buf[32];
    int n = 0;
    if (v == 0) {
        buf[n++] = '0';
    } else {
        char tmp[32];
        int k = 0;
        while (v > 0) {
            tmp[k++] = (char)('0' + (v % 10));
            v /= 10;
        }
        while (k > 0) buf[n++] = tmp[--k];
    }
    gs_sys_write_all(fd, buf, (u64)n);
}

static inline int gc_is_hex64(const char *s) {
    if (gc_slen(s) != 64) return 0;
    for (u64 i = 0; i < 64; i++) {
        char c = s[i];
        int ok = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
        if (!ok) return 0;
    }
    return 1;
}

static inline int gc_parse_u64(const char *s, u64 *out) {
    if (!s || !s[0]) return 0;
    u64 v = 0;
    for (u64 i = 0; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        u64 d = (u64)(c - '0');
        if (v > (0xffffffffffffffffULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    *out = v;
    return 1;
}

static inline void gc_sha256_bytes_hex(const void *data, u64 len, char out[65]) {
    u8 dig[32];
    gs_sha256(data, len, dig);
    gs_hex_encode(dig, 32, out);
    out[64] = '\0';
}

static inline void gc_sha256_str_hex(const char *s, char out[65]) {
    gc_sha256_bytes_hex(s, gc_slen(s), out);
}

static inline int gc_str_in(const char *s, const char *const *arr, int n) {
    for (int i = 0; i < n; i++) {
        if (gc_seq(s, arr[i])) return i;
    }
    return -1;
}

static inline int gc_read_file_nofollow(const char *path, u8 *buf, u64 cap, u64 *out_len) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return -1;
    u8 st[144];
    if (gs_sys_fstat(fd, st) < 0) {
        gs_sys_close(fd);
        return -2;
    }
    u64 total = 0;
    while (total < cap) {
        i64 r = gs_sys_read(fd, buf + total, cap - total);
        if (r < 0) {
            gs_sys_close(fd);
            return -3;
        }
        if (r == 0) break;
        total += (u64)r;
    }
    gs_sys_close(fd);
    *out_len = total;
    return 0;
}

/* FNV-1a 64-bit hash for shard routing */
static inline u64 gc_fnv1a64(const char *s) {
    u64 h = 14695981039346656037ULL;
    for (u64 i = 0; s[i]; i++) {
        h ^= (u8)s[i];
        h *= 1099511628211ULL;
    }
    return h;
}

/* Minimal _start trampoline for x86_64 SysV ABI */
extern int gs_main(int argc, char **argv);
void _start(void) __attribute__((naked));
void _start(void) {
    __asm__ volatile (
        "xor %%rbp, %%rbp\n"
        "mov (%%rsp), %%rdi\n"
        "lea 8(%%rsp), %%rsi\n"
        "and $-16, %%rsp\n"
        "call gs_main\n"
        "mov %%rax, %%rdi\n"
        "call gs_sys_exit_group\n"
        ::: "memory"
    );
}

#endif
