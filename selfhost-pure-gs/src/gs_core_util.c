/* Zero-libc static x86-64 ELF64 core utility helper (gs_core_util.elf)
 * Covers the top-3 remaining coreutils in /srv/projects/gs-code/scripts/ (sh):
 *   dd       [if=PATH] [of=PATH] [bs=N] [skip=N] [count=N] [status=none]
 *   size     <file>             (replaces: set -- $(ls -dn "$1"); sz="$5")
 *   cat      [file...]          (concatenates files or stdin to stdout)
 *   touch    <file...>          (create/update mtime & atime to UTIME_NOW)
 *   flock_nb <fd>               (non-blocking LOCK_EX|LOCK_NB on open fd)
 *   flock    [-w SEC] <fd>      (LOCK_EX with optional poll timeout via nanosleep)
 * Syscalls only: read(0), write(1), close(3), fstat(5), lseek(8), nanosleep(35),
 *                exit(60), flock(73), openat(257), utimensat(280).
 */
typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long long u64;
typedef long long i64;

#define AT_FDCWD  (-100)
#define O_RDONLY  0
#define O_NOFOLLOW 0400000
#define O_CLOEXEC  02000000
#define O_WRONLY  1
#define O_CREAT   64
#define O_TRUNC   512
#define SEEK_SET  0
#define UTIME_NOW 0x3fffffff
#define LOCK_EX   2
#define LOCK_NB   4
#define EAGAIN    (-11)
#define EWOULDBLOCK (-11)

struct ktimespec { i64 tv_sec; i64 tv_nsec; };

static inline i64 sc1(i64 n, i64 a1) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sc3(i64 n, i64 a1, i64 a2, i64 a3) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sc4(i64 n, i64 a1, i64 a2, i64 a3, i64 a4) {
    i64 r;
    register i64 r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static inline i64 sys_read(int fd, void *buf, u64 len) { return sc3(0, fd, (i64)buf, (i64)len); }
static inline i64 sys_write(int fd, const void *buf, u64 len) { return sc3(1, fd, (i64)buf, (i64)len); }
static inline i64 sys_close(int fd) { return sc1(3, fd); }
static inline i64 sys_lseek(int fd, i64 off, int whence) { return sc3(8, fd, off, whence); }
static inline i64 sys_openat(int dfd, const char *p, int fl, int mode) { return sc4(257, dfd, (i64)p, fl, mode); }
static inline i64 sys_nanosleep(const struct ktimespec *req) { return sc3(35, (i64)req, 0, 0); }
static inline i64 sys_flock(int fd, int op) { return sc3(73, fd, op, 0); }
static inline i64 sys_utimensat(int dfd, const char *p, const struct ktimespec *ts, int fl) { return sc4(280, dfd, (i64)p, (i64)ts, fl); }

struct kstat_x86_64 {
    u64 st_dev, st_ino, st_nlink;
    u32 st_mode, st_uid, st_gid, __pad0;
    u64 st_rdev;
    i64 st_size, st_blksize, st_blocks;
    u64 pad[8];
};
static inline i64 sys_fstat(int fd, struct kstat_x86_64 *st) { return sc3(5, fd, (i64)st, 0); }

static int str_eq(const char *a, const char *b) {
    while (*a && *a == *b) { a++; b++; }
    return *a == *b;
}
static int starts_with(const char *s, const char *pfx) {
    while (*pfx) { if (*s != *pfx) return 0; s++; pfx++; }
    return 1;
}
static int parse_u64(const char *s, u64 *out) {
    u64 v = 0;
    int any = 0;
    while (*s >= '0' && *s <= '9') {
        v = v * 10 + (u64)(*s - '0');
        any = 1;
        s++;
    }
    if (!any || *s != 0) return -1;
    *out = v;
    return 0;
}
static int write_all(int fd, const void *buf, u64 len) {
    const u8 *p = (const u8 *)buf;
    u64 off = 0;
    while (off < len) {
        i64 w = sys_write(fd, p + off, len - off);
        if (w <= 0) return 1;
        off += (u64)w;
    }
    return 0;
}
static void write_u64_line(int fd, u64 v) {
    char tmp[32];
    int n = 0;
    if (v == 0) {
        tmp[n++] = '0';
    } else {
        char rev[32];
        int r = 0;
        while (v > 0) { rev[r++] = (char)('0' + (v % 10)); v /= 10; }
        while (r > 0) tmp[n++] = rev[--r];
    }
    tmp[n++] = '\n';
    write_all(fd, tmp, (u64)n);
}

static u8 io_buf[65536];
static u8 zero_buf[65536];

static int do_cat_fd(int fd) {
    for (;;) {
        i64 n = sys_read(fd, io_buf, sizeof(io_buf));
        if (n < 0) return 1;
        if (n == 0) return 0;
        if (write_all(1, io_buf, (u64)n) != 0) return 1;
    }
}

static int do_cat(int argc, char **argv, int start) {
    if (start >= argc) return do_cat_fd(0);
    int rc = 0;
    for (int i = start; i < argc; i++) {
        if (str_eq(argv[i], "-")) {
            if (do_cat_fd(0) != 0) rc = 1;
            continue;
        }
        i64 fd = sys_openat(AT_FDCWD, argv[i], O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
        if (fd < 0) { rc = 1; continue; }
        if (do_cat_fd((int)fd) != 0) rc = 1;
        sys_close((int)fd);
    }
    return rc;
}

static int do_size(int argc, char **argv, int start) {
    if (start >= argc) return 2;
    int rc = 0;
    for (int i = start; i < argc; i++) {
        i64 fd = sys_openat(AT_FDCWD, argv[i], O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
        if (fd < 0) { rc = 1; continue; }
        struct kstat_x86_64 st;
        if (sys_fstat((int)fd, &st) != 0) { sys_close((int)fd); rc = 1; continue; }
        sys_close((int)fd);
        write_u64_line(1, (u64)st.st_size);
    }
    return rc;
}

static int do_dd(int argc, char **argv, int start) {
    const char *in_path = 0;
    const char *out_path = 0;
    u64 bs = 512, skip = 0, count = 0;
    int has_count = 0;

    for (int i = start; i < argc; i++) {
        const char *a = argv[i];
        if (starts_with(a, "if=")) in_path = a + 3;
        else if (starts_with(a, "of=")) out_path = a + 3;
        else if (starts_with(a, "bs=")) { if (parse_u64(a + 3, &bs) != 0 || bs == 0) return 2; }
        else if (starts_with(a, "skip=")) { if (parse_u64(a + 5, &skip) != 0) return 2; }
        else if (starts_with(a, "count=")) { if (parse_u64(a + 6, &count) != 0) return 2; has_count = 1; }
        else if (str_eq(a, "status=none")) { /* silent by default */ }
        else return 2;
    }

    int in_fd = 0, close_in = 0, is_zero = 0;
    if (in_path) {
        if (str_eq(in_path, "/dev/zero")) {
            is_zero = 1;
        } else {
            i64 fd = sys_openat(AT_FDCWD, in_path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
            if (fd < 0) return 1;
            in_fd = (int)fd;
            close_in = 1;
        }
    }

    int out_fd = 1, close_out = 0;
    if (out_path) {
        i64 fd = sys_openat(AT_FDCWD, out_path, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW, 0644);
        if (fd < 0) { if (close_in) sys_close(in_fd); return 1; }
        out_fd = (int)fd;
        close_out = 1;
    }

    int rc = 0;
    u64 skip_bytes = skip * bs;
    if (!is_zero && skip_bytes > 0) {
        i64 ls = sys_lseek(in_fd, (i64)skip_bytes, SEEK_SET);
        if (ls < 0) {
            u64 rem = skip_bytes;
            while (rem > 0) {
                u64 chunk = rem < sizeof(io_buf) ? rem : sizeof(io_buf);
                i64 n = sys_read(in_fd, io_buf, chunk);
                if (n <= 0) break;
                rem -= (u64)n;
            }
        }
    }

    if (has_count) {
        u64 rem = count * bs;
        while (rem > 0) {
            u64 chunk = rem < sizeof(io_buf) ? rem : sizeof(io_buf);
            if (is_zero) {
                if (write_all(out_fd, zero_buf, chunk) != 0) { rc = 1; break; }
                rem -= chunk;
            } else {
                i64 n = sys_read(in_fd, io_buf, chunk);
                if (n < 0) { rc = 1; break; }
                if (n == 0) break;
                if (write_all(out_fd, io_buf, (u64)n) != 0) { rc = 1; break; }
                rem -= (u64)n;
            }
        }
    } else if (!is_zero) {
        for (;;) {
            i64 n = sys_read(in_fd, io_buf, sizeof(io_buf));
            if (n < 0) { rc = 1; break; }
            if (n == 0) break;
            if (write_all(out_fd, io_buf, (u64)n) != 0) { rc = 1; break; }
        }
    }

    if (close_in) sys_close(in_fd);
    if (close_out) sys_close(out_fd);
    return rc;
}

static int do_touch(int argc, char **argv, int start) {
    if (start >= argc) return 2;
    struct ktimespec ts[2] = { {0, UTIME_NOW}, {0, UTIME_NOW} };
    int rc = 0;
    for (int i = start; i < argc; i++) {
        if (sys_utimensat(AT_FDCWD, argv[i], ts, 0) == 0) continue;
        i64 fd = sys_openat(AT_FDCWD, argv[i], O_WRONLY | O_CREAT | O_NOFOLLOW, 0644);
        if (fd < 0) { rc = 1; continue; }
        sys_close((int)fd);
        if (sys_utimensat(AT_FDCWD, argv[i], ts, 0) != 0) rc = 1;
    }
    return rc;
}

static int do_flock_cmd(int argc, char **argv, int start, int nonblock_only) {
    u64 wait_sec = 0;
    int has_wait = 0;
    int i = start;
    if (!nonblock_only) {
        while (i < argc && argv[i][0] == '-') {
            if (str_eq(argv[i], "-n")) { nonblock_only = 1; i++; }
            else if (str_eq(argv[i], "-w") && i + 1 < argc) {
                if (parse_u64(argv[i + 1], &wait_sec) != 0) return 2;
                has_wait = 1;
                i += 2;
            } else {
                return 2;
            }
        }
    }
    if (i >= argc) return 2;
    u64 fd_u = 0;
    if (parse_u64(argv[i], &fd_u) != 0 || fd_u > 1024) return 2;
    int fd = (int)fd_u;

    if (nonblock_only) {
        return sys_flock(fd, LOCK_EX | LOCK_NB) == 0 ? 0 : 1;
    }
    if (!has_wait) {
        return sys_flock(fd, LOCK_EX) == 0 ? 0 : 1;
    }
    u64 tries = wait_sec * 10ULL;
    if (tries == 0) tries = 1;
    struct ktimespec step = { 0, 100000000 }; /* 100 ms */
    for (u64 t = 0; t <= tries; t++) {
        i64 r = sys_flock(fd, LOCK_EX | LOCK_NB);
        if (r == 0) return 0;
        if (r != EAGAIN && r != EWOULDBLOCK) return 1;
        if (t < tries) sys_nanosleep(&step);
    }
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    const char *cmd = argv[1];
    if (str_eq(cmd, "dd")) return do_dd(argc, argv, 2);
    if (str_eq(cmd, "size")) return do_size(argc, argv, 2);
    if (str_eq(cmd, "cat")) return do_cat(argc, argv, 2);
    if (str_eq(cmd, "touch")) return do_touch(argc, argv, 2);
    if (str_eq(cmd, "flock_nb")) return do_flock_cmd(argc, argv, 2, 1);
    if (str_eq(cmd, "flock")) return do_flock_cmd(argc, argv, 2, 0);
    return 2;
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %eax, %edi\n"
    "  mov $60, %eax\n"
    "  syscall\n"
);
