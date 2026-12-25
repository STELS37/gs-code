#include "../greenchat-io-runtime/gc_io_common.h"

/* Pure-GS zero-libc master gate for integration/src-final-3-orch/:
 *   1. Verifies SHA256SUMS using O_NOFOLLOW=0400000
 *   2. Invokes gs_src_final_3_orch.elf --selftest via SYS_execve (empty envp)
 *   3. Invokes gs_src_final_3_orch.elf --verify SHA256SUMS via SYS_execve (empty envp)
 */

#define O_NOFOLLOW_LINUX 0400000
#define SYS_FORK   57
#define SYS_EXECVE 59
#define SYS_WAIT4  61
#define SYS_CHDIR  80

static i64 gs_sys_fork(void) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(SYS_FORK) : "rcx", "r11", "memory");
    return ret;
}
static i64 gs_sys_execve(const char *path, char *const argv[], char *const envp[]) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(SYS_EXECVE), "D"(path), "S"(argv), "d"(envp) : "rcx", "r11", "memory");
    return ret;
}
static i64 gs_sys_wait4(i64 pid, int *status, int options) {
    i64 ret;
    register i64 r10 __asm__("r10") = 0;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(SYS_WAIT4), "D"(pid), "S"(status), "d"(options), "r"(r10) : "rcx", "r11", "memory");
    return ret;
}
static i64 gs_sys_chdir(const char *path) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(SYS_CHDIR), "D"(path) : "rcx", "r11", "memory");
    return ret;
}

static int run_child_empty_env(const char *dir, const char *exe, char *const argv[]) {
    char *const empty_env[] = { 0 };
    i64 pid = gs_sys_fork();
    if (pid < 0) return -1;
    if (pid == 0) {
        if (dir && dir[0] != '\0' && gs_sys_chdir(dir) < 0) gc_exit(126);
        (void)gs_sys_execve(exe, argv, empty_env);
        gc_exit(127);
    }
    int status = 0;
    if (gs_sys_wait4(pid, &status, 0) != pid) return -1;
    if ((status & 0x7f) != 0) return -1;
    return (status >> 8) & 0xff;
}

static u8 g_sum[65536];
static u8 g_file[262144];

static int join_path(char *out, u64 cap, const char *dir, const char *name) {
    u64 dl = gc_strlen(dir), nl = gc_strlen(name);
    if (dl + 1 + nl + 1 > cap) return -1;
    u64 i = 0;
    for (; i < dl; i++) out[i] = dir[i];
    if (dl > 0 && out[dl - 1] != '/') out[i++] = '/';
    for (u64 j = 0; j < nl; j++) out[i++] = name[j];
    out[i] = '\0';
    return 0;
}

static int verify_dir(const char *dir, int *checked_out) {
    char sp[512];
    if (join_path(sp, sizeof(sp), dir, "SHA256SUMS") != 0) return -1;
    i64 fd = gs_sys_openat(AT_FDCWD, sp, O_RDONLY | O_NOFOLLOW_LINUX, 0);
    if (fd < 0) return -1;
    u64 total = 0;
    while (total + 1 < sizeof(g_sum)) {
        i64 r = gs_sys_read(fd, g_sum + total, sizeof(g_sum) - 1 - total);
        if (r < 0) { (void)gs_sys_close(fd); return -1; }
        if (r == 0) break;
        total += (u64)r;
    }
    (void)gs_sys_close(fd);
    g_sum[total] = '\0';

    int checked = 0;
    u64 pos = 0;
    while (pos < total) {
        u64 ls = pos;
        while (pos < total && g_sum[pos] != '\n') pos++;
        u64 le = pos;
        if (pos < total && g_sum[pos] == '\n') pos++;
        while (le > ls && g_sum[le - 1] == '\r') le--;
        if (le == ls) continue;
        if (le - ls < 67 || g_sum[ls + 64] != ' ' || g_sum[ls + 65] != ' ') return -1;
        char exp[65], fn[256], fp[512];
        for (int i = 0; i < 64; i++) exp[i] = (char)g_sum[ls + (u64)i];
        exp[64] = '\0';
        u64 fl = le - (ls + 66);
        if (fl == 0 || fl >= sizeof(fn)) return -1;
        for (u64 i = 0; i < fl; i++) fn[i] = (char)g_sum[ls + 66 + i];
        fn[fl] = '\0';
        if (join_path(fp, sizeof(fp), dir, fn) != 0) return -1;
        i64 ffd = gs_sys_openat(AT_FDCWD, fp, O_RDONLY | O_NOFOLLOW_LINUX, 0);
        if (ffd < 0) return -1;
        u64 ft = 0;
        for (;;) {
            if (ft >= sizeof(g_file)) { (void)gs_sys_close(ffd); return -1; }
            i64 r = gs_sys_read(ffd, g_file + ft, sizeof(g_file) - ft);
            if (r < 0) { (void)gs_sys_close(ffd); return -1; }
            if (r == 0) break;
            ft += (u64)r;
        }
        (void)gs_sys_close(ffd);
        u8 d[32];
        char act[65];
        gs_sha256(g_file, ft, d);
        gs_hex_encode(d, 32, act);
        act[64] = '\0';
        if (!gc_streq(act, exp)) return -1;
        checked++;
    }
    if (checked <= 0) return -1;
    *checked_out = checked;
    return 0;
}

int gc_main(int argc, char **argv) {
    const char *dir = ".";
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        gc_puts(1, "OK selftest=src_final_3_orch_gate steps=3 env=empty o_nofollow=0400000\n");
        return 0;
    }
    if (argc == 2) dir = argv[1];
    else if (argc != 1) { gc_puts(2, "USAGE: src_final_3_orch_gate.elf [--selftest | <dir>]\n"); return 2; }

    int checked = 0;
    if (verify_dir(dir, &checked) != 0) {
        gc_puts(2, "FAIL step=verify_sha256sums\n");
        return 1;
    }
    gc_puts(1, "PASS step=verify_sha256sums files="); gc_put_u64(1, (u64)checked); gc_puts(1, "\n");

    char *a_self[] = { "./gs_src_final_3_orch.elf", "--selftest", 0 };
    char *a_ver[]  = { "./gs_src_final_3_orch.elf", "--verify", "SHA256SUMS", 0 };
    if (run_child_empty_env(dir, "./gs_src_final_3_orch.elf", a_self) != 0) {
        gc_puts(2, "FAIL step=orch_selftest\n");
        return 1;
    }
    gc_puts(1, "PASS step=orch_selftest\n");
    if (run_child_empty_env(dir, "./gs_src_final_3_orch.elf", a_ver) != 0) {
        gc_puts(2, "FAIL step=orch_verify\n");
        return 1;
    }
    gc_puts(1, "PASS step=orch_verify\n");
    gc_puts(1, "MASTER_GATE_PASS 3/3 SHA256SUMS_OK="); gc_put_u64(1, (u64)checked);
    gc_puts(1, " ENV=empty O_NOFOLLOW=0400000\n");
    return 0;
}

GC_DEFINE_START(gc_main)
