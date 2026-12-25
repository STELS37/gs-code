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
#define PROBE_GS_REGION      3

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
    const char *rel_path;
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

typedef uint8_t  u8;
typedef uint32_t u32;
typedef uint64_t u64;
typedef int64_t  i64;
static inline void gs_hex_encode(const u8 *s, u64 n, u8 *dst) {
    if (n == 32u) to_hex_lower(s, (char *)dst);
}
static inline int gs_mem_eq(const u8 *a, const u8 *b, u64 n) {
    for (u64 i = 0; i < n; i++) { if (a[i] != b[i]) return 0; }
    return 1;
}
static inline u64 gs_cstr_len(const char *s) { return c_strlen(s); }
#define gs_sys_fstat(fd, p) gs_sys_fstat((fd), (struct linux_stat *)(void *)(p))
#include "../../../selfhost-pure-gs/gates/gs_manifest_check.h"
#undef gs_sys_fstat
static u8 g_mbuf[16384];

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

    if (expected_sha256) {
        uint8_t digest[32];
        char hex[65];
        gs_sha256(g_file_buf, total, digest);
        to_hex_lower(digest, hex);
        if (!c_streq(hex, expected_sha256)) {
            *err_reason = "sha256_mismatch";
            return 0;
        }
    } else {
        int mrc = gs_manifest_verify_file(path, g_file_buf, total, g_mbuf, sizeof(g_mbuf));
        if (mrc != 0) {
            *err_reason = "sha256_mismatch";
            return 0;
        }
    }
    *err_reason = "ok";
    return 1;
}

static int run_probe_empty_env(const char *path, uint32_t probe_mode, const char **err_reason) {
    int32_t in_pipe[2] = { -1, -1 };
    int need_stdin_pipe = (probe_mode == PROBE_BATCH1_ARRIVAL || probe_mode == PROBE_BATCH2_HASH || probe_mode == PROBE_GS_REGION);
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
        } else if (probe_mode == PROBE_GS_REGION) {
            char *const argv[] = { (char *)path, (char *)0 };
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
        } else if (probe_mode == PROBE_GS_REGION) {
            uint8_t payload[88];
            for (int z = 0; z < 88; z++) payload[z] = 0;
            payload[0] = 8; /* len(args) */
            payload[8] = 8; /* len(out) */
            payload[24] = 100; /* args[0] = 100 */
            payload[28] = 3;   /* args[1] = 3 */
            (void)gs_sys_write_all(in_pipe[1], payload, 88);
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
    {  1, PROBE_GS_REGION,      "native_difference_schedule.elf" },
    {  2, PROBE_BATCH2_HASH,    "batch2/native_context_membership_gate.elf" },
    {  3, PROBE_GS_REGION,      "batch3/native_collection_lemma_gate.elf" },
    {  4, PROBE_GS_REGION,      "batch4/native_formula_laws_gate.elf" },
    {  5, PROBE_GS_REGION,      "batch5/native_linear_boundary_gate.elf" },
    {  6, PROBE_GS_REGION,      "batch6/native_ascii_lower_gate.elf" },
    {  7, PROBE_GS_REGION,      "batch7/native_gc_formula_contracts_gate.elf" },
    {  8, PROBE_GS_REGION,      "batch8/native_source_context_example_gate.elf" },
    {  9, PROBE_GS_REGION,      "batch9/native_diophantine_bezout_gate.elf" },
    { 10, PROBE_GS_REGION,      "batch10/native_sequence_write_laws_gate.elf" },
    { 11, PROBE_SELFTEST,       "batch11/native_object_ownership_gate.elf" },
    { 12, PROBE_GS_REGION,      "batch12/native_constructive_affine_gate.elf" },
    { 13, PROBE_GS_REGION,      "batch13/native_formula_cases_gate.elf" },
    { 14, PROBE_GS_REGION,      "batch14/native_paired_median_gate.elf" },
    { 15, PROBE_SELFTEST,       "batch15/native_formula_wire_gate.elf" },
    { 16, PROBE_GS_REGION,      "batch16/native_choice_route_gate.elf" },
    { 17, PROBE_GS_REGION,      "batch17/native_linear_cases_gate.elf" },
    { 18, PROBE_GS_REGION,      "batch18/native_order3_gate.elf" },
    { 19, PROBE_GS_REGION,      "batch19/native_classify3_gate.elf" },
    { 20, PROBE_GS_REGION,      "batch20/native_split_distinct_gate.elf" },
    { 21, PROBE_GS_REGION,      "batch21/native_fee_tier_gate.elf" },
    { 22, PROBE_GS_REGION,      "batch22/native_settle_fee_gate.elf" },
    { 23, PROBE_GS_REGION,      "batch23/native_settle_exact_gate.elf" },
    { 24, PROBE_GS_REGION,      "batch24/native_tier_disjunction_gate.elf" },
    { 25, PROBE_GS_REGION,      "batch25/native_fee_partition_gate.elf" },
    { 26, PROBE_GS_REGION,      "batch26/native_affine_div_gate.elf" },
    { 27, PROBE_GS_REGION,      "batch27/native_dioph2_gate.elf" },
    { 28, PROBE_GS_REGION,      "batch28/native_band3_gate.elf" },
    { 29, PROBE_GS_REGION,      "batch29/native_pack2_gate.elf" },
    { 30, PROBE_GS_REGION,      "batch30/native_range2_gate.elf" },
    { 31, PROBE_GS_REGION,      "batch31/native_band2_gate.elf" },
    { 32, PROBE_GS_REGION,      "batch32/native_split_cap_gate.elf" },
    { 33, PROBE_GS_REGION,      "batch33/native_balance_dioph_gate.elf" },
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
        } else if (read_and_verify_file(g_path_buf, -1, (const char *)0, &reason)) {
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
            } else if (read_and_verify_file(g_path_buf, -1, (const char *)0, &reason)) {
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
