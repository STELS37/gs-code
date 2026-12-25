typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_openat(i64 dirfd, const char *path, u64 flags, u64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 len);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_lstat(const char *path, void *statbuf);
extern void gs_sys_exit_group(i64 code) __attribute__((noreturn));
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

static inline i64 gs_sys_fstat(i64 fd, void *statbuf) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(5L), "D"(fd), "S"(statbuf) : "rcx", "r11", "memory");
    return ret;
}

static inline u64 gs_cstr_len(const char *s) { u64 n = 0; while (s[n]) n++; return n; }
static inline i64 gs_mem_eq(const u8 *a, const u8 *b, u64 n) {
    for (u64 i = 0; i < n; i++) if (a[i] != b[i]) return 0;
    return 1;
}

#include "../gs_manifest_check.h"

#define AT_FDCWD   (-100)
#define O_RDONLY   0
#define O_NOFOLLOW 0x20000

#define S_IFMT     0170000U
#define S_IFDIR    0040000U
#define S_IFREG    0100000U
#define S_IFLNK    0120000U

#define MAX_PATH   1024
#define MAX_ELF_BYTES (256 * 1024)
#define MAX_MBUF_BYTES (64 * 1024)

struct linux_stat_x86_64 { u8 raw[144]; };

struct host_core_spec {
    const char *label;
    const char *rel_bin;
};

static const struct host_core_spec CORES[3] = {
    { "chromium", "selfhost-pure-gs/gates/native-app-chromium/chromium_host_policy_core.elf" },
    { "desktop",  "selfhost-pure-gs/gates/native-app-desktop/desktop_host_policy_core.elf" },
    { "browser",  "selfhost-pure-gs/gates/native-app-browser/browser_host_policy_core.elf" }
};

static u8 g_buf[MAX_ELF_BYTES];
static u8 g_mbuf[MAX_MBUF_BYTES];

static u32 stat_mode(const struct linux_stat_x86_64 *st) {
    u32 v = 0;
    for (int i = 0; i < 4; i++) v |= ((u32)st->raw[24 + i]) << (i * 8);
    return v;
}

static i64 sys_fork(void) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(57L) : "rcx", "r11", "memory");
    return ret;
}

static i64 sys_execve(const char *path, char *const argv[], char *const envp[]) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(59L), "D"(path), "S"(argv), "d"(envp) : "rcx", "r11", "memory");
    return ret;
}

static i64 sys_wait4(i64 pid, int *status, int options, void *rusage) {
    i64 ret;
    register i64 r10 __asm__("r10") = (i64)rusage;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(61L), "D"(pid), "S"(status), "d"((i64)options), "r"(r10) : "rcx", "r11", "memory");
    return ret;
}

static void write_s(i64 fd, const char *s) { gs_sys_write_all(fd, s, gs_cstr_len(s)); }

static int join_path(char *out, u64 cap, const char *a, const char *b) {
    u64 la = gs_cstr_len(a), lb = gs_cstr_len(b);
    if (la + 1 + lb + 1 > cap) return -1;
    for (u64 i = 0; i < la; i++) out[i] = a[i];
    out[la] = '/';
    for (u64 i = 0; i < lb; i++) out[la + 1 + i] = b[i];
    out[la + 1 + lb] = '\0';
    return 0;
}

static void fail(i64 code, const char *msg, const char *detail) __attribute__((noreturn));
static void fail(i64 code, const char *msg, const char *detail) {
    write_s(2, "FAIL ");
    write_s(2, msg);
    if (detail && detail[0]) { write_s(2, ": "); write_s(2, detail); }
    write_s(2, "\n");
    gs_sys_exit_group(code);
}

static void check_core(const char *root, const struct host_core_spec *spec) {
    char bin[MAX_PATH];
    if (join_path(bin, MAX_PATH, root, spec->rel_bin) != 0) fail(8, "ERR_PATH_TOO_LONG", spec->label);

    struct linux_stat_x86_64 st;
    if (gs_sys_lstat(bin, &st) < 0) fail(7, "ERR_CORE_MISSING", spec->label);
    u32 fmt = stat_mode(&st) & S_IFMT;
    if (fmt == S_IFLNK) fail(4, "ERR_SYMLINK", spec->label);
    if (fmt != S_IFREG) fail(7, "ERR_CORE_NOT_REG", spec->label);

    i64 fd = gs_sys_openat(AT_FDCWD, bin, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) fail(4, "ERR_OPEN_NOFOLLOW", spec->label);

    u64 total = 0;
    for (;;) {
        if (total >= MAX_ELF_BYTES) { gs_sys_close(fd); fail(9, "ERR_CORE_TOO_LARGE", spec->label); }
        i64 r = gs_sys_read(fd, g_buf + total, MAX_ELF_BYTES - total);
        if (r < 0) { gs_sys_close(fd); fail(9, "ERR_READ", spec->label); }
        if (r == 0) break;
        total += (u64)r;
    }
    gs_sys_close(fd);

    int mrc = gs_manifest_verify_file(bin, g_buf, total, g_mbuf, sizeof(g_mbuf));
    if (mrc != 0) fail(9, "ERR_MANIFEST_VERIFY", spec->label);

    i64 pid = sys_fork();
    if (pid < 0) fail(3, "ERR_FORK", spec->label);
    if (pid == 0) {
        static char arg_self[] = "selftest";
        char *argv[3];
        char *envp[1];
        argv[0] = bin;
        argv[1] = arg_self;
        argv[2] = (char *)0;
        envp[0] = (char *)0;
        sys_execve(bin, argv, envp);
        gs_sys_exit_group(127);
    }
    int status = 0;
    i64 w = sys_wait4(pid, &status, 0, (void *)0);
    if (w < 0) fail(3, "ERR_WAIT4", spec->label);
    int exited = ((status & 0x7f) == 0);
    int code = (status >> 8) & 0xff;
    if (!exited || code != 0) fail(11, "ERR_CORE_SELFTEST", spec->label);
}

static i64 gs_main(int argc, char **argv) {
    if (argc != 2 || !argv[1] || !argv[1][0]) fail(2, "ERR_USAGE", "");
    const char *root = argv[1];
    struct linux_stat_x86_64 st;
    if (gs_sys_lstat(root, &st) < 0) fail(3, "ERR_ROOT_MISSING", root);
    u32 fmt = stat_mode(&st) & S_IFMT;
    if (fmt == S_IFLNK) fail(4, "ERR_SYMLINK", root);
    if (fmt != S_IFDIR) fail(3, "ERR_ROOT_NOT_DIR", root);

    for (int i = 0; i < 3; i++) {
        check_core(root, &CORES[i]);
    }
    write_s(1, "NATIVE_APP_HOST_SUITE_GATE=PASS cores=3/3 sha256_ok=3/3 selftest=3/3 zero_libc=PASS\n");
    return 0;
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
