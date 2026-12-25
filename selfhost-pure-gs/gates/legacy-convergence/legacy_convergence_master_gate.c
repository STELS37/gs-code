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

#define PT_INTERP 3
#define PT_DYNAMIC 2

#define MAX_PATH 1024
#define MAX_DEPTH 8
#define MAX_SUMS_BYTES (128 * 1024)
#define MAX_FILE_BYTES (4 * 1024 * 1024)
#define DENT_BUF_BYTES 32768

static u8 g_file_buf[MAX_FILE_BYTES];
static u8 g_sums_buf[MAX_SUMS_BYTES];
static u8 g_dent_buf[MAX_DEPTH][DENT_BUF_BYTES];

static u64 g_sums_files = 0;
static u64 g_sums_ok = 0;
static u64 g_elfs_ok = 0;

struct linux_stat_x86_64 {
    u8 raw[144];
};

static u32 stat_mode(const struct linux_stat_x86_64 *st) {
    u32 v = 0;
    for (int i = 0; i < 4; i++) {
        v |= ((u32)st->raw[24 + i]) << (i * 8);
    }
    return v;
}

static i64 stat_size(const struct linux_stat_x86_64 *st) {
    u64 v = 0;
    for (int i = 0; i < 8; i++) {
        v |= ((u64)st->raw[48 + i]) << (i * 8);
    }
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
    for (int i = 0; i < 8; i++) {
        v |= ((u64)p[i]) << (i * 8);
    }
    return v;
}

static u64 cstr_len(const char *s) {
    u64 n = 0;
    while (s[n]) {
        n++;
    }
    return n;
}

static int cstr_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) {
            return 0;
        }
        a++;
        b++;
    }
    return *a == *b;
}

static int ends_with(const char *s, const char *suf) {
    u64 sl = cstr_len(s);
    u64 fl = cstr_len(suf);
    if (sl < fl) {
        return 0;
    }
    return cstr_eq(s + (sl - fl), suf);
}

static int contains_sub(const char *s, const char *sub) {
    u64 sl = cstr_len(s);
    u64 fl = cstr_len(sub);
    if (fl == 0 || sl < fl) {
        return 0;
    }
    for (u64 i = 0; i + fl <= sl; i++) {
        u64 j = 0;
        while (j < fl && s[i + j] == sub[j]) {
            j++;
        }
        if (j == fl) {
            return 1;
        }
    }
    return 0;
}

static int is_hex(u8 c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
}

static int join_path(char *out, u64 cap, const char *a, const char *b) {
    u64 la = cstr_len(a);
    u64 lb = cstr_len(b);
    if (la == 0) {
        if (lb + 1 > cap) {
            return -1;
        }
        for (u64 i = 0; i < lb; i++) {
            out[i] = b[i];
        }
        out[lb] = '\0';
        return 0;
    }
    u64 need_slash = (a[la - 1] == '/') ? 0 : 1;
    if (la + need_slash + lb + 1 > cap) {
        return -1;
    }
    for (u64 i = 0; i < la; i++) {
        out[i] = a[i];
    }
    if (need_slash) {
        out[la] = '/';
    }
    for (u64 i = 0; i < lb; i++) {
        out[la + need_slash + i] = b[i];
    }
    out[la + need_slash + lb] = '\0';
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
    for (int i = 0; i < n; i++) {
        out[i] = tmp[n - 1 - i];
    }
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
    if (gs_sys_lstat(path, &st) < 0) {
        return -7;
    }
    u32 m = stat_mode(&st) & S_IFMT;
    if (m == S_IFLNK) {
        return -4;
    }
    if (m != S_IFREG) {
        return -8;
    }
    i64 sz = stat_size(&st);
    if (sz < 0 || (u64)sz > max_bytes) {
        return -8;
    }
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) {
        return -7;
    }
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
    if (len < 64) {
        return 0;
    }
    if (buf[0] != 0x7f || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') {
        return 0;
    }
    if (buf[4] != 2 || buf[5] != 1) {
        return 0;
    }
    if (rd_u16_le(buf + 18) != 62) {
        return 0;
    }
    u64 phoff = rd_u64_le(buf + 32);
    u16 phentsize = rd_u16_le(buf + 54);
    u16 phnum = rd_u16_le(buf + 56);
    if (phentsize < 56 || phnum == 0) {
        return 0;
    }
    for (u16 i = 0; i < phnum; i++) {
        u64 off = phoff + (u64)i * (u64)phentsize;
        if (off + 4 > len) {
            return 0;
        }
        u32 ptype = rd_u32_le(buf + off);
        if (ptype == PT_INTERP || ptype == PT_DYNAMIC) {
            return 0;
        }
    }
    return 1;
}

static void verify_sums_file(const char *dir, const char *sums_path) {
    u64 sums_len = 0;
    i64 sret = read_all_nofollow(sums_path, g_sums_buf, MAX_SUMS_BYTES - 1, &sums_len);
    if (sret != 0) {
        fail(-sret, "ERR_READ_SHA256SUMS", sums_path);
    }
    g_sums_buf[sums_len] = '\0';

    u64 off = 0;
    u64 entries_in_file = 0;
    while (off < sums_len) {
        u64 lstart = off;
        while (off < sums_len && g_sums_buf[off] != '\n') {
            off++;
        }
        u64 lend = off;
        if (lend > lstart && g_sums_buf[lend - 1] == '\r') {
            lend--;
        }
        g_sums_buf[lend] = '\0';
        if (off < sums_len) {
            off++;
        }

        if (lend == lstart) {
            continue;
        }
        if (lend - lstart < 66) {
            fail(9, "ERR_BAD_SUMS_LINE", sums_path);
        }
        for (u64 k = 0; k < 64; k++) {
            if (!is_hex(g_sums_buf[lstart + k])) {
                fail(9, "ERR_BAD_SUMS_HEX", sums_path);
            }
        }
        u64 p = lstart + 64;
        if (g_sums_buf[p] != ' ' && g_sums_buf[p] != '\t') {
            fail(9, "ERR_BAD_SUMS_SEP", sums_path);
        }
        while (p < lend && (g_sums_buf[p] == ' ' || g_sums_buf[p] == '\t')) {
            p++;
        }
        if (p < lend && g_sums_buf[p] == '*') {
            p++;
        }
        const char *rel = (const char *)(g_sums_buf + p);
        if (!rel[0]) {
            fail(9, "ERR_EMPTY_RELPATH", sums_path);
        }
        if (rel[0] == '/' || contains_sub(rel, "..")) {
            fail(9, "ERR_UNSAFE_RELPATH", rel);
        }

        char target[MAX_PATH];
        if (join_path(target, MAX_PATH, dir, rel) != 0) {
            fail(8, "ERR_PATH_TOO_LONG", rel);
        }
        u64 flen = 0;
        i64 fret = read_all_nofollow(target, g_file_buf, MAX_FILE_BYTES, &flen);
        if (fret != 0) {
            fail(-fret, "ERR_TARGET_FILE", target);
        }

        u8 digest[32];
        u8 hex[64];
        gs_sha256(g_file_buf, flen, digest);
        gs_hex_encode(digest, 32, hex);
        for (u64 k = 0; k < 64; k++) {
            if (hex[k] != g_sums_buf[lstart + k]) {
                fail(9, "ERR_SHA256_MISMATCH", target);
            }
        }
        g_sums_ok++;
        entries_in_file++;
        if (ends_with(rel, ".elf")) {
            if (!verify_zero_libc_elf64(g_file_buf, flen)) {
                fail(10, "ERR_NOT_ZERO_LIBC", target);
            }
            g_elfs_ok++;
        }
    }
    if (entries_in_file == 0) {
        fail(6, "ERR_EMPTY_SHA256SUMS", sums_path);
    }
    g_sums_files++;
}

static void walk_dir(const char *dir, int depth) {
    if (depth >= MAX_DEPTH) {
        fail(8, "ERR_MAX_DEPTH", dir);
    }
    struct linux_stat_x86_64 st;
    if (gs_sys_lstat(dir, &st) < 0) {
        fail(3, "ERR_STAT_DIR", dir);
    }
    u32 m = stat_mode(&st) & S_IFMT;
    if (m == S_IFLNK) {
        fail(4, "ERR_SYMLINK_DIR", dir);
    }
    if (m != S_IFDIR) {
        fail(3, "ERR_NOT_DIR", dir);
    }
    i64 fd = gs_sys_openat(AT_FDCWD, dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW, 0);
    if (fd < 0) {
        fail(3, "ERR_OPEN_DIR", dir);
    }

    u8 *buf = g_dent_buf[depth];
    for (;;) {
        i64 nread = gs_sys_getdents64(fd, buf, DENT_BUF_BYTES);
        if (nread < 0) {
            gs_sys_close(fd);
            fail(3, "ERR_GETDENTS", dir);
        }
        if (nread == 0) {
            break;
        }
        i64 pos = 0;
        while (pos < nread) {
            u16 reclen = rd_u16_le(buf + pos + 16);
            u8 dtype = buf[pos + 18];
            const char *name = (const char *)(buf + pos + 19);
            pos += (i64)reclen;

            if (cstr_eq(name, ".") || cstr_eq(name, "..")) {
                continue;
            }
            char child[MAX_PATH];
            if (join_path(child, MAX_PATH, dir, name) != 0) {
                gs_sys_close(fd);
                fail(8, "ERR_PATH_TOO_LONG", name);
            }
            if (dtype == DT_LNK) {
                gs_sys_close(fd);
                fail(4, "ERR_SYMLINK", child);
            }
            if (contains_sub(name, ".mcpbackup.")) {
                gs_sys_close(fd);
                fail(5, "ERR_FORBIDDEN_BACKUP", child);
            }
            if (ends_with(name, ".js") || ends_with(name, ".mjs")) {
                gs_sys_close(fd);
                fail(5, "ERR_FORBIDDEN_JS", child);
            }

            struct linux_stat_x86_64 cst;
            if (gs_sys_lstat(child, &cst) < 0) {
                gs_sys_close(fd);
                fail(7, "ERR_STAT_ENTRY", child);
            }
            u32 cm = stat_mode(&cst) & S_IFMT;
            if (cm == S_IFLNK) {
                gs_sys_close(fd);
                fail(4, "ERR_SYMLINK", child);
            }
            if (cm == S_IFDIR || dtype == DT_DIR) {
                walk_dir(child, depth + 1);
            } else if (cm == S_IFREG) {
                if (cstr_eq(name, "SHA256SUMS")) {
                    verify_sums_file(dir, child);
                }
            }
        }
    }
    gs_sys_close(fd);
}

static u64 gate_main(i64 argc, char **argv) {
    if (argc != 2 || !argv[1] || !argv[1][0]) {
        fail(2, "ERR_BAD_ARGS", "usage: legacy_convergence_master_gate.elf <root_dir>");
    }
    const char *root = argv[1];
    struct linux_stat_x86_64 rst;
    if (gs_sys_lstat(root, &rst) < 0) {
        fail(3, "ERR_ROOT_MISSING", root);
    }
    u32 rm = stat_mode(&rst) & S_IFMT;
    if (rm == S_IFLNK) {
        fail(4, "ERR_SYMLINK_ROOT", root);
    }
    if (rm != S_IFDIR) {
        fail(3, "ERR_ROOT_NOT_DIR", root);
    }

    walk_dir(root, 0);
    if (g_sums_files == 0 || g_elfs_ok == 0) {
        fail(6, "ERR_NO_CONVERGENCE_SUMS", root);
    }

    write_cstr(1, "LEGACY_CONVERGENCE_MASTER_GATE=PASS sums_files=");
    write_u64(1, g_sums_files);
    write_cstr(1, " sums_ok=");
    write_u64(1, g_sums_ok);
    write_cstr(1, " elfs_ok=");
    write_u64(1, g_elfs_ok);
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
