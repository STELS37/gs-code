typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_openat(i64 dirfd, const char *path, u64 flags, u64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 len);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_lstat(const char *path, void *statbuf);
extern i64 gs_sys_fork(void);
extern i64 gs_sys_wait4(i64 pid, int *wstatus, int options, void *rusage);
extern i64 gs_sys_execve(const char *path, char *const argv[], char *const envp[]);
extern void gs_sys_exit_group(i64 code) __attribute__((noreturn));
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD            (-100)
#define O_RDONLY            0U
#define O_NOFOLLOW          0x20000U
#define S_IFMT              0170000U
#define S_IFREG             0100000U
#define S_IFLNK             0120000U

#define PR_SET_NO_NEW_PRIVS 38L
#define SECCOMP_SET_MODE_FILTER 1L
#define AUDIT_ARCH_X86_64   0xc000003eU
#define BPF_LD_W_ABS        0x20U
#define BPF_JMP_JEQ_K       0x15U
#define BPF_RET_K           0x06U
#define SECCOMP_RET_ALLOW   0x7fff0000U
#define SECCOMP_RET_EPERM   0x00050001U
#define SECCOMP_RET_KILL_PROCESS 0x80000000U

#define CAP_FS_READ      (1ULL << 0)
#define CAP_FS_WRITE     (1ULL << 1)
#define CAP_NET_CONNECT  (1ULL << 2)
#define CAP_NET_LISTEN   (1ULL << 3)
#define CAP_PROC_EXEC    (1ULL << 4)
#define CAP_ENV_READ     (1ULL << 5)
#define CAP_CLOCK_NOW    (1ULL << 6)
#define CAP_CRYPTO_RAND  (1ULL << 7)
#define CAP_ALL_KNOWN    ((1ULL << 8) - 1ULL)

#define MAX_FILE         (2 * 1024 * 1024)
#define MAX_PATH         4096
#define MAX_BPF          64

#define PIN_EFFECT_GATE_SHA "9ad0eb391e2b354c5ac54af1132f465a7c751c97a327f635bd392de3f6e38477"
#define PIN_SECCOMP_PLAN_SHA "8129c618a8e9b0c6ea0344cd7b2b19c504ec3badf85120bf873e363502036ba7"

struct linux_stat_x86_64 { u8 raw[144]; };
struct sock_filter { u16 code; u8 jt; u8 jf; u32 k; };
struct sock_fprog { u16 len; u8 pad[6]; const struct sock_filter *filter; };

static u8 g_buf[MAX_FILE];
static u64 g_buf_len;
static char g_path[MAX_PATH];
static struct sock_filter g_bpf[MAX_BPF];

static i64 sys5(i64 nr, i64 a1, i64 a2, i64 a3, i64 a4, i64 a5) {
    i64 ret;
    register i64 r10 __asm__("r10") = a4;
    register i64 r8 __asm__("r8") = a5;
    __asm__ volatile("syscall" : "=a"(ret)
        : "a"(nr), "D"(a1), "S"(a2), "d"(a3), "r"(r10), "r"(r8)
        : "rcx", "r11", "memory");
    return ret;
}

static i64 sys_prctl(i64 opt, i64 a2) { return sys5(157, opt, a2, 0, 0, 0); }
static i64 sys_seccomp(i64 op, i64 flags, const void *args) { return sys5(317, op, flags, (i64)args, 0, 0); }
static i64 sys_getrandom(void *buf, u64 len, u32 flags) { return sys5(318, (i64)buf, (i64)len, (i64)flags, 0, 0); }

static u32 rd_u32(const u8 *p) { return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24); }
static u32 stat_mode(const struct linux_stat_x86_64 *st) { return rd_u32(st->raw + 24); }
static u64 cstr_len(const char *s) { u64 n = 0; while (s[n]) n++; return n; }
static int cstr_eq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}
static void write_s(i64 fd, const char *s) { gs_sys_write_all(fd, s, cstr_len(s)); }
static void fail(i64 code, const char *msg) __attribute__((noreturn));
static void fail(i64 code, const char *msg) {
    write_s(2, "FAIL "); write_s(2, msg); write_s(2, "\n");
    gs_sys_exit_group(code);
}

static void load_file(const char *path) {
    struct linux_stat_x86_64 st;
    if (gs_sys_lstat(path, &st) < 0) fail(3, "ERR_FILE_MISSING");
    u32 fmt = stat_mode(&st) & S_IFMT;
    if (fmt == S_IFLNK) fail(4, "ERR_SYMLINK");
    if (fmt != S_IFREG) fail(3, "ERR_NOT_REG");
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) fail(4, "ERR_OPEN_NOFOLLOW");
    g_buf_len = 0;
    for (;;) {
        if (g_buf_len >= MAX_FILE) {
            u8 probe; i64 pr = gs_sys_read(fd, &probe, 1); gs_sys_close(fd);
            if (pr > 0) fail(6, "ERR_FILE_TOO_LARGE");
            if (pr < 0) fail(6, "ERR_READ");
            break;
        }
        i64 r = gs_sys_read(fd, g_buf + g_buf_len, MAX_FILE - g_buf_len);
        if (r < 0) { gs_sys_close(fd); fail(6, "ERR_READ"); }
        if (r == 0) break;
        g_buf_len += (u64)r;
    }
    gs_sys_close(fd);
}

static void sha256_hex(const u8 *data, u64 len, char out_hex[65]) {
    u8 dig[32], hex[64];
    gs_sha256(data, len, dig);
    gs_hex_encode(dig, 32, hex);
    for (int i = 0; i < 64; i++) out_hex[i] = (char)hex[i];
    out_hex[64] = '\0';
}

static void join_path(const char *dir, const char *name) {
    u64 dl = cstr_len(dir), nl = cstr_len(name);
    if (dl + nl + 2 >= MAX_PATH) fail(2, "ERR_PATH_TOO_LONG");
    u64 o = 0;
    for (u64 i = 0; i < dl; i++) g_path[o++] = dir[i];
    if (dl > 0 && dir[dl - 1] != '/') g_path[o++] = '/';
    for (u64 i = 0; i < nl; i++) g_path[o++] = name[i];
    g_path[o] = '\0';
}

static u16 build_bpf_allowlist(const u32 *nrs, u32 cnt, u32 deny_action) {
    u16 o = 0;
    /* Load arch (offset 4) and verify AUDIT_ARCH_X86_64 */
    g_bpf[o++] = (struct sock_filter){ BPF_LD_W_ABS, 0, 0, 4 };
    g_bpf[o++] = (struct sock_filter){ BPF_JMP_JEQ_K, 1, 0, AUDIT_ARCH_X86_64 };
    g_bpf[o++] = (struct sock_filter){ BPF_RET_K, 0, 0, SECCOMP_RET_KILL_PROCESS };
    /* Load syscall nr (offset 0) */
    g_bpf[o++] = (struct sock_filter){ BPF_LD_W_ABS, 0, 0, 0 };
    for (u32 i = 0; i < cnt; i++) {
        if (o + 3 >= MAX_BPF) fail(8, "ERR_BPF_OVERFLOW");
        g_bpf[o++] = (struct sock_filter){ BPF_JMP_JEQ_K, 0, 1, nrs[i] };
        g_bpf[o++] = (struct sock_filter){ BPF_RET_K, 0, 0, SECCOMP_RET_ALLOW };
    }
    g_bpf[o++] = (struct sock_filter){ BPF_RET_K, 0, 0, deny_action };
    return o;
}

static int run_kernel_selftest(void) {
    static const u32 allowed[] = { 60, 231, 12, 9, 11, 1 };
    u16 blen = build_bpf_allowlist(allowed, 6, SECCOMP_RET_EPERM);
    struct sock_fprog prog = { blen, {0}, g_bpf };

    i64 pid = gs_sys_fork();
    if (pid < 0) fail(11, "ERR_FORK");
    if (pid == 0) {
        if (sys_prctl(PR_SET_NO_NEW_PRIVS, 1) < 0) gs_sys_exit_group(91);
        if (sys_seccomp(SECCOMP_SET_MODE_FILTER, 0, &prog) < 0) gs_sys_exit_group(92);
        u8 rnd[4];
        i64 gr = sys_getrandom(rnd, 4, 0);
        if (gr == -1) gs_sys_exit_group(0); /* -EPERM enforced by kernel! */
        gs_sys_exit_group(93);
    }
    int wstatus = 0;
    if (gs_sys_wait4(pid, &wstatus, 0, 0) < 0) fail(11, "ERR_WAIT4");
    int sig = wstatus & 0x7f;
    int code = (wstatus >> 8) & 0xff;
    if (sig != 0 || code != 0) fail(11, "ERR_KERNEL_SECCOMP_FAIL");
    return 1;
}

static i64 gs_main(int argc, char **argv) {
    if (argc == 2 && argv[1] && cstr_eq(argv[1], "selftest")) {
        run_kernel_selftest();
        write_s(1, "CAP_SECCOMP_LAUNCH_SELFTEST=PASS kernel_bpf=ENFORCED blocked_syscall=getrandom errno=EPERM\n");
        return 0;
    }
    if (argc == 3 && argv[1] && cstr_eq(argv[1], "verify")) {
        char hex[65];
        join_path(argv[2], "gs_cap_effect_gate.elf");
        load_file(g_path);
        sha256_hex(g_buf, g_buf_len, hex);
        if (!cstr_eq(hex, PIN_EFFECT_GATE_SHA)) fail(9, "ERR_PIN_EFFECT_GATE_MISMATCH");

        join_path(argv[2], "gs_cap_seccomp_plan.elf");
        load_file(g_path);
        sha256_hex(g_buf, g_buf_len, hex);
        if (!cstr_eq(hex, PIN_SECCOMP_PLAN_SHA)) fail(9, "ERR_PIN_SECCOMP_PLAN_MISMATCH");

        run_kernel_selftest();
        write_s(1, "CAP_SUITE_GATE=PASS pinned=2/2 kernel_bpf=ENFORCED\n");
        return 0;
    }
    if (argc >= 4 && argv[1] && cstr_eq(argv[1], "exec-strict")) {
        /* Execute target with baseline-only deny-all seccomp filter and empty envp */
        static const u32 baseline[] = { 60, 231, 12, 9, 11, 1, 59 };
        u16 blen = build_bpf_allowlist(baseline, 7, SECCOMP_RET_EPERM);
        struct sock_fprog prog = { blen, {0}, g_bpf };
        struct linux_stat_x86_64 st;
        if (gs_sys_lstat(argv[2], &st) < 0) fail(3, "ERR_TARGET_MISSING");
        if ((stat_mode(&st) & S_IFMT) == S_IFLNK) fail(4, "ERR_SYMLINK");
        if ((stat_mode(&st) & S_IFMT) != S_IFREG) fail(3, "ERR_NOT_REG");
        if (sys_prctl(PR_SET_NO_NEW_PRIVS, 1) < 0) fail(12, "ERR_PRCTL");
        if (sys_seccomp(SECCOMP_SET_MODE_FILTER, 0, &prog) < 0) fail(12, "ERR_SECCOMP");
        char *empty_env[] = { 0 };
        gs_sys_execve(argv[2], &argv[2], empty_env);
        fail(12, "ERR_EXECVE");
    }
    fail(2, "ERR_USAGE");
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "xor %%rbp, %%rbp\n"
        "mov (%%rsp), %%rdi\n"
        "lea 8(%%rsp), %%rsi\n"
        "and $-16, %%rsp\n"
        "call %P0\n"
        "mov %%rax, %%rdi\n"
        "call %P1\n"
        :
        : "i"(gs_main), "i"(gs_sys_exit_group)
        : "memory"
    );
}
