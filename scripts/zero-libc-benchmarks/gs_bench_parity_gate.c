/*
 * gs_bench_parity_gate.c — Standalone Zero-Libc Parity & Negative Gate
 * for scripts/zero-libc-benchmarks/{gs_bench_decl_impact,gs_bench_merkle_policy}.elf
 *
 * Replaces the Python 3 verification block inside build_and_test.sh.
 * Zero libc, zero Python, zero Node, DET=true, INTERP=0 DYN_SEC=0 NEEDED=0,
 * O_NOFOLLOW=0400000, empty envp.
 */

typedef unsigned char  u8;
typedef unsigned int   u32;
typedef unsigned long  u64;
typedef long           i64;

#define SYS_read    0L
#define SYS_write   1L
#define SYS_open    2L
#define SYS_close   3L
#define SYS_pipe    22L
#define SYS_dup2    33L
#define SYS_fork    57L
#define SYS_execve  59L
#define SYS_wait4   61L
#define SYS_exit    231L

#define O_RDONLY    0L
#define O_WRONLY    1L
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

static u64 c_len(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static void put_s(i64 fd, const char *s) {
    u64 n = c_len(s), off = 0;
    while (off < n) {
        i64 r = sc3(SYS_write, fd, (i64)(s + off), (i64)(n - off));
        if (r <= 0) break;
        off += (u64)r;
    }
}

static void put_u64(i64 fd, u64 v) {
    char b[32], r[32];
    int n = 0;
    if (v == 0) b[n++] = '0';
    else while (v > 0 && n < 30) { b[n++] = (char)('0' + (v % 10)); v /= 10; }
    for (int i = 0; i < n; i++) r[i] = b[n - 1 - i];
    (void)sc3(SYS_write, fd, (i64)r, n);
}

static int c_streq(const char *a, const char *b) {
    while (*a && *b && *a == *b) { a++; b++; }
    return *a == 0 && *b == 0;
}

static int has_dotdot(const char *p) {
    for (u64 i = 0; p[i]; i++) {
        if (p[i] == '.' && p[i + 1] == '.' &&
            (i == 0 || p[i - 1] == '/') &&
            (p[i + 2] == 0 || p[i + 2] == '/')) return 1;
    }
    return 0;
}

static void join_path(char *dst, u64 cap, const char *dir, const char *name) {
    u64 p = 0;
    for (u64 i = 0; dir[i] && p + 2 < cap; i++) dst[p++] = dir[i];
    if (p > 0 && dst[p - 1] != '/') dst[p++] = '/';
    for (u64 i = 0; name[i] && p + 1 < cap; i++) dst[p++] = name[i];
    dst[p] = 0;
}

static u64 buf_app(char *dst, u64 pos, u64 cap, const char *s) {
    while (*s && pos + 1 < cap) dst[pos++] = *s++;
    dst[pos] = 0;
    return pos;
}

static u64 buf_app_u64(char *dst, u64 pos, u64 cap, u64 v) {
    char b[32];
    int n = 0;
    if (v == 0) b[n++] = '0';
    else while (v > 0 && n < 30) { b[n++] = (char)('0' + (v % 10)); v /= 10; }
    while (n > 0 && pos + 1 < cap) dst[pos++] = b[--n];
    dst[pos] = 0;
    return pos;
}

static void build_decl_expected(char *out, u64 cap, u64 count) {
    u64 p = 0;
    out[0] = 0;
    p = buf_app(out, p, cap, "{\"schema\":\"gs-code/declaration-context-benchmark-v1\",\"fixtureFiles\":3,\"unrelatedFunctions\":");
    p = buf_app_u64(out, p, cap, 3ULL * count);
    p = buf_app(out, p, cap, ",\"functionsInVerificationFiles\":");
    p = buf_app_u64(out, p, cap, 3ULL * (count + 1ULL));
    p = buf_app(out, p, cap, ",\"focusedFunctionCandidates\":3,\"contextCountRatio\":");
    p = buf_app_u64(out, p, cap, count + 1ULL);
    p = buf_app(out, p, cap, ",\"affectedFunctions\":[\"base\",\"middle\",\"top\"],\"verificationFiles\":[\"base.ts\",\"middle.ts\",\"top.ts\"]}");
}

static void build_merkle_expected(char *out, u64 cap, u64 count, u64 rounds) {
    u64 p = 0;
    out[0] = 0;
    p = buf_app(out, p, cap, "{\"schema\":\"gs-code/merkle-benchmark-policy-v1\",\"count\":");
    p = buf_app_u64(out, p, cap, count);
    p = buf_app(out, p, cap, ",\"rounds\":");
    p = buf_app_u64(out, p, cap, rounds);
    p = buf_app(out, p, cap, ",\"updateIndices\":[");
    for (u64 i = 0; i < rounds; i++) {
        if (i > 0) p = buf_app(out, p, cap, ",");
        p = buf_app_u64(out, p, cap, (count * (i + 1ULL)) / (rounds + 1ULL));
    }
    p = buf_app(out, p, cap, "],\"parity\":true}");
}

static int run_capture(const char *bin, char *const argv[], char *out, u64 cap, u64 *out_len) {
    i64 probe = sc3(SYS_open, (i64)bin, O_RDONLY | O_NOFOLLOW, 0);
    if (probe < 0) return -1;
    (void)sc1(SYS_close, probe);

    int fds[2] = {-1, -1};
    if (sc1(SYS_pipe, (i64)fds) != 0) return -2;

    i64 pid = sc1(SYS_fork, 0);
    if (pid < 0) {
        (void)sc1(SYS_close, fds[0]);
        (void)sc1(SYS_close, fds[1]);
        return -3;
    }
    if (pid == 0) {
        (void)sc1(SYS_close, fds[0]);
        (void)sc2(SYS_dup2, fds[1], 1);
        (void)sc1(SYS_close, fds[1]);
        i64 dn = sc3(SYS_open, (i64)"/dev/null", O_WRONLY, 0);
        if (dn >= 0) {
            (void)sc2(SYS_dup2, dn, 2);
            (void)sc1(SYS_close, dn);
        }
        char *envp[1] = {0};
        (void)sc3(SYS_execve, (i64)bin, (i64)argv, (i64)envp);
        (void)sc1(SYS_exit, 124);
    }

    (void)sc1(SYS_close, fds[1]);
    u64 n = 0;
    for (;;) {
        if (n + 1 >= cap) break;
        i64 r = sc3(SYS_read, fds[0], (i64)(out + n), (i64)(cap - 1 - n));
        if (r <= 0) break;
        n += (u64)r;
    }
    (void)sc1(SYS_close, fds[0]);
    while (n > 0 && (out[n - 1] == '\n' || out[n - 1] == '\r')) n--;
    out[n] = 0;
    *out_len = n;

    int status = 0;
    if (sc4(SYS_wait4, pid, (i64)&status, 0, 0) < 0) return -4;
    if ((status & 0x7f) != 0) return 128 + (status & 0x7f);
    return (status >> 8) & 0xff;
}

static char g_got[4096];
static char g_exp[4096];

/* Strip ASCII spaces/tabs/newlines for canonical JSON comparison */
static void compact_json(const char *src, char *dst, u64 cap) {
    u64 p = 0;
    for (u64 i = 0; src[i] && p + 1 < cap; i++) {
        char c = src[i];
        if (c == ' ' || c == '\t' || c == '\n' || c == '\r') continue;
        dst[p++] = c;
    }
    dst[p] = 0;
}

static char g_got_c[4096];

int gs_main(int argc, char **argv) {
    const char *dir = (argc >= 2) ? argv[1] : ".";
    if (has_dotdot(dir)) {
        put_s(2, "ERR_DOTDOT_DIR\n");
        return 2;
    }

    char di[512], mp[512];
    join_path(di, sizeof(di), dir, "gs_bench_decl_impact.elf");
    join_path(mp, sizeof(mp), dir, "gs_bench_merkle_policy.elf");

    int passed = 0, total = 0;
    u64 glen = 0;

    /* Declaration impact positive (5) */
    struct { const char *arg1; u64 count; } decl_pos[5] = {
        {0, 100}, {"1", 1}, {"7", 7}, {"1000", 1000}, {"50000", 50000}
    };
    for (int i = 0; i < 5; i++) {
        total++;
        char *av[3] = { di, (char *)decl_pos[i].arg1, 0 };
        int rc = run_capture(di, av, g_got, sizeof(g_got), &glen);
        compact_json(g_got, g_got_c, sizeof(g_got_c));
        build_decl_expected(g_exp, sizeof(g_exp), decl_pos[i].count);
        if (rc == 0 && c_streq(g_got_c, g_exp)) passed++;
        else { put_s(2, "FAIL decl_pos\n"); }
    }

    /* Declaration impact fail-closed (7) */
    const char *decl_neg1[6] = {"0", "-5", "abc", "12x", "", "100000001"};
    for (int i = 0; i < 6; i++) {
        total++;
        char *av[3] = { di, (char *)decl_neg1[i], 0 };
        int rc = run_capture(di, av, g_got, sizeof(g_got), &glen);
        if (rc == 2) passed++;
        else put_s(2, "FAIL decl_neg\n");
    }
    {
        total++;
        char *av[4] = { di, "10", "20", 0 };
        int rc = run_capture(di, av, g_got, sizeof(g_got), &glen);
        if (rc == 2) passed++;
        else put_s(2, "FAIL decl_neg_extra_arg\n");
    }

    /* Merkle policy positive (5) */
    struct { const char *a1; const char *a2; u64 count; u64 rounds; } mk_pos[5] = {
        {0, 0, 250000, 3},
        {"100", 0, 100, 3},
        {"10", "1", 10, 1},
        {"1000", "5", 1000, 5},
        {"1000000", "12", 1000000, 12},
    };
    for (int i = 0; i < 5; i++) {
        total++;
        char *av[4] = { mp, (char *)mk_pos[i].a1, (char *)mk_pos[i].a2, 0 };
        int rc = run_capture(mp, av, g_got, sizeof(g_got), &glen);
        compact_json(g_got, g_got_c, sizeof(g_got_c));
        build_merkle_expected(g_exp, sizeof(g_exp), mk_pos[i].count, mk_pos[i].rounds);
        if (rc == 0 && c_streq(g_got_c, g_exp)) passed++;
        else put_s(2, "FAIL merkle_pos\n");
    }

    /* Merkle policy fail-closed (7) */
    struct { const char *a1; const char *a2; const char *a3; } mk_neg[7] = {
        {"0", 0, 0}, {"-1", 0, 0}, {"x", 0, 0},
        {"100", "0", 0}, {"100", "1025", 0}, {"1000000001", 0, 0},
        {"10", "2", "3"}
    };
    for (int i = 0; i < 7; i++) {
        total++;
        char *av[5] = { mp, (char *)mk_neg[i].a1, (char *)mk_neg[i].a2, (char *)mk_neg[i].a3, 0 };
        int rc = run_capture(mp, av, g_got, sizeof(g_got), &glen);
        if (rc == 2) passed++;
        else put_s(2, "FAIL merkle_neg\n");
    }

    put_s(1, "PARITY_AND_NEG_TESTS=");
    put_u64(1, (u64)passed);
    put_s(1, "/");
    put_u64(1, (u64)total);
    put_s(1, (passed == total) ? " PASS\n" : " FAIL\n");
    return (passed == total) ? 0 : 1;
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
