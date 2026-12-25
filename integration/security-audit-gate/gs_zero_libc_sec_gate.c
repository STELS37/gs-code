/*
 * gs_zero_libc_sec_gate.c — Permanent Zero-Libc Static Security Gate
 *
 * Recursively scans zero-libc C/H/ASM sources across:
 *   selfhost-pure-gs, integration, tools (or --dir <single_dir>)
 *
 * Enforced rules (fail-closed, exit 1 on any violation):
 *   1. SOCKET_NO_CLOEXEC : gs_sys_socket( / socket( / SYS_socket call without
 *                          SOCK_CLOEXEC (or 0x80000 / 0x80001).
 *   2. WX_VIOLATION      : simultaneous PROT_WRITE and PROT_EXEC on a line.
 *   3. OPENAT_NO_NOFOLLOW: openat( / gs_sys_openat( / SYS_openat / SYS_open
 *                          mutation (O_CREAT/O_WRONLY/O_RDWR/O_TRUNC) lacking
 *                          O_NOFOLLOW (or 0400000 / 0x20000).
 *
 * Freestanding static ELF64 linked with gs_rt_fs.s (INTERP=0 DYN_SEC=0 NEEDED=0).
 * Usage:
 *   gs_zero_libc_sec_gate.elf [root_dir]
 *   gs_zero_libc_sec_gate.elf --dir <single_dir>
 */

typedef unsigned char  u8;
typedef unsigned short u16;
typedef unsigned int   u32;
typedef unsigned long  u64;
typedef long           i64;

extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);
extern i64 gs_sys_getdents64(i64 fd, void *dirp, u64 count);

static __attribute__((noreturn)) void gs_exit(i64 status) {
    __asm__ volatile("syscall" : : "a"(231), "D"(status) : "rcx", "r11", "memory");
    __builtin_unreachable();
}

#define AT_FDCWD        (-100)
#define O_RDONLY        0
#define O_DIRECTORY     0x10000
#define O_NOFOLLOW      0x20000
#define O_CLOEXEC       0x80000
#define S_IFMT          0170000u
#define S_IFREG         0100000u
#define STAT_MODE_OFF   24
#define MAX_PATH        512
#define MAX_FILE_BYTES  (2U * 1024U * 1024U)
#define MAX_DEPTH       16

static u8  g_file_buf[MAX_FILE_BYTES];
static u64 g_files_scanned = 0;
static u64 g_sock_fail     = 0;
static u64 g_wx_fail       = 0;
static u64 g_openat_fail   = 0;

static u64 slen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int streq(const char *a, const char *b) {
    while (*a && *b && *a == *b) { a++; b++; }
    return *a == *b;
}

static void w_str(i64 fd, const char *s) {
    gs_sys_write_all(fd, s, slen(s));
}

static void w_u64(i64 fd, u64 v) {
    char b[32];
    int n = 0;
    if (v == 0) { b[n++] = '0'; }
    else {
        while (v > 0) { b[n++] = (char)('0' + (v % 10)); v /= 10; }
    }
    char r[32];
    for (int i = 0; i < n; i++) r[i] = b[n - 1 - i];
    gs_sys_write_all(fd, r, (u64)n);
}

static int ends_with(const char *s, const char *suf) {
    u64 a = slen(s), b = slen(suf);
    if (a < b) return 0;
    for (u64 i = 0; i < b; i++) if (s[a - b + i] != suf[i]) return 0;
    return 1;
}

static int is_src_file(const char *name) {
    return ends_with(name, ".c") || ends_with(name, ".h") ||
           ends_with(name, ".s") || ends_with(name, ".S");
}

static int is_ident_char(char c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
           (c >= '0' && c <= '9') || c == '_';
}

/* Search needle inside [line, line + len) */
static int has_sub(const char *line, u64 len, const char *needle) {
    u64 nl = slen(needle);
    if (nl == 0 || len < nl) return 0;
    for (u64 i = 0; i + nl <= len; i++) {
        u64 j = 0;
        while (j < nl && line[i + j] == needle[j]) j++;
        if (j == nl) return 1;
    }
    return 0;
}

/* Search word-bounded needle (not preceded by ident char) */
static int has_call_or_sym(const char *line, u64 len, const char *needle) {
    u64 nl = slen(needle);
    if (nl == 0 || len < nl) return 0;
    for (u64 i = 0; i + nl <= len; i++) {
        if (i > 0 && is_ident_char(line[i - 1])) continue;
        u64 j = 0;
        while (j < nl && line[i + j] == needle[j]) j++;
        if (j == nl) return 1;
    }
    return 0;
}

static int starts_with(const char *line, u64 len, const char *pref) {
    u64 pl = slen(pref);
    if (len < pl) return 0;
    for (u64 i = 0; i < pl; i++) if (line[i] != pref[i]) return 0;
    return 1;
}

static int join_path(char *out, u64 cap, const char *dir, const char *name) {
    u64 a = slen(dir), b = slen(name);
    if (a + 1 + b + 1 > cap) return -1;
    u64 o = 0;
    for (u64 i = 0; i < a; i++) out[o++] = dir[i];
    if (o > 0 && out[o - 1] != '/') out[o++] = '/';
    for (u64 i = 0; i < b; i++) out[o++] = name[i];
    out[o] = 0;
    return 0;
}

static void report_violation(const char *rule, const char *path, u64 lineno) {
    w_str(2, "VIOLATION ");
    w_str(2, rule);
    w_str(2, " ");
    w_str(2, path);
    w_str(2, ":");
    w_u64(2, lineno);
    w_str(2, "\n");
}

static void scan_line(const char *path, u64 lineno, const char *raw, u64 rlen) {
    u64 s = 0;
    while (s < rlen && (raw[s] == ' ' || raw[s] == '\t' || raw[s] == '\r')) s++;
    if (s >= rlen) return;
    const char *line = raw + s;
    u64 len = rlen - s;

    /* Skip comments, preprocessor lines, extern/asm symbol declarations */
    if (starts_with(line, len, "//") || starts_with(line, len, "/*") ||
        starts_with(line, len, "*") || starts_with(line, len, "#") ||
        starts_with(line, len, "extern ") || starts_with(line, len, ".global ") ||
        starts_with(line, len, ".extern ")) {
        return;
    }

    /* Rule 1: W^X violation (PROT_WRITE + PROT_EXEC on same line) */
    if (has_sub(line, len, "PROT_WRITE") && has_sub(line, len, "PROT_EXEC")) {
        g_wx_fail++;
        report_violation("WX_VIOLATION", path, lineno);
    }

    /* Rule 2: socket() / gs_sys_socket() / SYS_socket without SOCK_CLOEXEC */
    if (has_call_or_sym(line, len, "gs_sys_socket(") ||
        has_call_or_sym(line, len, "socket(") ||
        has_call_or_sym(line, len, "SYS_socket")) {
        if (!has_sub(line, len, "SOCK_CLOEXEC") &&
            !has_sub(line, len, "0x80001") &&
            !has_sub(line, len, "0x80000") &&
            !has_sub(line, len, "mov eax, 41") &&
            !has_sub(line, len, "gs_sys_socket:")) {
            g_sock_fail++;
            report_violation("SOCKET_NO_CLOEXEC", path, lineno);
        }
    }

    /* Rule 3: openat / open mutation missing O_NOFOLLOW */
    int is_open_call =
        has_call_or_sym(line, len, "gs_sys_openat(") ||
        has_call_or_sym(line, len, "openat(") ||
        has_call_or_sym(line, len, "SYS_openat") ||
        has_call_or_sym(line, len, "SYS_open,") ||
        has_call_or_sym(line, len, "SYS_open ");
    if (is_open_call) {
        int is_mut = has_sub(line, len, "O_CREAT") ||
                     has_sub(line, len, "O_WRONLY") ||
                     has_sub(line, len, "O_RDWR") ||
                     has_sub(line, len, "O_TRUNC");
        if (is_mut) {
            /* Documented exception: non-creating /dev/null redirect */
            if (has_sub(line, len, "\"/dev/null\"") && !has_sub(line, len, "O_CREAT")) {
                return;
            }
            int ok_nf = has_sub(line, len, "O_NOFOLLOW") ||
                        has_sub(line, len, "0400000") ||
                        has_sub(line, len, "0x20000") ||
                        has_sub(line, len, "O_EXCL");
            if (!ok_nf) {
                g_openat_fail++;
                report_violation("OPENAT_NO_NOFOLLOW", path, lineno);
            }
        }
    }
}

static void scan_file(const char *path) {
    if (ends_with(path, "gs_zero_libc_sec_gate.c")) return;
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return;

    u8 st[144];
    if (gs_sys_fstat(fd, st) != 0) { gs_sys_close(fd); return; }
    u32 mode = *(const u32 *)(const void *)(st + STAT_MODE_OFF);
    if ((mode & S_IFMT) != S_IFREG) { gs_sys_close(fd); return; }

    u64 total = 0;
    while (total < MAX_FILE_BYTES) {
        i64 r = gs_sys_read(fd, g_file_buf + total, MAX_FILE_BYTES - total);
        if (r <= 0) break;
        total += (u64)r;
    }
    gs_sys_close(fd);
    g_files_scanned++;

    u64 line_start = 0;
    u64 lineno = 1;
    for (u64 i = 0; i < total; i++) {
        if (g_file_buf[i] == '\n') {
            scan_line(path, lineno, (const char *)(g_file_buf + line_start), i - line_start);
            line_start = i + 1;
            lineno++;
        }
    }
    if (line_start < total) {
        scan_line(path, lineno, (const char *)(g_file_buf + line_start), total - line_start);
    }
}

static void walk_dir(const char *dir, int depth) {
    if (depth > MAX_DEPTH) return;
    i64 dfd = gs_sys_openat(AT_FDCWD, dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (dfd < 0) return;

    u8 dbuf[16384];
    for (;;) {
        i64 n = gs_sys_getdents64(dfd, dbuf, sizeof(dbuf));
        if (n <= 0) break;
        i64 pos = 0;
        while (pos < n) {
            u16 reclen = *(const u16 *)(const void *)(dbuf + pos + 16);
            u8  dtype  = dbuf[pos + 18];
            const char *name = (const char *)(dbuf + pos + 19);
            if (reclen == 0) break;
            if (!streq(name, ".") && !streq(name, "..")) {
                char child[MAX_PATH];
                if (join_path(child, sizeof(child), dir, name) == 0) {
                    if (dtype == 4 /* DT_DIR */) {
                        walk_dir(child, depth + 1);
                    } else if (dtype == 8 /* DT_REG */ && is_src_file(name)) {
                        scan_file(child);
                    } else if (dtype == 0 /* DT_UNKNOWN */) {
                        if (is_src_file(name)) scan_file(child);
                        else walk_dir(child, depth + 1);
                    }
                }
            }
            pos += reclen;
        }
    }
    gs_sys_close(dfd);
}

static int gs_main(int argc, char **argv) {
    if (argc == 3 && streq(argv[1], "--dir")) {
        walk_dir(argv[2], 0);
    } else {
        const char *root = (argc >= 2) ? argv[1] : ".";
        const char *trees[3] = { "selfhost-pure-gs", "integration", "tools" };
        for (int i = 0; i < 3; i++) {
            char sub[MAX_PATH];
            if (join_path(sub, sizeof(sub), root, trees[i]) == 0) {
                walk_dir(sub, 0);
            }
        }
    }

    u64 total_v = g_sock_fail + g_wx_fail + g_openat_fail;
    int pass = (total_v == 0 && g_files_scanned > 0);
    w_str(1, pass ? "GS_ZERO_LIBC_SEC_GATE=PASS files=" : "GS_ZERO_LIBC_SEC_GATE=FAIL files=");
    w_u64(1, g_files_scanned);
    w_str(1, " violations=");
    w_u64(1, total_v);
    w_str(1, " sock_fail=");
    w_u64(1, g_sock_fail);
    w_str(1, " wx_fail=");
    w_u64(1, g_wx_fail);
    w_str(1, " openat_fail=");
    w_u64(1, g_openat_fail);
    w_str(1, " o_nofollow=0400000 env=empty\n");
    return pass ? 0 : 1;
}

void _start_c(long *sp) {
    int argc = (int)sp[0];
    char **argv = (char **)(sp + 1);
    gs_exit(gs_main(argc, argv));
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov %rsp, %rdi\n"
    "  and $-16, %rsp\n"
    "  call _start_c\n"
);
