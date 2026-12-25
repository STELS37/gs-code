/*
 * gs_verify_all_sha256sums.c — Standalone Zero-Libc Repository SHA256SUMS Verifier
 *
 * Recursively locates SHA256SUMS manifest files (skipping .git, .build_tmp, node_modules),
 * parses every "<64-hex>  <relpath>" (or "<64-hex> *<relpath>") entry, hashes the referenced
 * file using gs_sha256, and verifies exact byte-for-byte digest match. Fails closed on
 * any mismatch, missing file, malformed hash line, or zero manifests found.
 * Zero libc, zero coreutils sha256sum, zero Node.js, zero Python, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Usage:
 *   gs_verify_all_sha256sums.elf [--root <dir>]
 *   gs_verify_all_sha256sums.elf --dir <dir> [--dir <dir> ...]
 *   gs_verify_all_sha256sums.elf --check-elf64 <file>
 *   gs_verify_all_sha256sums.elf --sha256 <file>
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
#define MAX_SUM_BYTES   (1U * 1024U * 1024U)
#define MAX_FILE_BYTES  (16U * 1024U * 1024U)
#define MAX_PATH        1024
#define MAX_DEPTH       8
#define MAX_DIRS        16

static u8 g_hdr[MAX_HDR_BYTES];
static u8 g_stat[144];
static u8 g_dent[MAX_DEPTH][16384];
static char g_path[MAX_DEPTH][MAX_PATH];
static u8 g_sum_buf[MAX_SUM_BYTES];
static u8 g_file_buf[MAX_FILE_BYTES];
static char g_target_path[MAX_PATH];
static u8 g_out_buf[32768];
static Arena g_out;

static u64 g_manifests = 0;
static u64 g_entries = 0;
static u64 g_failed = 0;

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

static int is_skip_dir(const char *name) {
    return str_eq(name, ".") || str_eq(name, "..") ||
           str_eq(name, ".git") || str_eq(name, ".build_tmp") ||
           str_eq(name, "node_modules") || str_eq(name, ".gs-cache");
}

static int is_hex64(const u8 *p) {
    for (int i = 0; i < 64; i++) {
        u8 c = p[i];
        int ok = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
        if (!ok) return 0;
    }
    return 1;
}

static u8 hex_val(u8 c) {
    if (c >= '0' && c <= '9') return (u8)(c - '0');
    if (c >= 'a' && c <= 'f') return (u8)(c - 'a' + 10);
    return (u8)(c - 'A' + 10);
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

static i64 read_file_exact(const char *path, u8 *buf, u64 max_len) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -1;
    if (gs_sys_fstat(fd, g_stat) != 0) {
        gs_sys_close(fd);
        return -1;
    }
    u32 mode = rd_u32(g_stat + STAT_MODE_OFF);
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if ((mode & S_IFMT) != S_IFREG || sz > max_len) {
        gs_sys_close(fd);
        return -1;
    }
    u64 got = 0;
    while (got < sz) {
        i64 n = gs_sys_read(fd, buf + got, sz - got);
        if (n <= 0) break;
        got += (u64)n;
    }
    gs_sys_close(fd);
    if (got != sz) return -1;
    return (i64)sz;
}

static void record_fail(const char *manifest, const char *detail) {
    g_failed++;
    if (g_out.pos < g_out.cap - 256) {
        gs_arena_append_cstr(&g_out, "FAIL ");
        gs_arena_append_cstr(&g_out, manifest);
        gs_arena_append_u8(&g_out, ' ');
        gs_arena_append_cstr(&g_out, detail);
        gs_arena_append_u8(&g_out, '\n');
    }
}

static void verify_manifest(const char *dir, const char *manifest_path) {
    g_manifests++;
    i64 mlen = read_file_exact(manifest_path, g_sum_buf, MAX_SUM_BYTES);
    if (mlen < 0) {
        record_fail(manifest_path, "unreadable");
        return;
    }
    u64 pos = 0;
    u64 ulen = (u64)mlen;
    while (pos < ulen) {
        u64 end = pos;
        while (end < ulen && g_sum_buf[end] != '\n') end++;
        u64 llen = end - pos;
        if (llen > 0 && g_sum_buf[pos + llen - 1] == '\r') llen--;
        const u8 *line = g_sum_buf + pos;
        pos = (end < ulen) ? end + 1 : ulen;
        if (llen == 0 || line[0] == '#') continue;
        if (llen < 66 || !is_hex64(line) || line[64] != ' ') {
            record_fail(manifest_path, "bad_line");
            continue;
        }
        u64 p_off = 65;
        if (line[p_off] == ' ' || line[p_off] == '*') p_off++;
        if (p_off >= llen) {
            record_fail(manifest_path, "empty_path");
            continue;
        }
        char rel[MAX_PATH];
        u64 rlen = llen - p_off;
        if (rlen + 1 > MAX_PATH) {
            record_fail(manifest_path, "path_too_long");
            continue;
        }
        gs_mem_copy((u8 *)rel, line + p_off, rlen);
        rel[rlen] = '\0';
        const char *rp = rel;
        if (rp[0] == '.' && rp[1] == '/') rp += 2;
        if (join_path(g_target_path, MAX_PATH, dir, rp) != 0) {
            record_fail(manifest_path, "join_overflow");
            continue;
        }
        g_entries++;
        i64 flen = read_file_exact(g_target_path, g_file_buf, MAX_FILE_BYTES);
        if (flen < 0) {
            record_fail(manifest_path, rp);
            continue;
        }
        u8 exp[32], got[32];
        for (int i = 0; i < 32; i++) {
            exp[i] = (u8)((hex_val(line[i * 2]) << 4) | hex_val(line[i * 2 + 1]));
        }
        gs_sha256(g_file_buf, (u64)flen, got);
        if (!gs_mem_eq(exp, got, 32)) {
            record_fail(manifest_path, rp);
        }
    }
}

static void scan_dir(const char *dir, int depth) {
    if (depth >= MAX_DEPTH) return;
    i64 fd = gs_sys_openat(AT_FDCWD, dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) {
        g_failed++;
        return;
    }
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
            if (is_skip_dir(name)) continue;
            if (join_path(g_path[depth], MAX_PATH, dir, name) != 0) continue;
            if (d_type == 4) {
                scan_dir(g_path[depth], depth + 1);
            } else if ((d_type == 8 || d_type == 0) && str_eq(name, "SHA256SUMS")) {
                verify_manifest(dir, g_path[depth]);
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
    i64 sz = read_file_exact(path, g_file_buf, MAX_FILE_BYTES);
    if (sz < 0) return 1;
    u8 digest[32], hex[64];
    gs_sha256(g_file_buf, (u64)sz, digest);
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
    const char *dirs[MAX_DIRS];
    int ndirs = 0;
    for (int i = 1; i < argc; i++) {
        if (str_eq(argv[i], "--root") && i + 1 < argc) {
            root = argv[++i];
        } else if (str_eq(argv[i], "--dir") && i + 1 < argc) {
            if (ndirs >= MAX_DIRS) return 2;
            dirs[ndirs++] = argv[++i];
        } else {
            return 2;
        }
    }

    if (ndirs > 0) {
        for (int i = 0; i < ndirs; i++) scan_dir(dirs[i], 0);
    } else {
        scan_dir(root, 0);
    }

    int ok = (g_manifests > 0 && g_entries > 0 && g_failed == 0);
    gs_arena_append_cstr(&g_out, "{\"ok\":");
    gs_arena_append_cstr(&g_out, ok ? "true" : "false");
    gs_arena_append_cstr(&g_out, ",\"manifests\":");
    gs_arena_append_i64_dec(&g_out, (i64)g_manifests);
    gs_arena_append_cstr(&g_out, ",\"entries\":");
    gs_arena_append_i64_dec(&g_out, (i64)g_entries);
    gs_arena_append_cstr(&g_out, ",\"failed\":");
    gs_arena_append_i64_dec(&g_out, (i64)g_failed);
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
