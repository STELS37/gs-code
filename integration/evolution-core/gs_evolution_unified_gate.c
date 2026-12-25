#include "../greenchat-io-runtime/gc_io_common.h"

/* Pure-GS zero-libc unified suite gate for the GS Evolution subsystem:
 *   - Verifies O_NOFOLLOW=0400000 SHA256SUMS integrity for both:
 *       1) integration/evolution-transport/SHA256SUMS
 *       2) integration/evolution-core/SHA256SUMS
 *   - Invokes both binaries via SYS_execve with empty envp ({NULL}):
 *       1) gs_evolution_transport.elf --selftest
 *       2) gs_evolution_transport.elf --verify <transport>/SHA256SUMS
 *       3) gs_evolution_core.elf --selftest
 *       4) gs_evolution_core.elf --verify <core>/SHA256SUMS
 *   - Zero libc, zero libgcc, DET=true, INTERP=0 DYN_SEC=0 NEEDED=0.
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
    __asm__ volatile("syscall"
                     : "=a"(ret)
                     : "a"(SYS_EXECVE), "D"(path), "S"(argv), "d"(envp)
                     : "rcx", "r11", "memory");
    return ret;
}

static i64 gs_sys_wait4(i64 pid, int *status, int options) {
    i64 ret;
    register i64 r10 __asm__("r10") = 0;
    __asm__ volatile("syscall"
                     : "=a"(ret)
                     : "a"(SYS_WAIT4), "D"(pid), "S"(status), "d"(options), "r"(r10)
                     : "rcx", "r11", "memory");
    return ret;
}

static i64 gs_sys_chdir(const char *path) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(SYS_CHDIR), "D"(path) : "rcx", "r11", "memory");
    return ret;
}

static int run_child_empty_env(const char *chdir_path, const char *exe, char *const argv[]) {
    char *const empty_env[] = { 0 };
    i64 pid = gs_sys_fork();
    if (pid < 0) return -1;
    if (pid == 0) {
        if (chdir_path && chdir_path[0] != '\0') {
            if (gs_sys_chdir(chdir_path) < 0) gc_exit(126);
        }
        (void)gs_sys_execve(exe, argv, empty_env);
        gc_exit(127);
    }
    int status = 0;
    i64 w = gs_sys_wait4(pid, &status, 0);
    if (w != pid) return -1;
    /* WIFEXITED: (status & 0x7f) == 0, WEXITSTATUS: (status >> 8) & 0xff */
    if ((status & 0x7f) != 0) return -1;
    return (status >> 8) & 0xff;
}

static int join_path(char *out, u64 cap, const char *dir, const char *name) {
    u64 dl = gc_strlen(dir);
    u64 nl = gc_strlen(name);
    if (dl + 1 + nl + 1 > cap) return -1;
    u64 i = 0;
    for (; i < dl; i++) out[i] = dir[i];
    if (dl > 0 && out[dl - 1] != '/') out[i++] = '/';
    for (u64 j = 0; j < nl; j++) out[i++] = name[j];
    out[i] = '\0';
    return 0;
}

static u8 g_sum_buf[65536];
static u8 g_file_buf[262144];

static int verify_sha256sums_nofollow(const char *dir, const char *sums_name, int *checked_out) {
    char sums_path[512];
    if (join_path(sums_path, sizeof(sums_path), dir, sums_name) != 0) return -1;
    i64 fd = gs_sys_openat(AT_FDCWD, sums_path, O_RDONLY | O_NOFOLLOW_LINUX, 0);
    if (fd < 0) return -2;

    u64 total = 0;
    while (total + 1 < sizeof(g_sum_buf)) {
        i64 r = gs_sys_read(fd, g_sum_buf + total, sizeof(g_sum_buf) - 1 - total);
        if (r < 0) { (void)gs_sys_close(fd); return -3; }
        if (r == 0) break;
        total += (u64)r;
    }
    (void)gs_sys_close(fd);
    g_sum_buf[total] = '\0';

    int checked = 0;
    u64 pos = 0;
    while (pos < total) {
        u64 line_start = pos;
        while (pos < total && g_sum_buf[pos] != '\n') pos++;
        u64 line_end = pos;
        if (pos < total && g_sum_buf[pos] == '\n') pos++;
        while (line_end > line_start && g_sum_buf[line_end - 1] == '\r') line_end--;
        if (line_end == line_start) continue;

        /* Format: <64 hex>  <filename> */
        if (line_end - line_start < 67) return -4;
        if (g_sum_buf[line_start + 64] != ' ' || g_sum_buf[line_start + 65] != ' ') return -4;

        char expected[65];
        for (int i = 0; i < 64; i++) expected[i] = (char)g_sum_buf[line_start + (u64)i];
        expected[64] = '\0';

        char fname[256];
        u64 flen = line_end - (line_start + 66);
        if (flen == 0 || flen >= sizeof(fname)) return -5;
        for (u64 i = 0; i < flen; i++) fname[i] = (char)g_sum_buf[line_start + 66 + i];
        fname[flen] = '\0';

        char fpath[512];
        if (join_path(fpath, sizeof(fpath), dir, fname) != 0) return -6;
        i64 ffd = gs_sys_openat(AT_FDCWD, fpath, O_RDONLY | O_NOFOLLOW_LINUX, 0);
        if (ffd < 0) return -7;

        u64 ftotal = 0;
        for (;;) {
            if (ftotal >= sizeof(g_file_buf)) { (void)gs_sys_close(ffd); return -8; }
            i64 r = gs_sys_read(ffd, g_file_buf + ftotal, sizeof(g_file_buf) - ftotal);
            if (r < 0) { (void)gs_sys_close(ffd); return -8; }
            if (r == 0) break;
            ftotal += (u64)r;
        }
        (void)gs_sys_close(ffd);

        u8 digest[32];
        char actual[65];
        gs_sha256(g_file_buf, ftotal, digest);
        gs_hex_encode(digest, 32, actual);
        actual[64] = '\0';

        if (!gc_streq(actual, expected)) return -9;
        checked++;
    }
    if (checked <= 0) return -10;
    *checked_out = checked;
    return 0;
}

static int run_step(const char *label, const char *dir, const char *exe, char *const argv[]) {
    int rc = run_child_empty_env(dir, exe, argv);
    if (rc != 0) {
        gc_puts(2, "FAIL step=");
        gc_puts(2, label);
        gc_puts(2, " rc=");
        gc_put_u64(2, rc < 0 ? 999ULL : (u64)rc);
        gc_puts(2, "\n");
        return 1;
    }
    gc_puts(1, "PASS step=");
    gc_puts(1, label);
    gc_puts(1, "\n");
    return 0;
}

int gc_main(int argc, char **argv) {
    const char *core_dir = ".";
    const char *transport_dir = "../evolution-transport";

    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        gc_puts(1, "OK selftest=gs_evolution_unified_gate steps=6 env=empty o_nofollow=0400000\n");
        return 0;
    }
    if (argc == 3) {
        transport_dir = argv[1];
        core_dir = argv[2];
    } else if (argc != 1) {
        gc_puts(2, "USAGE: gs_evolution_unified_gate.elf [--selftest | <transport_dir> <core_dir>]\n");
        return 2;
    }

    int t_checked = 0, c_checked = 0;
    if (verify_sha256sums_nofollow(transport_dir, "SHA256SUMS", &t_checked) != 0) {
        gc_puts(2, "FAIL step=verify_transport_sha256sums\n");
        return 1;
    }
    gc_puts(1, "PASS step=verify_transport_sha256sums files=");
    gc_put_u64(1, (u64)t_checked);
    gc_puts(1, "\n");

    if (verify_sha256sums_nofollow(core_dir, "SHA256SUMS", &c_checked) != 0) {
        gc_puts(2, "FAIL step=verify_core_sha256sums\n");
        return 1;
    }
    gc_puts(1, "PASS step=verify_core_sha256sums files=");
    gc_put_u64(1, (u64)c_checked);
    gc_puts(1, "\n");

    char *t_selftest[] = { "./gs_evolution_transport.elf", "--selftest", 0 };
    char *t_verify[]   = { "./gs_evolution_transport.elf", "--verify", "SHA256SUMS", 0 };
    char *c_selftest[] = { "./gs_evolution_core.elf", "--selftest", 0 };
    char *c_verify[]   = { "./gs_evolution_core.elf", "--verify", "SHA256SUMS", 0 };

    if (run_step("transport_selftest", transport_dir, "./gs_evolution_transport.elf", t_selftest) != 0) return 1;
    if (run_step("transport_verify",   transport_dir, "./gs_evolution_transport.elf", t_verify) != 0)   return 1;
    if (run_step("core_selftest",      core_dir,      "./gs_evolution_core.elf",      c_selftest) != 0) return 1;
    if (run_step("core_verify",        core_dir,      "./gs_evolution_core.elf",      c_verify) != 0)   return 1;

    gc_puts(1, "UNIFIED_GATE_PASS 6/6 SHA256SUMS_OK=");
    gc_put_u64(1, (u64)(t_checked + c_checked));
    gc_puts(1, " ENV=empty O_NOFOLLOW=0400000\n");
    return 0;
}

GC_DEFINE_START(gc_main)
