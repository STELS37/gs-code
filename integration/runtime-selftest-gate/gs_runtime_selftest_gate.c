/*
 * gs_runtime_selftest_gate.c — Zero-libc ELF64 auto-discovering runner for
 * all selfhost-pure-gs/runtime/test_gs_rt_*.elf selftest binaries.
 *
 * Security & Determinism:
 *   - Opens directory with O_RDONLY | O_DIRECTORY | O_NOFOLLOW (0400000).
 *   - Verifies each candidate binary with O_RDONLY | O_NOFOLLOW (0400000).
 *   - Runs each ELF with chdir(runtime_dir) and empty envp (env -i PATH="").
 *   - Fails closed on missing directory, zero ELFs, symlink, or non-zero exit.
 *
 * Build:
 *   gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie \
 *       -mno-red-zone -Os -Wall -Wextra -Werror gs_runtime_selftest_gate.c -o g.o
 *   ld -static --no-dynamic-linker -s -nostdlib -e _start g.o -o gs_runtime_selftest_gate.elf
 */

typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

#define SYS_read          0
#define SYS_write         1
#define SYS_open          2
#define SYS_close         3
#define SYS_pipe          22
#define SYS_dup2          33
#define SYS_fork          57
#define SYS_execve        59
#define SYS_exit          60
#define SYS_wait4         61
#define SYS_chdir         80
#define SYS_getdents64    217
#define SYS_clock_gettime 228
#define SYS_openat        257

#define O_RDONLY     0
#define O_WRONLY     1
#define O_DIRECTORY  0200000
#define O_NOFOLLOW   0400000
#define O_CLOEXEC    02000000
#define CLOCK_MONOTONIC 1

#define MAX_ELFS 64
#define MAX_NAME 64

struct linux_dirent64 {
    u64 d_ino;
    i64 d_off;
    u16 d_reclen;
    u8  d_type;
    char d_name[];
};

struct timespec {
    i64 tv_sec;
    i64 tv_nsec;
};

static inline i64 sc1(i64 n, i64 a) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a) : "rcx", "r11", "memory");
    return r;
}

static inline i64 sc2(i64 n, i64 a, i64 b) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b) : "rcx", "r11", "memory");
    return r;
}

static inline i64 sc3(i64 n, i64 a, i64 b, i64 c) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b), "d"(c) : "rcx", "r11", "memory");
    return r;
}

static inline i64 sc4(i64 n, i64 a, i64 b, i64 c, i64 d) {
    i64 r;
    register i64 r10 __asm__("r10") = d;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b), "d"(c), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static u64 slen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static void wfd(int fd, const char *s) {
    u64 n = slen(s);
    u64 off = 0;
    while (off < n) {
        i64 w = sc3(SYS_write, fd, (i64)(s + off), (i64)(n - off));
        if (w <= 0) break;
        off += (u64)w;
    }
}

static void wu64(int fd, u64 v) {
    char buf[24];
    int i = 0;
    if (v == 0) {
        wfd(fd, "0");
        return;
    }
    while (v > 0 && i < 23) {
        buf[i++] = (char)('0' + (v % 10));
        v /= 10;
    }
    while (i > 0) {
        char c = buf[--i];
        (void)sc3(SYS_write, fd, (i64)&c, 1);
    }
}

static int scmp(const char *a, const char *b) {
    while (*a && *a == *b) { a++; b++; }
    return (int)(u8)*a - (int)(u8)*b;
}

static int starts_with(const char *s, const char *p) {
    while (*p) {
        if (*s != *p) return 0;
        s++; p++;
    }
    return 1;
}

static int ends_with(const char *s, const char *suf) {
    u64 ls = slen(s), lsf = slen(suf);
    if (ls < lsf) return 0;
    return scmp(s + (ls - lsf), suf) == 0;
}

static void scopy(char *dst, const char *src, u64 cap) {
    u64 i = 0;
    while (src[i] && i + 1 < cap) { dst[i] = src[i]; i++; }
    dst[i] = 0;
}

static int join_path(char *out, u64 cap, const char *a, const char *b) {
    u64 la = slen(a), lb = slen(b);
    u64 need_sep = (la > 0 && a[la - 1] != '/') ? 1 : 0;
    if (la + need_sep + lb + 1 > cap) return -1;
    u64 p = 0;
    for (u64 i = 0; i < la; i++) out[p++] = a[i];
    if (need_sep) out[p++] = '/';
    for (u64 i = 0; i < lb; i++) out[p++] = b[i];
    out[p] = 0;
    return 0;
}

static u64 now_ms(void) {
    struct timespec ts;
    ts.tv_sec = 0;
    ts.tv_nsec = 0;
    if (sc2(SYS_clock_gettime, CLOCK_MONOTONIC, (i64)&ts) != 0) return 0;
    return (u64)ts.tv_sec * 1000ULL + (u64)(ts.tv_nsec / 1000000L);
}

static int scalar_vec_for(const char *name, u64 out[8]) {
    static const struct { const char *name; u64 v[8]; } V[] = {
        { "test_gs_rt_p4.elf",  { 13, 5, 3, 5, 1234, 0, 1, 1 } },
        { "test_gs_rt_p6.elf",  { 1, 4, 28, 32, 1, 3, 12345, 0 } },
        { "test_gs_rt_p7.elf",  { 1, 1, 11, 256, 0, 19, 1, 0 } },
        { "test_gs_rt_p8.elf",  { 1, 26, 256, 1, 1, 1, 0, 4 } },
        { "test_gs_rt_p9.elf",  { 6, 512, 3, 11, 8, 0, (u64)-1, 512 } },
        { "test_gs_rt_p10.elf", { 2000, 2, 29, 12, 34, 56, 32, 0 } },
        { "test_gs_rt_p11.elf", { 8, 11, 0, 0, 0, 128, 0, 0 } },
        { "test_gs_rt_p12.elf", { 1, 1, 18, 64, 384, 1, 3, 3 } },
        { "test_gs_rt_p13.elf", { 13, 1, 2, 17, 0, 0, 0, 0 } },
        { "test_gs_rt_p14.elf", { 1, 4, 4, 64, 64, 8, 0, 6 } },
        { "test_gs_rt_p15.elf", { 8, 36, 1, 36, 10, 66, 1, 2 } },
        { "test_gs_rt_p16.elf", { 2024, 2, 29, 23, 59, 59, 20, 1 } },
        { "test_gs_rt_p17.elf", { 128512, 4, 0, 0, 1, 2, 3, 2 } },
        { "test_gs_rt_p18.elf", { 1, 0, 1, 5, 0, 2, 0, 64 } },
        { "test_gs_rt_p19.elf", { 17, 40, 8, 1, 1, 0, 5, 64 } },
    };
    for (u64 i = 0; i < sizeof(V) / sizeof(V[0]); i++) {
        if (scmp(name, V[i].name) == 0) {
            for (int k = 0; k < 8; k++) out[k] = V[i].v[k];
            return 1;
        }
    }
    return 0;
}

static int run_one(const char *dir_path, const char *name) {
    char bin[512];
    char dot_bin[MAX_NAME + 4];
    dot_bin[0] = '.';
    dot_bin[1] = '/';
    scopy(dot_bin + 2, name, MAX_NAME + 2);
    if (join_path(bin, sizeof(bin), dir_path, name) != 0) return -1;

    u64 vec[8];
    int is_scalar = scalar_vec_for(name, vec);
    int in_pfd[2] = { -1, -1 };
    int out_pfd[2] = { -1, -1 };
    if (is_scalar) {
        if (sc1(SYS_pipe, (i64)in_pfd) != 0) return -1;
        if (sc1(SYS_pipe, (i64)out_pfd) != 0) {
            (void)sc1(SYS_close, in_pfd[0]);
            (void)sc1(SYS_close, in_pfd[1]);
            return -1;
        }
        (void)sc3(SYS_write, in_pfd[1], (i64)vec, 64);
        (void)sc1(SYS_close, in_pfd[1]);
    }

    i64 pid = sc1(SYS_fork, 0);
    if (pid < 0) {
        if (is_scalar) {
            (void)sc1(SYS_close, in_pfd[0]);
            (void)sc1(SYS_close, out_pfd[0]);
            (void)sc1(SYS_close, out_pfd[1]);
        }
        return -1;
    }
    if (pid == 0) {
        if (sc1(SYS_chdir, (i64)dir_path) != 0) sc1(SYS_exit, 125);
        if (is_scalar) {
            (void)sc2(SYS_dup2, in_pfd[0], 0);
            (void)sc2(SYS_dup2, out_pfd[1], 1);
            if (in_pfd[0] > 1) (void)sc1(SYS_close, in_pfd[0]);
            if (out_pfd[0] > 1) (void)sc1(SYS_close, out_pfd[0]);
            if (out_pfd[1] > 1) (void)sc1(SYS_close, out_pfd[1]);
        }
        i64 dn = sc3(SYS_open, (i64)"/dev/null", O_WRONLY | O_CLOEXEC, 0);
        if (dn >= 0) {
            if (!is_scalar) (void)sc2(SYS_dup2, dn, 1);
            (void)sc2(SYS_dup2, dn, 2);
            if (dn > 2) (void)sc1(SYS_close, dn);
        }
        char *argv[2] = { dot_bin, (char *)0 };
        char *envp[1] = { (char *)0 };
        (void)sc3(SYS_execve, (i64)dot_bin, (i64)argv, (i64)envp);
        sc1(SYS_exit, 127);
    }

    i64 sres = 0, got = 0;
    if (is_scalar) {
        (void)sc1(SYS_close, in_pfd[0]);
        (void)sc1(SYS_close, out_pfd[1]);
        got = sc3(SYS_read, out_pfd[0], (i64)&sres, 8);
        (void)sc1(SYS_close, out_pfd[0]);
    }

    int status = 0;
    i64 w = sc4(SYS_wait4, pid, (i64)&status, 0, 0);
    if (w < 0) return -1;
    if ((status & 0x7f) != 0) return -1;
    int rc = (status >> 8) & 0xff;
    if (rc != 0) return rc;
    if (is_scalar && (got != 8 || sres != 0)) return 1;
    return 0;
}

static int gs_main(int argc, char **argv) {
    const char *root = ".";
    if (argc >= 2 && argv[1] && argv[1][0] != '\0') {
        root = argv[1];
    }

    char rt_dir[512];
    if (join_path(rt_dir, sizeof(rt_dir), root, "selfhost-pure-gs/runtime") != 0) {
        wfd(2, "GS_RUNTIME_SELFTEST_GATE=FAIL reason=path_too_long\n");
        return 2;
    }

    i64 dfd = sc3(SYS_open, (i64)rt_dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (dfd < 0) {
        wfd(2, "GS_RUNTIME_SELFTEST_GATE=FAIL reason=open_dir_failed\n");
        return 2;
    }

    char names[MAX_ELFS][MAX_NAME];
    u64 count = 0;
    char dbuf[8192];

    for (;;) {
        i64 nread = sc3(SYS_getdents64, dfd, (i64)dbuf, (i64)sizeof(dbuf));
        if (nread < 0) {
            (void)sc1(SYS_close, dfd);
            wfd(2, "GS_RUNTIME_SELFTEST_GATE=FAIL reason=getdents_failed\n");
            return 2;
        }
        if (nread == 0) break;
        i64 pos = 0;
        while (pos < nread) {
            struct linux_dirent64 *d = (struct linux_dirent64 *)(dbuf + pos);
            if (starts_with(d->d_name, "test_gs_rt_") && ends_with(d->d_name, ".elf")) {
                if (slen(d->d_name) >= MAX_NAME || count >= MAX_ELFS) {
                    (void)sc1(SYS_close, dfd);
                    wfd(2, "GS_RUNTIME_SELFTEST_GATE=FAIL reason=table_overflow\n");
                    return 2;
                }
                i64 tfd = sc4(SYS_openat, dfd, (i64)d->d_name, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
                if (tfd < 0) {
                    (void)sc1(SYS_close, dfd);
                    wfd(2, "GS_RUNTIME_SELFTEST_GATE=FAIL reason=nofollow_or_open_failed\n");
                    return 2;
                }
                (void)sc1(SYS_close, tfd);
                scopy(names[count++], d->d_name, MAX_NAME);
            }
            pos += d->d_reclen;
        }
    }
    (void)sc1(SYS_close, dfd);

    if (count == 0) {
        wfd(2, "GS_RUNTIME_SELFTEST_GATE=FAIL reason=no_elfs_found\n");
        return 1;
    }

    for (u64 i = 1; i < count; i++) {
        char key[MAX_NAME];
        scopy(key, names[i], MAX_NAME);
        i64 j = (i64)i - 1;
        while (j >= 0 && scmp(names[j], key) > 0) {
            scopy(names[j + 1], names[j], MAX_NAME);
            j--;
        }
        scopy(names[j + 1], key, MAX_NAME);
    }

    u64 t0 = now_ms();
    u64 pass = 0, fail = 0;
    for (u64 i = 0; i < count; i++) {
        int rc = run_one(rt_dir, names[i]);
        if (rc == 0) {
            pass++;
        } else {
            fail++;
            wfd(2, "FAIL ");
            wfd(2, names[i]);
            wfd(2, "\n");
        }
    }
    u64 elapsed = now_ms() - t0;

    wfd(1, fail == 0 ? "GS_RUNTIME_SELFTEST_GATE=PASS elfs=" : "GS_RUNTIME_SELFTEST_GATE=FAIL elfs=");
    wu64(1, pass);
    wfd(1, "/");
    wu64(1, count);
    wfd(1, " fail=");
    wu64(1, fail);
    wfd(1, " elapsed_ms=");
    wu64(1, elapsed);
    wfd(1, " zero_libc=1 o_nofollow=0400000 env=empty\n");

    return fail == 0 ? 0 : 1;
}

__asm__(
    ".global _start\n"
    ".type _start, @function\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main_entry\n"
    "  mov %rax, %rdi\n"
    "  mov $60, %eax\n"
    "  syscall\n"
);

__attribute__((used)) int gs_main_entry(int argc, char **argv) {
    return gs_main(argc, argv);
}
