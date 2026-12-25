/*
 * gs_src_retire_check.c — Zero-libc atomic retirement readiness verifier
 * for all 374 src .mjs files (355 root + 5 stdlib + 14 adapters).
 *
 * Reuses canonical runtime:
 *   gs_core_runtime.h, gs_validate.h, gs_rt_fs.s
 *
 * Security invariants:
 *   - O_NOFOLLOW (0400000) | O_CLOEXEC on all opens
 *   - fstat/lstat regular-file checks (rejects symlinks)
 *   - Rejects '..' path traversal components
 *   - Direct getdents64 directory scan verifies zero unmapped .mjs orphans
 */

#include <stdint.h>
#include "gs_core_runtime.h"
#include "gs_validate.h"

extern int64_t gs_sys_openat_ro_nofollow(int64_t dirfd, const char *path);
extern int64_t gs_sys_read_all(int64_t fd, void *buf, uint64_t len);
extern int64_t gs_sys_close(int64_t fd);
extern int64_t gs_sys_fstat(int64_t fd, void *statbuf);
extern int64_t gs_sys_lstat(const char *path, void *statbuf);
extern int64_t gs_sys_getdents64(int64_t fd, void *dirp, uint64_t count);

#define AT_FDCWD (-100)
#define MAX_TSV_BYTES (524288UL)
#define MAX_ENTRIES 1024
#define MAX_PATH_LEN 512

#define STAT_BUF_SIZE 144
#define STAT_OFF_MODE 24
#define STAT_OFF_SIZE 48
#define S_IFMT  0170000U
#define S_IFREG 0100000U
#define S_IFDIR 0040000U

static uint8_t g_tsv_buf[MAX_TSV_BYTES + 1];
static char g_paths[MAX_ENTRIES][128];
static uint8_t g_seen_disk[MAX_ENTRIES];
static char g_elfs[32][160];
static uint64_t g_elf_count = 0;
static uint8_t g_dent_buf[16384];

static void mem_zero(void *p, uint64_t n) {
    uint8_t *b = (uint8_t *)p;
    for (uint64_t i = 0; i < n; i++) b[i] = 0;
}

static void mem_copy(void *dst, const void *src, uint64_t n) {
    uint8_t *d = (uint8_t *)dst;
    const uint8_t *s = (const uint8_t *)src;
    for (uint64_t i = 0; i < n; i++) d[i] = s[i];
}

static uint32_t stat_mode(const uint8_t *sb) {
    uint32_t m = 0;
    mem_copy(&m, sb + STAT_OFF_MODE, 4);
    return m;
}

static uint64_t stat_size(const uint8_t *sb) {
    uint64_t s = 0;
    mem_copy(&s, sb + STAT_OFF_SIZE, 8);
    return s;
}

static int path_is_safe(const char *p) {
    if (!p || !p[0]) return 0;
    uint64_t n = c_strlen(p);
    if (n == 0 || n > MAX_PATH_LEN) return 0;
    uint64_t i = 0;
    while (i < n) {
        while (i < n && p[i] == '/') i++;
        uint64_t s = i;
        while (i < n && p[i] != '/') i++;
        if (i - s == 2 && p[s] == '.' && p[s + 1] == '.') return 0;
    }
    return 1;
}

static int ends_with_mjs(const char *s) {
    uint64_t n = c_strlen(s);
    if (n < 5) return 0;
    return s[n - 4] == '.' && s[n - 3] == 'm' && s[n - 2] == 'j' && s[n - 1] == 's';
}

static int starts_with(const char *s, const char *pfx) {
    uint64_t n = c_strlen(pfx);
    for (uint64_t i = 0; i < n; i++) {
        if (s[i] != pfx[i]) return 0;
    }
    return 1;
}

static int join_path(char *dst, uint64_t cap, const char *root, const char *rel) {
    uint64_t rl = c_strlen(root);
    uint64_t pl = c_strlen(rel);
    if (rl + 1 + pl + 1 > cap) return 0;
    mem_copy(dst, root, rl);
    dst[rl] = '/';
    mem_copy(dst + rl + 1, rel, pl);
    dst[rl + 1 + pl] = '\0';
    return 1;
}

static int is_reg_file_nofollow(const char *full_path) {
    if (!path_is_safe(full_path)) return 0;
    uint8_t sb[STAT_BUF_SIZE];
    mem_zero(sb, sizeof(sb));
    if (gs_sys_lstat(full_path, sb) != 0) return 0;
    return (stat_mode(sb) & S_IFMT) == S_IFREG;
}

static int find_mapped(const char *rel, uint64_t count) {
    for (uint64_t i = 0; i < count; i++) {
        if (c_streq(g_paths[i], rel)) return (int)i;
    }
    return -1;
}

static int register_elf(const char *elf) {
    for (uint64_t i = 0; i < g_elf_count; i++) {
        if (c_streq(g_elfs[i], elf)) return 1;
    }
    if (g_elf_count >= 32 || c_strlen(elf) >= 160) return 0;
    mem_copy(g_elfs[g_elf_count], elf, c_strlen(elf) + 1);
    g_elf_count++;
    return 1;
}

static int scan_dir_for_mjs(const char *root, const char *sub_dir, uint64_t mapped_count, uint64_t *unmapped, uint64_t *disk_found) {
    char dpath[MAX_PATH_LEN];
    if (!join_path(dpath, sizeof(dpath), root, sub_dir)) return -1;
    int64_t fd = gs_sys_openat_ro_nofollow(AT_FDCWD, dpath);
    if (fd < 0) return -2;
    uint8_t sb[STAT_BUF_SIZE];
    mem_zero(sb, sizeof(sb));
    if (gs_sys_fstat(fd, sb) != 0 || (stat_mode(sb) & S_IFMT) != S_IFDIR) {
        (void)gs_sys_close(fd);
        return -3;
    }
    for (;;) {
        int64_t nread = gs_sys_getdents64(fd, g_dent_buf, sizeof(g_dent_buf));
        if (nread < 0) {
            (void)gs_sys_close(fd);
            return -4;
        }
        if (nread == 0) break;
        int64_t pos = 0;
        while (pos < nread) {
            uint16_t reclen = 0;
            mem_copy(&reclen, g_dent_buf + pos + 16, 2);
            if (reclen < 20 || pos + reclen > nread) {
                (void)gs_sys_close(fd);
                return -5;
            }
            const char *name = (const char *)(g_dent_buf + pos + 19);
            if (name[0] != '.' && ends_with_mjs(name)) {
                char rel[128];
                if (join_path(rel, sizeof(rel), sub_dir, name)) {
                    (*disk_found)++;
                    int idx = find_mapped(rel, mapped_count);
                    if (idx < 0) {
                        (*unmapped)++;
                        err_str("UNMAPPED: ");
                        err_str(rel);
                        err_str("\n");
                    } else {
                        g_seen_disk[idx] = 1;
                    }
                }
            }
            pos += reclen;
        }
    }
    (void)gs_sys_close(fd);
    return 0;
}

static int run_selftest(void) {
    int p = 0;
    if (path_is_safe("src/foo.mjs") && !path_is_safe("src/../etc/passwd") && !path_is_safe("..")) p++;
    if (ends_with_mjs("a.mjs") && !ends_with_mjs("a.js") && !ends_with_mjs("mjs")) p++;
    if (starts_with("src/stdlib/x.mjs", "src/stdlib/") && !starts_with("src/x.mjs", "src/stdlib/")) p++;
    if (p == 3) {
        out_str("GS_SRC_RETIRE_CHECK_SELFTEST=PASS checks=3/3\n");
        return 0;
    }
    err_str("GS_SRC_RETIRE_CHECK_SELFTEST=FAIL\n");
    return 1;
}

static int run_verify(const char *root, const char *tsv_path) {
    if (!path_is_safe(root) || !path_is_safe(tsv_path)) {
        err_str("ERR unsafe path\n");
        return 1;
    }
    int64_t fd = gs_sys_openat_ro_nofollow(AT_FDCWD, tsv_path);
    if (fd < 0) {
        err_str("ERR cannot open TSV (missing or symlink)\n");
        return 1;
    }
    uint8_t sb[STAT_BUF_SIZE];
    mem_zero(sb, sizeof(sb));
    if (gs_sys_fstat(fd, sb) != 0 || (stat_mode(sb) & S_IFMT) != S_IFREG) {
        (void)gs_sys_close(fd);
        err_str("ERR TSV is not regular file\n");
        return 1;
    }
    uint64_t sz = stat_size(sb);
    if (sz == 0 || sz > MAX_TSV_BYTES) {
        (void)gs_sys_close(fd);
        err_str("ERR TSV size invalid\n");
        return 1;
    }
    int64_t got = gs_sys_read_all(fd, g_tsv_buf, sz);
    (void)gs_sys_close(fd);
    if (got < 0 || (uint64_t)got != sz) {
        err_str("ERR TSV read failed\n");
        return 1;
    }
    g_tsv_buf[sz] = '\0';

    /* Parse header */
    uint64_t pos = 0;
    uint64_t nl = 0;
    while (nl < sz && g_tsv_buf[nl] != '\n') nl++;
    if (nl >= sz) { err_str("ERR missing header newline\n"); return 1; }
    g_tsv_buf[nl] = '\0';
    if (!c_streq((const char *)g_tsv_buf, "path\tcluster\treplacement_elf\tblockers")) {
        err_str("ERR invalid TSV header\n");
        return 1;
    }
    pos = nl + 1;

    uint64_t total = 0, root_cnt = 0, stdlib_cnt = 0, adapters_cnt = 0;
    uint64_t dups = 0, missing_src = 0, blocked = 0, unblocked = 0;
    g_elf_count = 0;

    while (pos < sz) {
        nl = pos;
        while (nl < sz && g_tsv_buf[nl] != '\n') nl++;
        if (nl >= sz) { err_str("ERR missing trailing newline\n"); return 1; }
        if (nl == pos) { pos = nl + 1; continue; }
        g_tsv_buf[nl] = '\0';
        char *line = (char *)(g_tsv_buf + pos);

        /* Split 4 tab-separated columns */
        char *c1 = line;
        char *t1 = c1; while (*t1 && *t1 != '\t') t1++;
        if (*t1 != '\t') { err_str("ERR malformed row\n"); return 1; }
        *t1 = '\0';
        char *c2 = t1 + 1;
        char *t2 = c2; while (*t2 && *t2 != '\t') t2++;
        if (*t2 != '\t') { err_str("ERR malformed row\n"); return 1; }
        *t2 = '\0';
        char *c3 = t2 + 1;
        char *t3 = c3; while (*t3 && *t3 != '\t') t3++;
        if (*t3 != '\t') { err_str("ERR malformed row\n"); return 1; }
        *t3 = '\0';
        char *c4 = t3 + 1;

        if (!c1[0] || !c2[0] || !c3[0] || !c4[0] || !path_is_safe(c1) || !path_is_safe(c3)) {
            err_str("ERR invalid field in row\n");
            return 1;
        }
        if (total >= MAX_ENTRIES || c_strlen(c1) >= 128) {
            err_str("ERR entry limit exceeded\n");
            return 1;
        }
        if (find_mapped(c1, total) >= 0) {
            dups++;
        }
        mem_copy(g_paths[total], c1, c_strlen(c1) + 1);
        g_seen_disk[total] = 0;

        if (starts_with(c1, "src/stdlib/")) stdlib_cnt++;
        else if (starts_with(c1, "src/adapters/")) adapters_cnt++;
        else if (starts_with(c1, "src/")) root_cnt++;

        if (c_streq(c4, "none")) unblocked++;
        else blocked++;

        if (!register_elf(c3)) {
            err_str("ERR elf registry limit\n");
            return 1;
        }

        char full_src[MAX_PATH_LEN];
        if (!join_path(full_src, sizeof(full_src), root, c1) || !is_reg_file_nofollow(full_src)) {
            missing_src++;
            err_str("MISSING_SRC: ");
            err_str(c1);
            err_str("\n");
        }
        total++;
        pos = nl + 1;
    }

    uint64_t missing_elf = 0;
    for (uint64_t i = 0; i < g_elf_count; i++) {
        char full_elf[MAX_PATH_LEN];
        if (!join_path(full_elf, sizeof(full_elf), root, g_elfs[i]) || !is_reg_file_nofollow(full_elf)) {
            missing_elf++;
            err_str("MISSING_ELF: ");
            err_str(g_elfs[i]);
            err_str("\n");
        }
    }

    uint64_t unmapped = 0, disk_found = 0;
    if (scan_dir_for_mjs(root, "src", total, &unmapped, &disk_found) != 0 ||
        scan_dir_for_mjs(root, "src/stdlib", total, &unmapped, &disk_found) != 0 ||
        scan_dir_for_mjs(root, "src/adapters", total, &unmapped, &disk_found) != 0) {
        err_str("ERR dir scan failed\n");
        return 1;
    }

    int ok = (dups == 0 && missing_src == 0 && missing_elf == 0 && unmapped == 0 && total == disk_found);
    out_str(ok ? "GS_SRC_RETIRE_CHECK=PASS" : "GS_SRC_RETIRE_CHECK=FAIL");
    out_str(" total="); out_u64(total);
    out_str(" disk="); out_u64(disk_found);
    out_str(" root="); out_u64(root_cnt);
    out_str(" stdlib="); out_u64(stdlib_cnt);
    out_str(" adapters="); out_u64(adapters_cnt);
    out_str(" elfs="); out_u64(g_elf_count - missing_elf);
    out_str("/"); out_u64(g_elf_count);
    out_str(" unmapped="); out_u64(unmapped);
    out_str(" missing_src="); out_u64(missing_src);
    out_str(" missing_elf="); out_u64(missing_elf);
    out_str(" dups="); out_u64(dups);
    out_str(" blocked="); out_u64(blocked);
    out_str(" unblocked="); out_u64(unblocked);
    out_str(" o_nofollow=0400000 env=empty\n");
    return ok ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && c_streq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 4 && c_streq(argv[1], "--verify")) {
        return run_verify(argv[2], argv[3]);
    }
    err_str("USAGE: gs_src_retire_check.elf --selftest | --verify <repo_root> <tsv_path>\n");
    return 2;
}
