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
    {  2, 8896, "phase2/record_seq_demand_harness.elf",                            "612228cbef7d51a98f583e4be3677ee195769ff51ab1f905cd990150a9ca3109" },
    {  3, 8880, "phase3/owned_sequence_core_harness.elf",                          "0e29ecc2198d2735a2a0366cb61554519e8719e6218419e5c92dc69a22a773bc" },
    {  4, 8864, "phase4/constructive_linear_core_harness.elf",                     "2fe2444e9006fdace85a587db540a8201598080199c2eed259f7577734faf163" },
    {  5, 8784, "phase5/row_table_page_core_harness.elf",                          "99c4c3a7e9ee5842899d7520696e4417a03e6ddf6a1cebb2007c937f97f56608" },
    {  6, 8808, "phase6/raster_algebra_core_harness.elf",                          "a9e61d1b2f7da3bf8df76b06ba0f709edf540b917c9b86c15611b108579c326f" },
    {  7, 8824, "phase7/tensor_gguf_core_harness.elf",                             "8ac53f19ca8f5db5cc33a181edc267aea09951858c054d304d5b5d8ad6040964" },
    {  8, 8736, "phase8/collaboration_core_harness.elf",                           "3d1f044983b40352c43f695eda2586119f2aa2c76806d38d93203dd9ea68405f" },
    {  9, 8776, "phase9/evolution_learned_core_harness.elf",                       "c5c8eb59a94513eccfb2c5072cb43628eaceef7647e5bb070997b460c8792dcd" },
    { 10, 8768, "phase10/native_repair_core_harness.elf",                          "b90cdabaab081cd541d97f2eb1de91d729b97e47b03e532dd459c871491f0a45" },
    { 11, 8776, "phase11/native_program_index_core_harness.elf",                   "89d119cca492604b2aaf02f2515e226d1a4f350b418004e143d06000536ec5cd" },
    { 12, 8768, "phase12/native_source_compiler_core_harness.elf",                 "622830d70301a4212dff1eed7795a64227b40f78fa634fb4886d4b62f5763bc4" },
    { 13, 8768, "phase13/native_relation_inc_core_harness.elf",                    "7f82ef8203884a7bafa330636ea9ca76849d3fcd4528103c6678ed3e8e207a3a" },
    { 14, 8760, "phase14/native_task_goals_core_harness.elf",                      "57b1329ecdaa306ada0a4d19ee389d6022701d294832816a676448a3f15502a2" },
    { 15, 8720, "phase15/native_state_core_harness.elf",                           "89c51afebe6d401f5464194639c34a59c8a2bc7bfef601b1620f9f77e1e478db" },
    { 16, 8784, "phase16/native_memory_fragments_core_harness.elf",                "2e9e46f69420eccdf69a7234c0b8362a823f708215717887684ea07b4fd1639b" },
    { 17, 8816, "phase17/native_computation_core_harness.elf",                     "d980a484bd230049b4abb4489ba66c40fbbf977b19ff873b4d6975ac0e4e07d4" },
    { 18, 8776, "phase18/native_app_composition_core_harness.elf",                 "4d48f781c04dcaab55335d0453e9ec0844328007e4847d262637a95c1e063bbc" },
    { 19, 8760, "phase19/native_knowledge_core_harness.elf",                       "442390eed580c47e758c05ddb8d8cd25afd1cb7776c7a397cb9a39fc530d342b" },
    { 20, 8768, "phase20/native_physical_core_harness.elf",                        "b8718d4e76e138518be563228cadb184b24e4b9ce086d24d26ea8f25f28fd79f" },
    { 21, 8760, "phase21/native_state_tree_core_harness.elf",                      "516422579f514c61c8d6c02e0f0ef87f41f0b47eb1fb0e95d5e930109ab65951" },
    { 22, 8768, "phase22/native_crypto_pq_core_harness.elf",                       "e3397f4dfb8e74d7a255338a76c0c15ed052a3b6c036cab4ab426d2a2192440e" },
    { 23, 8784, "phase23/native_primary_directory_core_harness.elf",               "8ecea0ee126fb1aa27854c35da9514fedda1b71de520e23cc4485b3b4dc56298" },
    { 24, 9000, "phase24/migration_core_harness.elf",                              "4afc9a6e5261f3970eaf74cd669623870994fa3966aa7ba174c90b8c8b83d809" },
    { 25, 9104, "phase25/native_http1_core_harness.elf",                           "f4a77b6401eeaa0697431357ca7b59e544cc54b36e9a519964764c58417b66b6" },
    { 26, 8736, "phase26/shared_capture_core_harness.elf",                         "2f904e161ca18cb25faba553635b26f20be650980be504909331db58b63d0eab" },
    { 27, 8744, "phase27/native_model_source_core_harness.elf",                    "7612197d4b6cabe92fac3aa0807861581f0fc61d65379797b672cd6bed85d2a2" },
    { 28, 8768, "phase28/native_relations_constraints_core_harness.elf",           "729883127015ed590e3d3803f87808d8f00af1579ff517d4284a1d57fb91a6ff" },
    { 29, 8768, "phase29/native_collection_opt_core_harness.elf",                  "d2a74c4391107a82acaf56507f55beaf5980704dc651146baee9da1dcaff495f" },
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
