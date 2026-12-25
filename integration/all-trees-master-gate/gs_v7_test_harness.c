/*
 * gs_v7_test_harness.c — Standalone Zero-Libc Test Harness for gs_all_trees_master_gate_v7.elf
 * Replaces the Python 3 verification block inside integration/all-trees-master-gate/build_and_test.sh.
 * Zero libc, zero Python, zero Node, DET=true, INTERP=0 DYN_SEC=0 NEEDED=0, O_NOFOLLOW=0400000, empty envp.
 */

typedef unsigned char u8;
typedef unsigned long u64;
typedef long          i64;

#define SYS_read    0L
#define SYS_write   1L
#define SYS_open    2L
#define SYS_close   3L
#define SYS_pipe    22L
#define SYS_dup2    33L
#define SYS_fork    57L
#define SYS_execve  59L
#define SYS_wait4   61L
#define SYS_rename  82L
#define SYS_unlink  87L
#define SYS_symlink 88L
#define SYS_exit    231L

#define O_RDONLY    0L
#define O_WRONLY    1L
#define O_CREAT     0100L
#define O_TRUNC     01000L
#define O_NOFOLLOW  0400000L

static inline i64 sc1(i64 nr, i64 a) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(nr), "D"(a) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sc2(i64 nr, i64 a, i64 b) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(nr), "D"(a), "S"(b) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sc3(i64 nr, i64 a, i64 b, i64 c) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(nr), "D"(a), "S"(b), "d"(c) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sc4(i64 nr, i64 a, i64 b, i64 c, i64 d) {
    i64 r;
    register i64 r10 __asm__("r10") = d;
    __asm__ volatile("syscall" : "=a"(r) : "a"(nr), "D"(a), "S"(b), "d"(c), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static u64 c_len(const char *s) { u64 n = 0; while (s[n]) n++; return n; }

static void put_s(i64 fd, const char *s) {
    u64 n = c_len(s), o = 0;
    while (o < n) {
        i64 r = sc3(SYS_write, fd, (i64)(s + o), (i64)(n - o));
        if (r <= 0) break;
        o += (u64)r;
    }
}

static void put_u64(i64 fd, u64 v) {
    char b[32], rev[32];
    int n = 0;
    if (v == 0) b[n++] = '0';
    else while (v > 0 && n < 30) { b[n++] = (char)('0' + (v % 10)); v /= 10; }
    for (int i = 0; i < n; i++) rev[i] = b[n - 1 - i];
    (void)sc3(SYS_write, fd, (i64)rev, n);
}

static int contains(const char *hay, const char *needle) {
    u64 nl = c_len(needle);
    if (nl == 0) return 1;
    for (u64 i = 0; hay[i]; i++) {
        u64 j = 0;
        while (j < nl && hay[i + j] == needle[j]) j++;
        if (j == nl) return 1;
    }
    return 0;
}

static void join_path(char *dst, u64 cap, const char *dir, const char *rel) {
    u64 p = 0;
    for (u64 i = 0; dir[i] && p + 2 < cap; i++) dst[p++] = dir[i];
    if (p > 0 && dst[p - 1] != '/') dst[p++] = '/';
    for (u64 i = 0; rel[i] && p + 1 < cap; i++) dst[p++] = rel[i];
    dst[p] = 0;
}

static u8 g_orig[262144];
static u8 g_tmp[262144];
static char g_out[8192];
static char g_err[8192];

static i64 read_all_nofollow(const char *path, u8 *buf, u64 cap) {
    i64 fd = sc3(SYS_open, (i64)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return -1;
    u64 n = 0;
    for (;;) {
        if (n >= cap) break;
        i64 r = sc3(SYS_read, fd, (i64)(buf + n), (i64)(cap - n));
        if (r <= 0) break;
        n += (u64)r;
    }
    (void)sc1(SYS_close, fd);
    return (i64)n;
}

static int write_all_nofollow(const char *path, const u8 *buf, u64 len) {
    i64 fd = sc3(SYS_open, (i64)path, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW, 0755);
    if (fd < 0) return -1;
    u64 o = 0;
    while (o < len) {
        i64 r = sc3(SYS_write, fd, (i64)(buf + o), (i64)(len - o));
        if (r <= 0) { (void)sc1(SYS_close, fd); return -1; }
        o += (u64)r;
    }
    (void)sc1(SYS_close, fd);
    return 0;
}

static void drain_fd(int fd, char *buf, u64 cap) {
    u64 n = 0;
    for (;;) {
        if (n + 1 >= cap) break;
        i64 r = sc3(SYS_read, fd, (i64)(buf + n), (i64)(cap - 1 - n));
        if (r <= 0) break;
        n += (u64)r;
    }
    buf[n] = 0;
}

static int run_elf(const char *bin, char *const argv[]) {
    int op[2] = {-1, -1}, ep[2] = {-1, -1};
    if (sc1(SYS_pipe, (i64)op) != 0) return -1;
    if (sc1(SYS_pipe, (i64)ep) != 0) { (void)sc1(SYS_close, op[0]); (void)sc1(SYS_close, op[1]); return -1; }
    i64 pid = sc1(SYS_fork, 0);
    if (pid < 0) return -2;
    if (pid == 0) {
        (void)sc1(SYS_close, op[0]);
        (void)sc1(SYS_close, ep[0]);
        (void)sc2(SYS_dup2, op[1], 1);
        (void)sc2(SYS_dup2, ep[1], 2);
        (void)sc1(SYS_close, op[1]);
        (void)sc1(SYS_close, ep[1]);
        char *envp[1] = {0};
        (void)sc3(SYS_execve, (i64)bin, (i64)argv, (i64)envp);
        (void)sc1(SYS_exit, 124);
    }
    (void)sc1(SYS_close, op[1]);
    (void)sc1(SYS_close, ep[1]);
    drain_fd(op[0], g_out, sizeof(g_out));
    drain_fd(ep[0], g_err, sizeof(g_err));
    (void)sc1(SYS_close, op[0]);
    (void)sc1(SYS_close, ep[0]);
    int st = 0;
    if (sc4(SYS_wait4, pid, (i64)&st, 0, 0) < 0) return -3;
    if ((st & 0x7f) != 0) return 128 + (st & 0x7f);
    return (st >> 8) & 0xff;
}

static int g_pass = 0, g_total = 0;

static void check(const char *name, int ok) {
    g_total++;
    if (ok) { g_pass++; put_s(1, "PASS "); put_s(1, name); put_s(1, "\n"); }
    else { put_s(1, "FAIL "); put_s(1, name); put_s(1, "\n"); }
}

int gs_main(int argc, char **argv) {
    if (argc < 3) { put_s(2, "USAGE: <v7.elf> <stage_dir>\n"); return 2; }
    char *elf = argv[1];
    char *stage = argv[2];

    char target[512], bak[512];
    join_path(target, sizeof(target), stage, "integration/gso-cache-zero-libc/gs_gso_cache_gate.elf");
    join_path(bak, sizeof(bak), stage, "integration/gso-cache-zero-libc/gs_gso_cache_gate.elf.orig");

    i64 orig_len = read_all_nofollow(target, g_orig, sizeof(g_orig));
    if (orig_len <= 0) { put_s(2, "ERR_READ_TARGET\n"); return 3; }

    /* 1. All 9/9 pinned gates pass */
    {
        char *av[4] = { elf, "verify-pinned", stage, 0 };
        int rc = run_elf(elf, av);
        check("v7_pinned_9_of_9", rc == 0 && contains(g_out, "ALL_TREES_MASTER_GATE_V7=PASS pinned=9/9"));
    }

    /* 2. Tampered byte rejected fail-closed */
    for (i64 i = 0; i < orig_len; i++) g_tmp[i] = g_orig[i];
    g_tmp[orig_len - 1] ^= 0x01;
    (void)write_all_nofollow(target, g_tmp, (u64)orig_len);
    {
        char *av[4] = { elf, "verify-pinned", stage, 0 };
        int rc = run_elf(elf, av);
        check("neg_tampered_sha256", rc == 20 && contains(g_err, "SHA256_MISMATCH"));
    }
    (void)write_all_nofollow(target, g_orig, (u64)orig_len);

    /* 3. Symlink rejected fail-closed by O_NOFOLLOW */
    (void)sc2(SYS_rename, (i64)target, (i64)bak);
    (void)sc2(SYS_symlink, (i64)bak, (i64)target);
    {
        char *av[4] = { elf, "verify-pinned", stage, 0 };
        int rc = run_elf(elf, av);
        check("neg_symlink_nofollow", rc == 10 && contains(g_err, "OPEN_OR_SYMLINK"));
    }
    (void)sc1(SYS_unlink, (i64)target);

    /* 4. Missing gate rejected fail-closed (bak still moved aside) */
    {
        char *av[4] = { elf, "verify-pinned", stage, 0 };
        int rc = run_elf(elf, av);
        check("neg_missing_gate", rc == 10 && contains(g_err, "OPEN_OR_SYMLINK"));
    }
    (void)sc2(SYS_rename, (i64)bak, (i64)target);

    /* 5. Bad argc / unknown mode */
    {
        char *av1[3] = { elf, "verify-pinned", 0 };
        char *av2[4] = { elf, "bogus", stage, 0 };
        int r1 = run_elf(elf, av1);
        int r2 = run_elf(elf, av2);
        check("neg_bad_argc_and_mode", r1 == 2 && r2 == 2);
    }

    /* 6. Non-ELF64 magic rejected fail-closed */
    for (int i = 0; i < 160; i++) g_tmp[i] = 'X';
    (void)write_all_nofollow(target, g_tmp, 160);
    {
        char *av[4] = { elf, "verify-pinned", stage, 0 };
        int rc = run_elf(elf, av);
        check("neg_non_elf64", rc == 15 && contains(g_err, "NOT_ELF64"));
    }
    (void)write_all_nofollow(target, g_orig, (u64)orig_len);

    put_s(1, "ALL_TREES_V7_TESTS=");
    put_u64(1, (u64)g_pass);
    put_s(1, "/");
    put_u64(1, (u64)g_total);
    put_s(1, (g_pass == g_total) ? " PASS\n" : " FAIL\n");
    return (g_pass == g_total) ? 0 : 1;
}

void _start_c(i64 *sp) {
    int argc = (int)sp[0];
    char **argv = (char **)(sp + 1);
    (void)sc1(SYS_exit, gs_main(argc, argv));
    __builtin_unreachable();
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  mov %rsp, %rdi\n"
    "  and $-16, %rsp\n"
    "  call _start_c\n"
);
