/*
 * gs_src_clusters_gate.c — Unified zero-libc master gate for all root src .mjs clusters.
 *
 * Reuses:
 *   - selfhost-pure-gs/gates/gs_manifest_check.h (single-source-of-truth SHA256SUMS verifier)
 *   - selfhost-pure-gs/runtime/gs_core_runtime.h
 *   - selfhost-pure-gs/runtime/gs_rt_fs.s (O_NOFOLLOW=0400000)
 *   - selfhost-pure-gs/runtime/gs_rt_crypto.s (FIPS 180-4 SHA-256)
 *
 * Zero libc, zero libgcc, zero duplicate SHA-256 pin tables.
 */

#include <stdint.h>

typedef uint8_t  u8;
typedef uint32_t u32;
typedef uint64_t u64;
typedef int64_t  i64;

#include "gs_core_runtime.h"

extern i64 gs_sys_openat(i64 dirfd, const char *path, u64 flags, u64 mode);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);
extern int gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64 gs_cstr_len(const char *s);

#include "gs_manifest_check.h"

#define SYS_pipe   22L
#define SYS_dup2   33L
#define SYS_fork   57L
#define SYS_execve 59L
#define SYS_exit   60L
#define SYS_wait4  61L
#define SYS_write  1L

static inline i64 sc0(i64 nr) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(nr) : "rcx", "r11", "memory");
    return r;
}

static inline i64 sc3(i64 nr, i64 a1, i64 a2, i64 a3) {
    i64 r;
    __asm__ volatile("syscall"
                     : "=a"(r)
                     : "a"(nr), "D"(a1), "S"(a2), "d"(a3)
                     : "rcx", "r11", "memory");
    return r;
}

static inline i64 sc4(i64 nr, i64 a1, i64 a2, i64 a3, i64 a4) {
    register i64 r10 __asm__("r10") = a4;
    i64 r;
    __asm__ volatile("syscall"
                     : "=a"(r)
                     : "a"(nr), "D"(a1), "S"(a2), "d"(a3), "r"(r10)
                     : "rcx", "r11", "memory");
    return r;
}

static uint16_t rd16(const u8 *p) {
    return (uint16_t)((u32)p[0] | ((u32)p[1] << 8));
}

static int check_elf64_zero_libc(const u8 *buf, u64 len) {
    if (len < 64) return 0;
    if (buf[0] != 0x7f || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') return 0;
    if (buf[4] != 2 || buf[5] != 1) return 0; /* ELFCLASS64, little-endian */
    u64 e_phoff = gs_mc_rd64(buf + 32);
    uint16_t e_phentsize = rd16(buf + 54);
    uint16_t e_phnum = rd16(buf + 56);
    if (e_phentsize < 56 || e_phnum == 0) return 0;
    if (e_phoff + (u64)e_phentsize * (u64)e_phnum > len) return 0;
    for (uint16_t i = 0; i < e_phnum; i++) {
        u32 p_type = gs_mc_rd32(buf + e_phoff + (u64)i * (u64)e_phentsize);
        if (p_type == 3U /* PT_INTERP */ || p_type == 2U /* PT_DYNAMIC */) return 0;
    }
    return 1;
}

static int run_selftest_stdin(const char *path, const u8 *inbuf, u64 inlen, int check_out, u64 expected_out) {
    int in_p[2] = {-1, -1};
    int out_p[2] = {-1, -1};
    if (sc3(SYS_pipe, (i64)in_p, 0, 0) < 0) return 0;
    if (check_out && sc3(SYS_pipe, (i64)out_p, 0, 0) < 0) {
        (void)gs_sys_close(in_p[0]);
        (void)gs_sys_close(in_p[1]);
        return 0;
    }
    i64 pid = sc0(SYS_fork);
    if (pid < 0) {
        (void)gs_sys_close(in_p[0]);
        (void)gs_sys_close(in_p[1]);
        if (check_out) { (void)gs_sys_close(out_p[0]); (void)gs_sys_close(out_p[1]); }
        return 0;
    }
    if (pid == 0) {
        (void)sc3(SYS_dup2, in_p[0], 0, 0);
        (void)gs_sys_close(in_p[0]);
        (void)gs_sys_close(in_p[1]);
        if (check_out) {
            (void)sc3(SYS_dup2, out_p[1], 1, 0);
            (void)gs_sys_close(out_p[0]);
            (void)gs_sys_close(out_p[1]);
        } else {
            (void)gs_sys_close(1);
        }
        (void)gs_sys_close(2);
        const char *argv[2] = {path, (const char *)0};
        const char *envp[1] = {(const char *)0};
        (void)sc3(SYS_execve, (i64)path, (i64)argv, (i64)envp);
        (void)sc3(SYS_exit, 127, 0, 0);
        for (;;) {}
    }
    (void)gs_sys_close(in_p[0]);
    if (inlen > 0) {
        (void)sc3(SYS_write, in_p[1], (i64)inbuf, (i64)inlen);
    }
    (void)gs_sys_close(in_p[1]);
    int out_ok = 1;
    if (check_out) {
        (void)gs_sys_close(out_p[1]);
        u8 obuf[8];
        u64 got = 0;
        while (got < 8) {
            i64 n = gs_sys_read(out_p[0], obuf + got, 8 - got);
            if (n <= 0) break;
            got += (u64)n;
        }
        (void)gs_sys_close(out_p[0]);
        if (got != 8 || gs_mc_rd64(obuf) != expected_out) out_ok = 0;
    }
    int status = 0;
    i64 wr = sc4(SYS_wait4, pid, (i64)&status, 0, 0);
    if (wr != pid) return 0;
    if ((status & 0x7f) != 0) return 0;
    return out_ok && (((status >> 8) & 0xff) == 0);
}

static u8 g_io_in[16392];
static u8 g_io_out[16384];

static void wr32_le(u8 *p, u32 v) {
    p[0] = (u8)(v & 0xffU);
    p[1] = (u8)((v >> 8) & 0xffU);
    p[2] = (u8)((v >> 16) & 0xffU);
    p[3] = (u8)((v >> 24) & 0xffU);
}

static void wr64_le(u8 *p, u64 v) {
    wr32_le(p, (u32)(v & 0xffffffffULL));
    wr32_le(p + 4, (u32)(v >> 32));
}

static int run_selftest_region(const char *path, u64 inlen, int kind) {
    int in_p[2] = {-1, -1};
    int out_p[2] = {-1, -1};
    if (sc3(SYS_pipe, (i64)in_p, 0, 0) < 0) return 0;
    if (sc3(SYS_pipe, (i64)out_p, 0, 0) < 0) {
        (void)gs_sys_close(in_p[0]);
        (void)gs_sys_close(in_p[1]);
        return 0;
    }
    i64 pid = sc0(SYS_fork);
    if (pid < 0) {
        (void)gs_sys_close(in_p[0]);
        (void)gs_sys_close(in_p[1]);
        (void)gs_sys_close(out_p[0]);
        (void)gs_sys_close(out_p[1]);
        return 0;
    }
    if (pid == 0) {
        (void)sc3(SYS_dup2, in_p[0], 0, 0);
        (void)sc3(SYS_dup2, out_p[1], 1, 0);
        (void)gs_sys_close(in_p[0]);
        (void)gs_sys_close(in_p[1]);
        (void)gs_sys_close(out_p[0]);
        (void)gs_sys_close(out_p[1]);
        (void)gs_sys_close(2);
        const char *argv[2] = {path, (const char *)0};
        const char *envp[1] = {(const char *)0};
        (void)sc3(SYS_execve, (i64)path, (i64)argv, (i64)envp);
        (void)sc3(SYS_exit, 127, 0, 0);
        for (;;) {}
    }
    (void)gs_sys_close(in_p[0]);
    (void)gs_sys_close(out_p[1]);
    u64 sent = 0;
    while (sent < inlen) {
        i64 n = sc3(SYS_write, in_p[1], (i64)(g_io_in + sent), (i64)(inlen - sent));
        if (n <= 0) break;
        sent += (u64)n;
    }
    (void)gs_sys_close(in_p[1]);
    u64 got = 0;
    while (got < sizeof(g_io_out)) {
        i64 n = gs_sys_read(out_p[0], g_io_out + got, sizeof(g_io_out) - got);
        if (n <= 0) break;
        got += (u64)n;
    }
    (void)gs_sys_close(out_p[0]);
    int status = 0;
    i64 wr = sc4(SYS_wait4, pid, (i64)&status, 0, 0);
    if (wr != pid || (status & 0x7f) != 0 || ((status >> 8) & 0xff) != 0) return 0;
    if (sent != inlen || got != sizeof(g_io_out)) return 0;
    if (kind == 4) {
        return gs_mc_rd32(g_io_out + 3968U * 4U) == 1U &&
               gs_mc_rd32(g_io_out + 3969U * 4U) == 0U &&
               gs_mc_rd32(g_io_out + 3971U * 4U) == 7U &&
               gs_mc_rd32(g_io_out + 3972U * 4U) == 7U;
    }
    if (kind == 5) {
        return gs_mc_rd32(g_io_out + 192U * 4U) == 1U &&
               gs_mc_rd32(g_io_out + 193U * 4U) == 0U &&
               gs_mc_rd32(g_io_out + 194U * 4U) == 8U;
    }
    return 0;
}

static int run_selftest_child(const char *path, const char *arg, int mode) {
    if (mode == 1) {
        u8 z8[8] = {0, 0, 0, 0, 0, 0, 0, 0};
        return run_selftest_stdin(path, z8, 8, 0, 0);
    }
    if (mode == 2) {
        u8 a_pos[64];
        u8 a_neg[64];
        for (u64 i = 0; i < 64; i++) { a_pos[i] = 0; a_neg[i] = 0; }
        a_pos[56] = 1; /* g = 1 (has_py_ext = 1) -> expect 0 */
        return run_selftest_stdin(path, a_pos, 64, 1, 0) &&
               run_selftest_stdin(path, a_neg, 64, 1, 207);
    }
    if (mode == 3) {
        u8 a16[128];
        for (u64 i = 0; i < 128; i++) a16[i] = 0;
        wr64_le(a16, 99ULL);
        return run_selftest_stdin(path, a16, 128, 1, 1ULL);
    }
    if (mode == 4) {
        for (u64 i = 0; i < sizeof(g_io_in); i++) g_io_in[i] = 0;
        wr64_le(g_io_in, 4096ULL);
        wr32_le(g_io_in + 8U + 2048U * 4U, 1280332337U);
        wr32_le(g_io_in + 8U + 2049U * 4U, 99U);
        return run_selftest_region(path, sizeof(g_io_in), 4);
    }
    if (mode == 5) {
        for (u64 i = 0; i < sizeof(g_io_in); i++) g_io_in[i] = 0;
        wr64_le(g_io_in, 4096ULL);
        wr32_le(g_io_in + 8U + 3569U * 4U, 99U);
        return run_selftest_region(path, sizeof(g_io_in), 5);
    }
    i64 pid = sc0(SYS_fork);
    if (pid < 0) return 0;
    if (pid == 0) {
        (void)gs_sys_close(1);
        (void)gs_sys_close(2);
        const char *argv[3] = {path, arg, (const char *)0};
        const char *envp[1] = {(const char *)0};
        (void)sc3(SYS_execve, (i64)path, (i64)argv, (i64)envp);
        (void)sc3(SYS_exit, 127, 0, 0);
        for (;;) {}
    }
    int status = 0;
    i64 wr = sc4(SYS_wait4, pid, (i64)&status, 0, 0);
    if (wr != pid) return 0;
    if ((status & 0x7f) != 0) return 0; /* did not exit normally */
    return ((status >> 8) & 0xff) == 0;
}

static u8 g_fbuf[262144];
static u8 g_mbuf[16384];

typedef struct {
    const char *name;
    const char *rel_path;
    const char *selftest_arg;
    int required;
    int mode; /* 0 = cli arg, 1 = stdin 8 zero bytes, 2 = stdin 64B scalar ABI, 3 = stdin 128B 16-scalar op99, 4/5 = stdin 1-region 4096 i32 op99 */
} cluster_entry_t;

#define K_CLUSTER_COUNT 11U
static const cluster_entry_t k_clusters[K_CLUSTER_COUNT] = {
    {"compiler-codegen",          "selfhost-pure-gs/src-clusters/compiler-codegen/gs_compiler_codegen_pure.elf",              "",           1, 3},
    {"tensor-visual",             "selfhost-pure-gs/src-clusters/tensor-visual/gs_tensor_visual_core.elf",                    "--selftest", 1, 0},
    {"lang-proof-records",        "selfhost-pure-gs/src-clusters/lang-proof-records/gs_lang_proof_records_pure.elf",          "",           1, 4},
    {"runtime-io-journal",        "selfhost-pure-gs/src-clusters/runtime-io-journal/gs_runtime_io_journal_pure.elf",          "",           1, 5},
    {"migration-elf-scanner",     "selfhost-pure-gs/src-clusters/migration-elf-scanner/gs_migration_elf_scanner.elf",         "selftest",   1, 0},
    {"raster-png-decode",         "selfhost-pure-gs/src-clusters/raster-png-decode/gs_raster_png_decode.elf",                 "selftest",   1, 0},
    {"doc-generator",             "selfhost-pure-gs/src-clusters/doc-generator/gs_doc_generator.elf",                         "selftest",   1, 0},
    {"native-zero-cli",           "selfhost-pure-gs/src-clusters/native-zero-cli/gs_native_zero_cli.elf",                     "selftest",   1, 0},
    {"zero-dep-mcp-client",       "selfhost-pure-gs/src-clusters/zero-dep-mcp-client/gs_zero_dep_mcp_client.elf",             "selftest",   1, 0},
    {"adapters-pure-logic",       "selfhost-pure-gs/src-clusters/adapters-pure-logic/gs_adapters_pure_logic_core.elf",        "",           1, 2},
    {"theorem-pattern-canonical", "selfhost-pure-gs/src-clusters/theorem-pattern-canonical/gs_theorem_pattern_canonical.elf", "",           1, 1}
};

static int join_path(const char *root, const char *rel, char out[512]) {
    u64 p = 0;
    if (root && root[0] != '\0') {
        for (u64 i = 0; root[i] != '\0'; i++) {
            if (p >= 500) return 0;
            out[p++] = root[i];
        }
        if (p > 0 && out[p - 1] != '/') out[p++] = '/';
    }
    for (u64 i = 0; rel[i] != '\0'; i++) {
        if (p >= 511) return 0;
        out[p++] = rel[i];
    }
    out[p] = '\0';
    return 1;
}

int gs_main(int argc, char **argv) {
    const char *root = ".";
    if (argc >= 2 && argv[1] && argv[1][0] != '-') {
        root = argv[1];
    }

    u64 present = 0, passed = 0, failed = 0, sha_ok = 0, elf_ok = 0, st_ok = 0;
    for (u64 i = 0; i < K_CLUSTER_COUNT; i++) {
        char full[512];
        if (!join_path(root, k_clusters[i].rel_path, full)) {
            failed++;
            continue;
        }
        i64 fd = gs_sys_openat(GS_MC_AT_FDCWD, full, GS_MC_O_RDONLY | GS_MC_O_NOFOLLOW, 0);
        if (fd < 0) {
            if (k_clusters[i].required) {
                err_str("FAIL missing/symlink ");
                err_str(k_clusters[i].name);
                err_str("\n");
                failed++;
            } else {
                out_str("SKIP optional ");
                out_str(k_clusters[i].name);
                out_str("\n");
            }
            continue;
        }
        present++;
        u8 st[144];
        if (gs_sys_fstat(fd, st) < 0) {
            (void)gs_sys_close(fd);
            failed++;
            continue;
        }
        u32 st_mode = gs_mc_rd32(st + 24);
        i64 st_size = (i64)gs_mc_rd64(st + 48);
        if ((st_mode & 0170000U) != 0100000U || st_size <= 0 || (u64)st_size > sizeof(g_fbuf)) {
            (void)gs_sys_close(fd);
            failed++;
            continue;
        }
        u64 got = 0;
        while (got < (u64)st_size) {
            i64 n = gs_sys_read(fd, g_fbuf + got, (u64)st_size - got);
            if (n <= 0) break;
            got += (u64)n;
        }
        (void)gs_sys_close(fd);
        if (got != (u64)st_size) {
            failed++;
            continue;
        }

        int mrc = gs_manifest_verify_file(full, g_fbuf, got, g_mbuf, sizeof(g_mbuf));
        int eok = check_elf64_zero_libc(g_fbuf, got);
        int sok = run_selftest_child(full, k_clusters[i].selftest_arg, k_clusters[i].mode);

        if (mrc == 0) sha_ok++;
        if (eok) elf_ok++;
        if (sok) st_ok++;

        if (mrc == 0 && eok && sok) {
            passed++;
            out_str("PASS ");
            out_str(k_clusters[i].name);
            out_str(" bytes=");
            out_u64(got);
            out_str(" sha256sums=OK elf64_zero_libc=OK selftest=OK\n");
        } else {
            failed++;
            err_str("FAIL ");
            err_str(k_clusters[i].name);
            err_str(" mrc=");
            err_str((mrc == 0) ? "OK" : "BAD");
            err_str(" elf=");
            err_str(eok ? "OK" : "BAD");
            err_str(" st=");
            err_str(sok ? "OK" : "BAD");
            err_str("\n");
        }
    }

    out_str("GS_SRC_CLUSTERS_GATE=");
    out_str((failed == 0 && passed == K_CLUSTER_COUNT) ? "PASS" : "FAIL");
    out_str(" clusters=");
    out_u64(passed);
    out_str("/");
    out_u64(present);
    out_str(" sha256sums=");
    out_u64(sha_ok);
    out_str("/");
    out_u64(present);
    out_str(" elf_sec=");
    out_u64(elf_ok);
    out_str("/");
    out_u64(present);
    out_str(" selftest=");
    out_u64(st_ok);
    out_str("/");
    out_u64(present);
    out_str(" O_NOFOLLOW=0400000 env=empty\n");
    return (failed == 0 && passed == K_CLUSTER_COUNT) ? 0 : 1;
}
