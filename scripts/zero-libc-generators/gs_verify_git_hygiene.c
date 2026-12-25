/*
 * gs_verify_git_hygiene.c — Standalone Zero-Libc Repository Hygiene Gate
 *
 * Replaces the shell recursion in scripts/gs-doctor.sh: verifies zero forbidden
 * script files (*.py, *.pyc, *.js, *.mjs, *.cjs, *.ts) inside pure-GS trees
 * (selfhost-pure-gs, apps/pure-gs, scripts/zero-libc-generators), zero backup
 * artifacts (*.mcpbackup.*) in those trees, and zero stale scratch residue
 * (.verify.*, .run.*, .selftest.*) in .gs-cache.
 * Zero libc, zero Node.js, zero Python, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Usage:
 *   gs_verify_git_hygiene.elf [--root <dir>]
 *   gs_verify_git_hygiene.elf --check-elf64 <file>
 *   gs_verify_git_hygiene.elf --sha256 <file>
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
extern i64 gs_sys_getdents64(i64 fd, void *buf, u64 count);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

extern void gs_arena_init(Arena *a, u8 *base, u64 cap);
extern void gs_mem_copy(u8 *dst, const u8 *src, u64 len);
extern i64 gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64 gs_cstr_len(const char *s);
extern i64 gs_arena_append_u8(Arena *a, u8 ch);
extern i64 gs_arena_append_cstr(Arena *a, const char *s);
extern i64 gs_arena_append_i64_dec(Arena *a, i64 val);

extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD        (-100)
#define O_RDONLY        0
#define O_DIRECTORY     0200000
#define O_CLOEXEC       0x80000
#define O_NOFOLLOW        0x20000
#define S_IFMT          0170000
#define S_IFREG         0100000
#define STAT_MODE_OFF   24
#define STAT_SIZE_OFF   48
#define PT_LOAD         1U
#define PT_DYNAMIC      2U
#define PT_INTERP       3U
#define MAX_HDR_BYTES   4096U
#define MAX_FILE_BYTES  (4U * 1024U * 1024U)
#define MAX_PATH        1024
#define MAX_DEPTH       8

static u8 g_hdr[MAX_HDR_BYTES];
static u8 g_stat[144];
static u8 g_dent[MAX_DEPTH][16384];
static char g_path[MAX_DEPTH][MAX_PATH];
static u8 g_out_buf[16384];
static Arena g_out;

static u64 g_files_scanned = 0;
static u64 g_forbidden_pure = 0;
static u64 g_backup_files = 0;
static u64 g_tmp_residue = 0;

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

static int starts_with(const char *s, const char *pfx) {
    u64 sl = gs_cstr_len(s);
    u64 pl = gs_cstr_len(pfx);
    if (sl < pl) return 0;
    return (int)gs_mem_eq((const u8 *)s, (const u8 *)pfx, pl);
}

static int ends_with(const char *s, const char *sfx) {
    u64 sl = gs_cstr_len(s);
    u64 xl = gs_cstr_len(sfx);
    if (sl < xl) return 0;
    return (int)gs_mem_eq((const u8 *)(s + sl - xl), (const u8 *)sfx, xl);
}

static int contains_sub(const char *s, const char *sub) {
    u64 sl = gs_cstr_len(s);
    u64 nl = gs_cstr_len(sub);
    if (nl == 0) return 1;
    if (sl < nl) return 0;
    u64 limit = sl - nl;
    for (u64 i = 0; i <= limit; i++) {
        if (s[i] == sub[0] && gs_mem_eq((const u8 *)(s + i), (const u8 *)sub, nl)) return 1;
    }
    return 0;
}

static int join_path(char *dst, u64 cap, const char *dir, const char *name) {
    u64 dl = gs_cstr_len(dir);
    u64 nl = gs_cstr_len(name);
    while (dl > 1 && dir[dl - 1] == '/') dl--;
    int need_slash = (dl > 0 && dir[dl - 1] != '/');
    u64 total = dl + (u64)need_slash + nl;
    if (total + 1 > cap) return -1;
    gs_mem_copy((u8 *)dst, (const u8 *)dir, dl);
    u64 pos = dl;
    if (need_slash) dst[pos++] = '/';
    gs_mem_copy((u8 *)(dst + pos), (const u8 *)name, nl);
    dst[pos + nl] = '\0';
    return 0;
}

static int is_forbidden_pure_name(const char *name) {
    return ends_with(name, ".py") || ends_with(name, ".pyc") ||
           ends_with(name, ".js") || ends_with(name, ".mjs") ||
           ends_with(name, ".cjs") || ends_with(name, ".ts");
}

static void scan_pure_dir(const char *dir, int depth) {
    if (depth >= MAX_DEPTH) return;
    i64 fd = gs_sys_openat(AT_FDCWD, dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return; /* optional tree absent is allowed */
    for (;;) {
        i64 nread = gs_sys_getdents64(fd, g_dent[depth], sizeof(g_dent[depth]));
        if (nread <= 0) break;
        i64 off = 0;
        while (off < nread) {
            u8 *ent = g_dent[depth] + off;
            u16 reclen = rd_u16(ent + 16);
            u8 d_type = ent[18];
            const char *name = (const char *)(ent + 19);
            if (reclen == 0) break;
            off += reclen;
            if (str_eq(name, ".") || str_eq(name, "..") || str_eq(name, ".build_tmp")) continue;
            if (join_path(g_path[depth], MAX_PATH, dir, name) != 0) continue;
            if (d_type == 4) {
                scan_pure_dir(g_path[depth], depth + 1);
            } else {
                g_files_scanned++;
                if (is_forbidden_pure_name(name)) {
                    g_forbidden_pure++;
                }
                if (contains_sub(name, ".mcpbackup")) {
                    g_backup_files++;
                }
            }
        }
    }
    gs_sys_close(fd);
}

static void scan_cache_dir(const char *dir) {
    i64 fd = gs_sys_openat(AT_FDCWD, dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return;
    for (;;) {
        i64 nread = gs_sys_getdents64(fd, g_dent[0], sizeof(g_dent[0]));
        if (nread <= 0) break;
        i64 off = 0;
        while (off < nread) {
            u8 *ent = g_dent[0] + off;
            u16 reclen = rd_u16(ent + 16);
            const char *name = (const char *)(ent + 19);
            if (reclen == 0) break;
            off += reclen;
            if (str_eq(name, ".") || str_eq(name, "..")) continue;
            if (starts_with(name, ".verify.") || starts_with(name, ".run.") || starts_with(name, ".selftest.")) {
                g_tmp_residue++;
            }
        }
    }
    gs_sys_close(fd);
}

static int check_elf64_file(const char *path, u64 *out_size, u32 *out_pt_load, u32 *out_interp, u32 *out_dyn) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -1;
    if (gs_sys_fstat(fd, g_stat) != 0) {
        gs_sys_close(fd);
        return -1;
    }
    u32 mode = rd_u32(g_stat + STAT_MODE_OFF);
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if ((mode & S_IFMT) != S_IFREG || sz < 64) {
        gs_sys_close(fd);
        return -1;
    }
    u64 want = sz < MAX_HDR_BYTES ? sz : MAX_HDR_BYTES;
    u64 got = 0;
    while (got < want) {
        i64 n = gs_sys_read(fd, g_hdr + got, want - got);
        if (n <= 0) break;
        got += (u64)n;
    }
    gs_sys_close(fd);
    if (got < 64) return -1;
    if (g_hdr[0] != 0x7f || g_hdr[1] != 'E' || g_hdr[2] != 'L' || g_hdr[3] != 'F') return -1;
    if (g_hdr[4] != 2 || g_hdr[5] != 1) return -1;
    u16 e_type = rd_u16(g_hdr + 16);
    u16 e_machine = rd_u16(g_hdr + 18);
    u64 e_phoff = rd_u64(g_hdr + 32);
    u16 e_phentsize = rd_u16(g_hdr + 54);
    u16 e_phnum = rd_u16(g_hdr + 56);
    if (e_type != 2 || e_machine != 62 || e_phentsize < 56 || e_phnum == 0) return -1;
    if (e_phoff + (u64)e_phnum * (u64)e_phentsize > got) return -1;
    u32 pt_load = 0, pt_interp = 0, pt_dyn = 0;
    for (u16 i = 0; i < e_phnum; i++) {
        u32 p_type = rd_u32(g_hdr + e_phoff + (u64)i * (u64)e_phentsize);
        if (p_type == PT_LOAD) pt_load++;
        else if (p_type == PT_INTERP) pt_interp++;
        else if (p_type == PT_DYNAMIC) pt_dyn++;
    }
    if (out_size) *out_size = sz;
    if (out_pt_load) *out_pt_load = pt_load;
    if (out_interp) *out_interp = pt_interp;
    if (out_dyn) *out_dyn = pt_dyn;
    return (pt_load >= 1 && pt_interp == 0 && pt_dyn == 0) ? 0 : 1;
}

static int do_sha256(const char *path) {
    static u8 fbuf[MAX_FILE_BYTES];
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return 1;
    if (gs_sys_fstat(fd, g_stat) != 0 || (rd_u32(g_stat + STAT_MODE_OFF) & S_IFMT) != S_IFREG) {
        gs_sys_close(fd);
        return 1;
    }
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (sz > MAX_FILE_BYTES) {
        gs_sys_close(fd);
        return 1;
    }
    u64 got = 0;
    while (got < sz) {
        i64 n = gs_sys_read(fd, fbuf + got, sz - got);
        if (n <= 0) break;
        got += (u64)n;
    }
    gs_sys_close(fd);
    if (got != sz) return 1;
    u8 digest[32], hex[64];
    gs_sha256(fbuf, sz, digest);
    gs_hex_encode(digest, 32, hex);
    gs_sys_write_all(1, hex, 64);
    gs_sys_write_all(1, "  ", 2);
    gs_sys_write_all(1, path, gs_cstr_len(path));
    gs_sys_write_all(1, "\n", 1);
    return 0;
}

static void flush_out(void) {
    if (g_out.pos > 0) gs_sys_write_all(1, g_out.base, g_out.pos);
}

int gs_main(int argc, char **argv) {
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));

    if (argc == 3 && str_eq(argv[1], "--sha256")) {
        return do_sha256(argv[2]);
    }
    if (argc == 3 && str_eq(argv[1], "--check-elf64")) {
        u64 sz = 0;
        u32 pl = 0, pi = 0, pd = 0;
        if (check_elf64_file(argv[2], &sz, &pl, &pi, &pd) != 0) return 1;
        gs_arena_append_cstr(&g_out, "{\"ok\":true,\"bytes\":");
        gs_arena_append_i64_dec(&g_out, (i64)sz);
        gs_arena_append_cstr(&g_out, ",\"pt_load\":");
        gs_arena_append_i64_dec(&g_out, (i64)pl);
        gs_arena_append_cstr(&g_out, ",\"pt_interp\":");
        gs_arena_append_i64_dec(&g_out, (i64)pi);
        gs_arena_append_cstr(&g_out, ",\"pt_dynamic\":");
        gs_arena_append_i64_dec(&g_out, (i64)pd);
        gs_arena_append_cstr(&g_out, "}\n");
        flush_out();
        return 0;
    }

    const char *root = ".";
    for (int i = 1; i < argc; i++) {
        if (str_eq(argv[i], "--root") && i + 1 < argc) {
            root = argv[++i];
        } else {
            return 2;
        }
    }

    static char p0[MAX_PATH], p1[MAX_PATH], p2[MAX_PATH], pc[MAX_PATH];
    if (join_path(p0, MAX_PATH, root, "selfhost-pure-gs") == 0) scan_pure_dir(p0, 0);
    if (join_path(p1, MAX_PATH, root, "apps/pure-gs") == 0) scan_pure_dir(p1, 0);
    if (join_path(p2, MAX_PATH, root, "scripts/zero-libc-generators") == 0) scan_pure_dir(p2, 0);
    if (join_path(pc, MAX_PATH, root, ".gs-cache") == 0) scan_cache_dir(pc);

    int ok = (g_forbidden_pure == 0 && g_backup_files == 0 && g_tmp_residue == 0);
    gs_arena_append_cstr(&g_out, "{\"ok\":");
    gs_arena_append_cstr(&g_out, ok ? "true" : "false");
    gs_arena_append_cstr(&g_out, ",\"filesScanned\":");
    gs_arena_append_i64_dec(&g_out, (i64)g_files_scanned);
    gs_arena_append_cstr(&g_out, ",\"forbiddenPureFiles\":");
    gs_arena_append_i64_dec(&g_out, (i64)g_forbidden_pure);
    gs_arena_append_cstr(&g_out, ",\"backupFiles\":");
    gs_arena_append_i64_dec(&g_out, (i64)g_backup_files);
    gs_arena_append_cstr(&g_out, ",\"tmpResidue\":");
    gs_arena_append_i64_dec(&g_out, (i64)g_tmp_residue);
    gs_arena_append_cstr(&g_out, "}\n");
    flush_out();
    return ok ? 0 : 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n\t"
        "lea 8(%rsp), %rsi\n\t"
        "and $-16, %rsp\n\t"
        "call gs_main\n\t"
        "mov %rax, %rdi\n\t"
        "call gs_sys_exit_group\n\t"
    );
}
