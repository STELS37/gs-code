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

#define SYS_fork   57L
#define SYS_execve 59L
#define SYS_exit   60L
#define SYS_wait4  61L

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

static int run_selftest_child(const char *path, const char *arg) {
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
} cluster_entry_t;

static const cluster_entry_t k_clusters[9] = {
    {"compiler-codegen",      "selfhost-pure-gs/src-clusters/compiler-codegen/gs_compiler_codegen.elf",           "selftest",   1},
    {"tensor-visual",         "selfhost-pure-gs/src-clusters/tensor-visual/gs_tensor_visual_core.elf",            "--selftest", 1},
    {"lang-proof-records",    "selfhost-pure-gs/src-clusters/lang-proof-records/gs_lang_proof_records.elf",       "selftest",   1},
    {"runtime-io-journal",    "selfhost-pure-gs/src-clusters/runtime-io-journal/gs_runtime_io_journal.elf",       "selftest",   1},
    {"migration-elf-scanner", "selfhost-pure-gs/src-clusters/migration-elf-scanner/gs_migration_elf_scanner.elf", "selftest",   1},
    {"raster-png-decode",     "selfhost-pure-gs/src-clusters/raster-png-decode/gs_raster_png_decode.elf",         "selftest",   1},
    {"doc-generator",         "selfhost-pure-gs/src-clusters/doc-generator/gs_doc_generator.elf",                 "selftest",   1},
    {"native-zero-cli",       "selfhost-pure-gs/src-clusters/native-zero-cli/gs_native_zero_cli.elf",             "selftest",   1},
    {"zero-dep-mcp-client",   "selfhost-pure-gs/src-clusters/zero-dep-mcp-client/gs_zero_dep_mcp_client.elf",     "selftest",   1}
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
    for (u64 i = 0; i < 9; i++) {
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
        int sok = run_selftest_child(full, k_clusters[i].selftest_arg);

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
    out_str((failed == 0 && passed == 9) ? "PASS" : "FAIL");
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
    return (failed == 0 && passed == 9) ? 0 : 1;
}
