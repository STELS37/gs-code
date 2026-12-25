/*
 * gs_migration_elf_scanner.c — Zero-libc ELF64 recursive repository scanner
 * Port of src/migration-elf-scanner.mjs core:
 *   - Recursive directory walk via raw Linux openat + getdents64 + O_NOFOLLOW
 *   - Exact DEFAULT_SKIP_DIRS (11 dirs) and maxFiles cap (default 1000)
 *   - Deterministic lexicographic sort of discovered paths
 *   - SUPPORTED_ELF_TYPES (int, bool, text, ints), canUseResidentElf(), normalizeReason()
 *   - Per-file Python/TypeScript function & ELF header classification
 */

#include <stdint.h>

typedef uint8_t  u8;
typedef uint16_t u16;
typedef uint32_t u32;
typedef uint64_t u64;
typedef int64_t  i64;

#include "gs_core_runtime.h"

extern i64 gs_sys_openat(i64 dirfd, const char *path, u64 flags, u64 mode);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_write(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern u64 gs_cstr_len(const char *s);

#define SYS_getdents64 217L
#define AT_FDCWD_V     (-100L)
#define O_RDONLY_V     0ULL
#define O_DIRECTORY_V  0200000ULL
#define O_NOFOLLOW_V   0400000ULL

#define MAX_FILES_CAP  1024
#define MAX_PATH_LEN   512
#define MAX_FNS_PER_FILE 128

static inline i64 sc3(i64 nr, i64 a1, i64 a2, i64 a3) {
    i64 r;
    __asm__ volatile("syscall"
                     : "=a"(r)
                     : "a"(nr), "D"(a1), "S"(a2), "d"(a3)
                     : "rcx", "r11", "memory");
    return r;
}

static u32 rd32(const u8 *p) {
    return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
}
static u64 rd64(const u8 *p) {
    return (u64)rd32(p) | ((u64)rd32(p + 4) << 32);
}

static int c_eq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static int c_cmp(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) {
        unsigned char ca = (unsigned char)a[i];
        unsigned char cb = (unsigned char)b[i];
        if (ca != cb) return (ca < cb) ? -1 : 1;
        i++;
    }
    if (a[i] == b[i]) return 0;
    return a[i] ? 1 : -1;
}

static int ends_with(const char *s, const char *sfx) {
    u64 sl = gs_cstr_len(s), xl = gs_cstr_len(sfx);
    if (sl < xl) return 0;
    return c_eq(s + sl - xl, sfx);
}

static int is_skip_dir(const char *name) {
    static const char *const skips[11] = {
        ".git", "node_modules", "dist", "build", ".venv",
        "venv", "__pycache__", ".next", ".cache", "coverage", "out"
    };
    for (int i = 0; i < 11; i++) {
        if (c_eq(name, skips[i])) return 1;
    }
    return 0;
}

static int is_supported_elf_type(const char *t) {
    return c_eq(t, "int") || c_eq(t, "bool") || c_eq(t, "text") || c_eq(t, "ints");
}

static int can_use_resident_elf(const char *params_csv, const char *result_type) {
    if (!c_eq(result_type, "int") && !c_eq(result_type, "bool") && !c_eq(result_type, "ints")) {
        return 0;
    }
    int has_text = 0, has_ints = 0;
    u64 i = 0;
    while (params_csv[i]) {
        char tok[32];
        u64 k = 0;
        while (params_csv[i] && params_csv[i] != ',') {
            if (k + 1 < sizeof(tok)) tok[k++] = params_csv[i];
            i++;
        }
        tok[k] = '\0';
        if (c_eq(tok, "text")) has_text = 1;
        else if (c_eq(tok, "ints")) has_ints = 1;
        if (params_csv[i] == ',') i++;
    }
    return (has_text != has_ints) ? 1 : 0;
}

static int is_py_file(const char *path) {
    return ends_with(path, ".py");
}

static int is_ts_file(const char *path) {
    return ends_with(path, ".ts") || ends_with(path, ".mts") ||
           ends_with(path, ".cts") || ends_with(path, ".tsx");
}

static char g_files[MAX_FILES_CAP][MAX_PATH_LEN];
static u64 g_nfiles = 0;
static u64 g_max_files = 1000;
static u8 g_fbuf[262144];
static u8 g_dents[16][16384]; /* per-depth getdents buffer, max recursion depth 16 */

static int join_path(const char *dir, const char *name, char out[MAX_PATH_LEN]) {
    u64 p = 0;
    for (u64 i = 0; dir[i]; i++) {
        if (p + 2 >= MAX_PATH_LEN) return 0;
        out[p++] = dir[i];
    }
    if (p > 0 && out[p - 1] != '/') out[p++] = '/';
    for (u64 i = 0; name[i]; i++) {
        if (p + 1 >= MAX_PATH_LEN) return 0;
        out[p++] = name[i];
    }
    out[p] = '\0';
    return 1;
}

static int walk_dir(const char *dir, int depth) {
    if (depth >= 16 || g_nfiles >= g_max_files) return 0;
    i64 fd = gs_sys_openat(AT_FDCWD_V, dir, O_RDONLY_V | O_DIRECTORY_V | O_NOFOLLOW_V, 0);
    if (fd < 0) return (depth == 0) ? -1 : 0;

    u8 *dbuf = g_dents[depth];
    for (;;) {
        i64 nread = sc3(SYS_getdents64, fd, (i64)dbuf, 16384);
        if (nread <= 0) break;
        i64 bpos = 0;
        while (bpos < nread && g_nfiles < g_max_files) {
            u16 reclen = (u16)((u32)dbuf[bpos + 16] | ((u32)dbuf[bpos + 17] << 8));
            u8 d_type = dbuf[bpos + 18];
            const char *name = (const char *)(dbuf + bpos + 19);
            bpos += reclen;
            if (reclen < 20) break;
            if (c_eq(name, ".") || c_eq(name, "..")) continue;

            char full[MAX_PATH_LEN];
            if (!join_path(dir, name, full)) continue;

            if (d_type == 10 /* DT_LNK */) continue; /* never follow symlinks */
            if (d_type == 4 /* DT_DIR */) {
                if (!is_skip_dir(name)) {
                    (void)walk_dir(full, depth + 1);
                }
            } else if (d_type == 8 /* DT_REG */ || d_type == 0 /* DT_UNKNOWN */) {
                if (d_type == 0) {
                    i64 sfd = gs_sys_openat(AT_FDCWD_V, full, O_RDONLY_V | O_NOFOLLOW_V, 0);
                    if (sfd < 0) continue;
                    u8 st[144];
                    i64 sr = gs_sys_fstat(sfd, st);
                    (void)gs_sys_close(sfd);
                    if (sr < 0) continue;
                    u32 mode = rd32(st + 24);
                    if ((mode & 0170000U) == 0040000U) {
                        if (!is_skip_dir(name)) (void)walk_dir(full, depth + 1);
                        continue;
                    }
                    if ((mode & 0170000U) != 0100000U) continue;
                }
                if (is_py_file(full) || is_ts_file(full)) {
                    if (g_nfiles < g_max_files && g_nfiles < MAX_FILES_CAP) {
                        u64 k = 0;
                        while (full[k] && k + 1 < MAX_PATH_LEN) {
                            g_files[g_nfiles][k] = full[k];
                            k++;
                        }
                        g_files[g_nfiles][k] = '\0';
                        g_nfiles++;
                    }
                }
            }
        }
    }
    (void)gs_sys_close(fd);
    return 0;
}

static void sort_files(void) {
    for (u64 i = 1; i < g_nfiles; i++) {
        char tmp[MAX_PATH_LEN];
        u64 k = 0;
        while (g_files[i][k]) { tmp[k] = g_files[i][k]; k++; }
        tmp[k] = '\0';
        u64 j = i;
        while (j > 0 && c_cmp(g_files[j - 1], tmp) > 0) {
            u64 m = 0;
            while (g_files[j - 1][m]) { g_files[j][m] = g_files[j - 1][m]; m++; }
            g_files[j][m] = '\0';
            j--;
        }
        u64 m = 0;
        while (tmp[m]) { g_files[j][m] = tmp[m]; m++; }
        g_files[j][m] = '\0';
    }
}

static int is_ident_char(unsigned char c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
           (c >= '0' && c <= '9') || c == '_';
}

static u64 count_funcs(const u8 *buf, u64 len, int is_py) {
    u64 count = 0;
    u64 pos = 0;
    while (pos < len) {
        u64 end = pos;
        while (end < len && buf[end] != '\n') end++;
        u64 i = pos;
        while (i < end && (buf[i] == ' ' || buf[i] == '\t')) i++;
        if (is_py) {
            if (end - i >= 5 && buf[i] == 'd' && buf[i+1] == 'e' && buf[i+2] == 'f' &&
                (buf[i+3] == ' ' || buf[i+3] == '\t')) {
                u64 j = i + 4;
                while (j < end && (buf[j] == ' ' || buf[j] == '\t')) j++;
                if (j < end && is_ident_char(buf[j])) count++;
            }
        } else {
            u64 j = i;
            if (end - j >= 7 && buf[j] == 'e' && buf[j+1] == 'x' && buf[j+2] == 'p' &&
                buf[j+3] == 'o' && buf[j+4] == 'r' && buf[j+5] == 't' && buf[j+6] == ' ') {
                j += 7;
                while (j < end && (buf[j] == ' ' || buf[j] == '\t')) j++;
            }
            if (end - j >= 9 && buf[j] == 'f' && buf[j+1] == 'u' && buf[j+2] == 'n' &&
                buf[j+3] == 'c' && buf[j+4] == 't' && buf[j+5] == 'i' && buf[j+6] == 'o' &&
                buf[j+7] == 'n' && (buf[j+8] == ' ' || buf[j+8] == '\t')) {
                u64 k = j + 9;
                while (k < end && (buf[k] == ' ' || buf[k] == '\t')) k++;
                if (k < end && is_ident_char(buf[k])) count++;
            }
        }
        pos = end + 1;
    }
    return count;
}

static void out_ch(char c) { (void)gs_sys_write(1, &c, 1); }

static void emit_normalized_reason(const char *s) {
    u64 start = 0;
    while (s[start] == ' ' || s[start] == '\t' || s[start] == '\r' || s[start] == '\n') start++;
    u64 end = gs_cstr_len(s);
    while (end > start && (s[end-1] == ' ' || s[end-1] == '\t' || s[end-1] == '\r' || s[end-1] == '\n')) end--;
    if (start == end) {
        out_str("unknown-blocker\n");
        return;
    }
    int prev_ws = 0;
    for (u64 i = start; i < end; i++) {
        char c = s[i];
        if (c == ' ' || c == '\t' || c == '\r' || c == '\n') {
            if (!prev_ws) { out_ch(' '); prev_ws = 1; }
        } else {
            out_ch(c);
            prev_ws = 0;
        }
    }
    out_ch('\n');
}

static int scan_parse_u64(const char *s, u64 *out) {
    if (!s || !s[0]) return 0;
    u64 v = 0;
    for (u64 i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10 + (u64)(s[i] - '0');
        if (v > MAX_FILES_CAP) return 0;
    }
    *out = v;
    return 1;
}

static int run_selftest(void) {
    if (!is_skip_dir(".git") || !is_skip_dir("node_modules") || !is_skip_dir("out")) return 1;
    if (is_skip_dir("src")) return 1;
    if (!is_supported_elf_type("int") || !is_supported_elf_type("bool") ||
        !is_supported_elf_type("text") || !is_supported_elf_type("ints")) return 1;
    if (is_supported_elf_type("float")) return 1;
    if (!can_use_resident_elf("text,int", "int")) return 1;
    if (!can_use_resident_elf("ints", "bool")) return 1;
    if (can_use_resident_elf("text,ints", "int")) return 1;
    if (can_use_resident_elf("int,int", "int")) return 1;
    if (can_use_resident_elf("text", "text")) return 1;
    const u8 py_sample[] = "def foo(x):\n  return x\n  def bar(y):\n    return y\n";
    if (count_funcs(py_sample, sizeof(py_sample) - 1, 1) != 2) return 1;
    const u8 ts_sample[] = "export function add(a: number) {}\nfunction sub() {}\n";
    if (count_funcs(ts_sample, sizeof(ts_sample) - 1, 0) != 2) return 1;
    out_str("MIGRATION_ELF_SCANNER_SELFTEST=PASS\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && c_eq(argv[1], "selftest")) {
        return run_selftest();
    }
    if (argc == 3 && c_eq(argv[1], "classify-type")) {
        int ok = is_supported_elf_type(argv[2]);
        out_str(ok ? "supported\n" : "unsupported\n");
        return ok ? 0 : 1;
    }
    if (argc == 4 && c_eq(argv[1], "can-resident")) {
        int ok = can_use_resident_elf(argv[2], argv[3]);
        out_str(ok ? "true\n" : "false\n");
        return ok ? 0 : 1;
    }
    if (argc == 3 && c_eq(argv[1], "normalize-reason")) {
        emit_normalized_reason(argv[2]);
        return 0;
    }
    if (argc >= 3 && c_eq(argv[1], "scan")) {
        const char *root = argv[2];
        g_max_files = 1000;
        if (argc == 5 && c_eq(argv[3], "--max-files")) {
            if (!scan_parse_u64(argv[4], &g_max_files)) {
                err_str("E_BAD_MAX_FILES\n");
                return 2;
            }
        }
        g_nfiles = 0;
        if (walk_dir(root, 0) != 0) {
            err_str("E_BAD_DIR\n");
            return 2;
        }
        sort_files();
        u64 total_fns = 0, py_files = 0, ts_files = 0;
        u64 rlen = gs_cstr_len(root);
        if (rlen > 0 && root[rlen - 1] == '/') rlen--;
        for (u64 i = 0; i < g_nfiles; i++) {
            int py = is_py_file(g_files[i]);
            if (py) py_files++; else ts_files++;
            u64 fns = 0;
            i64 fd = gs_sys_openat(AT_FDCWD_V, g_files[i], O_RDONLY_V | O_NOFOLLOW_V, 0);
            if (fd >= 0) {
                u8 st[144];
                if (gs_sys_fstat(fd, st) >= 0) {
                    i64 sz = (i64)rd64(st + 48);
                    if (sz > 0 && (u64)sz <= sizeof(g_fbuf)) {
                        u64 got = 0;
                        while (got < (u64)sz) {
                            i64 n = gs_sys_read(fd, g_fbuf + got, (u64)sz - got);
                            if (n <= 0) break;
                            got += (u64)n;
                        }
                        fns = count_funcs(g_fbuf, got, py);
                    }
                }
                (void)gs_sys_close(fd);
            }
            total_fns += fns;
            const char *rel = g_files[i];
            if (gs_cstr_len(rel) > rlen && rel[rlen] == '/') rel += rlen + 1;
            out_str("FILE\t");
            out_str(py ? "py" : "ts");
            out_str("\t");
            out_u64(fns);
            out_str("\t");
            out_str(rel);
            out_ch('\n');
        }
        out_str("SCAN_SUMMARY schema=gs-code/zero-rewrite-scan-v1 files=");
        out_u64(g_nfiles);
        out_str(" py=");
        out_u64(py_files);
        out_str(" ts=");
        out_u64(ts_files);
        out_str(" functions=");
        out_u64(total_fns);
        out_ch('\n');
        return 0;
    }
    err_str("USAGE: selftest | scan <dir> [--max-files N] | classify-type <type> | can-resident <params_csv> <result_type> | normalize-reason <reason>\n");
    return 2;
}
