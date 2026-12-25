/*
 * gs_verify_runtime_integrity.c — Standalone Zero-Libc Runtime Integrity Verifier
 *
 * Verifies selfhost-pure-gs/runtime/ integrity with zero libc, zero Node, zero Python:
 *   1. All 7 core gs_rt_*.s modules exist and are non-empty
 *   2. Every entry in selfhost-pure-gs/runtime/SHA256SUMS matches pure gs_sha256
 *   3. Every .elf binary in selfhost-pure-gs/runtime/ passes zero-libc ELF64 checks
 *      (PT_LOAD > 0, PT_INTERP == 0, PT_DYNAMIC == 0)
 *   4. Zero forbidden script/backup files (*.js, *.mjs, *.cjs, *.ts, *.py, *.pyc,
 *      *.mcpbackup.*) exist in selfhost-pure-gs/runtime/
 *
 * Usage:
 *   gs_verify_runtime_integrity.elf [--root <repo>]
 *   gs_verify_runtime_integrity.elf --check-elf64 <file>
 *   gs_verify_runtime_integrity.elf --sha256 <file>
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
#define MAX_SUMS_BYTES  131072U
#define MAX_PATH        1024

#define NUM_RT_MODS 7
static const char *const RT_MODS[NUM_RT_MODS] = {
    "gs_rt_arena.s",
    "gs_rt_crypto.s",
    "gs_rt_fs.s",
    "gs_rt_http.s",
    "gs_rt_json.s",
    "gs_rt_net.s",
    "gs_rt_proc.s"
};

static u8 g_hdr[MAX_HDR_BYTES];
static u8 g_stat[144];
static u8 g_sums[MAX_SUMS_BYTES];
static u8 g_buf[MAX_FILE_BYTES];
static u8 g_dent[16384];
static u8 g_out_buf[16384];
static Arena g_out;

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

static int ends_with(const char *s, const char *suf) {
    u64 ls = gs_cstr_len(s);
    u64 lf = gs_cstr_len(suf);
    if (ls < lf) return 0;
    return (int)gs_mem_eq((const u8 *)(s + ls - lf), (const u8 *)suf, lf);
}

static int contains_sub(const char *s, const char *sub) {
    u64 ls = gs_cstr_len(s);
    u64 lf = gs_cstr_len(sub);
    if (lf == 0 || ls < lf) return 0;
    for (u64 i = 0; i + lf <= ls; i++) {
        if (gs_mem_eq((const u8 *)(s + i), (const u8 *)sub, lf)) return 1;
    }
    return 0;
}

static int is_forbidden_name(const char *name) {
    return ends_with(name, ".js") || ends_with(name, ".mjs") ||
           ends_with(name, ".cjs") || ends_with(name, ".ts") ||
           ends_with(name, ".py") || ends_with(name, ".pyc") ||
           contains_sub(name, ".mcpbackup.");
}

static int join_path(char *dst, u64 cap, const char *dir, const char *name) {
    u64 dl = gs_cstr_len(dir);
    u64 nl = gs_cstr_len(name);
    while (dl > 1 && dir[dl - 1] == '/') dl--;
    int need_slash = !(dl == 1 && dir[0] == '/');
    if (dl + (u64)need_slash + nl + 1 > cap) return -1;
    gs_mem_copy((u8 *)dst, (const u8 *)dir, dl);
    u64 pos = dl;
    if (need_slash) dst[pos++] = '/';
    gs_mem_copy((u8 *)(dst + pos), (const u8 *)name, nl);
    pos += nl;
    dst[pos] = '\0';
    return 0;
}

static i64 read_file_size(const char *path) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -1;
    if (gs_sys_fstat(fd, g_stat) != 0) { gs_sys_close(fd); return -1; }
    u32 mode = rd_u32(g_stat + STAT_MODE_OFF);
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    gs_sys_close(fd);
    if ((mode & S_IFMT) != S_IFREG) return -1;
    return (i64)sz;
}

static i64 read_file(const char *path, u8 *buf, u64 max_len) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -1;
    if (gs_sys_fstat(fd, g_stat) != 0) { gs_sys_close(fd); return -1; }
    u32 mode = rd_u32(g_stat + STAT_MODE_OFF);
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if ((mode & S_IFMT) != S_IFREG || sz >= max_len) { gs_sys_close(fd); return -1; }
    u64 got = 0;
    while (got < sz) {
        i64 n = gs_sys_read(fd, buf + got, sz - got);
        if (n <= 0) { gs_sys_close(fd); return -1; }
        got += (u64)n;
    }
    gs_sys_close(fd);
    buf[got] = '\0';
    return (i64)got;
}

static int check_elf64_file(const char *path) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return 0;
    if (gs_sys_fstat(fd, g_stat) != 0) { gs_sys_close(fd); return 0; }
    u32 mode = rd_u32(g_stat + STAT_MODE_OFF);
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if ((mode & S_IFMT) != S_IFREG || sz < 64) { gs_sys_close(fd); return 0; }
    u64 want = sz < MAX_HDR_BYTES ? sz : MAX_HDR_BYTES;
    u64 got = 0;
    while (got < want) {
        i64 n = gs_sys_read(fd, g_hdr + got, want - got);
        if (n <= 0) { gs_sys_close(fd); return 0; }
        got += (u64)n;
    }
    gs_sys_close(fd);
    if (g_hdr[0] != 0x7f || g_hdr[1] != 'E' || g_hdr[2] != 'L' || g_hdr[3] != 'F') return 0;
    if (g_hdr[4] != 2 || g_hdr[5] != 1) return 0;
    if (rd_u16(g_hdr + 18) != 62) return 0;
    u64 phoff = rd_u64(g_hdr + 32);
    u16 phentsize = rd_u16(g_hdr + 54);
    u16 phnum = rd_u16(g_hdr + 56);
    if (phentsize < 56 || phnum == 0) return 0;
    if (phoff + (u64)phentsize * (u64)phnum > got) return 0;
    int has_load = 0, has_interp = 0, has_dyn = 0;
    for (u16 i = 0; i < phnum; i++) {
        u32 ptype = rd_u32(g_hdr + phoff + (u64)i * (u64)phentsize);
        if (ptype == PT_LOAD) has_load = 1;
        else if (ptype == PT_INTERP) has_interp = 1;
        else if (ptype == PT_DYNAMIC) has_dyn = 1;
    }
    return has_load && !has_interp && !has_dyn;
}

static int sha256_file_cmd(const char *path) {
    i64 sz = read_file(path, g_buf, MAX_FILE_BYTES - 1);
    if (sz < 0) return 1;
    u8 digest[32], hex[65];
    gs_sha256(g_buf, (u64)sz, digest);
    gs_hex_encode(digest, 32, hex);
    hex[64] = '\0';
    gs_arena_append_cstr(&g_out, (const char *)hex);
    gs_arena_append_u8(&g_out, '\n');
    gs_sys_write_all(1, g_out.base, g_out.pos);
    return 0;
}

static int verify_sums(const char *rt_dir, int *entries_out) {
    char sums_path[MAX_PATH];
    if (join_path(sums_path, sizeof(sums_path), rt_dir, "SHA256SUMS") != 0) return 1;
    i64 ssz = read_file(sums_path, g_sums, MAX_SUMS_BYTES);
    if (ssz <= 0) return 1;

    int entries = 0, failed = 0;
    i64 pos = 0;
    while (pos < ssz) {
        i64 start = pos;
        while (pos < ssz && g_sums[pos] != '\n') pos++;
        i64 end = pos;
        if (pos < ssz && g_sums[pos] == '\n') pos++;
        while (end > start && g_sums[end - 1] == '\r') end--;
        if (end == start || g_sums[start] == '#') continue;

        if (end - start < 67) { failed++; continue; }
        const char *exp_hex = (const char *)(g_sums + start);
        if (g_sums[start + 64] != ' ') { failed++; continue; }
        i64 fname_off = start + 65;
        if (fname_off < end && (g_sums[fname_off] == ' ' || g_sums[fname_off] == '*')) fname_off++;
        if (fname_off >= end) { failed++; continue; }

        char fname[256];
        u64 flen = (u64)(end - fname_off);
        if (flen >= sizeof(fname)) { failed++; continue; }
        gs_mem_copy((u8 *)fname, g_sums + fname_off, flen);
        fname[flen] = '\0';

        char fpath[MAX_PATH];
        if (join_path(fpath, sizeof(fpath), rt_dir, fname) != 0) { failed++; continue; }
        i64 fsz = read_file(fpath, g_buf, MAX_FILE_BYTES - 1);
        if (fsz < 0) { failed++; continue; }

        u8 digest[32], got_hex[65];
        gs_sha256(g_buf, (u64)fsz, digest);
        gs_hex_encode(digest, 32, got_hex);
        got_hex[64] = '\0';

        entries++;
        if (!gs_mem_eq((const u8 *)exp_hex, got_hex, 64)) failed++;
    }
    *entries_out = entries;
    if (entries == 0) failed++;
    return failed;
}

int gs_main(int argc, char **argv) {
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    const char *root = ".";

    for (int i = 1; i < argc; i++) {
        if (str_eq(argv[i], "--check-elf64") && i + 1 < argc) {
            int ok = check_elf64_file(argv[i + 1]);
            gs_arena_append_cstr(&g_out, ok ? "{\"ok\":true,\"zeroDep\":true}\n" : "{\"ok\":false,\"zeroDep\":false}\n");
            gs_sys_write_all(1, g_out.base, g_out.pos);
            return ok ? 0 : 1;
        } else if (str_eq(argv[i], "--sha256") && i + 1 < argc) {
            return sha256_file_cmd(argv[i + 1]);
        } else if (str_eq(argv[i], "--root") && i + 1 < argc) {
            root = argv[++i];
        } else {
            gs_arena_append_cstr(&g_out, "{\"ok\":false,\"error\":\"bad args\"}\n");
            gs_sys_write_all(2, g_out.base, g_out.pos);
            return 2;
        }
    }

    char rt_dir[MAX_PATH], p[MAX_PATH];
    if (join_path(rt_dir, sizeof(rt_dir), root, "selfhost-pure-gs/runtime") != 0) return 1;

    int rt_mods = 0, failed = 0;
    for (int i = 0; i < NUM_RT_MODS; i++) {
        if (join_path(p, sizeof(p), rt_dir, RT_MODS[i]) != 0) { failed++; continue; }
        i64 sz = read_file_size(p);
        if (sz > 0) rt_mods++;
        else failed++;
    }

    int sha_entries = 0;
    failed += verify_sums(rt_dir, &sha_entries);

    int elf_checked = 0, forbidden = 0;
    i64 fd = gs_sys_openat(AT_FDCWD, rt_dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) {
        failed++;
    } else {
        for (;;) {
            i64 nread = gs_sys_getdents64(fd, g_dent, sizeof(g_dent));
            if (nread < 0) { failed++; break; }
            if (nread == 0) break;
            i64 pos = 0;
            while (pos < nread) {
                u16 reclen = rd_u16(g_dent + pos + 16);
                if (reclen < 20 || pos + reclen > nread) break;
                const char *name = (const char *)(g_dent + pos + 19);
                if (!str_eq(name, ".") && !str_eq(name, "..")) {
                    if (is_forbidden_name(name)) forbidden++;
                    else if (ends_with(name, ".elf")) {
                        if (join_path(p, sizeof(p), rt_dir, name) == 0) {
                            elf_checked++;
                            if (!check_elf64_file(p)) failed++;
                        } else failed++;
                    }
                }
                pos += reclen;
            }
        }
        gs_sys_close(fd);
    }

    if (forbidden > 0 || elf_checked == 0) failed++;
    int ok = (failed == 0 && rt_mods == NUM_RT_MODS && sha_entries > 0 && elf_checked > 0 && forbidden == 0);

    gs_arena_append_cstr(&g_out, "{\"ok\":");
    gs_arena_append_cstr(&g_out, ok ? "true" : "false");
    gs_arena_append_cstr(&g_out, ",\"rtMods\":");
    gs_arena_append_i64_dec(&g_out, rt_mods);
    gs_arena_append_cstr(&g_out, ",\"shaEntries\":");
    gs_arena_append_i64_dec(&g_out, sha_entries);
    gs_arena_append_cstr(&g_out, ",\"elfChecked\":");
    gs_arena_append_i64_dec(&g_out, elf_checked);
    gs_arena_append_cstr(&g_out, ",\"forbidden\":");
    gs_arena_append_i64_dec(&g_out, forbidden);
    gs_arena_append_cstr(&g_out, ",\"failed\":");
    gs_arena_append_i64_dec(&g_out, failed);
    gs_arena_append_cstr(&g_out, "}\n");
    gs_sys_write_all(1, g_out.base, g_out.pos);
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
