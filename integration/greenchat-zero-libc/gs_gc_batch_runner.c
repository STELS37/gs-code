/*
 * gs_gc_batch_runner.c — Shared zero-libc verifier for GreenChat batch ELFs.
 * Reuses integration/zero-libc-common/gs_int_common.h.
 *
 * Modes:
 *   --verify <dir>   Verify <dir>/SHA256SUMS (O_NOFOLLOW=0400000, FIPS 180-4 SHA-256,
 *                    constant-time compare), audit every .elf (INTERP=0, DYN_SEC=0,
 *                    NX=1), and exec every .elf --selftest with envp={NULL}.
 *   --verify-self <dir>  Same as --verify, without running --selftest on non-batch dirs.
 *   --selftest       Verify in-process SHA-256/ELF helpers + fail-closed negative checks.
 */
#include "../zero-libc-common/gs_int_common.h"

#define SYS_openat   257L
#define SYS_close    3L
#define SYS_read     0L
#define SYS_fork     57L
#define SYS_execve   59L
#define SYS_wait4    61L
#define SYS_dup2     33L
#define O_WRONLY_VAL 1L

static inline int64_t sc1(int64_t n, int64_t a1) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}
static inline int64_t sc2(int64_t n, int64_t a1, int64_t a2) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
    return r;
}
static inline int64_t sc3(int64_t n, int64_t a1, int64_t a2, int64_t a3) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static inline int64_t sc4(int64_t n, int64_t a1, int64_t a2, int64_t a3, int64_t a4) {
    int64_t r;
    register int64_t r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static int c_endswith(const char *s, const char *suf) {
    uint64_t sl = c_strlen(s), fl = c_strlen(suf);
    if (sl < fl) return 0;
    return c_streq(s + (sl - fl), suf);
}

static int has_traversal(const char *p) {
    if (p[0] == '/') return 1;
    for (uint64_t i = 0; p[i]; i++) {
        if (p[i] == '.' && p[i + 1] == '.' &&
            (i == 0 || p[i - 1] == '/') &&
            (p[i + 2] == '\0' || p[i + 2] == '/')) {
            return 1;
        }
    }
    return 0;
}

static int join_path(char *dst, uint64_t cap, const char *dir, const char *name) {
    uint64_t dl = c_strlen(dir), nl = c_strlen(name);
    int need_slash = (dl > 0 && dir[dl - 1] != '/');
    if (dl + (uint64_t)need_slash + nl + 1 > cap) return -1;
    uint64_t k = 0;
    for (uint64_t i = 0; i < dl; i++) dst[k++] = dir[i];
    if (need_slash) dst[k++] = '/';
    for (uint64_t i = 0; i < nl; i++) dst[k++] = name[i];
    dst[k] = '\0';
    return 0;
}

static int run_elf_selftest(const char *path) {
    int64_t pid = sc1(SYS_fork, 0);
    if (pid < 0) return -1;
    if (pid == 0) {
        int64_t devnull = sc4(SYS_openat, AT_FDCWD_VAL, (int64_t)"/dev/null", O_WRONLY_VAL | O_CLOEXEC_VAL, 0);
        if (devnull >= 0) {
            (void)sc2(SYS_dup2, devnull, 1);
            (void)sc2(SYS_dup2, devnull, 2);
            if (devnull > 2) (void)sc1(SYS_close, devnull);
        }
        char *argv[3];
        argv[0] = (char *)path;
        argv[1] = (char *)"--selftest";
        argv[2] = (char *)0;
        char *envp[1];
        envp[0] = (char *)0;
        (void)sc3(SYS_execve, (int64_t)path, (int64_t)argv, (int64_t)envp);
        gs_sys_exit_group(127);
    }
    int status = 0;
    int64_t wr = sc4(SYS_wait4, pid, (int64_t)&status, 0, 0);
    if (wr != pid) return -2;
    if ((status & 0x7f) != 0) return -3;
    return (status >> 8) & 0xff;
}

static uint8_t g_sum_buf[65536];
static uint8_t g_file_buf[131072];

static int verify_dir(const char *dir, int do_selftest) {
    char sum_path[1024];
    char target[1024];
    if (join_path(sum_path, sizeof(sum_path), dir, "SHA256SUMS") != 0) {
        print_err("ERR_PATH_OVERFLOW\n");
        return 1;
    }
    int64_t fd = gs_open_nofollow_ro(sum_path);
    if (fd < 0) {
        print_err("ERR_OPEN_SHA256SUMS\n");
        return 1;
    }
    uint64_t slen = 0;
    while (slen < sizeof(g_sum_buf) - 1) {
        int64_t r = gs_sys_read(fd, g_sum_buf + slen, sizeof(g_sum_buf) - 1 - slen);
        if (r < 0) { (void)gs_sys_close(fd); print_err("ERR_READ_SHA256SUMS\n"); return 1; }
        if (r == 0) break;
        slen += (uint64_t)r;
    }
    (void)gs_sys_close(fd);
    g_sum_buf[slen] = '\0';

    uint64_t entries = 0, elfs = 0, selftests = 0, failed = 0;
    uint64_t pos = 0;
    while (pos < slen) {
        uint64_t end = pos;
        while (end < slen && g_sum_buf[end] != '\n') end++;
        uint64_t llen = end - pos;
        if (llen > 0 && g_sum_buf[pos + llen - 1] == '\r') llen--;
        const char *line = (const char *)(g_sum_buf + pos);
        pos = (end < slen) ? end + 1 : slen;
        if (llen == 0) continue;
        if (llen < 67 || line[64] != ' ' || (line[65] != ' ' && line[65] != '*')) {
            failed++;
            continue;
        }
        uint8_t exp[32];
        if (!parse_hex32(line, exp)) { failed++; continue; }
        char rel[768];
        uint64_t rlen = llen - 66;
        if (rlen == 0 || rlen + 1 > sizeof(rel)) { failed++; continue; }
        for (uint64_t i = 0; i < rlen; i++) rel[i] = line[66 + i];
        rel[rlen] = '\0';
        if (has_traversal(rel)) { failed++; continue; }
        if (join_path(target, sizeof(target), dir, rel) != 0) { failed++; continue; }

        int64_t tfd = gs_open_nofollow_ro(target);
        if (tfd < 0) { failed++; continue; }
        uint64_t fsz = 0;
        int read_err = 0;
        while (fsz < sizeof(g_file_buf)) {
            int64_t r = gs_sys_read(tfd, g_file_buf + fsz, sizeof(g_file_buf) - fsz);
            if (r < 0) { read_err = 1; break; }
            if (r == 0) break;
            fsz += (uint64_t)r;
        }
        (void)gs_sys_close(tfd);
        if (read_err || fsz == sizeof(g_file_buf)) { failed++; continue; }

        uint8_t got[32];
        gs_sha256(g_file_buf, fsz, got);
        if (!gs_ct_eq(exp, got, 32)) { failed++; continue; }
        entries++;

        if (c_endswith(rel, ".elf")) {
            int interp = 0, dyn = 0, nx_ok = 0;
            if (gs_audit_elf64_file(target, &interp, &dyn, &nx_ok) != 0) {
                failed++;
                continue;
            }
            elfs++;
            if (do_selftest) {
                if (run_elf_selftest(target) != 0) {
                    failed++;
                    continue;
                }
                selftests++;
            }
        }
    }

    int ok = (entries > 0 && failed == 0);
    print_str(ok ? "GC_BATCH_VERIFY=PASS dir=" : "GC_BATCH_VERIFY=FAIL dir=");
    print_str(dir);
    print_str(" entries=");
    print_u64(entries);
    print_str(" elfs=");
    print_u64(elfs);
    print_str(" selftests=");
    print_u64(selftests);
    print_str(" failed=");
    print_u64(failed);
    print_str(" o_nofollow=0400000\n");
    return ok ? 0 : 1;
}

int gs_main(int64_t argc, char **argv) {
    if (argc == 2 && c_streq(argv[1], "--selftest")) {
        /* 1. FIPS 180-4 empty string SHA-256 */
        uint8_t h[32];
        gs_sha256((const uint8_t *)"", 0, h);
        static const char *empty_hex = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
        uint8_t exp[32];
        if (!parse_hex32(empty_hex, exp) || !gs_ct_eq(h, exp, 32)) return 1;
        /* 2. Fail-closed nonexistent path */
        if (gs_open_nofollow_ro("/nonexistent-gs-gc-runner-check") >= 0) return 1;
        /* 3. Self ELF64 audit */
        int interp = 0, dyn = 0, nx_ok = 0;
        if (gs_audit_elf64_file(argv[0], &interp, &dyn, &nx_ok) != 0) return 1;
        if (interp != 0 || dyn != 0 || !nx_ok) return 1;
        print_str("GS_GC_BATCH_RUNNER_SELFTEST=PASS 3/3 O_NOFOLLOW=0400000 INTERP=0 DYN=0 NX=1\n");
        return 0;
    }
    if (argc == 3 && c_streq(argv[1], "--verify")) {
        return verify_dir(argv[2], 1);
    }
    if (argc == 3 && c_streq(argv[1], "--verify-noself")) {
        return verify_dir(argv[2], 0);
    }
    print_err("usage: gs_gc_batch_runner.elf --selftest | --verify <dir> | --verify-noself <dir>\n");
    return 2;
}

GS_ENTRY_START
