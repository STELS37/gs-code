typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_openat(i64 dirfd, const char *path, u64 flags, u64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 len);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_lstat(const char *path, void *statbuf);
extern i64 gs_sys_getdents64(i64 fd, void *dirp, u64 count);
extern void gs_sys_exit_group(i64 code) __attribute__((noreturn));
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD (-100)
#define O_RDONLY 0
#define O_DIRECTORY 0x10000
#define O_NOFOLLOW 0x20000
#define S_IFMT  0170000U
#define S_IFDIR 0040000U
#define S_IFREG 0100000U
#define S_IFLNK 0120000U
#define DT_LNK 10
#define MAX_PATH 1024
#define MAX_FILE (1024 * 1024)
#define MAX_SUMS (64 * 1024)
#define DENT_BYTES 16384

static u8 g_buf[MAX_FILE];
static u8 g_sums[MAX_SUMS];
static u8 g_dent[DENT_BYTES];

struct linux_stat_x86_64 { u8 raw[144]; };
static u32 stat_mode(const struct linux_stat_x86_64 *st) {
    u32 v = 0; for (int i = 0; i < 4; i++) v |= ((u32)st->raw[24 + i]) << (i * 8); return v;
}
static i64 stat_size(const struct linux_stat_x86_64 *st) {
    u64 v = 0; for (int i = 0; i < 8; i++) v |= ((u64)st->raw[48 + i]) << (i * 8); return (i64)v;
}
static u16 rd_u16_le(const u8 *p) { return (u16)((u16)p[0] | ((u16)p[1] << 8)); }
static u32 rd_u32_le(const u8 *p) { return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24); }
static u64 rd_u64_le(const u8 *p) { u64 v = 0; for (int i = 0; i < 8; i++) v |= ((u64)p[i]) << (i * 8); return v; }
static u64 cstr_len(const char *s) { u64 n = 0; while (s[n]) n++; return n; }
static int cstr_eq(const char *a, const char *b) { while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b; }
static int ends_with(const char *s, const char *suf) {
    u64 sl = cstr_len(s), fl = cstr_len(suf); return sl >= fl && cstr_eq(s + sl - fl, suf);
}
static int contains_sub(const char *s, const char *sub) {
    u64 sl = cstr_len(s), fl = cstr_len(sub); if (!fl || sl < fl) return 0;
    for (u64 i = 0; i + fl <= sl; i++) { u64 j = 0; while (j < fl && s[i + j] == sub[j]) j++; if (j == fl) return 1; }
    return 0;
}
static int join_path(char *out, u64 cap, const char *a, const char *b) {
    u64 la = cstr_len(a), lb = cstr_len(b); if (la + 1 + lb + 1 > cap) return -1;
    for (u64 i = 0; i < la; i++) out[i] = a[i];
    out[la] = '/';
    for (u64 i = 0; i < lb; i++) out[la + 1 + i] = b[i];
    out[la + 1 + lb] = '\0';
    return 0;
}
static void write_s(i64 fd, const char *s) { gs_sys_write_all(fd, s, cstr_len(s)); }
static void write_u64(i64 fd, u64 v) {
    char tmp[24], out[24]; int n = 0;
    if (v == 0) tmp[n++] = '0';
    else while (v > 0) { tmp[n++] = (char)('0' + (v % 10)); v /= 10; }
    for (int i = 0; i < n; i++) out[i] = tmp[n - 1 - i];
    gs_sys_write_all(fd, out, (u64)n);
}
static int is_hex_lower(u8 c) { return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'); }

static i64 read_all(const char *path, u8 *buf, u64 cap, u64 *out_len) {
    struct linux_stat_x86_64 st;
    if (gs_sys_lstat(path, &st) < 0) return -7;
    u32 m = stat_mode(&st) & S_IFMT;
    if (m == S_IFLNK) return -4;
    if (m != S_IFREG) return -8;
    i64 sz = stat_size(&st);
    if (sz < 0 || (u64)sz > cap) return -8;
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return -7;
    u64 got = 0;
    while (got < (u64)sz) {
        i64 r = gs_sys_read(fd, buf + got, (u64)sz - got);
        if (r <= 0) { gs_sys_close(fd); return -7; }
        got += (u64)r;
    }
    gs_sys_close(fd);
    *out_len = got;
    return 0;
}

static int verify_zero_libc_elf64(const u8 *buf, u64 len) {
    if (len < 64 || buf[0] != 0x7f || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') return 0;
    if (buf[4] != 2 || buf[5] != 1 || rd_u16_le(buf + 18) != 62) return 0;
    u64 phoff = rd_u64_le(buf + 32);
    u16 phentsize = rd_u16_le(buf + 54), phnum = rd_u16_le(buf + 56);
    if (!phnum || phentsize < 56 || phoff + (u64)phnum * (u64)phentsize > len) return 0;
    for (u16 i = 0; i < phnum; i++) {
        u32 pt = rd_u32_le(buf + phoff + (u64)i * (u64)phentsize);
        if (pt == 2 || pt == 3) return 0;
    }
    return 1;
}

static u64 app_main(i64 argc, char **argv) {
    if (argc != 2 || !argv[1] || !argv[1][0]) {
        write_s(2, "FAIL ERR_ARGC: usage: native_app_manifest_gate.elf <dir>\n");
        return 2;
    }
    const char *dir = argv[1];
    i64 dfd = gs_sys_openat(AT_FDCWD, dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW, 0);
    if (dfd < 0) { write_s(2, "FAIL ERR_OPEN_DIR\n"); return 3; }
    for (;;) {
        i64 n = gs_sys_getdents64(dfd, g_dent, DENT_BYTES);
        if (n < 0) { gs_sys_close(dfd); return 3; }
        if (n == 0) break;
        i64 pos = 0;
        while (pos < n) {
            u16 reclen = rd_u16_le(g_dent + pos + 16);
            u8 dt = g_dent[pos + 18];
            const char *name = (const char *)(g_dent + pos + 19);
            pos += reclen;
            if (cstr_eq(name, ".") || cstr_eq(name, "..")) continue;
            if (dt == DT_LNK) { gs_sys_close(dfd); write_s(2, "FAIL ERR_SYMLINK\n"); return 4; }
            if (ends_with(name, ".js") || ends_with(name, ".mjs") || contains_sub(name, ".mcpbackup.")) {
                gs_sys_close(dfd); write_s(2, "FAIL ERR_FORBIDDEN_FILE\n"); return 5;
            }
        }
    }
    gs_sys_close(dfd);

    char sp[MAX_PATH];
    if (join_path(sp, MAX_PATH, dir, "SHA256SUMS") != 0) return 8;
    u64 slen = 0;
    i64 sr = read_all(sp, g_sums, MAX_SUMS - 1, &slen);
    if (sr != 0) { write_s(2, "FAIL ERR_SHA256SUMS\n"); return (u64)(-sr); }
    g_sums[slen] = '\0';
    u64 ok = 0, elfs = 0, off = 0;
    while (off < slen) {
        while (off < slen && (g_sums[off] == '\n' || g_sums[off] == '\r')) off++;
        if (off >= slen) break;
        u64 ls = off;
        while (off < slen && g_sums[off] != '\n' && g_sums[off] != '\r') off++;
        u64 le = off;
        if (le - ls < 66) return 9;
        for (u64 k = 0; k < 64; k++) if (!is_hex_lower(g_sums[ls + k])) return 9;
        if (g_sums[ls + 64] != ' ') return 9;
        u64 ps = ls + 65;
        if (ps < le && (g_sums[ps] == ' ' || g_sums[ps] == '*')) ps++;
        g_sums[le] = '\0';
        if (off < slen) off++;
        const char *rel = (const char *)(g_sums + ps);
        if (rel[0] == '/' || contains_sub(rel, "..")) return 9;
        char tp[MAX_PATH];
        if (join_path(tp, MAX_PATH, dir, rel) != 0) return 8;
        u64 flen = 0;
        i64 fr = read_all(tp, g_buf, MAX_FILE, &flen);
        if (fr != 0) return (u64)(-fr);
        u8 d[32], hx[64];
        gs_sha256(g_buf, flen, d);
        gs_hex_encode(d, 32, hx);
        for (u64 k = 0; k < 64; k++) if (hx[k] != g_sums[ls + k]) return 9;
        ok++;
        if (ends_with(rel, ".elf")) {
            if (!verify_zero_libc_elf64(g_buf, flen)) return 10;
            elfs++;
        }
    }
    if (!ok) return 6;
    write_s(1, "NATIVE_APP_MANIFEST_GATE=PASS sums_ok=");
    write_u64(1, ok);
    write_s(1, " elfs_ok=");
    write_u64(1, elfs);
    write_s(1, " js=0 bak=0 zero_libc=PASS\n");
    return 0;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call c_entry\n"
    "  mov %rax, %rdi\n"
    "  call gs_sys_exit_group\n"
);

u64 c_entry(i64 argc, char **argv) { return app_main(argc, argv); }
