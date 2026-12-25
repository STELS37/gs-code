/*
 * gs_verify_gen_stack.c — Standalone Zero-Libc Core Compiler Stack Verifier
 *
 * Verifies the 5 core selfhost compiler stage ELF64 binaries and the
 * instruction atlas in selfhost-pure-gs/gen/ (or --gen-dir <dir>):
 *   1. All 5 S1..S5 stages are regular non-empty executable zero-libc ELF64s
 *      (PT_LOAD > 0, PT_INTERP == 0, PT_DYNAMIC == 0, e_machine == 62)
 *   2. native-record-instruction-atlas.s32 is a regular non-empty file
 *   3. Reports total s1S5Bytes and atlasBytes deterministically
 * Zero libc, zero Node.js, zero Python, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Usage:
 *   gs_verify_gen_stack.elf [--root <repo>] [--gen-dir <dir>]
 *   gs_verify_gen_stack.elf --check-elf64 <file>
 *   gs_verify_gen_stack.elf --sha256 <file>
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

#define NUM_STAGES 5
static const char *const REQUIRED_STAGES[NUM_STAGES] = {
    "native-source-inventory-builder-linux.elf",
    "native-source-inventory-resolver-linux.elf",
    "native-record-projector-linux.elf",
    "native-record-emitter-linux.elf",
    "native-record-elf-linker-linux.elf"
};
static const char *const ATLAS_NAME = "native-record-instruction-atlas.s32";

static u8 g_hdr[MAX_HDR_BYTES];
static u8 g_stat[144];
static u8 g_buf[MAX_FILE_BYTES];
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

static int stat_regular_file(const char *path, u32 *mode_out, u64 *sz_out) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return 0;
    if (gs_sys_fstat(fd, g_stat) != 0) { gs_sys_close(fd); return 0; }
    gs_sys_close(fd);
    u32 mode = rd_u32(g_stat + STAT_MODE_OFF);
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (mode_out) *mode_out = mode;
    if (sz_out) *sz_out = sz;
    return ((mode & S_IFMT) == S_IFREG) && (sz > 0);
}

static int check_elf64_meta(const char *path, u32 *mode_out, u64 *sz_out) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return 0;
    if (gs_sys_fstat(fd, g_stat) != 0) { gs_sys_close(fd); return 0; }
    u32 mode = rd_u32(g_stat + STAT_MODE_OFF);
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (mode_out) *mode_out = mode;
    if (sz_out) *sz_out = sz;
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
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return 1;
    if (gs_sys_fstat(fd, g_stat) != 0 || (rd_u32(g_stat + STAT_MODE_OFF) & S_IFMT) != S_IFREG) { gs_sys_close(fd); return 1; }
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (sz >= MAX_FILE_BYTES) { gs_sys_close(fd); return 1; }
    u64 got = 0;
    while (got < sz) {
        i64 n = gs_sys_read(fd, g_buf + got, sz - got);
        if (n <= 0) { gs_sys_close(fd); return 1; }
        got += (u64)n;
    }
    gs_sys_close(fd);
    u8 digest[32], hex[65];
    gs_sha256(g_buf, got, digest);
    gs_hex_encode(digest, 32, hex);
    hex[64] = '\0';
    gs_arena_append_cstr(&g_out, (const char *)hex);
    gs_arena_append_u8(&g_out, '\n');
    gs_sys_write_all(1, g_out.base, g_out.pos);
    return 0;
}

int gs_main(int argc, char **argv) {
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    const char *root = ".";
    const char *gen_override = (const char *)0;

    for (int i = 1; i < argc; i++) {
        if (str_eq(argv[i], "--check-elf64") && i + 1 < argc) {
            int ok = check_elf64_meta(argv[i + 1], (u32 *)0, (u64 *)0);
            gs_arena_append_cstr(&g_out, ok ? "{\"ok\":true,\"zeroDep\":true}\n" : "{\"ok\":false,\"zeroDep\":false}\n");
            gs_sys_write_all(1, g_out.base, g_out.pos);
            return ok ? 0 : 1;
        } else if (str_eq(argv[i], "--sha256") && i + 1 < argc) {
            return sha256_file_cmd(argv[i + 1]);
        } else if (str_eq(argv[i], "--root") && i + 1 < argc) {
            root = argv[++i];
        } else if (str_eq(argv[i], "--gen-dir") && i + 1 < argc) {
            gen_override = argv[++i];
        } else {
            gs_arena_append_cstr(&g_out, "{\"ok\":false,\"error\":\"bad args\"}\n");
            gs_sys_write_all(2, g_out.base, g_out.pos);
            return 2;
        }
    }

    char gen_dir[MAX_PATH], path[MAX_PATH];
    if (gen_override) {
        u64 gl = gs_cstr_len(gen_override);
        if (gl + 1 > sizeof(gen_dir)) return 1;
        gs_mem_copy((u8 *)gen_dir, (const u8 *)gen_override, gl + 1);
    } else {
        if (join_path(gen_dir, sizeof(gen_dir), root, "selfhost-pure-gs/gen") != 0) return 1;
    }

    int stages = 0, exec_ok = 0, zero_libc = 0, failed = 0;
    u64 s1_s5_bytes = 0;
    for (int i = 0; i < NUM_STAGES; i++) {
        if (join_path(path, sizeof(path), gen_dir, REQUIRED_STAGES[i]) != 0) { failed++; continue; }
        u32 mode = 0;
        u64 sz = 0;
        int zok = check_elf64_meta(path, &mode, &sz);
        if (sz == 0) { failed++; continue; }
        stages++;
        s1_s5_bytes += sz;
        if ((mode & 0111U) != 0) exec_ok++;
        else failed++;
        if (zok) zero_libc++;
        else failed++;
    }

    int atlas_ok = 0;
    u64 atlas_bytes = 0;
    if (join_path(path, sizeof(path), gen_dir, ATLAS_NAME) == 0) {
        u32 amode = 0;
        if (stat_regular_file(path, &amode, &atlas_bytes)) atlas_ok = 1;
        else failed++;
    } else {
        failed++;
    }

    int ok = (failed == 0 && stages == NUM_STAGES && exec_ok == NUM_STAGES && zero_libc == NUM_STAGES && atlas_ok == 1);
    gs_arena_append_cstr(&g_out, "{\"ok\":");
    gs_arena_append_cstr(&g_out, ok ? "true" : "false");
    gs_arena_append_cstr(&g_out, ",\"stages\":");
    gs_arena_append_i64_dec(&g_out, stages);
    gs_arena_append_cstr(&g_out, ",\"execOk\":");
    gs_arena_append_i64_dec(&g_out, exec_ok);
    gs_arena_append_cstr(&g_out, ",\"zeroLibc\":");
    gs_arena_append_i64_dec(&g_out, zero_libc);
    gs_arena_append_cstr(&g_out, ",\"atlasOk\":");
    gs_arena_append_cstr(&g_out, atlas_ok ? "true" : "false");
    gs_arena_append_cstr(&g_out, ",\"s1S5Bytes\":");
    gs_arena_append_i64_dec(&g_out, (i64)s1_s5_bytes);
    gs_arena_append_cstr(&g_out, ",\"atlasBytes\":");
    gs_arena_append_i64_dec(&g_out, (i64)atlas_bytes);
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
