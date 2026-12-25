/*
 * gs_verify_native_subsys_batch22.c — Standalone Zero-Libc native-subsystems-zero-libc/batch22 Integrity Verifier
 *
 * Verifies <root>/integration/native-subsystems-zero-libc/batch22/:
 *   1. Strict SHA256SUMS manifest parsing (64-hex lowercase, no traversal, non-empty)
 *   2. In-process SHA-256 verification of all entries via pure gs_sha256
 *   3. Exec-bit + zero-libc ELF64 header/phdr check on every .elf entry
 * Zero libc, zero Node.js, zero Python, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Usage:
 *   gs_verify_native_subsys_batch22.elf [--root <repo>] [--dir <dir>]
 *   gs_verify_native_subsys_batch22.elf --check-elf64 <file>
 *   gs_verify_native_subsys_batch22.elf --sha256 <file>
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
#define O_CLOEXEC       (0x80000 | 0x20000) /* O_CLOEXEC | O_NOFOLLOW */
#define O_NOFOLLOW        0x20000
#define S_IFMT          0170000
#define S_IFREG         0100000
#define STAT_MODE_OFF   24
#define STAT_SIZE_OFF   48
#define PT_LOAD         1U
#define PT_DYNAMIC      2U
#define PT_INTERP       3U
#define MAX_HDR_BYTES   4096U
#define MAX_SUMS_BYTES  (256U * 1024U)
#define MAX_FILE_BYTES  (4U * 1024U * 1024U)
#define MAX_PATH        1024

static u8 g_hdr[MAX_HDR_BYTES];
static u8 g_stat[144];
static u8 g_sums[MAX_SUMS_BYTES];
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

static int ends_with(const char *s, const char *suf) {
    u64 ls = gs_cstr_len(s);
    u64 lf = gs_cstr_len(suf);
    if (ls < lf) return 0;
    return (int)gs_mem_eq((const u8 *)(s + ls - lf), (const u8 *)suf, lf);
}

static int is_hex_lower_or_digit(u8 c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
}

static int has_parent_traversal(const char *rel) {
    u64 len = gs_cstr_len(rel);
    if (len == 0 || rel[0] == '/') return 1;
    u64 i = 0;
    while (i < len) {
        if (rel[i] == '.' && i + 1 < len && rel[i + 1] == '.' &&
            (i == 0 || rel[i - 1] == '/') &&
            (i + 2 == len || rel[i + 2] == '/')) {
            return 1;
        }
        i++;
    }
    return 0;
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

static i64 read_file_all_mode(const char *path, u8 *dst, u64 cap, u32 *mode_out) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -1;
    if (gs_sys_fstat(fd, g_stat) != 0) { gs_sys_close(fd); return -1; }
    u32 mode = rd_u32(g_stat + STAT_MODE_OFF);
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (mode_out) *mode_out = mode;
    if ((mode & S_IFMT) != S_IFREG || sz >= cap) { gs_sys_close(fd); return -1; }
    u64 got = 0;
    while (got < sz) {
        i64 n = gs_sys_read(fd, dst + got, sz - got);
        if (n <= 0) { gs_sys_close(fd); return -1; }
        got += (u64)n;
    }
    gs_sys_close(fd);
    return (i64)got;
}

static int check_elf64_buf(const u8 *buf, u64 sz) {
    if (sz < 64) return 0;
    u64 got = sz < MAX_HDR_BYTES ? sz : MAX_HDR_BYTES;
    if (buf[0] != 0x7f || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') return 0;
    if (buf[4] != 2 || buf[5] != 1) return 0;
    if (rd_u16(buf + 18) != 62) return 0;
    u64 phoff = rd_u64(buf + 32);
    u16 phentsize = rd_u16(buf + 54);
    u16 phnum = rd_u16(buf + 56);
    if (phentsize < 56 || phnum == 0) return 0;
    if (phoff + (u64)phentsize * (u64)phnum > got) return 0;
    int has_load = 0, has_interp = 0, has_dyn = 0;
    for (u16 i = 0; i < phnum; i++) {
        u32 ptype = rd_u32(buf + phoff + (u64)i * (u64)phentsize);
        if (ptype == PT_LOAD) has_load = 1;
        else if (ptype == PT_INTERP) has_interp = 1;
        else if (ptype == PT_DYNAMIC) has_dyn = 1;
    }
    return has_load && !has_interp && !has_dyn;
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
    return check_elf64_buf(g_hdr, got);
}

static int sha256_file_cmd(const char *path) {
    i64 n = read_file_all_mode(path, g_buf, sizeof(g_buf), (u32 *)0);
    if (n < 0) return 1;
    u8 digest[32], hex[65];
    gs_sha256(g_buf, (u64)n, digest);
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
    const char *dir_override = (const char *)0;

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
        } else if (str_eq(argv[i], "--dir") && i + 1 < argc) {
            dir_override = argv[++i];
        } else {
            gs_arena_append_cstr(&g_out, "{\"ok\":false,\"error\":\"bad args\"}\n");
            gs_sys_write_all(2, g_out.base, g_out.pos);
            return 2;
        }
    }

    char target_dir[MAX_PATH], sums_path[MAX_PATH], target[MAX_PATH];
    if (dir_override) {
        u64 dl = gs_cstr_len(dir_override);
        if (dl + 1 > sizeof(target_dir)) return 1;
        gs_mem_copy((u8 *)target_dir, (const u8 *)dir_override, dl + 1);
    } else {
        if (join_path(target_dir, sizeof(target_dir), root, "integration/native-subsystems-zero-libc/batch22") != 0) return 1;
    }
    if (join_path(sums_path, sizeof(sums_path), target_dir, "SHA256SUMS") != 0) return 1;

    i64 sums_len = read_file_all_mode(sums_path, g_sums, sizeof(g_sums) - 1, (u32 *)0);
    if (sums_len <= 0) {
        gs_arena_append_cstr(&g_out, "{\"ok\":false,\"entries\":0,\"pass\":0,\"elfChecked\":0,\"execOk\":0,\"zeroLibc\":0,\"failed\":1}\n");
        gs_sys_write_all(1, g_out.base, g_out.pos);
        return 1;
    }
    g_sums[sums_len] = '\0';

    int entries = 0, pass = 0, elf_checked = 0, exec_ok = 0, zero_libc = 0, failed = 0;
    u64 pos = 0;
    while (pos < (u64)sums_len) {
        u64 end = pos;
        while (end < (u64)sums_len && g_sums[end] != '\n') end++;
        u64 l_len = end - pos;
        if (l_len > 0 && g_sums[pos + l_len - 1] == '\r') l_len--;
        const u8 *line = g_sums + pos;
        pos = end < (u64)sums_len ? end + 1 : end;

        if (l_len == 0 || line[0] == '#') continue;
        entries++;
        if (l_len < 66 || line[64] != ' ' || (line[65] != ' ' && line[65] != '*')) {
            failed++;
            continue;
        }
        int bad_hex = 0;
        for (u64 h = 0; h < 64; h++) {
            if (!is_hex_lower_or_digit(line[h])) { bad_hex = 1; break; }
        }
        if (bad_hex) { failed++; continue; }

        char rel[MAX_PATH];
        u64 rlen = l_len - 66;
        if (rlen == 0 || rlen + 1 > sizeof(rel)) { failed++; continue; }
        gs_mem_copy((u8 *)rel, line + 66, rlen);
        rel[rlen] = '\0';
        if (has_parent_traversal(rel)) { failed++; continue; }
        if (join_path(target, sizeof(target), target_dir, rel) != 0) { failed++; continue; }

        u32 mode = 0;
        i64 fsz = read_file_all_mode(target, g_buf, sizeof(g_buf), &mode);
        if (fsz < 0) { failed++; continue; }

        u8 digest[32], hex[65];
        gs_sha256(g_buf, (u64)fsz, digest);
        gs_hex_encode(digest, 32, hex);
        if (gs_mem_eq(hex, line, 64)) pass++;
        else failed++;

        if (ends_with(rel, ".elf")) {
            elf_checked++;
            if ((mode & 0111U) != 0) exec_ok++;
            else failed++;
            if (check_elf64_buf(g_buf, (u64)fsz)) zero_libc++;
            else failed++;
        }
    }

    int ok = (entries > 0 && failed == 0 && pass == entries && exec_ok == elf_checked && zero_libc == elf_checked);
    gs_arena_append_cstr(&g_out, "{\"ok\":");
    gs_arena_append_cstr(&g_out, ok ? "true" : "false");
    gs_arena_append_cstr(&g_out, ",\"entries\":");
    gs_arena_append_i64_dec(&g_out, entries);
    gs_arena_append_cstr(&g_out, ",\"pass\":");
    gs_arena_append_i64_dec(&g_out, pass);
    gs_arena_append_cstr(&g_out, ",\"elfChecked\":");
    gs_arena_append_i64_dec(&g_out, elf_checked);
    gs_arena_append_cstr(&g_out, ",\"execOk\":");
    gs_arena_append_i64_dec(&g_out, exec_ok);
    gs_arena_append_cstr(&g_out, ",\"zeroLibc\":");
    gs_arena_append_i64_dec(&g_out, zero_libc);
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
