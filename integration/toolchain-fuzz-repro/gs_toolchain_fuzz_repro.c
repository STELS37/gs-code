#include <stdint.h>
#include <stddef.h>

#define SYS_read   0
#define SYS_write  1
#define SYS_open   2
#define SYS_close  3
#define SYS_fstat  5
#define SYS_pipe   22
#define SYS_dup2   33
#define SYS_fork   57
#define SYS_execve 59
#define SYS_exit   60
#define SYS_wait4  61
#define SYS_chdir  80
#define SYS_mkdir  83
#define SYS_rmdir  84
#define SYS_unlink 87
#define SYS_symlink 88
#define SYS_exit_group 231

#define O_RDONLY   0
#define O_WRONLY   1
#define O_CREAT    0100
#define O_TRUNC    01000
#define O_NOFOLLOW 0400000
#define O_CLOEXEC  02000000

#define S_IFMT     0170000
#define S_IFREG    0100000

static long sc1(long n, long a1) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}
static long sc2(long n, long a1, long a2) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
    return r;
}
static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static long sc4(long n, long a1, long a2, long a3, long a4) {
    long r;
    register long r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static size_t st_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int st_eq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static int mem_eq(const uint8_t *a, const uint8_t *b, size_t n) {
    for (size_t i = 0; i < n; i++) if (a[i] != b[i]) return 0;
    return 1;
}
static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)st_len(s)); }
static void put_e(const char *s) { sc3(SYS_write, 2, (long)s, (long)st_len(s)); }
static void put_u(uint64_t v) {
    char b[24];
    int i = 0;
    if (v == 0) { put_s("0"); return; }
    while (v > 0 && i < 23) { b[i++] = (char)('0' + (v % 10)); v /= 10; }
    char o[24];
    for (int j = 0; j < i; j++) o[j] = b[i - 1 - j];
    sc3(SYS_write, 1, (long)o, (long)i);
}

static int st_join(char *dst, size_t cap, const char *a, const char *b) {
    size_t la = st_len(a), lb = st_len(b);
    if (la + 1 + lb + 1 > cap) return 0;
    size_t pos = 0;
    for (size_t i = 0; i < la; i++) dst[pos++] = a[i];
    if (pos > 0 && dst[pos - 1] != '/') dst[pos++] = '/';
    for (size_t i = 0; i < lb; i++) dst[pos++] = b[i];
    dst[pos] = 0;
    return 1;
}

static uint16_t rd16(const uint8_t *p) {
    return (uint16_t)p[0] | ((uint16_t)p[1] << 8);
}
static uint32_t rd32(const uint8_t *p) {
    return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}
static uint64_t rd64(const uint8_t *p) {
    return (uint64_t)rd32(p) | ((uint64_t)rd32(p + 4) << 32);
}

/* Strictly open regular file with O_NOFOLLOW and verify ELF64 static zero-libc hygiene */
static int check_elf_hygiene(const char *path) {
    long fd = sc3(SYS_open, (long)path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return 0;

    uint8_t stbuf[144];
    for (int i = 0; i < 144; i++) stbuf[i] = 0;
    if (sc2(SYS_fstat, fd, (long)stbuf) < 0) { sc1(SYS_close, fd); return 0; }
    uint32_t mode = rd32(stbuf + 24);
    uint64_t fsz = rd64(stbuf + 48);
    if ((mode & S_IFMT) != S_IFREG || fsz < 64) { sc1(SYS_close, fd); return 0; }

    uint8_t eh[64];
    long n = sc3(SYS_read, fd, (long)eh, 64);
    if (n != 64) { sc1(SYS_close, fd); return 0; }
    if (eh[0] != 0x7f || eh[1] != 'E' || eh[2] != 'L' || eh[3] != 'F') { sc1(SYS_close, fd); return 0; }
    if (eh[4] != 2 || eh[5] != 1) { sc1(SYS_close, fd); return 0; } /* ELF64 LE */
    if (rd16(eh + 18) != 62) { sc1(SYS_close, fd); return 0; }       /* EM_X86_64 */

    uint64_t e_phoff = rd64(eh + 32);
    uint16_t e_phentsize = rd16(eh + 54);
    uint16_t e_phnum = rd16(eh + 56);
    if (e_phentsize < 56 || e_phnum == 0 || e_phnum > 64) { sc1(SYS_close, fd); return 0; }
    if (e_phoff + (uint64_t)e_phentsize * e_phnum > fsz) { sc1(SYS_close, fd); return 0; }

    /* Read phdrs by reopening or sequential lseek (SYS_lseek = 8) */
    if (sc3(8, fd, (long)e_phoff, 0) < 0) { sc1(SYS_close, fd); return 0; }
    for (uint16_t i = 0; i < e_phnum; i++) {
        uint8_t ph[64];
        if (sc3(SYS_read, fd, (long)ph, e_phentsize) != e_phentsize) { sc1(SYS_close, fd); return 0; }
        uint32_t p_type = rd32(ph);
        if (p_type == 3 /* PT_INTERP */ || p_type == 2 /* PT_DYNAMIC */) {
            sc1(SYS_close, fd);
            return 0;
        }
    }
    sc1(SYS_close, fd);
    return 1;
}

typedef struct {
    int exit_code;
    int signaled;
    int term_sig;
    size_t out_len;
    uint8_t out[4096];
} RunResult;

static int run_cmd_in_cwd(const char *cwd, const char *exe, char *const argv[], RunResult *res) {
    res->exit_code = -1;
    res->signaled = 0;
    res->term_sig = 0;
    res->out_len = 0;

    int pfd[2] = { -1, -1 };
    if (sc1(SYS_pipe, (long)pfd) < 0) return 0;

    long pid = sc1(SYS_fork, 0);
    if (pid < 0) {
        sc1(SYS_close, pfd[0]);
        sc1(SYS_close, pfd[1]);
        return 0;
    }
    if (pid == 0) {
        sc1(SYS_close, pfd[0]);
        sc2(SYS_dup2, pfd[1], 1);
        sc2(SYS_dup2, pfd[1], 2);
        sc1(SYS_close, pfd[1]);
        if (cwd && cwd[0]) {
            if (sc1(SYS_chdir, (long)cwd) < 0) sc1(SYS_exit_group, 125);
        }
        char *empty_envp[1] = { NULL };
        sc3(SYS_execve, (long)exe, (long)argv, (long)empty_envp);
        sc1(SYS_exit_group, 127);
    }

    sc1(SYS_close, pfd[1]);
    size_t total = 0;
    while (total < sizeof(res->out)) {
        long r = sc3(SYS_read, pfd[0], (long)(res->out + total), (long)(sizeof(res->out) - total));
        if (r <= 0) break;
        total += (size_t)r;
    }
    res->out_len = total;
    sc1(SYS_close, pfd[0]);

    int status = 0;
    long w = sc4(SYS_wait4, pid, (long)&status, 0, 0);
    if (w < 0) return 0;
    if ((status & 0x7f) == 0) {
        res->exit_code = (status >> 8) & 0xff;
    } else {
        res->signaled = 1;
        res->term_sig = status & 0x7f;
    }
    return 1;
}

static int write_file_bytes(const char *path, const uint8_t *buf, size_t len) {
    long fd = sc3(SYS_open, (long)path, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW | O_CLOEXEC, 0600);
    if (fd < 0) return 0;
    size_t off = 0;
    while (off < len) {
        long w = sc3(SYS_write, fd, (long)(buf + off), (long)(len - off));
        if (w <= 0) { sc1(SYS_close, fd); return 0; }
        off += (size_t)w;
    }
    sc1(SYS_close, fd);
    return 1;
}

static const char *HYGIENE_TARGETS[20] = {
    "src/generated/gs-native-linux.elf",
    "src/generated/native-source-compiler-linux.elf",
    "src/generated/native-source-inventory-builder-linux.elf",
    "src/generated/native-source-inventory-resolver-linux.elf",
    "src/generated/native-record-emitter-linux.elf",
    "src/generated/native-record-projector-linux.elf",
    "src/generated/native-record-elf-linker-linux.elf",
    "src/generated/native-elf-scalar-link-linux.elf",
    "src/generated/native-compression-linux.elf",
    "src/generated/native-wire-linux.elf",
    "integration/native-runtime-dispatch/gs_nr_dispatch.elf",
    "integration/native-runtime-engines/source_language/gs_nr_source_lang.elf",
    "integration/native-runtime-engines/proof_linear/gs_nr_proof_linear.elf",
    "integration/native-runtime-engines/machine/gs_nr_machine.elf",
    "integration/native-runtime-engines-part2/tensor/gs_nr_tensor.elf",
    "integration/native-runtime-engines-part2/state/gs_nr_state.elf",
    "integration/native-runtime-engines-part2/storage_journal/gs_nr_storage_journal.elf",
    "integration/native-runtime-engines-other/crypto_codec/gs_nr_crypto_codec.elf",
    "integration/native-runtime-engines-other/compiler_rewrite/gs_nr_compiler_rewrite.elf",
    "integration/gso-cache-zero-libc/gs_gso_cache_gate.elf"
};

static const char *DOMAINS[15] = {
    "source_language", "proof_linear", "machine", "tensor", "state",
    "app_runtime", "storage_journal", "raster_visual", "physical",
    "algebra_poly", "crypto_codec", "collections_seq", "graph_dataflow",
    "module_policy", "compiler_rewrite"
};

static int g_crashes = 0;
static int g_non_det = 0;

static int test_cross_cwd(const char *cwd_a, const char *cwd_b,
                          const char *exe, char *const argv[],
                          int expect_zero, const char *label) {
    RunResult ra, rb;
    if (!run_cmd_in_cwd(cwd_a, exe, argv, &ra) || !run_cmd_in_cwd(cwd_b, exe, argv, &rb)) {
        put_e("FAIL_SPAWN "); put_e(label); put_e("\n");
        return 0;
    }
    if (ra.signaled || rb.signaled) {
        g_crashes++;
        put_e("FAIL_SIGNAL "); put_e(label); put_e("\n");
        return 0;
    }
    if (ra.exit_code != rb.exit_code || ra.out_len != rb.out_len || !mem_eq(ra.out, rb.out, ra.out_len)) {
        g_non_det++;
        put_e("FAIL_NONDET "); put_e(label); put_e("\n");
        return 0;
    }
    if (expect_zero && ra.exit_code != 0) {
        put_e("FAIL_EXPECT_ZERO "); put_e(label); put_e("\n");
        return 0;
    }
    if (!expect_zero && ra.exit_code == 0) {
        put_e("FAIL_OPEN_NEGATIVE "); put_e(label); put_e("\n");
        return 0;
    }
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && st_eq(argv[1], "--selftest")) {
        put_s("TOOLCHAIN_FUZZ_REPRO_SELFTEST_OK o_nofollow=0400000 env=empty\n");
        return 0;
    }
    const char *repo_root = "/srv/worktrees/gs-code/toolchain-fuzz-repro";
    if (argc >= 3 && st_eq(argv[1], "--root")) {
        repo_root = argv[2];
        if (!repo_root[0] || repo_root[0] != '/') {
            put_e("ERR_ROOT_ABS\n");
            return 2;
        }
        for (size_t i = 0; repo_root[i]; i++) {
            if ((i == 0 || repo_root[i - 1] == '/') && repo_root[i] == '.' && repo_root[i + 1] == '.' &&
                (repo_root[i + 2] == '/' || repo_root[i + 2] == '\0')) {
                put_e("ERR_ROOT_TRAVERSAL\n");
                return 2;
            }
        }
    }

    char path[512], int_root[512], trav_root[512], dispatch_elf[512], driver_elf[512], comp_elf[512];
    if (!st_join(int_root, sizeof(int_root), repo_root, "integration") ||
        !st_join(trav_root, sizeof(trav_root), repo_root, "integration/../integration") ||
        !st_join(dispatch_elf, sizeof(dispatch_elf), repo_root, "integration/native-runtime-dispatch/gs_nr_dispatch.elf") ||
        !st_join(driver_elf, sizeof(driver_elf), repo_root, "src/generated/gs-native-linux.elf") ||
        !st_join(comp_elf, sizeof(comp_elf), repo_root, "src/generated/native-source-compiler-linux.elf")) {
        put_e("ERR_PATH_LEN\n");
        return 2;
    }

    /* 1. ELF64 static zero-libc hygiene */
    int hyg_ok = 0;
    for (int i = 0; i < 20; i++) {
        if (!st_join(path, sizeof(path), repo_root, HYGIENE_TARGETS[i])) continue;
        if (check_elf_hygiene(path)) {
            hyg_ok++;
        } else {
            put_e("FAIL_HYGIENE "); put_e(HYGIENE_TARGETS[i]); put_e("\n");
        }
    }

    /* 2. Synthetic fuzz sandbox */
    const char *cwd_a = "/tmp/gs-fuzz-cwd-a";
    const char *cwd_b = "/tmp/gs-fuzz-cwd-b";
    const char *bad_gs = "/tmp/gs-fuzz-cwd-a/bad.gs";
    const char *empty_gs = "/tmp/gs-fuzz-cwd-a/empty.gs";
    const char *decoy_gs = "/tmp/gs-fuzz-cwd-a/decoy.gs";
    const char *sym_gs = "/tmp/gs-fuzz-cwd-a/sym.gs";

    sc2(SYS_mkdir, (long)cwd_a, 0700);
    sc2(SYS_mkdir, (long)cwd_b, 0700);
    const uint8_t bad_bytes[4] = { 0x00, 0xff, 0xfe, 0x01 };
    const uint8_t decoy_bytes[16] = "synthetic-decoy\n";
    write_file_bytes(bad_gs, bad_bytes, 4);
    write_file_bytes(empty_gs, (const uint8_t *)"", 0);
    write_file_bytes(decoy_gs, decoy_bytes, 16);
    sc1(SYS_unlink, (long)sym_gs);
    sc2(SYS_symlink, (long)decoy_gs, (long)sym_gs);

    /* 3. Cross-cwd positive selftests on all 15 runtime engines via dispatcher */
    int eng_ok = 0;
    for (int i = 0; i < 15; i++) {
        char *a[] = { dispatch_elf, "--root", int_root, (char *)DOMAINS[i], "--selftest", NULL };
        if (test_cross_cwd(cwd_a, cwd_b, dispatch_elf, a, 1, DOMAINS[i])) {
            eng_ok++;
        }
    }

    /* 4. Fuzz & security negatives (20 checks) */
    int neg_ok = 0;
    char big_arg[301];
    for (int i = 0; i < 300; i++) big_arg[i] = 'A';
    big_arg[300] = 0;

    char *d_noargs[]   = { dispatch_elf, NULL };
    char *d_bogus[]    = { dispatch_elf, "bogus-domain", NULL };
    char *d_empty[]    = { dispatch_elf, "", NULL };
    char *d_big[]      = { dispatch_elf, big_arg, NULL };
    char *d_rel[]      = { dispatch_elf, "--root", "relative/path", "source_language", "--selftest", NULL };
    char *d_trav1[]    = { dispatch_elf, "--root", trav_root, "source_language", "--selftest", NULL };
    char *d_trav2[]    = { dispatch_elf, "--root", "/../tmp", "source_language", "--selftest", NULL };
    char *d_sym[]      = { dispatch_elf, (char *)sym_gs, NULL };

    neg_ok += test_cross_cwd(cwd_a, cwd_b, dispatch_elf, d_noargs, 0, "dispatch_noargs");
    neg_ok += test_cross_cwd(cwd_a, cwd_b, dispatch_elf, d_bogus,  0, "dispatch_bogus");
    neg_ok += test_cross_cwd(cwd_a, cwd_b, dispatch_elf, d_empty,  0, "dispatch_empty");
    neg_ok += test_cross_cwd(cwd_a, cwd_b, dispatch_elf, d_big,    0, "dispatch_oversize");
    neg_ok += test_cross_cwd(cwd_a, cwd_b, dispatch_elf, d_rel,    0, "dispatch_rel_root");
    neg_ok += test_cross_cwd(cwd_a, cwd_b, dispatch_elf, d_trav1,  0, "dispatch_trav_root1");
    neg_ok += test_cross_cwd(cwd_a, cwd_b, dispatch_elf, d_trav2,  0, "dispatch_trav_root2");
    neg_ok += test_cross_cwd(cwd_a, cwd_b, dispatch_elf, d_sym,    0, "dispatch_sym_domain");

    char *g_noargs[]   = { driver_elf, NULL };
    char *g_bogus[]    = { driver_elf, "--bogus", NULL };
    char *g_bad[]      = { driver_elf, (char *)bad_gs, NULL };
    char *g_empty[]    = { driver_elf, (char *)empty_gs, NULL };
    char *g_miss[]     = { driver_elf, "/tmp/gs-fuzz-cwd-a/nonexistent_999.gs", NULL };
    char *g_trav[]     = { driver_elf, "../gs-fuzz-cwd-a/bad.gs", NULL };
    char *g_sym[]      = { driver_elf, (char *)sym_gs, NULL };

    neg_ok += test_cross_cwd(cwd_a, cwd_b, driver_elf, g_noargs, 0, "driver_noargs");
    neg_ok += test_cross_cwd(cwd_a, cwd_b, driver_elf, g_bogus,  0, "driver_bogus");
    neg_ok += test_cross_cwd(cwd_a, cwd_b, driver_elf, g_bad,    0, "driver_bad_bytes");
    neg_ok += test_cross_cwd(cwd_a, cwd_b, driver_elf, g_empty,  0, "driver_empty_file");
    neg_ok += test_cross_cwd(cwd_a, cwd_b, driver_elf, g_miss,   0, "driver_missing");
    neg_ok += test_cross_cwd(cwd_a, cwd_b, driver_elf, g_trav,   0, "driver_rel_trav");
    neg_ok += test_cross_cwd(cwd_a, cwd_b, driver_elf, g_sym,    0, "driver_symlink");

    char *c_noargs[]   = { comp_elf, NULL };
    char *c_bad[]      = { comp_elf, (char *)bad_gs, NULL };
    char *c_empty[]    = { comp_elf, (char *)empty_gs, NULL };
    char *c_miss[]     = { comp_elf, "/tmp/gs-fuzz-cwd-a/nonexistent_999.gs", NULL };
    char *c_sym[]      = { comp_elf, (char *)sym_gs, NULL };

    neg_ok += test_cross_cwd(cwd_a, cwd_b, comp_elf, c_noargs, 0, "compiler_noargs");
    neg_ok += test_cross_cwd(cwd_a, cwd_b, comp_elf, c_bad,    0, "compiler_bad_bytes");
    neg_ok += test_cross_cwd(cwd_a, cwd_b, comp_elf, c_empty,  0, "compiler_empty_file");
    neg_ok += test_cross_cwd(cwd_a, cwd_b, comp_elf, c_miss,   0, "compiler_missing");
    neg_ok += test_cross_cwd(cwd_a, cwd_b, comp_elf, c_sym,    0, "compiler_symlink");

    /* Cleanup sandbox */
    sc1(SYS_unlink, (long)sym_gs);
    sc1(SYS_unlink, (long)decoy_gs);
    sc1(SYS_unlink, (long)empty_gs);
    sc1(SYS_unlink, (long)bad_gs);
    sc1(SYS_rmdir, (long)cwd_a);
    sc1(SYS_rmdir, (long)cwd_b);

    int ok = (hyg_ok == 20 && eng_ok == 15 && neg_ok == 20 && g_crashes == 0 && g_non_det == 0);
    put_s(ok ? "TOOLCHAIN_FUZZ_REPRO_PASS" : "TOOLCHAIN_FUZZ_REPRO_FAIL");
    put_s(" elf_hygiene="); put_u((uint64_t)hyg_ok); put_s("/20");
    put_s(" cross_cwd_engines="); put_u((uint64_t)eng_ok); put_s("/15");
    put_s(" fuzz_neg="); put_u((uint64_t)neg_ok); put_s("/20");
    put_s(" crashes="); put_u((uint64_t)g_crashes);
    put_s(" non_det="); put_u((uint64_t)g_non_det);
    put_s(" o_nofollow=0400000 env=empty\n");
    return ok ? 0 : 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
