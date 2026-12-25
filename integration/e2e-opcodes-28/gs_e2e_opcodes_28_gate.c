#include <stdint.h>
#include <stddef.h>

#define SYS_read    0
#define SYS_write   1
#define SYS_close   3
#define SYS_fstat   5
#define SYS_pipe    22
#define SYS_dup2    33
#define SYS_fork    57
#define SYS_execve  59
#define SYS_exit    60
#define SYS_wait4   61
#define SYS_openat  257

#define AT_FDCWD    (-100)
#define O_RDONLY    0
#define O_NOFOLLOW  0400000
#define S_IFMT      0170000
#define S_IFREG     0100000

struct linux_stat {
    uint64_t st_dev;
    uint64_t st_ino;
    uint64_t st_nlink;
    uint32_t st_mode;
    uint32_t st_uid;
    uint32_t st_gid;
    uint32_t __pad0;
    uint64_t st_rdev;
    int64_t  st_size;
    int64_t  st_blksize;
    int64_t  st_blocks;
    int64_t  st_atime;
    int64_t  st_atime_nsec;
    int64_t  st_mtime;
    int64_t  st_mtime_nsec;
    int64_t  st_ctime;
    int64_t  st_ctime_nsec;
    int64_t  __unused[3];
};

static inline long sc1(long n, long a1) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}
static inline long sc2(long n, long a1, long a2) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
    return r;
}
static inline long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static inline long sc4(long n, long a1, long a2, long a3, long a4) {
    long r;
    register long r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static size_t s_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static void put_s(const char *s) { (void)sc3(SYS_write, 1, (long)s, (long)s_len(s)); }
static void put_i64(int64_t v) {
    char b[24], o[24];
    int neg = 0, i = 0;
    uint64_t u;
    if (v < 0) { neg = 1; u = (uint64_t)(-v); } else { u = (uint64_t)v; }
    if (u == 0) b[i++] = '0';
    else while (u > 0) { b[i++] = (char)('0' + (u % 10)); u /= 10; }
    int p = 0;
    if (neg) o[p++] = '-';
    for (int j = 0; j < i; j++) o[p++] = b[i - 1 - j];
    (void)sc3(SYS_write, 1, (long)o, p);
}

static int run_elf(const char *path, int64_t y, int32_t x0, int32_t x1, int32_t x2, int64_t *out_val) {
    int in_p[2], out_p[2];
    if (sc1(SYS_pipe, (long)in_p) < 0) return -10;
    if (sc1(SYS_pipe, (long)out_p) < 0) { sc1(SYS_close, in_p[0]); sc1(SYS_close, in_p[1]); return -11; }

    long pid = sc1(SYS_fork, 0);
    if (pid < 0) {
        sc1(SYS_close, in_p[0]); sc1(SYS_close, in_p[1]);
        sc1(SYS_close, out_p[0]); sc1(SYS_close, out_p[1]);
        return -12;
    }
    if (pid == 0) {
        sc1(SYS_close, in_p[1]);
        sc1(SYS_close, out_p[0]);
        sc2(SYS_dup2, in_p[0], 0);
        sc2(SYS_dup2, out_p[1], 1);
        sc1(SYS_close, in_p[0]);
        sc1(SYS_close, out_p[1]);
        char *argv[2] = { (char *)path, (char *)0 };
        char *envp[1] = { (char *)0 };
        sc3(SYS_execve, (long)path, (long)argv, (long)envp);
        sc1(SYS_exit, 127);
    }
    sc1(SYS_close, in_p[0]);
    sc1(SYS_close, out_p[1]);

    struct __attribute__((packed)) {
        int64_t len;
        int64_t y;
        int32_t a, b, c;
    } pkt;
    pkt.len = 3; pkt.y = y; pkt.a = x0; pkt.b = x1; pkt.c = x2;
    (void)sc3(SYS_write, in_p[1], (long)&pkt, (long)sizeof(pkt));
    sc1(SYS_close, in_p[1]);

    uint8_t buf[16];
    long got = 0;
    while (got < (long)sizeof(buf)) {
        long r = sc3(SYS_read, out_p[0], (long)(buf + got), (long)(sizeof(buf) - (size_t)got));
        if (r <= 0) break;
        got += r;
    }
    sc1(SYS_close, out_p[0]);

    int status = 0;
    (void)sc4(SYS_wait4, pid, (long)&status, 0, 0);
    int rc = (status >> 8) & 0xff;
    if (rc != 0 || got < 8) return rc ? rc : -20;

    int64_t v = 0;
    for (int i = 0; i < 8; i++) v |= ((int64_t)buf[i]) << (i * 8);
    *out_val = v;
    return 0;
}

int main(int argc, char **argv) {
    const char *path = (argc >= 2 && argv[1] && argv[1][0]) ? argv[1] : "./e2e_opcodes_28.elf";

    /* Security gate: open with O_NOFOLLOW and verify regular file */
    long fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) {
        put_s("E2E_OPCODES_28_GATE=FAIL reason=open_nofollow\n");
        return 2;
    }
    struct linux_stat st;
    if (sc2(SYS_fstat, fd, (long)&st) < 0 || (st.st_mode & S_IFMT) != S_IFREG || st.st_size <= 0) {
        sc1(SYS_close, fd);
        put_s("E2E_OPCODES_28_GATE=FAIL reason=not_regular_file\n");
        return 3;
    }
    sc1(SYS_close, fd);

    /* Case 1: positive vector y=5, xs=[10,20,30] -> expect 28/28 */
    int64_t v1 = -1;
    int r1 = run_elf(path, 5, 10, 20, 30, &v1);
    if (r1 != 0 || v1 != 28) {
        put_s("E2E_OPCODES_28_GATE=FAIL case=pos rc="); put_i64(r1);
        put_s(" val="); put_i64(v1); put_s(" expect=28\n");
        return 1;
    }

    /* Case 2: negative vector y=9, xs=[10,20,30] -> must differ (< 28) */
    int64_t v2 = -1;
    int r2 = run_elf(path, 9, 10, 20, 30, &v2);
    if (r2 != 0 || v2 >= 28 || v2 <= 0) {
        put_s("E2E_OPCODES_28_GATE=FAIL case=neg rc="); put_i64(r2);
        put_s(" val="); put_i64(v2); put_s("\n");
        return 1;
    }

    put_s("E2E_OPCODES_28_GATE=PASS pos=28/28 neg="); put_i64(v2);
    put_s("/28 env=empty nofollow=1\n");
    return 0;
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call main\n"
    "  mov %rax, %rdi\n"
    "  mov $60, %rax\n"
    "  syscall\n"
);
