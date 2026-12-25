/*
 * gs_verify_selfhost_src_parity.c — Standalone Zero-Libc Selfhost Source Parity Verifier
 *
 * Verifies bit-exact SHA-256 parity of the 5 core selfhost compiler .gs sources
 * (S1..S5) between src/selfhost/ and selfhost-pure-gs/src/, plus presence of
 * src/selfhost/sha256.gs, using pure gs_sha256 from gs_rt_crypto.s.
 * Zero libc, zero Node.js, zero Python, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Usage:
 *   gs_verify_selfhost_src_parity.elf [--root <repo>]
 *   gs_verify_selfhost_src_parity.elf --check-elf64 <file>
 *   gs_verify_selfhost_src_parity.elf --sha256 <file>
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

#define NUM_SRCS 5
static const char *const CORE_SRCS[NUM_SRCS] = {
    "source-inventory-builder.gs",
    "source-inventory-resolver.gs",
    "record-projector.gs",
    "record-emitter.gs",
    "record-elf-linker.gs"
};

static u8 g_hdr[MAX_HDR_BYTES];
static u8 g_stat[144];
static u8 g_buf_a[MAX_FILE_BYTES];
static u8 g_buf_b[MAX_FILE_BYTES];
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

static i64 sys_readlink(const char *path, char *buf, u64 bufsiz) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(89L), "D"(path), "S"(buf), "d"(bufsiz)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static int is_canonical_symlink(const char *path, const char *name) {
    char linkbuf[MAX_PATH];
    char expect[MAX_PATH];
    i64 n = sys_readlink(path, linkbuf, sizeof(linkbuf) - 1);
    if (n <= 0) return -1; /* not a symlink (or unreadable) */
    linkbuf[n] = '\0';
    if (join_path(expect, sizeof(expect), "../../src/selfhost", name) != 0) return 0;
    return str_eq(linkbuf, expect) ? 1 : 0;
}

static i64 read_file(const char *path, u8 *buf, u64 max_len) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -1;
    if (gs_sys_fstat(fd, g_stat) != 0) { gs_sys_close(fd); return -1; }
    u32 mode = rd_u32(g_stat + STAT_MODE_OFF);
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if ((mode & S_IFMT) != S_IFREG || sz > max_len) { gs_sys_close(fd); return -1; }
    u64 got = 0;
    while (got < sz) {
        i64 n = gs_sys_read(fd, buf + got, sz - got);
        if (n <= 0) { gs_sys_close(fd); return -1; }
        got += (u64)n;
    }
    gs_sys_close(fd);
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
    i64 sz = read_file(path, g_buf_a, MAX_FILE_BYTES);
    if (sz < 0) return 1;
    u8 digest[32], hex[65];
    gs_sha256(g_buf_a, (u64)sz, digest);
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

    char dir_a[MAX_PATH], dir_b[MAX_PATH];
    if (join_path(dir_a, sizeof(dir_a), root, "src/selfhost") != 0 ||
        join_path(dir_b, sizeof(dir_b), root, "selfhost-pure-gs/src") != 0) {
        return 1;
    }

    int matched = 0;
    int failed = 0;
    u64 total_bytes = 0;
    char pa[MAX_PATH], pb[MAX_PATH];
    for (int i = 0; i < NUM_SRCS; i++) {
        if (join_path(pa, sizeof(pa), dir_a, CORE_SRCS[i]) != 0 ||
            join_path(pb, sizeof(pb), dir_b, CORE_SRCS[i]) != 0) {
            failed++;
            continue;
        }
        i64 sa = read_file(pa, g_buf_a, MAX_FILE_BYTES);
        if (sa <= 0) {
            failed++;
            continue;
        }
        int sl = is_canonical_symlink(pb, CORE_SRCS[i]);
        if (sl == 1) {
            matched++;
            total_bytes += (u64)sa;
            continue;
        } else if (sl == 0) {
            failed++;
            continue;
        }
        i64 sb = read_file(pb, g_buf_b, MAX_FILE_BYTES);
        if (sb <= 0 || sa != sb) {
            failed++;
            continue;
        }
        u8 ha[32], hb[32];
        gs_sha256(g_buf_a, (u64)sa, ha);
        gs_sha256(g_buf_b, (u64)sb, hb);
        if (gs_mem_eq(ha, hb, 32)) {
            matched++;
            total_bytes += (u64)sa;
        } else {
            failed++;
        }
    }

    int sha_gs_ok = 0;
    if (join_path(pa, sizeof(pa), dir_a, "sha256.gs") == 0) {
        i64 s = read_file(pa, g_buf_a, MAX_FILE_BYTES);
        if (s > 0) sha_gs_ok = 1;
        else failed++;
    } else {
        failed++;
    }

    int ok = (failed == 0 && matched == NUM_SRCS && sha_gs_ok);
    gs_arena_append_cstr(&g_out, "{\"ok\":");
    gs_arena_append_cstr(&g_out, ok ? "true" : "false");
    gs_arena_append_cstr(&g_out, ",\"matched\":");
    gs_arena_append_i64_dec(&g_out, matched);
    gs_arena_append_cstr(&g_out, ",\"sha256GsOk\":");
    gs_arena_append_cstr(&g_out, sha_gs_ok ? "true" : "false");
    gs_arena_append_cstr(&g_out, ",\"totalBytes\":");
    gs_arena_append_i64_dec(&g_out, (i64)total_bytes);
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
