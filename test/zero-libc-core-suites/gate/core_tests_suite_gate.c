/* Standalone zero-libc ELF64 unified acceptance gate for
 * test/zero-libc-core-suites (all 29 landed suites: phase 1
 * linux_regions_core_harness + phase2..phase29).
 * Links selfhost-pure-gs/runtime/gs_rt_{fs,arena,proc,crypto}.s.
 */

typedef unsigned char uint8_t;
typedef unsigned short uint16_t;
typedef unsigned int uint32_t;
typedef unsigned long uint64_t;
typedef long int64_t;
typedef int int32_t;

#define AT_FDCWD   (-100)
#define O_RDONLY   0
#define O_WRONLY   1
#define O_NOFOLLOW 0400000
#define S_IFMT     0170000U
#define S_IFREG    0100000U
#define EXEC_BITS  0111U

#define PT_DYNAMIC 2U
#define PT_INTERP  3U

#define FILE_BUF_CAP 131072UL
#define PATH_BUF_CAP 512UL
#define OUT_BUF_CAP  8192UL

#define SUITE_COUNT 29U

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
    uint64_t st_atime;
    uint64_t st_atime_ns;
    uint64_t st_mtime;
    uint64_t st_mtime_ns;
    uint64_t st_ctime;
    uint64_t st_ctime_ns;
    int64_t  __unused[3];
};

typedef struct {
    uint32_t phase_num;
    int64_t  expected_size;
    const char *rel_path;
    const char *expected_sha256;
} SuiteEntry;

/* Runtime primitives from selfhost-pure-gs/runtime/gs_rt_{fs,proc,crypto}.s */
extern int64_t gs_sys_openat(int64_t dirfd, const char *path, int64_t flags, int64_t mode);
extern int64_t gs_sys_read(int64_t fd, void *buf, uint64_t count);
extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t count);
extern int64_t gs_sys_close(int64_t fd);
extern int64_t gs_sys_fstat(int64_t fd, struct linux_stat *st);
extern int64_t gs_sys_fork(void);
extern int64_t gs_sys_execve(const char *path, char *const argv[], char *const envp[]);
extern int64_t gs_sys_wait4(int64_t pid, int32_t *wstatus, int64_t options, void *rusage);
extern void    gs_sys_exit_group(int64_t code) __attribute__((noreturn));
extern void    gs_sha256(const uint8_t *data, uint64_t len, uint8_t out[32]);

static inline int64_t sys_dup2(int64_t oldfd, int64_t newfd) {
    int64_t ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(33L), "D"(oldfd), "S"(newfd)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static uint8_t g_file_buf[FILE_BUF_CAP];
static char    g_path_buf[PATH_BUF_CAP];
static char    g_out_buf[OUT_BUF_CAP];
static uint64_t g_out_len;

static uint64_t c_strlen(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static int c_streq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static void out_reset(void) {
    g_out_len = 0;
}

static void out_str(const char *s) {
    while (*s && g_out_len + 1 < OUT_BUF_CAP) {
        g_out_buf[g_out_len++] = *s++;
    }
}

static void out_u64(uint64_t v) {
    char tmp[32];
    int n = 0;
    if (v == 0) {
        tmp[n++] = '0';
    } else {
        while (v > 0) {
            tmp[n++] = (char)('0' + (v % 10));
            v /= 10;
        }
    }
    while (n > 0 && g_out_len + 1 < OUT_BUF_CAP) {
        g_out_buf[g_out_len++] = tmp[--n];
    }
}

static void out_flush(int64_t fd) {
    if (g_out_len > 0) {
        (void)gs_sys_write_all(fd, g_out_buf, g_out_len);
        g_out_len = 0;
    }
}

static uint16_t rd_u16_le(const uint8_t *p) {
    return (uint16_t)p[0] | ((uint16_t)p[1] << 8);
}

static uint32_t rd_u32_le(const uint8_t *p) {
    return (uint32_t)p[0] |
           ((uint32_t)p[1] << 8) |
           ((uint32_t)p[2] << 16) |
           ((uint32_t)p[3] << 24);
}

static uint64_t rd_u64_le(const uint8_t *p) {
    return (uint64_t)rd_u32_le(p) | ((uint64_t)rd_u32_le(p + 4) << 32);
}

static void to_hex_lower(const uint8_t in[32], char out[65]) {
    static const char hex[] = "0123456789abcdef";
    for (int i = 0; i < 32; i++) {
        out[i * 2]     = hex[(in[i] >> 4) & 0x0f];
        out[i * 2 + 1] = hex[in[i] & 0x0f];
    }
    out[64] = '\0';
}

static int parse_u32(const char *s, uint32_t *out) {
    if (!s || !*s) return 0;
    uint64_t v = 0;
    for (const char *p = s; *p; p++) {
        if (*p < '0' || *p > '9') return 0;
        v = v * 10 + (uint64_t)(*p - '0');
        if (v > 0xffffffffUL) return 0;
    }
    *out = (uint32_t)v;
    return 1;
}

static int join_path(const char *root, const char *rel, char *dst, uint64_t cap) {
    uint64_t rl = c_strlen(root);
    uint64_t sl = c_strlen(rel);
    int need_slash = (rl > 0 && root[rl - 1] != '/');
    if (rl + (uint64_t)need_slash + sl + 1 > cap) return 0;
    uint64_t pos = 0;
    for (uint64_t i = 0; i < rl; i++) dst[pos++] = root[i];
    if (need_slash) dst[pos++] = '/';
    for (uint64_t i = 0; i < sl; i++) dst[pos++] = rel[i];
    dst[pos] = '\0';
    return 1;
}

/* Returns 0 if static zero-libc ELF64 x86-64 (INTERP=0 DYN_SEC=0 NEEDED=0). */
static int check_elf64_static(const uint8_t *buf, uint64_t len, uint32_t *out_interp, uint32_t *out_dyn) {
    if (len < 64) return 1;
    if (buf[0] != 0x7f || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') return 2;
    if (buf[4] != 2) return 3; /* EI_CLASS != ELFCLASS64 */
    if (buf[5] != 1) return 4; /* EI_DATA  != ELFDATA2LSB */
    uint16_t e_machine   = rd_u16_le(buf + 18);
    uint64_t e_phoff     = rd_u64_le(buf + 32);
    uint16_t e_phentsize = rd_u16_le(buf + 54);
    uint16_t e_phnum     = rd_u16_le(buf + 56);
    if (e_machine != 62) return 5; /* EM_X86_64 */
    if (e_phentsize < 56 || e_phnum == 0) return 6;
    uint64_t ph_end = e_phoff + (uint64_t)e_phentsize * (uint64_t)e_phnum;
    if (ph_end < e_phoff || ph_end > len) return 7;
    uint32_t n_interp = 0;
    uint32_t n_dyn = 0;
    for (uint16_t i = 0; i < e_phnum; i++) {
        const uint8_t *ph = buf + e_phoff + (uint64_t)i * e_phentsize;
        uint32_t p_type = rd_u32_le(ph);
        if (p_type == PT_INTERP)  n_interp++;
        if (p_type == PT_DYNAMIC) n_dyn++;
    }
    if (out_interp) *out_interp = n_interp;
    if (out_dyn)    *out_dyn = n_dyn;
    if (n_interp != 0 || n_dyn != 0) return 8;
    return 0;
}

static int read_and_verify_file(const char *path, int64_t expected_size, const char *expected_sha256, const char **err_reason) {
    /* O_RDONLY | O_NOFOLLOW to reject symlinks fail-closed */
    int64_t fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) {
        *err_reason = "open_failed";
        return 0;
    }
    struct linux_stat st;
    if (gs_sys_fstat(fd, &st) < 0) {
        (void)gs_sys_close(fd);
        *err_reason = "fstat_failed";
        return 0;
    }
    if ((st.st_mode & S_IFMT) != S_IFREG) {
        (void)gs_sys_close(fd);
        *err_reason = "not_regular_file";
        return 0;
    }
    if ((st.st_mode & EXEC_BITS) == 0) {
        (void)gs_sys_close(fd);
        *err_reason = "not_executable";
        return 0;
    }
    if (st.st_size <= 0 || (uint64_t)st.st_size > FILE_BUF_CAP) {
        (void)gs_sys_close(fd);
        *err_reason = "size_out_of_range";
        return 0;
    }
    if (expected_size >= 0 && st.st_size != expected_size) {
        (void)gs_sys_close(fd);
        *err_reason = "size_mismatch";
        return 0;
    }
    uint64_t total = 0;
    while (total < (uint64_t)st.st_size) {
        int64_t n = gs_sys_read(fd, g_file_buf + total, (uint64_t)st.st_size - total);
        if (n <= 0) {
            (void)gs_sys_close(fd);
            *err_reason = "read_failed";
            return 0;
        }
        total += (uint64_t)n;
    }
    (void)gs_sys_close(fd);

    uint32_t n_interp = 0, n_dyn = 0;
    if (check_elf64_static(g_file_buf, total, &n_interp, &n_dyn) != 0) {
        *err_reason = "elf_header_invalid";
        return 0;
    }

    uint8_t digest[32];
    char hex[65];
    gs_sha256(g_file_buf, total, digest);
    to_hex_lower(digest, hex);
    if (!c_streq(hex, expected_sha256)) {
        *err_reason = "sha256_mismatch";
        return 0;
    }
    *err_reason = "ok";
    return 1;
}

static int run_selftest_empty_env(const char *path, const char **err_reason) {
    int64_t pid = gs_sys_fork();
    if (pid < 0) {
        *err_reason = "fork_failed";
        return 0;
    }
    if (pid == 0) {
        int64_t devnull_w = gs_sys_openat(AT_FDCWD, "/dev/null", O_WRONLY, 0);
        if (devnull_w >= 0) {
            (void)sys_dup2(devnull_w, 1);
            (void)sys_dup2(devnull_w, 2);
            if (devnull_w > 2) (void)gs_sys_close(devnull_w);
        }
        int64_t devnull_r = gs_sys_openat(AT_FDCWD, "/dev/null", O_RDONLY, 0);
        if (devnull_r >= 0) {
            (void)sys_dup2(devnull_r, 0);
            if (devnull_r > 2) (void)gs_sys_close(devnull_r);
        }
        char *const argv[] = { (char *)path, (char *)"--selftest", (char *)0 };
        char *const empty_envp[] = { (char *)0 };
        (void)gs_sys_execve(path, argv, empty_envp);
        gs_sys_exit_group(127);
    }

    int32_t wstatus = 0;
    int64_t wr = gs_sys_wait4(pid, &wstatus, 0, (void *)0);
    if (wr < 0) {
        *err_reason = "wait4_failed";
        return 0;
    }
    int exited = ((wstatus & 0x7f) == 0);
    int exit_code = (wstatus >> 8) & 0xff;
    if (!exited || exit_code != 0) {
        *err_reason = "exec_nonzero";
        return 0;
    }
    *err_reason = "ok";
    return 1;
}

static const SuiteEntry k_suites[SUITE_COUNT] = {
    {  1, 8944, "linux_regions_core_harness/linux_regions_core_harness.elf",       "733852cc5c93e4aa99d1dcb6f9bc45e8b4b2030261ed61f05d81e5e8e90e45b1" },
    {  2, 8896, "phase2/record_seq_demand_harness.elf",                            "ca6874216e3f36dc60207dd43553a89fad57d22fffef6a287b633aea11c7614f" },
    {  3, 8880, "phase3/owned_sequence_core_harness.elf",                          "51c8e9534e35b542a6f0c57d15093940771c413ec3263718df4cad8ba3853711" },
    {  4, 8864, "phase4/constructive_linear_core_harness.elf",                     "ea30adf817300d38f9287fcc96c6fa5c5f53690db772057b81c549b9a9f9832d" },
    {  5, 8784, "phase5/row_table_page_core_harness.elf",                          "93ea3ce27cd0796ff2e581f7f135c812dba49086702a9dee9d40e6ed9790e61b" },
    {  6, 8808, "phase6/raster_algebra_core_harness.elf",                          "0a99c263cefdd6e4b6c98e2236104cba3a66ce317998604a8cd8a640b64ac54d" },
    {  7, 8824, "phase7/tensor_gguf_core_harness.elf",                             "cbea93bdb59eeadc315eb7996423c529a74386df413187fe5f0844f0d3e06955" },
    {  8, 8736, "phase8/collaboration_core_harness.elf",                           "a28b7b3b80ff775c67629febd71ffd5e0b2201e250245fd9b32f33827b975a3b" },
    {  9, 8776, "phase9/evolution_learned_core_harness.elf",                       "ec679ebf2caa2698f0ebe83f8895543d40918ef46cfd5774e6366ec627e61ae7" },
    { 10, 8768, "phase10/native_repair_core_harness.elf",                          "ab53478d0307d8e8bfdd476d420802d6d47b62b35b7c9a9af6bfdf9f978c09e6" },
    { 11, 8776, "phase11/native_program_index_core_harness.elf",                   "224868e9f3817fec31a915624d58f3ff512c4ed1a9f12ed1eb822487885699d7" },
    { 12, 8768, "phase12/native_source_compiler_core_harness.elf",                 "a0d4934bed64bbaff50b2b307e64a660a9037ee81dd726587ee6203ee5dc3bfd" },
    { 13, 8768, "phase13/native_relation_inc_core_harness.elf",                    "02b27ec7d5f57253fd75acfe748c70897538f6b658879b1fa81a4f1e2f263c39" },
    { 14, 8760, "phase14/native_task_goals_core_harness.elf",                      "7d4ee2eae5cba5e69a30fcaa4e2f388dea38bf0c812b3f1f9484a830b763f364" },
    { 15, 8720, "phase15/native_state_core_harness.elf",                           "ff97f56e56a970a5f3f8d3117f90ca4e08f09b229714e1c0396fdfe7987d2523" },
    { 16, 8784, "phase16/native_memory_fragments_core_harness.elf",                "91b6dc87692a2eb3ec10befa8e2a10d72a07ccaa6477f70c42d1d161c762ce15" },
    { 17, 8816, "phase17/native_computation_core_harness.elf",                     "9ad9052e6e7a1b090815ed3cb696a920819b6789c380ffe89af7eeb2c5726063" },
    { 18, 8776, "phase18/native_app_composition_core_harness.elf",                 "a21aab57738b9dd1e112481251a423356dd9011a13170d4394c69418ad768294" },
    { 19, 8760, "phase19/native_knowledge_core_harness.elf",                       "03f925cc190bd00501081fe192681d60f4c2edae57eddfe412b03d5ebaa8bd82" },
    { 20, 8768, "phase20/native_physical_core_harness.elf",                        "3963f444c3e669e1d0d474ce2dd9bde40f699ce0922706a836bfba1462639c83" },
    { 21, 8760, "phase21/native_state_tree_core_harness.elf",                      "03d8ce5fb728002bcb7d011393f2b94cec5e640aef3694e33256d384bba381dc" },
    { 22, 8768, "phase22/native_crypto_pq_core_harness.elf",                       "3484ab91d5e8bf6e3bc7db24314eae329d3ad89cda55942feb0737f967791788" },
    { 23, 8784, "phase23/native_primary_directory_core_harness.elf",               "fdb376d8811e0a0a71c81eea8c53bafd31763d708ebbf69ce43ea09d32be3994" },
    { 24, 9000, "phase24/migration_core_harness.elf",                              "a37fd7e56e799544047791ffc91457ba3266d46fdbd940e5e7f8d469ffce5fcf" },
    { 25, 9104, "phase25/native_http1_core_harness.elf",                           "e18e308540a578f5e067ca73c12e811fbad1088deac47b16f1833f5a32dad795" },
    { 26, 8736, "phase26/shared_capture_core_harness.elf",                         "135bb3164ee9cf4ec62a0b5efac5f32448117843fd5922984581d42cf277cf3c" },
    { 27, 8744, "phase27/native_model_source_core_harness.elf",                    "4a469fc82f8b0905e0ffa4d24ac31534861f7aa935e89c5649ff69e0ce763e03" },
    { 28, 8768, "phase28/native_relations_constraints_core_harness.elf",           "48233bcfa1ba8d941b1df5dd482d592f2f847899360bc6d90bcb144a25818a1e" },
    { 29, 8768, "phase29/native_collection_opt_core_harness.elf",                  "9427d26a96f487cab7e7e70e0dc0cc45a2902b686a9d1c3106556d26d5553e46" },
};

static int run_selftest(void) {
    uint8_t digest[32];
    char hex[65];
    gs_sha256((const uint8_t *)"abc", 3, digest);
    to_hex_lower(digest, hex);
    if (!c_streq(hex, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")) {
        out_reset();
        out_str("{\"ok\":false,\"reason\":\"sha256_abc_mismatch\"}\n");
        out_flush(2);
        return 3;
    }

    uint8_t synth[128];
    for (int i = 0; i < 128; i++) synth[i] = 0;
    synth[0] = 0x7f; synth[1] = 'E'; synth[2] = 'L'; synth[3] = 'F';
    synth[4] = 2; synth[5] = 1;
    synth[18] = 62;
    synth[32] = 64;
    synth[54] = 56;
    synth[56] = 1;
    synth[64] = 1; /* PT_LOAD */
    uint32_t ni = 99, nd = 99;
    if (check_elf64_static(synth, 128, &ni, &nd) != 0 || ni != 0 || nd != 0) {
        out_reset();
        out_str("{\"ok\":false,\"reason\":\"synth_valid_elf_failed\"}\n");
        out_flush(2);
        return 3;
    }
    synth[64] = PT_INTERP;
    if (check_elf64_static(synth, 128, &ni, &nd) == 0 || ni != 1) {
        out_reset();
        out_str("{\"ok\":false,\"reason\":\"synth_interp_not_rejected\"}\n");
        out_flush(2);
        return 3;
    }

    out_reset();
    out_str("{\"ok\":true,\"mode\":\"selftest\",\"suites\":29,\"sha256_kat\":\"ok\",\"elf_neg\":\"ok\"}\n");
    out_flush(1);
    return 0;
}

int main_entry(int argc, char **argv) {
    static const char default_root[] = "/srv/projects/gs-code/test/zero-libc-core-suites";
    if (argc < 2) {
        out_reset();
        out_str("{\"ok\":false,\"reason\":\"missing_mode\"}\n");
        out_flush(2);
        return 2;
    }

    if (c_streq(argv[1], "--selftest") && argc == 2) {
        return run_selftest();
    }

    if (c_streq(argv[1], "--check-file") && argc == 4) {
        const char *reason = "unknown";
        int ok = read_and_verify_file(argv[2], -1, argv[3], &reason);
        out_reset();
        if (ok) {
            out_str("{\"ok\":true,\"reason\":\"ok\"}\n");
        } else {
            out_str("{\"ok\":false,\"reason\":\"");
            out_str(reason);
            out_str("\"}\n");
        }
        out_flush(ok ? 1 : 2);
        return ok ? 0 : 3;
    }

    if (c_streq(argv[1], "--verify-phase") && (argc == 3 || argc == 4)) {
        uint32_t pn = 0;
        if (!parse_u32(argv[2], &pn) || pn < 1 || pn > SUITE_COUNT) {
            out_reset();
            out_str("{\"ok\":false,\"reason\":\"invalid_phase\"}\n");
            out_flush(2);
            return 2;
        }
        const char *root = (argc == 4) ? argv[3] : default_root;
        const SuiteEntry *e = &k_suites[pn - 1];
        const char *reason = "ok";
        int ok = 0;
        if (!join_path(root, e->rel_path, g_path_buf, PATH_BUF_CAP)) {
            reason = "path_too_long";
        } else if (read_and_verify_file(g_path_buf, e->expected_size, e->expected_sha256, &reason)) {
            ok = run_selftest_empty_env(g_path_buf, &reason);
        }
        out_reset();
        out_str(ok ? "{\"ok\":true,\"phase\":" : "{\"ok\":false,\"phase\":");
        out_u64(pn);
        out_str(",\"reason\":\"");
        out_str(reason);
        out_str("\"}\n");
        out_flush(ok ? 1 : 2);
        return ok ? 0 : 3;
    }

    if (c_streq(argv[1], "--verify-all") && (argc == 2 || argc == 3)) {
        const char *root = (argc == 3) ? argv[2] : default_root;
        uint32_t passed = 0;
        uint32_t failed = 0;
        uint32_t first_fail_phase = 0;
        const char *first_fail_reason = "ok";

        for (uint32_t i = 0; i < SUITE_COUNT; i++) {
            const SuiteEntry *e = &k_suites[i];
            const char *reason = "ok";
            int ok = 0;
            if (!join_path(root, e->rel_path, g_path_buf, PATH_BUF_CAP)) {
                reason = "path_too_long";
            } else if (read_and_verify_file(g_path_buf, e->expected_size, e->expected_sha256, &reason)) {
                ok = run_selftest_empty_env(g_path_buf, &reason);
            }
            if (ok) {
                passed++;
            } else {
                if (failed == 0) {
                    first_fail_phase = e->phase_num;
                    first_fail_reason = reason;
                }
                failed++;
            }
        }

        out_reset();
        out_str(failed == 0 ? "{\"ok\":true,\"total\":29,\"passed\":" : "{\"ok\":false,\"total\":29,\"passed\":");
        out_u64(passed);
        out_str(",\"failed\":");
        out_u64(failed);
        if (failed > 0) {
            out_str(",\"first_fail_phase\":");
            out_u64(first_fail_phase);
            out_str(",\"reason\":\"");
            out_str(first_fail_reason);
            out_str("\"");
        }
        out_str("}\n");
        out_flush(failed == 0 ? 1 : 2);
        return failed == 0 ? 0 : 3;
    }

    out_reset();
    out_str("{\"ok\":false,\"reason\":\"bad_args\"}\n");
    out_flush(2);
    return 2;
}

__asm__(
    ".intel_syntax noprefix\n"
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "    mov rdi, [rsp]\n"
    "    lea rsi, [rsp + 8]\n"
    "    and rsp, -16\n"
    "    call main_entry\n"
    "    mov rdi, rax\n"
    "    call gs_sys_exit_group\n"
    ".att_syntax prefix\n"
);
