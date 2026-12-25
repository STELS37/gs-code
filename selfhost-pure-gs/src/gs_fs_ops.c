/* Zero-libc static x86-64 ELF64 filesystem coreutils helper (gs_fs_ops.elf)
 * Subcommands:
 *   cp [-f] <src> <dst>
 *   mv [-f] <src> <dst>
 *   rm [-r|-rf|-f] <path...>
 *   chmod <octal_mode> <path...>
 *   mkdir [-p] <dir...>
 * Syscalls only: read(0), write(1), close(3), fstat(5), exit(60), rename(82),
 *                getdents64(217), openat(257), mkdirat(258), unlinkat(263), fchmodat(268).
 */
typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
typedef unsigned long long u64;
typedef long long i64;

#define AT_FDCWD     (-100)
#define AT_REMOVEDIR 0x200
#define O_RDONLY     0
#define O_WRONLY     1
#define O_CREAT      64
#define O_TRUNC      512
#define O_DIRECTORY  0200000
#define O_NOFOLLOW   0400000
#define ENOENT       (-2)
#define EISDIR       (-21)
#define ENOTDIR      (-20)
#define EEXIST       (-17)
#define EXDEV        (-18)
#define DT_DIR       4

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
static inline i64 sys_close(int fd) { return sc3(3, fd, 0, 0); }
static inline i64 sys_rename(const char *oldp, const char *newp) { return sc3(82, (i64)oldp, (i64)newp, 0); }
static inline i64 sys_openat(int dfd, const char *p, int fl, int mode) { return sc4(257, dfd, (i64)p, fl, mode); }
static inline i64 sys_mkdirat(int dfd, const char *p, int mode) { return sc3(258, dfd, (i64)p, mode); }
static inline i64 sys_unlinkat(int dfd, const char *p, int fl) { return sc3(263, dfd, (i64)p, fl); }
static inline i64 sys_fchmodat(int dfd, const char *p, int mode, int fl) { return sc4(268, dfd, (i64)p, mode, fl); }
static inline i64 sys_getdents64(int fd, void *buf, u64 len) { return sc3(217, fd, (i64)buf, (i64)len); }

struct linux_dirent64 {
    u64 d_ino;
    i64 d_off;
    u16 d_reclen;
    u8  d_type;
    char d_name[];
};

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
static int parse_octal(const char *s, int *out) {
    int v = 0, any = 0;
    while (*s) {
        if (*s < '0' || *s > '7') return -1;
        v = (v << 3) | (*s - '0');
        any = 1;
        s++;
    }
    if (!any) return -1;
    *out = v;
    return 0;
}

static u8 cp_buf[65536];
static char path_buf[4096];

static int do_cp(const char *src, const char *dst, int force) {
    i64 in_fd = sys_openat(AT_FDCWD, src, O_RDONLY | O_NOFOLLOW, 0);
    if (in_fd < 0) return 1;
    struct kstat_x86_64 st;
    int mode = 0644;
    if (sys_fstat((int)in_fd, &st) == 0) mode = (int)(st.st_mode & 0777);
    i64 out_fd = sys_openat(AT_FDCWD, dst, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW, mode);
    if (out_fd < 0 && force) {
        sys_unlinkat(AT_FDCWD, dst, 0);
        out_fd = sys_openat(AT_FDCWD, dst, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW, mode);
    }
    if (out_fd < 0) { sys_close((int)in_fd); return 1; }
    int rc = 0;
    for (;;) {
        i64 n = sys_read((int)in_fd, cp_buf, sizeof(cp_buf));
        if (n < 0) { rc = 1; break; }
        if (n == 0) break;
        i64 off = 0;
        while (off < n) {
            i64 w = sys_write((int)out_fd, cp_buf + off, (u64)(n - off));
            if (w <= 0) { rc = 1; goto done; }
            off += w;
        }
    }
done:
    sys_close((int)in_fd);
    sys_close((int)out_fd);
    return rc;
}

static int do_mv(const char *src, const char *dst, int force) {
    i64 r = sys_rename(src, dst);
    if (r == 0) return 0;
    if (r == EXDEV) {
        if (do_cp(src, dst, force) != 0) return 1;
        return sys_unlinkat(AT_FDCWD, src, 0) == 0 ? 0 : 1;
    }
    return 1;
}

static int do_mkdir(const char *dir, int parents) {
    if (!parents) {
        i64 r = sys_mkdirat(AT_FDCWD, dir, 0755);
        return r == 0 ? 0 : 1;
    }
    u64 i = 0;
    while (dir[i] && i < sizeof(path_buf) - 1) {
        path_buf[i] = dir[i];
        if (dir[i] == '/' && i > 0) {
            path_buf[i] = 0;
            i64 r = sys_mkdirat(AT_FDCWD, path_buf, 0755);
            if (r < 0 && r != EEXIST) return 1;
            path_buf[i] = '/';
        }
        i++;
    }
    path_buf[i] = 0;
    if (i == 0) return 1;
    i64 r = sys_mkdirat(AT_FDCWD, path_buf, 0755);
    return (r == 0 || r == EEXIST) ? 0 : 1;
}

static int do_rm_at(int dfd, const char *name, int force, int depth) {
    if (depth > 64) return 1;
    i64 r = sys_unlinkat(dfd, name, 0);
    if (r == 0) return 0;
    if (r == ENOENT) return force ? 0 : 1;
    if (r != EISDIR && r != -1 /* EPERM on Linux dir unlink */) return 1;

    i64 sub = sys_openat(dfd, name, O_RDONLY | O_DIRECTORY | O_NOFOLLOW, 0);
    if (sub < 0) {
        if (sub == ENOENT && force) return 0;
        return 1;
    }

    int rc = 0;
    u8 dents[4096];
    for (;;) {
        i64 n = sys_getdents64((int)sub, dents, sizeof(dents));
        if (n < 0) { rc = 1; break; }
        if (n == 0) break;
        i64 pos = 0;
        while (pos < n) {
            struct linux_dirent64 *d = (struct linux_dirent64 *)(dents + pos);
            pos += d->d_reclen;
            if (d->d_name[0] == '.' && (d->d_name[1] == 0 || (d->d_name[1] == '.' && d->d_name[2] == 0)))
                continue;
            if (d->d_type == DT_DIR) {
                if (do_rm_at((int)sub, d->d_name, force, depth + 1) != 0) rc = 1;
            } else if (d->d_type == 0) {
                if (do_rm_at((int)sub, d->d_name, force, depth + 1) != 0) rc = 1;
            } else {
                i64 ur = sys_unlinkat((int)sub, d->d_name, 0);
                if (ur < 0 && !(force && ur == ENOENT)) rc = 1;
            }
        }
    }
    sys_close((int)sub);
    i64 rr = sys_unlinkat(dfd, name, AT_REMOVEDIR);
    if (rr < 0 && !(force && rr == ENOENT)) rc = 1;
    return rc;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    const char *cmd = argv[1];
    int i = 2;

    if (str_eq(cmd, "cp")) {
        int force = 0;
        while (i < argc && str_eq(argv[i], "-f")) { force = 1; i++; }
        if (argc - i != 2) return 2;
        return do_cp(argv[i], argv[i + 1], force);
    }
    if (str_eq(cmd, "mv")) {
        int force = 0;
        while (i < argc && str_eq(argv[i], "-f")) { force = 1; i++; }
        if (argc - i != 2) return 2;
        return do_mv(argv[i], argv[i + 1], force);
    }
    if (str_eq(cmd, "rm")) {
        int force = 0, recursive = 0;
        while (i < argc && argv[i][0] == '-' && argv[i][1] != 0) {
            if (str_eq(argv[i], "--")) { i++; break; }
            for (const char *p = argv[i] + 1; *p; p++) {
                if (*p == 'f') force = 1;
                else if (*p == 'r' || *p == 'R') recursive = 1;
                else return 2;
            }
            i++;
        }
        if (i >= argc) return force ? 0 : 2;
        int rc = 0;
        for (; i < argc; i++) {
            if (recursive) {
                if (do_rm_at(AT_FDCWD, argv[i], force, 0) != 0) rc = 1;
            } else {
                i64 r = sys_unlinkat(AT_FDCWD, argv[i], 0);
                if (r < 0 && !(force && r == ENOENT)) rc = 1;
            }
        }
        return rc;
    }
    if (str_eq(cmd, "chmod")) {
        if (argc - i < 2) return 2;
        int mode = 0;
        if (parse_octal(argv[i], &mode) != 0) return 2;
        i++;
        int rc = 0;
        for (; i < argc; i++) {
            if (sys_fchmodat(AT_FDCWD, argv[i], mode, 0) != 0) rc = 1;
        }
        return rc;
    }
    if (str_eq(cmd, "mkdir")) {
        int parents = 0;
        while (i < argc && str_eq(argv[i], "-p")) { parents = 1; i++; }
        if (i >= argc) return 2;
        int rc = 0;
        for (; i < argc; i++) {
            if (do_mkdir(argv[i], parents) != 0) rc = 1;
        }
        return rc;
    }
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
