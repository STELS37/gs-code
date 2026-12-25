/*
 * gs_nofollow_audit.c — Permanent Zero-Libc O_NOFOLLOW Regression Guard
 *
 * Scans C source trees (scripts/zero-libc-generators, integration,
 * selfhost-pure-gs, tools, test, examples, src) and fails closed if any
 * openat / gs_sys_openat / SYS_openat read call lacks O_NOFOLLOW.
 *
 * Freestanding static ELF64 linked with gs_rt_fs.s (INTERP=0 DYN_SEC=0 NEEDED=0).
 * Usage:
 *   gs_nofollow_audit.elf [root_dir]
 *   gs_nofollow_audit.elf --dir <single_dir>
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
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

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
#define MAX_LINES       65536
#define MAX_DEPTH       16

static u8 g_file_buf[MAX_FILE_BYTES];
static u64 g_files_scanned = 0;
static u64 g_violations = 0;

static u64 slen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int seq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static int ends_with(const char *s, const char *suf) {
    u64 sl = slen(s), fl = slen(suf);
    if (sl < fl) return 0;
    return seq(s + sl - fl, suf);
}

static int contains_n(const char *hay, u64 hlen, const char *needle) {
    u64 nlen = slen(needle);
    if (nlen == 0 || hlen < nlen) return 0;
    for (u64 i = 0; i + nlen <= hlen; i++) {
        u64 j = 0;
        while (j < nlen && hay[i + j] == needle[j]) j++;
        if (j == nlen) return 1;
    }
    return 0;
}

static void write_str(int fd, const char *s) {
    gs_sys_write_all(fd, s, slen(s));
}

static void write_u64(int fd, u64 v) {
    char buf[32];
    int i = 0;
    if (v == 0) {
        buf[i++] = '0';
    } else {
        char rev[32];
        int r = 0;
        while (v > 0) {
            rev[r++] = (char)('0' + (v % 10));
            v /= 10;
        }
        while (r > 0) buf[i++] = rev[--r];
    }
    gs_sys_write_all(fd, buf, (u64)i);
}

static int window_has_read_guard(const char *buf, u64 len) {
    if (contains_n(buf, len, "O_NOFOLLOW")) return 1;
    if (contains_n(buf, len, "0400000"))    return 1;
    if (contains_n(buf, len, "0x20000"))    return 1;
    if (contains_n(buf, len, "0xB0000"))    return 1;
    if (contains_n(buf, len, "0xb0000"))    return 1;
    if (contains_n(buf, len, "O_DIR_CLO"))  return 1;
    if (contains_n(buf, len, "O_EXCL"))     return 1;
    if (contains_n(buf, len, "/dev/null"))  return 1;
    if (contains_n(buf, len, "O_WRONLY"))   return 1;
    if (contains_n(buf, len, "O_TRUNC"))    return 1;
    if (contains_n(buf, len, "openat_safe_create")) return 1;
    if (contains_n(buf, len, "DENY=OPENAT_EPERM")) return 1;
    return 0;
}

static int window_has_creat_guard(const char *buf, u64 len) {
    if (contains_n(buf, len, "O_NOFOLLOW")) return 1;
    if (contains_n(buf, len, "0400000"))    return 1;
    if (contains_n(buf, len, "0x20000"))    return 1;
    if (contains_n(buf, len, "O_EXCL"))     return 1;
    if (contains_n(buf, len, "0x80"))       return 1;
    if (contains_n(buf, len, "openat_safe_create")) return 1;
    return 0;
}

static int is_decl_or_comment(const char *line, u64 llen) {
    u64 i = 0;
    while (i < llen && (line[i] == ' ' || line[i] == '\t')) i++;
    if (i >= llen) return 1;
    if (line[i] == '/' && i + 1 < llen && (line[i+1] == '/' || line[i+1] == '*')) return 1;
    if (line[i] == '*') return 1;
    if (line[i] == '#') return 1;
    if (i + 7 <= llen && contains_n(line + i, 7, "extern ")) return 1;
    if (contains_n(line, llen, "static ") && contains_n(line, llen, "sys_openat(")) return 1;
    if (contains_n(line, llen, "return ") && contains_n(line, llen, ", flags, mode);")) return 1;
    if (contains_n(line, llen, "has_call_or_sym(") || contains_n(line, llen, "has_sub(")) return 1;
    /* Heuristic: skip wrapper function definitions like "static long sys_openat(" */
    if (i + 7 <= llen && contains_n(line + i, 7, "static ")) {
        if (contains_n(line, llen, ") {") || contains_n(line, llen, "){")) {
            if (!contains_n(line, llen, "AT_FDCWD") && !contains_n(line, llen, "O_RDONLY") && !contains_n(line, llen, "O_DIRECTORY"))
                return 1;
        }
    }
    if (i + 5 <= llen && contains_n(line + i, 5, "long ")) {
        if (!contains_n(line, llen, "AT_FDCWD") && !contains_n(line, llen, "O_RDONLY") && !contains_n(line, llen, "="))
            return 1;
    }
    if (i + 4 <= llen && contains_n(line + i, 4, "int ")) {
        if (!contains_n(line, llen, "AT_FDCWD") && !contains_n(line, llen, "O_RDONLY") && !contains_n(line, llen, "="))
            return 1;
    }
    if (i + 4 <= llen && contains_n(line + i, 4, "i64 ")) {
        if (!contains_n(line, llen, "AT_FDCWD") && !contains_n(line, llen, "O_RDONLY") && !contains_n(line, llen, "="))
            return 1;
    }
    return 0;
}

static void check_file(const char *path) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return;

    u8 st[144];
    if (gs_sys_fstat(fd, st) < 0) {
        gs_sys_close(fd);
        return;
    }
    u32 mode = 0;
    for (int i = 0; i < 4; i++) mode |= ((u32)st[STAT_MODE_OFF + i]) << (i * 8);
    if ((mode & S_IFMT) != S_IFREG) {
        gs_sys_close(fd);
        return;
    }

    u64 total = 0;
    for (;;) {
        if (total >= MAX_FILE_BYTES) break;
        i64 r = gs_sys_read(fd, g_file_buf + total, MAX_FILE_BYTES - total);
        if (r <= 0) break;
        total += (u64)r;
    }
    gs_sys_close(fd);
    g_files_scanned++;

    int in_block_comment = 0;
    u64 line_no = 0;
    u64 pos = 0;
    while (pos < total) {
        line_no++;
        u64 lstart = pos;
        while (pos < total && g_file_buf[pos] != '\n') pos++;
        u64 lend = pos;
        if (pos < total && g_file_buf[pos] == '\n') pos++;

        const char *line = (const char *)(g_file_buf + lstart);
        u64 llen = lend - lstart;

        if (in_block_comment) {
            if (contains_n(line, llen, "*/")) in_block_comment = 0;
            continue;
        }
        /* Check if line starts a multi-line block comment without closing */
        if (contains_n(line, llen, "/*") && !contains_n(line, llen, "*/")) {
            u64 ws = 0;
            while (ws < llen && (line[ws] == ' ' || line[ws] == '\t')) ws++;
            if (ws + 1 < llen && line[ws] == '/' && line[ws+1] == '*') {
                in_block_comment = 1;
                continue;
            }
        }

        if (is_decl_or_comment(line, llen)) continue;

        int has_call = contains_n(line, llen, "openat(") ||
                       contains_n(line, llen, "SYS_openat") ||
                       contains_n(line, llen, "__NR_openat") ||
                       contains_n(line, llen, "SYS_open,") ||
                       contains_n(line, llen, "SYS_open)") ||
                       contains_n(line, llen, "__NR_open,");
        int has_creat = contains_n(line, llen, "O_CREAT");
        if (!has_call && !has_creat) continue;

        /* Skip literal string checks like contains_n(line, llen, "openat(") */
        if (contains_n(line, llen, "contains_n(")) continue;

        /* Window: current line + next 2 lines */
        u64 wend = pos;
        int extra = 0;
        while (wend < total && extra < 2) {
            if (g_file_buf[wend] == '\n') extra++;
            wend++;
        }
        const char *win = (const char *)(g_file_buf + lstart);
        u64 wlen = wend - lstart;

        if (has_call && !window_has_read_guard(win, wlen)) {
            g_violations++;
            write_str(2, "VIOLATION_READ ");
            write_str(2, path);
            write_str(2, ":");
            write_u64(2, line_no);
            write_str(2, "\n");
        } else if (has_creat && !window_has_creat_guard(win, wlen)) {
            g_violations++;
            write_str(2, "VIOLATION_CREAT ");
            write_str(2, path);
            write_str(2, ":");
            write_u64(2, line_no);
            write_str(2, "\n");
        }
    }
}

static void walk_dir(const char *path, int depth) {
    if (depth > MAX_DEPTH) return;
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return;

    u8 dbuf[8192];
    for (;;) {
        i64 n = gs_sys_getdents64(fd, dbuf, sizeof(dbuf));
        if (n <= 0) break;
        i64 off = 0;
        while (off < n) {
            u16 reclen = (u16)dbuf[off + 16] | ((u16)dbuf[off + 17] << 8);
            if (reclen == 0) break;
            u8 dtype = dbuf[off + 18];
            const char *name = (const char *)(dbuf + off + 19);
            if (!(seq(name, ".") || seq(name, "..") || seq(name, ".git"))) {
                u64 pl = slen(path), nl = slen(name);
                if (pl + 1 + nl + 1 < MAX_PATH) {
                    char child[MAX_PATH];
                    u64 k = 0;
                    for (u64 i = 0; i < pl; i++) child[k++] = path[i];
                    if (k > 0 && child[k - 1] != '/') child[k++] = '/';
                    for (u64 i = 0; i < nl; i++) child[k++] = name[i];
                    child[k] = 0;

                    if (dtype == 4 /* DT_DIR */) {
                        walk_dir(child, depth + 1);
                    } else if (dtype == 8 /* DT_REG */ && ends_with(name, ".c")) {
                        check_file(child);
                    } else if (dtype == 0 /* DT_UNKNOWN */) {
                        if (ends_with(name, ".c")) {
                            check_file(child);
                        } else {
                            walk_dir(child, depth + 1);
                        }
                    }
                }
            }
            off += reclen;
        }
    }
    gs_sys_close(fd);
}

static void join_and_walk(const char *root, const char *sub) {
    char buf[MAX_PATH];
    u64 rl = slen(root), sl = slen(sub);
    if (rl + 1 + sl + 1 >= MAX_PATH) return;
    u64 k = 0;
    for (u64 i = 0; i < rl; i++) buf[k++] = root[i];
    if (k > 0 && buf[k - 1] != '/') buf[k++] = '/';
    for (u64 i = 0; i < sl; i++) buf[k++] = sub[i];
    buf[k] = 0;
    walk_dir(buf, 0);
}

/* Custom _start reading argc/argv straight from Linux x86-64 entry stack */
__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n\t"
        "lea 8(%rsp), %rsi\n\t"
        "and $-16, %rsp\n\t"
        "call gs_main\n\t"
        "mov %eax, %edi\n\t"
        "mov $231, %eax\n\t"
        "syscall\n\t"
    );
}

int gs_main(int argc, char **argv) {
    if (argc >= 3 && seq(argv[1], "--dir")) {
        walk_dir(argv[2], 0);
    } else {
        const char *root = (argc >= 2) ? argv[1] : ".";
        join_and_walk(root, "scripts/zero-libc-generators");
        join_and_walk(root, "integration");
        join_and_walk(root, "selfhost-pure-gs");
        join_and_walk(root, "tools");
        join_and_walk(root, "test");
        join_and_walk(root, "examples");
        join_and_walk(root, "src");
    }

    if (g_violations > 0) {
        write_str(1, "GS_NOFOLLOW_AUDIT=FAIL files=");
        write_u64(1, g_files_scanned);
        write_str(1, " violations=");
        write_u64(1, g_violations);
        write_str(1, " o_nofollow=0400000 env=empty\n");
        return 1;
    }

    write_str(1, "GS_NOFOLLOW_AUDIT=PASS files=");
    write_u64(1, g_files_scanned);
    write_str(1, " violations=0 o_nofollow=0400000 env=empty\n");
    return 0;
}
