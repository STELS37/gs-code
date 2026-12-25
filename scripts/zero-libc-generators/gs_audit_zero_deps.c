/*
 * gs_audit_zero_deps.c — Standalone Zero-Libc Zero-Dependency Auditor
 *
 * Replaces scripts/audit-zero-deps.mjs with a deterministic static zero-libc ELF64 binary
 * linked against /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_*.o.
 * Zero libc, zero Node.js, zero Python, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Usage:
 *   gs_audit_zero_deps.elf [--root <dir>]
 *   gs_audit_zero_deps.elf --check-elf64 <file>
 *   gs_audit_zero_deps.elf --sha256 <file>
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

#define NUM_PKGS 5
#define NUM_DIRS 3

static const char *const PACKAGES[NUM_PKGS] = {
    "@modelcontextprotocol/server",
    "@modelcontextprotocol/client",
    "zod",
    "typescript",
    "z3-solver",
};

static const int PKG_HARD[NUM_PKGS] = { 1, 1, 1, 0, 0 };

static const char *const DIRS[NUM_DIRS] = { "src", "scripts", "test" };

static u8 g_file_buf[MAX_FILE_BYTES];
static u8 g_stat[144];
static u8 g_dent[MAX_DEPTH][8192];
static char g_paths[MAX_DEPTH][MAX_PATH];
static u8 g_out_buf[16384];
static Arena g_out;

static i64 g_counts[NUM_PKGS][NUM_DIRS];
static i64 g_files_scanned = 0;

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

static int ends_with(const char *s, u64 slen, const char *suf) {
    u64 l = gs_cstr_len(suf);
    if (slen < l) return 0;
    return (int)gs_mem_eq((const u8 *)(s + slen - l), (const u8 *)suf, l);
}

static int is_code_file(const char *name) {
    u64 n = gs_cstr_len(name);
    return ends_with(name, n, ".mjs") || ends_with(name, n, ".js") ||
           ends_with(name, n, ".cjs") || ends_with(name, n, ".ts");
}

static int mem_contains(const u8 *hay, u64 hlen, const char *needle, u64 nlen) {
    if (nlen == 0 || nlen > hlen) return 0;
    u64 lim = hlen - nlen;
    for (u64 i = 0; i <= lim; i++) {
        if (hay[i] == (u8)needle[0] && gs_mem_eq(hay + i, (const u8 *)needle, nlen)) {
            return 1;
        }
    }
    return 0;
}

static int line_has_import_kw(const u8 *line, u64 len) {
    return mem_contains(line, len, "import", 6) ||
           mem_contains(line, len, "from", 4) ||
           mem_contains(line, len, "require", 7) ||
           mem_contains(line, len, "resolve", 7);
}

static int line_has_quoted_pkg(const u8 *line, u64 len, const char *pkg) {
    u64 plen = gs_cstr_len(pkg);
    if (plen + 1 > len) return 0;
    u64 lim = len - (plen + 1);
    for (u64 i = 0; i <= lim; i++) {
        u8 q = line[i];
        if ((q == '"' || q == '\'') && gs_mem_eq(line + i + 1, (const u8 *)pkg, plen)) {
            return 1;
        }
    }
    return 0;
}

static void scan_file(const char *path, int dir_idx) {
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
        if (llen > 0 && line_has_import_kw(g_file_buf + lstart, llen)) {
            for (int p = 0; p < NUM_PKGS; p++) {
                if (line_has_quoted_pkg(g_file_buf + lstart, llen, PACKAGES[p])) {
                    g_counts[p][dir_idx]++;
                }
            }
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

static void walk_dir(const char *dir_path, int dir_idx, int depth) {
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
            if (name[0] == '.' && (name[1] == 0 || (name[1] == '.' && name[2] == 0))) continue;
            if (str_eq(name, "node_modules") || str_eq(name, ".git")) continue;
            if (join_path(child, MAX_PATH, dir_path, name) < 0) continue;

            if (dtype == 4) { /* DT_DIR */
                walk_dir(child, dir_idx, depth + 1);
            } else if (dtype == 8) { /* DT_REG */
                if (is_code_file(name)) scan_file(child, dir_idx);
            } else if (dtype == 0) { /* DT_UNKNOWN */
                if (gs_sys_lstat(child, g_stat) == 0) {
                    u32 mode = rd_u32(g_stat + STAT_MODE_OFF) & S_IFMT;
                    if (mode == S_IFDIR) walk_dir(child, dir_idx, depth + 1);
                    else if (mode == S_IFREG && is_code_file(name)) scan_file(child, dir_idx);
                }
            }
        }
    }
    gs_sys_close(fd);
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

void audit_main(int argc, char **argv) {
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
            "Usage: gs_audit_zero_deps.elf [--root <dir>]\n"
            "       gs_audit_zero_deps.elf --check-elf64 <file> | --sha256 <file>\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        gs_sys_exit_group(2);
    }

    char base[MAX_PATH];
    for (int d = 0; d < NUM_DIRS; d++) {
        if (join_path(base, sizeof(base), root, DIRS[d]) == 0) {
            walk_dir(base, d, 0);
        }
    }

    i64 hard = 0;
    i64 opt = 0;
    for (int p = 0; p < NUM_PKGS; p++) {
        i64 sum = g_counts[p][0] + g_counts[p][1] + g_counts[p][2];
        if (PKG_HARD[p]) hard += sum;
        else opt += sum;
    }

    gs_arena_append_u8(&g_out, '{');
    json_kv_str("schema", "gs-code/zero-dep-audit-v1", 0);
    json_kv_i64("filesScanned", g_files_scanned, 1);
    json_kv_i64("hardZeroViolations", hard, 1);
    json_kv_i64("optionalOnlyRefs", opt, 1);
    gs_arena_append_cstr(&g_out, ",\"byPackage\":{");
    for (int p = 0; p < NUM_PKGS; p++) {
        if (p > 0) gs_arena_append_u8(&g_out, ',');
        gs_arena_append_u8(&g_out, '"');
        gs_arena_append_cstr(&g_out, PACKAGES[p]);
        gs_arena_append_cstr(&g_out, "\":{");
        json_kv_i64("src", g_counts[p][0], 0);
        json_kv_i64("scripts", g_counts[p][1], 1);
        json_kv_i64("test", g_counts[p][2], 1);
        gs_arena_append_u8(&g_out, '}');
    }
    gs_arena_append_cstr(&g_out, "}}");
    flush_stdout(hard > 0 ? 1 : 0);
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %edi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call audit_main\n"
    "  mov $231, %eax\n"
    "  xor %edi, %edi\n"
    "  syscall\n"
);
