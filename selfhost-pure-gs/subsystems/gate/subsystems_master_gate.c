typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

/* External zero-libc runtime functions from selfhost-pure-gs/runtime/gs_rt_*.s */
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

#define DT_DIR 4
#define DT_LNK 10

#define MAX_PATH 1024
#define MAX_SUMS_BYTES (128 * 1024)
#define MAX_FILE_BYTES (4 * 1024 * 1024)
#define DENT_BUF_BYTES 32768

static u8 g_file_buf[MAX_FILE_BYTES];
static u8 g_sums_buf[MAX_SUMS_BYTES];
static u8 g_dent_root[DENT_BUF_BYTES];
static u8 g_dent_sub[DENT_BUF_BYTES];
static u8 g_dent_bin[DENT_BUF_BYTES];

struct linux_stat_x86_64 {
    u8 raw[144];
};

static u32 stat_mode(const struct linux_stat_x86_64 *st) {
    u32 v = 0;
    for (int i = 0; i < 4; i++) v |= ((u32)st->raw[24 + i]) << (i * 8);
    return v;
}

static i64 stat_size(const struct linux_stat_x86_64 *st) {
    u64 v = 0;
    for (int i = 0; i < 8; i++) v |= ((u64)st->raw[48 + i]) << (i * 8);
    return (i64)v;
}

static u16 rd_u16_le(const u8 *p) {
    return (u16)((u16)p[0] | ((u16)p[1] << 8));
}

static u32 rd_u32_le(const u8 *p) {
    return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
}

static u64 rd_u64_le(const u8 *p) {
    u64 v = 0;
    for (int i = 0; i < 8; i++) v |= ((u64)p[i]) << (i * 8);
    return v;
}

static u64 cstr_len(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int cstr_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static int ends_with(const char *s, const char *suf) {
    u64 sl = cstr_len(s), fl = cstr_len(suf);
    if (sl < fl) return 0;
    return cstr_eq(s + (sl - fl), suf);
}

static int contains_sub(const char *s, const char *sub) {
    u64 sl = cstr_len(s), fl = cstr_len(sub);
    if (fl == 0 || sl < fl) return 0;
    for (u64 i = 0; i + fl <= sl; i++) {
        u64 j = 0;
        while (j < fl && s[i + j] == sub[j]) j++;
        if (j == fl) return 1;
    }
    return 0;
}

static int has_slash(const char *s) {
    while (*s) {
        if (*s == '/') return 1;
        s++;
    }
    return 0;
}

static int join_path(char *out, u64 cap, const char *a, const char *b) {
    u64 la = cstr_len(a), lb = cstr_len(b);
    if (la + 1 + lb + 1 > cap) return -1;
    for (u64 i = 0; i < la; i++) out[i] = a[i];
    out[la] = '/';
    for (u64 i = 0; i < lb; i++) out[la + 1 + i] = b[i];
    out[la + 1 + lb] = '\0';
    return 0;
}

static void write_cstr(i64 fd, const char *s) {
    gs_sys_write_all(fd, s, cstr_len(s));
}

static void write_u64(i64 fd, u64 v) {
    char tmp[24];
    int n = 0;
    if (v == 0) {
        tmp[n++] = '0';
    } else {
        while (v > 0) {
            tmp[n++] = (char)('0' + (v % 10));
            v /= 10;
        }
    }
    char out[24];
    for (int i = 0; i < n; i++) out[i] = tmp[n - 1 - i];
    gs_sys_write_all(fd, out, (u64)n);
}

static void fail(i64 code, const char *msg, const char *detail) __attribute__((noreturn));
static void fail(i64 code, const char *msg, const char *detail) {
    write_cstr(2, "FAIL ");
    write_cstr(2, msg);
    if (detail && detail[0]) {
        write_cstr(2, ": ");
        write_cstr(2, detail);
    }
    write_cstr(2, "\n");
    gs_sys_exit_group(code);
}

static i64 read_all_nofollow(const char *path, u8 *buf, u64 max_bytes, u64 *out_len) {
    struct linux_stat_x86_64 st;
    if (gs_sys_lstat(path, &st) < 0) return -7;
    u32 m = stat_mode(&st) & S_IFMT;
    if (m == S_IFLNK) return -4;
    if (m != S_IFREG) return -8;
    i64 sz = stat_size(&st);
    if (sz < 0 || (u64)sz > max_bytes) return -8;
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return -7;
    u64 got = 0;
    while (got < (u64)sz) {
        i64 r = gs_sys_read(fd, buf + got, (u64)sz - got);
        if (r <= 0) {
            gs_sys_close(fd);
            return -7;
        }
        got += (u64)r;
    }
    gs_sys_close(fd);
    *out_len = got;
    return 0;
}

static int verify_zero_libc_elf64(const u8 *buf, u64 len) {
    if (len < 64) return 0;
    if (buf[0] != 0x7f || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') return 0;
    if (buf[4] != 2) return 0;
    if (buf[5] != 1) return 0;
    if (rd_u16_le(buf + 18) != 62) return 0;
    u64 phoff = rd_u64_le(buf + 32);
    u16 phentsize = rd_u16_le(buf + 54);
    u16 phnum = rd_u16_le(buf + 56);
    if (phnum == 0 || phentsize < 56) return 0;
    if (phoff + (u64)phnum * (u64)phentsize > len) return 0;
    for (u16 i = 0; i < phnum; i++) {
        u32 p_type = rd_u32_le(buf + phoff + (u64)i * (u64)phentsize);
        if (p_type == 3 || p_type == 2) return 0;
    }
    return 1;
}

static int is_forbidden_name(const char *name) {
    if (ends_with(name, ".js") || ends_with(name, ".mjs")) return 1;
    if (contains_sub(name, ".mcpbackup.")) return 1;
    return 0;
}

static void scan_dir_hygiene(const char *dirpath, u8 *dent_buf, int allow_bin_recurse) {
    i64 fd = gs_sys_openat(AT_FDCWD, dirpath, O_RDONLY | O_DIRECTORY | O_NOFOLLOW, 0);
    if (fd < 0) fail(3, "ERR_OPEN_DIR", dirpath);
    for (;;) {
        i64 nread = gs_sys_getdents64(fd, dent_buf, DENT_BUF_BYTES);
        if (nread < 0) {
            gs_sys_close(fd);
            fail(3, "ERR_GETDENTS", dirpath);
        }
        if (nread == 0) break;
        i64 pos = 0;
        while (pos < nread) {
            u16 reclen = rd_u16_le(dent_buf + pos + 16);
            u8 dtype = dent_buf[pos + 18];
            const char *name = (const char *)(dent_buf + pos + 19);
            pos += reclen;
            if (cstr_eq(name, ".") || cstr_eq(name, "..")) continue;
            if (dtype == DT_LNK) {
                gs_sys_close(fd);
                fail(4, "ERR_SYMLINK", name);
            }
            char child[MAX_PATH];
            if (join_path(child, MAX_PATH, dirpath, name) != 0) {
                gs_sys_close(fd);
                fail(8, "ERR_PATH_TOO_LONG", name);
            }
            struct linux_stat_x86_64 st;
            if (gs_sys_lstat(child, &st) < 0) {
                gs_sys_close(fd);
                fail(7, "ERR_LSTAT", child);
            }
            if ((stat_mode(&st) & S_IFMT) == S_IFLNK) {
                gs_sys_close(fd);
                fail(4, "ERR_SYMLINK", child);
            }
            if (is_forbidden_name(name)) {
                gs_sys_close(fd);
                fail(5, "ERR_FORBIDDEN_FILE", child);
            }
            if (allow_bin_recurse && (stat_mode(&st) & S_IFMT) == S_IFDIR && cstr_eq(name, "bin")) {
                scan_dir_hygiene(child, g_dent_bin, 0);
            }
        }
    }
    gs_sys_close(fd);
}

static int is_hex_lower(u8 c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
}

static u64 gate_main(i64 argc, char **argv) {
    if (argc != 2) fail(2, "ERR_ARGC", "usage: subsystems_master_gate.elf <subsystems_dir>");
    const char *root = argv[1];
    if (!root || root[0] == '\0') fail(2, "ERR_EMPTY_ARG", "empty path");

    struct linux_stat_x86_64 rst;
    if (gs_sys_lstat(root, &rst) < 0) fail(3, "ERR_ROOT_MISSING", root);
    if ((stat_mode(&rst) & S_IFMT) == S_IFLNK) fail(4, "ERR_SYMLINK", root);
    if ((stat_mode(&rst) & S_IFMT) != S_IFDIR) fail(3, "ERR_ROOT_NOT_DIR", root);

    i64 rfd = gs_sys_openat(AT_FDCWD, root, O_RDONLY | O_DIRECTORY | O_NOFOLLOW, 0);
    if (rfd < 0) fail(3, "ERR_ROOT_OPEN", root);

    u64 dirs_ok = 0;
    u64 sums_ok = 0;
    u64 elfs_ok = 0;

    for (;;) {
        i64 nread = gs_sys_getdents64(rfd, g_dent_root, DENT_BUF_BYTES);
        if (nread < 0) fail(3, "ERR_ROOT_GETDENTS", root);
        if (nread == 0) break;
        i64 pos = 0;
        while (pos < nread) {
            u16 reclen = rd_u16_le(g_dent_root + pos + 16);
            u8 dtype = g_dent_root[pos + 18];
            const char *name = (const char *)(g_dent_root + pos + 19);
            pos += reclen;
            if (cstr_eq(name, ".") || cstr_eq(name, "..")) continue;
            if (dtype == DT_LNK) fail(4, "ERR_SYMLINK", name);

            char subdir[MAX_PATH];
            if (join_path(subdir, MAX_PATH, root, name) != 0) fail(8, "ERR_PATH_TOO_LONG", name);
            struct linux_stat_x86_64 st;
            if (gs_sys_lstat(subdir, &st) < 0) fail(7, "ERR_LSTAT", subdir);
            u32 fmt = stat_mode(&st) & S_IFMT;
            if (fmt == S_IFLNK) fail(4, "ERR_SYMLINK", subdir);
            if (is_forbidden_name(name)) fail(5, "ERR_FORBIDDEN_FILE", subdir);
            if (fmt != S_IFDIR) continue;
            if (cstr_eq(name, "gate")) continue;

            scan_dir_hygiene(subdir, g_dent_sub, 1);

            char sums_path[MAX_PATH];
            if (join_path(sums_path, MAX_PATH, subdir, "SHA256SUMS") != 0) fail(8, "ERR_PATH_TOO_LONG", subdir);
            u64 sums_len = 0;
            i64 sret = read_all_nofollow(sums_path, g_sums_buf, MAX_SUMS_BYTES - 1, &sums_len);
            if (sret != 0) fail(-sret == 4 ? 4 : 6, "ERR_SHA256SUMS", sums_path);
            g_sums_buf[sums_len] = '\0';

            u64 entries_in_dir = 0;
            u64 off = 0;
            while (off < sums_len) {
                while (off < sums_len && (g_sums_buf[off] == '\n' || g_sums_buf[off] == '\r')) off++;
                if (off >= sums_len) break;
                u64 lstart = off;
                while (off < sums_len && g_sums_buf[off] != '\n' && g_sums_buf[off] != '\r') off++;
                u64 lend = off;
                if (lend - lstart < 66) fail(9, "ERR_BAD_SUM_LINE", sums_path);
                for (u64 k = 0; k < 64; k++) {
                    if (!is_hex_lower(g_sums_buf[lstart + k])) fail(9, "ERR_BAD_HEX", sums_path);
                }
                if (g_sums_buf[lstart + 64] != ' ') fail(9, "ERR_BAD_SUM_SEP", sums_path);
                u64 pstart = lstart + 65;
                if (pstart < lend && (g_sums_buf[pstart] == ' ' || g_sums_buf[pstart] == '*')) pstart++;
                if (pstart >= lend) fail(9, "ERR_EMPTY_SUM_PATH", sums_path);
                g_sums_buf[lend] = '\0';
                if (off < sums_len) off++;
                const char *rel = (const char *)(g_sums_buf + pstart);
                if (rel[0] == '/' || contains_sub(rel, "..")) fail(9, "ERR_UNSAFE_RELPATH", rel);

                char target[MAX_PATH];
                if (join_path(target, MAX_PATH, subdir, rel) != 0) fail(8, "ERR_PATH_TOO_LONG", rel);
                u64 flen = 0;
                i64 fret = read_all_nofollow(target, g_file_buf, MAX_FILE_BYTES, &flen);
                if (fret == -7 && !has_slash(rel)) {
                    char bin_dir[MAX_PATH];
                    if (join_path(bin_dir, MAX_PATH, subdir, "bin") == 0 &&
                        join_path(target, MAX_PATH, bin_dir, rel) == 0) {
                        fret = read_all_nofollow(target, g_file_buf, MAX_FILE_BYTES, &flen);
                    }
                }
                if (fret != 0) fail(-fret, "ERR_TARGET_FILE", target);

                u8 digest[32];
                u8 hex[64];
                gs_sha256(g_file_buf, flen, digest);
                gs_hex_encode(digest, 32, hex);
                for (u64 k = 0; k < 64; k++) {
                    if (hex[k] != g_sums_buf[lstart + k]) fail(9, "ERR_SHA256_MISMATCH", target);
                }
                sums_ok++;
                entries_in_dir++;
                if (ends_with(rel, ".elf")) {
                    if (!verify_zero_libc_elf64(g_file_buf, flen)) fail(10, "ERR_NOT_ZERO_LIBC", target);
                    elfs_ok++;
                }
            }
            if (entries_in_dir == 0) fail(6, "ERR_EMPTY_SHA256SUMS", sums_path);
            dirs_ok++;
        }
    }
    gs_sys_close(rfd);
    if (dirs_ok == 0 || elfs_ok == 0) fail(6, "ERR_NO_SUBSYSTEMS", root);

    write_cstr(1, "SUBSYSTEMS_MASTER_GATE=PASS dirs=");
    write_u64(1, dirs_ok);
    write_cstr(1, " sums_ok=");
    write_u64(1, sums_ok);
    write_cstr(1, " elfs_ok=");
    write_u64(1, elfs_ok);
    write_cstr(1, " js=0 bak=0 zero_libc=PASS\n");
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

u64 c_entry(i64 argc, char **argv) {
    return gate_main(argc, argv);
}
