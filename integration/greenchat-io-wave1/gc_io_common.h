#ifndef GC_IO_COMMON_H
#define GC_IO_COMMON_H

typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

#define AT_FDCWD (-100)
#define O_RDONLY 0
#define O_WRONLY 1
#define O_CREAT 0x40
#define O_EXCL 0x80
#define O_NOFOLLOW 0x20000
#define O_DIRECTORY 0x10000
#define O_CLOEXEC 0x80000

/* Linked from selfhost-pure-gs/runtime/gs_rt_*.s */
extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_openat_safe_create(i64 dirfd, const char *path, i64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 len);
extern i64 gs_sys_write(i64 fd, const void *buf, u64 len);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_fsync(i64 fd);
extern i64 gs_sys_unlink(const char *path);
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, char *dst);

static inline void gc_exit(i64 code) {
    __asm__ volatile("syscall" : : "a"(60), "D"(code) : "rcx", "r11", "memory");
    __builtin_unreachable();
}

static inline u64 gc_strlen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static inline int gc_streq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static inline void gc_puts(i64 fd, const char *s) {
    (void)gs_sys_write_all(fd, s, gc_strlen(s));
}

static inline void gc_put_u64(i64 fd, u64 v) {
    char buf[32];
    int i = 0;
    if (v == 0) {
        buf[i++] = '0';
    } else {
        while (v > 0) {
            buf[i++] = (char)('0' + (v % 10));
            v /= 10;
        }
    }
    char out[32];
    for (int j = 0; j < i; j++) out[j] = buf[i - 1 - j];
    (void)gs_sys_write_all(fd, out, (u64)i);
}

static inline int gc_parse_u64(const char *s, u64 *out) {
    if (!s || !*s) return 0;
    u64 v = 0;
    for (const char *p = s; *p; p++) {
        if (*p < '0' || *p > '9') return 0;
        u64 d = (u64)(*p - '0');
        if (v > (0xffffffffffffffffULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    *out = v;
    return 1;
}

static inline int gc_is_hex64_lower(const char *s) {
    if (!s) return 0;
    for (int i = 0; i < 64; i++) {
        char c = s[i];
        int ok = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
        if (!ok) return 0;
    }
    return s[64] == '\0';
}

/* Minimal _start trampoline for freestanding C with SysV argc/argv */
#define GC_DEFINE_START(main_fn) \
    void _start_c(u64 *sp) { \
        int argc = (int)sp[0]; \
        char **argv = (char **)(sp + 1); \
        gc_exit((i64)main_fn(argc, argv)); \
    } \
    __asm__( \
        ".text\n" \
        ".global _start\n" \
        "_start:\n" \
        "    mov %rsp, %rdi\n" \
        "    and $-16, %rsp\n" \
        "    call _start_c\n" \
    );

#endif
