/* Standalone zero-libc ELF64 unified acceptance gate for
 * integration/native-extra-zero-libc (all 33 batches: batch1..batch33).
 * Links selfhost-pure-gs/runtime/gs_rt_{fs,arena,proc,crypto}.s.
 */

typedef unsigned char uint8_t;
typedef unsigned short uint16_t;
typedef unsigned int uint32_t;
typedef unsigned long uint64_t;
typedef long int64_t;
typedef int int32_t;

#define AT_FDCWD (-100)
#define O_RDONLY 0
#define O_NOFOLLOW 0x20000
#define O_CLOEXEC 0x80000
#define O_WRONLY 1
#define S_IFMT   0170000U
#define S_IFREG  0100000U
#define EXEC_BITS 0111U

#define PT_DYNAMIC 2U
#define PT_INTERP  3U

#define PROBE_SELFTEST       0
#define PROBE_BATCH1_ARRIVAL 1
#define PROBE_BATCH2_HASH    2

#define FILE_BUF_CAP 131072UL
#define PATH_BUF_CAP 512UL
#define OUT_BUF_CAP  8192UL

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
    uint32_t batch_num;
    uint32_t probe_mode;
    int64_t  expected_size;
    const char *rel_path;
    const char *expected_sha256;
} BatchEntry;

/* Runtime primitives from selfhost-pure-gs/runtime/gs_rt_{fs,proc,crypto}.s */
extern int64_t gs_sys_openat(int64_t dirfd, const char *path, int64_t flags, int64_t mode);
extern int64_t gs_sys_read(int64_t fd, void *buf, uint64_t count);
extern int64_t gs_sys_write(int64_t fd, const void *buf, uint64_t count);
extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t count);
extern int64_t gs_sys_close(int64_t fd);
extern int64_t gs_sys_fstat(int64_t fd, struct linux_stat *st);
extern int64_t gs_sys_fork(void);
extern int64_t gs_sys_pipe2(int32_t fds[2], int64_t flags);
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

/* Returns 0 if static zero-libc ELF64 x86-64 (INTERP=0 DYN_SEC=0 NEEDED=0).
 * Non-zero reason code on failure.
 */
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
    int64_t fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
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

static int run_probe_empty_env(const char *path, uint32_t probe_mode, const char **err_reason) {
    int32_t in_pipe[2] = { -1, -1 };
    int need_stdin_pipe = (probe_mode == PROBE_BATCH1_ARRIVAL || probe_mode == PROBE_BATCH2_HASH);
    if (need_stdin_pipe) {
        if (gs_sys_pipe2(in_pipe, 0) < 0) {
            *err_reason = "pipe_failed";
            return 0;
        }
    }

    int64_t pid = gs_sys_fork();
    if (pid < 0) {
        if (need_stdin_pipe) {
            (void)gs_sys_close(in_pipe[0]);
            (void)gs_sys_close(in_pipe[1]);
        }
        *err_reason = "fork_failed";
        return 0;
    }

    if (pid == 0) {
        /* Child process: redirect stdout/stderr to /dev/null and run with empty envp */
        int64_t devnull = gs_sys_openat(AT_FDCWD, "/dev/null", O_WRONLY, 0);
        if (devnull >= 0) {
            (void)sys_dup2(devnull, 1);
            (void)sys_dup2(devnull, 2);
            if (devnull > 2) (void)gs_sys_close(devnull);
        }
        if (need_stdin_pipe) {
            (void)gs_sys_close(in_pipe[1]);
            (void)sys_dup2(in_pipe[0], 0);
            if (in_pipe[0] > 2) (void)gs_sys_close(in_pipe[0]);
        } else {
            int64_t devnull_r = gs_sys_openat(AT_FDCWD, "/dev/null", O_RDONLY, 0);
            if (devnull_r >= 0) {
                (void)sys_dup2(devnull_r, 0);
                if (devnull_r > 2) (void)gs_sys_close(devnull_r);
            }
        }

        char *const empty_envp[] = { (char *)0 };
        if (probe_mode == PROBE_BATCH1_ARRIVAL) {
            char *const argv[] = { (char *)path, (char *)"--arrival", (char *)0 };
            (void)gs_sys_execve(path, argv, empty_envp);
        } else if (probe_mode == PROBE_BATCH2_HASH) {
            char *const argv[] = { (char *)path, (char *)"--hash", (char *)0 };
            (void)gs_sys_execve(path, argv, empty_envp);
        } else {
            char *const argv[] = { (char *)path, (char *)"--selftest", (char *)0 };
            (void)gs_sys_execve(path, argv, empty_envp);
        }
        gs_sys_exit_group(127);
    }

    /* Parent */
    if (need_stdin_pipe) {
        (void)gs_sys_close(in_pipe[0]);
        if (probe_mode == PROBE_BATCH1_ARRIVAL) {
            /* 8-byte little-endian int64(100) */
            const uint8_t payload[8] = { 100, 0, 0, 0, 0, 0, 0, 0 };
            (void)gs_sys_write_all(in_pipe[1], payload, 8);
        } else if (probe_mode == PROBE_BATCH2_HASH) {
            const uint8_t payload[3] = { 'a', 'b', 'c' };
            (void)gs_sys_write_all(in_pipe[1], payload, 3);
        }
        (void)gs_sys_close(in_pipe[1]);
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

static const BatchEntry k_batches[33] = {
    {  1, PROBE_BATCH1_ARRIVAL,  8824, "native_difference_schedule.elf",              "f2540b7a4af586bbf09372c8ee6491b2c7d0ae1850328aec59b9ed85a7e1aadb" },
    {  2, PROBE_BATCH2_HASH,     9472, "batch2/native_context_membership_gate.elf",   "d0b2d116ead9692d8c53ea9f22875492526b6a5a0c831294692045825d4cb9cc" },
    {  3, PROBE_SELFTEST,       15272, "batch3/native_collection_lemma_gate.elf",     "c7b2dd686b40e04b4b6f27c4f99404676d3476b68c0c1f77107f7da3e1cea4dc" },
    {  4, PROBE_SELFTEST,        9456, "batch4/native_formula_laws_gate.elf",         "e0ff04a8931e73ee3f6349845ca1a5dfa6b7c051322389f6e24a10335e7f1644" },
    {  5, PROBE_SELFTEST,        9248, "batch5/native_linear_boundary_gate.elf",      "6bc6d418fe5192b8dc9e2cc2e4865c0542ae1caa13828037e102be6a8a6cff97" },
    {  6, PROBE_SELFTEST,        9080, "batch6/native_ascii_lower_gate.elf",          "872f4c319aac4f72920b70a1f0d0cc9bbab67c2fff1e0e3f5fb02dab9ee0d70d" },
    {  7, PROBE_SELFTEST,        9080, "batch7/native_gc_formula_contracts_gate.elf", "1e0bd479140d48f038a09eea5867d5cd640101105d9054fd0e170e4c935afcb5" },
    {  8, PROBE_SELFTEST,        9304, "batch8/native_source_context_example_gate.elf","89f5bfb228e12cf2caf149eac5ec4299b2760413158bac5a972dc7aac7cca2e1" },
    {  9, PROBE_SELFTEST,        9488, "batch9/native_diophantine_bezout_gate.elf",   "4b7d8587a66b0b1038a48dd56b897f56c9d435b528af2ef38db1233f28711530" },
    { 10, PROBE_SELFTEST,        9376, "batch10/native_sequence_write_laws_gate.elf", "bd5d42d7886b5e9282f4e3b1e6af37b430c9fe33a57461c106b31a71fc7c949c" },
    { 11, PROBE_SELFTEST,        9664, "batch11/native_object_ownership_gate.elf",    "c9306f96225af105772672425234153e08e031f1fa5682c16e1e3bd0035a19b7" },
    { 12, PROBE_SELFTEST,        9272, "batch12/native_constructive_affine_gate.elf", "b91ad41dd04c7a75b3d35c44fcc6e89b56ef29af10408ad7201b50121048e3ed" },
    { 13, PROBE_SELFTEST,        9168, "batch13/native_formula_cases_gate.elf",       "6912edce96a59b86430c1bc821faba3dc207362396ec5644608881df2160c55a" },
    { 14, PROBE_SELFTEST,        9592, "batch14/native_paired_median_gate.elf",       "d0a3a4e21c108ce75bd6370cd8445946c89d08cc7ac2be0bed3fc647503bb91e" },
    { 15, PROBE_SELFTEST,       10104, "batch15/native_formula_wire_gate.elf",        "175e286c2e34415f5a758ede681335fe1c24d4edd88d387373f9cf9608c84219" },
    { 16, PROBE_SELFTEST,        9608, "batch16/native_choice_route_gate.elf",        "637d988e86c35bd074ab42dcf6f64ec5d2b20898b300d6111873c6d11abff406" },
    { 17, PROBE_SELFTEST,        9336, "batch17/native_linear_cases_gate.elf",        "7233c73e20abaee55cbbc8e4f06ba7db4b12ec5b990b9b2898806b2fda601e3f" },
    { 18, PROBE_SELFTEST,        9872, "batch18/native_order3_gate.elf",              "e85500ae61ca0e1226d16c7d0182a64f142e35d861fb8a7203e1429bb282f0c5" },
    { 19, PROBE_SELFTEST,        9288, "batch19/native_classify3_gate.elf",           "df2cfdb23c7ebeb7b7136aa0c80930e4d7a00470c85d569074ac71d4a249a739" },
    { 20, PROBE_SELFTEST,        9360, "batch20/native_split_distinct_gate.elf",      "cfe6ba07700a23b8b94fb279882f763d68341b2d6d5c421840f4579aa3fab971" },
    { 21, PROBE_SELFTEST,        9296, "batch21/native_fee_tier_gate.elf",            "586e2f3fcd42cc7def246e68e789806c77578430ce415056464dc16846da5d99" },
    { 22, PROBE_SELFTEST,        9384, "batch22/native_settle_fee_gate.elf",          "30a8380fa93841e1d9ee62fd1c9fa54cf72c67d55e2d55c7db9d18227c1882a2" },
    { 23, PROBE_SELFTEST,        9352, "batch23/native_settle_exact_gate.elf",        "3910cb633694a663357f2b944f51cfc82e503cf0e82df0fd567660782d94cce6" },
    { 24, PROBE_SELFTEST,        9368, "batch24/native_tier_disjunction_gate.elf",    "7849e99a807a6de581bb47275b0f869bf600340347a6d7bcecf6c464cd40733f" },
    { 25, PROBE_SELFTEST,        9304, "batch25/native_fee_partition_gate.elf",       "e4d47063721951758bf85fe5ae994407ce35d30b3433fd61a75dbfc61b95e747" },
    { 26, PROBE_SELFTEST,        9872, "batch26/native_affine_div_gate.elf",          "a716ab8c21448d799f9c144a15902702ef4f89f7cf7b88e70bb25254799cf2cd" },
    { 27, PROBE_SELFTEST,       12904, "batch27/native_dioph2_gate.elf",              "40e761c6244cb655812e975d5b8ec346aaa96e55ef86e85b718cdd447d5d99b7" },
    { 28, PROBE_SELFTEST,       12936, "batch28/native_band3_gate.elf",               "e0d0f65fb0b6c1cf6594ff887c536d202c5eba77e6664a9241460b6358ba36db" },
    { 29, PROBE_SELFTEST,       12920, "batch29/native_pack2_gate.elf",               "b6cb71d26846819c7ac3d438f7b9de90716dcbc9dcfb5d7a5c5ef07b2942e20c" },
    { 30, PROBE_SELFTEST,       12920, "batch30/native_range2_gate.elf",              "6dcd25c7c510c71fe27aa2da8eb5ebb0a980c6164b9f854338c1919803645cec" },
    { 31, PROBE_SELFTEST,        8824, "batch31/native_band2_gate.elf",               "ac51f4a2f30a0ac5184d22cdb63097b217d2bb4401128437e0fcf9a268f0ff49" },
    { 32, PROBE_SELFTEST,        8824, "batch32/native_split_cap_gate.elf",           "f0c43b8fc4aed1ba10d8324b2586d6f9f4d1b917735c792763fe79293aadafb4" },
    { 33, PROBE_SELFTEST,        8808, "batch33/native_balance_dioph_gate.elf",       "d116ab15e5698b5940e53d40e18b3947dab5cb69fe7f1687d544f63bf0a42f70" },
};

static int run_selftest(void) {
    /* 1. NIST FIPS 180-4 SHA-256("abc") */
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

    /* 2. Synthetic ELF64 header check: valid PT_LOAD passes, PT_INTERP fails */
    uint8_t synth[128];
    for (int i = 0; i < 128; i++) synth[i] = 0;
    synth[0] = 0x7f; synth[1] = 'E'; synth[2] = 'L'; synth[3] = 'F';
    synth[4] = 2; synth[5] = 1;
    synth[18] = 62; /* EM_X86_64 */
    synth[32] = 64; /* e_phoff = 64 */
    synth[54] = 56; /* e_phentsize = 56 */
    synth[56] = 1;  /* e_phnum = 1 */
    synth[64] = 1;  /* PT_LOAD */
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
    out_str("{\"ok\":true,\"mode\":\"selftest\",\"batches\":33,\"sha256_kat\":\"ok\",\"elf_neg\":\"ok\"}\n");
    out_flush(1);
    return 0;
}

int main_entry(int argc, char **argv) {
    static const char default_root[] = "/srv/projects/gs-code/integration/native-extra-zero-libc";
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
        out_str(ok ? "{\"ok\":true,\"reason\":\"ok\"}\n" : "{\"ok\":false,\"reason\":\"");
        if (!ok) {
            out_str(reason);
            out_str("\"}\n");
        }
        out_flush(ok ? 1 : 2);
        return ok ? 0 : 3;
    }

    if (c_streq(argv[1], "--verify-batch") && (argc == 3 || argc == 4)) {
        uint32_t bn = 0;
        if (!parse_u32(argv[2], &bn) || bn < 1 || bn > 33) {
            out_reset();
            out_str("{\"ok\":false,\"reason\":\"invalid_batch\"}\n");
            out_flush(2);
            return 2;
        }
        const char *root = (argc == 4) ? argv[3] : default_root;
        const BatchEntry *e = &k_batches[bn - 1];
        const char *reason = "ok";
        int ok = 0;
        if (!join_path(root, e->rel_path, g_path_buf, PATH_BUF_CAP)) {
            reason = "path_too_long";
        } else if (read_and_verify_file(g_path_buf, e->expected_size, e->expected_sha256, &reason)) {
            ok = run_probe_empty_env(g_path_buf, e->probe_mode, &reason);
        }
        out_reset();
        out_str(ok ? "{\"ok\":true,\"batch\":" : "{\"ok\":false,\"batch\":");
        out_u64(bn);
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
        uint32_t first_fail_batch = 0;
        const char *first_fail_reason = "ok";

        for (uint32_t i = 0; i < 33; i++) {
            const BatchEntry *e = &k_batches[i];
            const char *reason = "ok";
            int ok = 0;
            if (!join_path(root, e->rel_path, g_path_buf, PATH_BUF_CAP)) {
                reason = "path_too_long";
            } else if (read_and_verify_file(g_path_buf, e->expected_size, e->expected_sha256, &reason)) {
                ok = run_probe_empty_env(g_path_buf, e->probe_mode, &reason);
            }
            if (ok) {
                passed++;
            } else {
                if (failed == 0) {
                    first_fail_batch = e->batch_num;
                    first_fail_reason = reason;
                }
                failed++;
            }
        }

        out_reset();
        out_str(failed == 0 ? "{\"ok\":true,\"total\":33,\"passed\":" : "{\"ok\":false,\"total\":33,\"passed\":");
        out_u64(passed);
        out_str(",\"failed\":");
        out_u64(failed);
        if (failed > 0) {
            out_str(",\"first_fail_batch\":");
            out_u64(first_fail_batch);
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
