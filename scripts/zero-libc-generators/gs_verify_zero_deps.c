/*
 * gs_verify_zero_deps.c — Standalone Zero-Libc Strict Zero-Dependency Gate
 *
 * Replaces scripts/verify-zero-deps.mjs with a deterministic static zero-libc ELF64 binary
 * linked against /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_*.o.
 * Zero libc, zero Node.js, zero Python, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Usage:
 *   gs_verify_zero_deps.elf [--root <dir>]
 *   gs_verify_zero_deps.elf --check-elf64 <file>
 *   gs_verify_zero_deps.elf --sha256 <file>
 */

typedef unsigned char      u8;
typedef unsigned short     u16;
typedef unsigned int       u32;
typedef unsigned long      u64;
typedef long               i64;

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} Arena;

extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);
extern i64 gs_sys_lstat(const char *path, void *statbuf);
extern i64 gs_sys_getdents64(i64 fd, void *dirp, u64 count);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

extern void gs_arena_init(Arena *a, u8 *base, u64 cap);
extern void gs_mem_copy(u8 *dst, const u8 *src, u64 len);
extern i64 gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64 gs_cstr_len(const char *s);
extern i64 gs_arena_append_bytes(Arena *a, const u8 *src, u64 len);
extern i64 gs_arena_append_u8(Arena *a, u8 ch);
extern i64 gs_arena_append_cstr(Arena *a, const char *s);
extern i64 gs_arena_append_i64_dec(Arena *a, i64 val);

extern i64 gs_json_emit_kv_str(Arena *a, const u8 *k, u64 klen, const u8 *v, u64 vlen);
extern i64 gs_json_emit_kv_i64(Arena *a, const u8 *k, u64 klen, i64 val);

extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD       (-100)
#define O_RDONLY       0
#define O_DIRECTORY    0x10000
#define O_CLOEXEC      0x80000
#define O_NOFOLLOW        0x20000
#define S_IFMT         0170000
#define S_IFDIR        0040000
#define S_IFREG        0100000
#define STAT_MODE_OFF  24
#define STAT_SIZE_OFF  48
#define MAX_FILE_BYTES (4U * 1024U * 1024U)
#define MAX_PATH       1024
#define MAX_DEPTH      16

#define NUM_DIRS 5
static const char *const DIRS[NUM_DIRS] = { "src", "scripts", "test", "examples", "integration" };

static u8 g_file_buf[MAX_FILE_BYTES];
static u8 g_stat[144];
static u8 g_dent[MAX_DEPTH][8192];
static char g_paths[MAX_DEPTH][MAX_PATH];
static u8 g_out_buf[16384];
static Arena g_out;

static i64 g_files_scanned = 0;
static i64 g_pkg_deps_count = 0;
static i64 g_static_ext_count = 0;
static i64 g_dyn_opt_count = 0;
static i64 g_dyn_unexpected_count = 0;

static u16 rd_u16(const u8 *p) { return (u16)((u16)p[0] | ((u16)p[1] << 8)); }
static u32 rd_u32(const u8 *p) {
    return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
}
static u64 rd_u64(const u8 *p) {
    return (u64)rd_u32(p) | ((u64)rd_u32(p + 4) << 32);
}

static int str_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return (int)gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}

static int bytes_eq_cstr(const u8 *b, u64 blen, const char *s) {
    u64 slen = gs_cstr_len(s);
    if (blen != slen) return 0;
    return (int)gs_mem_eq(b, (const u8 *)s, slen);
}

static int ends_with(const char *s, u64 slen, const char *suf) {
    u64 l = gs_cstr_len(suf);
    if (slen < l) return 0;
    return (int)gs_mem_eq((const u8 *)(s + slen - l), (const u8 *)suf, l);
}

static int is_js_file(const char *name) {
    u64 n = gs_cstr_len(name);
    return ends_with(name, n, ".mjs") || ends_with(name, n, ".js") || ends_with(name, n, ".cjs");
}

static int is_space(u8 c) { return c == ' ' || c == '\t' || c == '\r'; }

static int is_spec_char(u8 c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
           (c >= '0' && c <= '9') || c == '@' || c == '_' ||
           c == '.' || c == '/' || c == '-';
}

static int is_ident_start(u8 c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '@' || c == '_';
}

static int is_external_spec(const u8 *spec, u64 len) {
    if (len == 0) return 0;
    if (spec[0] == '.' || spec[0] == '/') return 0;
    if (len >= 5 && gs_mem_eq(spec, (const u8 *)"node:", 5)) return 0;
    if (len >= 5 && gs_mem_eq(spec, (const u8 *)"file:", 5)) return 0;
    if (!is_ident_start(spec[0])) return 0;
    for (u64 i = 0; i < len; i++) {
        if (!is_spec_char(spec[i])) return 0;
    }
    return 1;
}

static int is_allowed_optional_dyn(const u8 *spec, u64 len) {
    return bytes_eq_cstr(spec, len, "z3-solver") ||
           bytes_eq_cstr(spec, len, "typescript") ||
           bytes_eq_cstr(spec, len, "vscode");
}

static int is_ignored_dyn_placeholder(const u8 *spec, u64 len) {
    return bytes_eq_cstr(spec, len, "spec") ||
           bytes_eq_cstr(spec, len, "mod") ||
           bytes_eq_cstr(spec, len, "fixture");
}

static int is_word_boundary_char(u8 c) {
    return !((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
             (c >= '0' && c <= '9') || c == '_' || c == '$');
}

static void check_static_line(const u8 *line, u64 len) {
    u64 i = 0;
    while (i < len && is_space(line[i])) i++;
    if (i >= len) return;

    int is_import = (len - i >= 6 && gs_mem_eq(line + i, (const u8 *)"import", 6) &&
                     (i + 6 == len || is_word_boundary_char(line[i + 6])));
    int is_export = (len - i >= 6 && gs_mem_eq(line + i, (const u8 *)"export", 6) &&
                     (i + 6 == len || is_word_boundary_char(line[i + 6])));
    if (!is_import && !is_export) return;

    u64 j = i + 6;
    while (j < len && is_space(line[j])) j++;

    /* Bare import: import "pkg" */
    if (is_import && j < len && (line[j] == '"' || line[j] == '\'')) {
        u8 q = line[j++];
        u64 s0 = j;
        while (j < len && line[j] != q) j++;
        if (j < len && is_external_spec(line + s0, j - s0)) {
            g_static_ext_count++;
            return;
        }
        return;
    }

    /* Static import/export ... from "pkg" */
    for (u64 k = j; k + 4 < len; k++) {
        if (line[k] == '"' || line[k] == '\'') break;
        if (gs_mem_eq(line + k, (const u8 *)"from", 4) &&
            is_word_boundary_char(line[k - 1]) &&
            is_word_boundary_char(line[k + 4])) {
            u64 p = k + 4;
            while (p < len && is_space(line[p])) p++;
            if (p < len && (line[p] == '"' || line[p] == '\'')) {
                u8 q = line[p++];
                u64 s0 = p;
                while (p < len && line[p] != q) p++;
                if (p < len && is_external_spec(line + s0, p - s0)) {
                    g_static_ext_count++;
                    return;
                }
            }
            break;
        }
    }
}

static u64 match_dyn_prefix(const u8 *line, u64 len, u64 pos) {
    static const char *const PFXS[5] = {
        "import(",
        "require.resolve(",
        "require(",
        "_tsRequire.resolve(",
        "_tsRequire(",
    };
    for (int k = 0; k < 5; k++) {
        u64 pl = gs_cstr_len(PFXS[k]);
        if (pos + pl <= len && gs_mem_eq(line + pos, (const u8 *)PFXS[k], pl)) {
            return pl;
        }
    }
    return 0;
}

static void check_dynamic_line(const u8 *line, u64 len) {
    for (u64 i = 0; i < len; i++) {
        u64 pl = match_dyn_prefix(line, len, i);
        if (pl == 0) continue;
        u64 p = i + pl;
        while (p < len && is_space(line[p])) p++;
        if (p < len && (line[p] == '"' || line[p] == '\'')) {
            u8 q = line[p++];
            u64 s0 = p;
            while (p < len && line[p] != q) p++;
            if (p < len) {
                u64 slen = p - s0;
                p++;
                while (p < len && is_space(line[p])) p++;
                if (p < len && line[p] == ')' &&
                    is_external_spec(line + s0, slen) &&
                    !is_ignored_dyn_placeholder(line + s0, slen)) {
                    g_dyn_opt_count++;
                    if (!is_allowed_optional_dyn(line + s0, slen)) {
                        g_dyn_unexpected_count++;
                    }
                }
            }
        }
        i += pl - 1;
    }
}

static void scan_file(const char *path) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return;
    if (gs_sys_fstat(fd, g_stat) < 0 || (rd_u32(g_stat + STAT_MODE_OFF) & S_IFMT) != S_IFREG) {
        gs_sys_close(fd);
        return;
    }
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (sz > MAX_FILE_BYTES) {
        gs_sys_close(fd);
        return;
    }
    u64 pos = 0;
    while (pos < sz) {
        i64 n = gs_sys_read(fd, g_file_buf + pos, sz - pos);
        if (n <= 0) break;
        pos += (u64)n;
    }
    gs_sys_close(fd);
    g_files_scanned++;

    u64 lstart = 0;
    while (lstart < pos) {
        u64 lend = lstart;
        while (lend < pos && g_file_buf[lend] != '\n') lend++;
        u64 llen = lend - lstart;
        if (llen > 0) {
            check_static_line(g_file_buf + lstart, llen);
            check_dynamic_line(g_file_buf + lstart, llen);
        }
        lstart = lend + 1;
    }
}

static int join_path(char *dst, u64 cap, const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la + 1 + lb + 1 > cap) return -1;
    gs_mem_copy((u8 *)dst, (const u8 *)a, la);
    dst[la] = '/';
    gs_mem_copy((u8 *)(dst + la + 1), (const u8 *)b, lb);
    dst[la + 1 + lb] = 0;
    return 0;
}

static void walk_dir(const char *dir_path, int depth) {
    if (depth >= MAX_DEPTH) return;
    i64 fd = gs_sys_openat(AT_FDCWD, dir_path, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return;

    u8 *dbuf = g_dent[depth];
    char *child = g_paths[depth];
    for (;;) {
        i64 nread = gs_sys_getdents64(fd, dbuf, 8192);
        if (nread <= 0) break;
        i64 off = 0;
        while (off < nread) {
            u8 *ent = dbuf + off;
            u16 reclen = rd_u16(ent + 16);
            u8 dtype = ent[18];
            const char *name = (const char *)(ent + 19);
            off += (i64)reclen;
            if (name[0] == '.' || str_eq(name, "node_modules")) continue;
            if (join_path(child, MAX_PATH, dir_path, name) < 0) continue;

            if (dtype == 4) {
                walk_dir(child, depth + 1);
            } else if (dtype == 8) {
                if (is_js_file(name)) scan_file(child);
            } else if (dtype == 0) {
                if (gs_sys_lstat(child, g_stat) == 0) {
                    u32 mode = rd_u32(g_stat + STAT_MODE_OFF) & S_IFMT;
                    if (mode == S_IFDIR) walk_dir(child, depth + 1);
                    else if (mode == S_IFREG && is_js_file(name)) scan_file(child);
                }
            }
        }
    }
    gs_sys_close(fd);
}

/* Count keys in dependencies/devDependencies/optionalDependencies objects inside package.json */
static void audit_package_json(const char *root) {
    char p[MAX_PATH];
    if (join_path(p, sizeof(p), root, "package.json") < 0) return;
    i64 fd = gs_sys_openat(AT_FDCWD, p, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return;
    if (gs_sys_fstat(fd, g_stat) < 0 || (rd_u32(g_stat + STAT_MODE_OFF) & S_IFMT) != S_IFREG) {
        gs_sys_close(fd);
        return;
    }
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (sz > MAX_FILE_BYTES) {
        gs_sys_close(fd);
        return;
    }
    u64 pos = 0;
    while (pos < sz) {
        i64 n = gs_sys_read(fd, g_file_buf + pos, sz - pos);
        if (n <= 0) break;
        pos += (u64)n;
    }
    gs_sys_close(fd);

    static const char *const KEYS[3] = {
        "\"dependencies\"",
        "\"devDependencies\"",
        "\"optionalDependencies\"",
    };
    for (int k = 0; k < 3; k++) {
        u64 kl = gs_cstr_len(KEYS[k]);
        if (kl >= pos) continue;
        for (u64 i = 0; i + kl < pos; i++) {
            if (!gs_mem_eq(g_file_buf + i, (const u8 *)KEYS[k], kl)) continue;
            u64 j = i + kl;
            while (j < pos && (is_space(g_file_buf[j]) || g_file_buf[j] == '\n')) j++;
            if (j >= pos || g_file_buf[j] != ':') continue;
            j++;
            while (j < pos && (is_space(g_file_buf[j]) || g_file_buf[j] == '\n')) j++;
            if (j >= pos || g_file_buf[j] != '{') continue;
            j++;
            while (j < pos && (is_space(g_file_buf[j]) || g_file_buf[j] == '\n')) j++;
            if (j < pos && g_file_buf[j] != '}') {
                g_pkg_deps_count++;
            }
            break;
        }
    }
}

static int verify_elf64_zero_libc(const u8 *buf, u64 len) {
    if (len < 64) return 0;
    if (buf[0] != 0x7f || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') return 0;
    if (buf[4] != 2 || buf[5] != 1) return 0;
    if (rd_u16(buf + 16) != 2 || rd_u16(buf + 18) != 62) return 0;
    u64 e_phoff = rd_u64(buf + 32);
    u16 e_phentsize = rd_u16(buf + 54);
    u16 e_phnum = rd_u16(buf + 56);
    if (e_phentsize < 56 || e_phnum == 0 || e_phoff + (u64)e_phentsize * (u64)e_phnum > len) return 0;
    int load_cnt = 0;
    for (u16 i = 0; i < e_phnum; i++) {
        u32 p_type = rd_u32(buf + e_phoff + (u64)i * (u64)e_phentsize);
        if (p_type == 3 || p_type == 2) return 0;
        if (p_type == 1) load_cnt++;
    }
    return load_cnt > 0 ? 1 : 0;
}

static int read_file_and_hash(const char *path, u64 *out_sz, char hex[65]) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -1;
    if (gs_sys_fstat(fd, g_stat) < 0 || (rd_u32(g_stat + STAT_MODE_OFF) & S_IFMT) != S_IFREG) {
        gs_sys_close(fd);
        return -1;
    }
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (sz > MAX_FILE_BYTES) {
        gs_sys_close(fd);
        return -1;
    }
    u64 pos = 0;
    while (pos < sz) {
        i64 n = gs_sys_read(fd, g_file_buf + pos, sz - pos);
        if (n <= 0) {
            gs_sys_close(fd);
            return -1;
        }
        pos += (u64)n;
    }
    gs_sys_close(fd);
    u8 dig[32];
    gs_sha256(g_file_buf, sz, dig);
    gs_hex_encode(dig, 32, (u8 *)hex);
    hex[64] = 0;
    *out_sz = sz;
    return 0;
}

static void flush_stdout(i64 rc) __attribute__((noreturn));
static void flush_stdout(i64 rc) {
    gs_arena_append_u8(&g_out, '\n');
    gs_sys_write_all(1, g_out.base, g_out.pos);
    gs_sys_exit_group(rc);
}

static void json_kv_str(const char *k, const char *v, int comma) {
    if (comma) gs_arena_append_u8(&g_out, ',');
    gs_json_emit_kv_str(&g_out, (const u8 *)k, gs_cstr_len(k), (const u8 *)v, gs_cstr_len(v));
}

static void json_kv_i64(const char *k, i64 v, int comma) {
    if (comma) gs_arena_append_u8(&g_out, ',');
    gs_json_emit_kv_i64(&g_out, (const u8 *)k, gs_cstr_len(k), v);
}

void verify_main(int argc, char **argv) {
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));

    if (argc == 3 && str_eq(argv[1], "--sha256")) {
        u64 sz = 0;
        char hex[65];
        if (read_file_and_hash(argv[2], &sz, hex) < 0) gs_sys_exit_group(1);
        gs_arena_append_bytes(&g_out, (const u8 *)hex, 64);
        gs_arena_append_cstr(&g_out, "  ");
        gs_arena_append_cstr(&g_out, argv[2]);
        flush_stdout(0);
    }
    if (argc == 3 && str_eq(argv[1], "--check-elf64")) {
        u64 sz = 0;
        char hex[65];
        if (read_file_and_hash(argv[2], &sz, hex) < 0) gs_sys_exit_group(1);
        int ok = verify_elf64_zero_libc(g_file_buf, sz);
        gs_arena_append_cstr(&g_out, ok ? "ELF64_ZERO_LIBC=PASS bytes=" : "ELF64_ZERO_LIBC=FAIL bytes=");
        gs_arena_append_i64_dec(&g_out, (i64)sz);
        gs_arena_append_cstr(&g_out, " sha256=");
        gs_arena_append_bytes(&g_out, (const u8 *)hex, 16);
        flush_stdout(ok ? 0 : 1);
    }

    const char *root = ".";
    if (argc == 3 && str_eq(argv[1], "--root")) {
        root = argv[2];
    } else if (argc != 1) {
        static const char u[] =
            "Usage: gs_verify_zero_deps.elf [--root <dir>]\n"
            "       gs_verify_zero_deps.elf --check-elf64 <file> | --sha256 <file>\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        gs_sys_exit_group(2);
    }

    audit_package_json(root);
    char base[MAX_PATH];
    for (int d = 0; d < NUM_DIRS; d++) {
        if (join_path(base, sizeof(base), root, DIRS[d]) == 0) {
            walk_dir(base, 0);
        }
    }

    int ok = (g_pkg_deps_count == 0 && g_static_ext_count == 0 && g_dyn_unexpected_count == 0);
    gs_arena_append_u8(&g_out, '{');
    json_kv_str("schema", "gs-code/zero-dependency-audit-v1", 0);
    json_kv_i64("filesScanned", g_files_scanned, 1);
    json_kv_i64("packageJsonNonEmptyDepSections", g_pkg_deps_count, 1);
    json_kv_i64("staticExternalImports", g_static_ext_count, 1);
    json_kv_i64("optionalDynamicReferences", g_dyn_opt_count, 1);
    json_kv_i64("unexpectedDynamicReferences", g_dyn_unexpected_count, 1);
    json_kv_str("ok", ok ? "true" : "false", 1);
    gs_arena_append_u8(&g_out, '}');
    flush_stdout(ok ? 0 : 1);
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %edi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call verify_main\n"
    "  mov $231, %eax\n"
    "  xor %edi, %edi\n"
    "  syscall\n"
);
