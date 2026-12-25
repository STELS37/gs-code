typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

/* External zero-libc runtime functions from selfhost-pure-gs/runtime/gs_rt_*.s */
extern i64 gs_sys_openat(i64 dirfd, const char *path, u64 flags, u64 mode);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_lstat(const char *path, void *statbuf);
extern i64 gs_sys_getdents64(i64 fd, void *dirp, u64 count);
extern void gs_sys_exit_group(i64 code) __attribute__((noreturn));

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
#define MAX_DEPTH 8
#define DENT_BUF_BYTES 32768
#define ALLOWLIST_COUNT 14

static u8 g_dent_buf[MAX_DEPTH][DENT_BUF_BYTES];
static u8 g_seen[ALLOWLIST_COUNT];
static u64 g_found_total = 0;
static u64 g_superseded_found = 0;
static u64 g_active_found = 0;

/* Pinned 14-file allowlist relative to integration/ */
static const char *const ALLOW_REL[ALLOWLIST_COUNT] = {
    "http/frontend.mjs",
    "http/verify.mjs",
    "native-http1/build.mjs",
    "native-json/build-stream.mjs",
    "native-json/runtime.mjs",
    "native-app/keyed.mjs",
    "native-app/visual-observation.mjs",
    "native-app/visual-review.mjs",
    "native-app/viewport.mjs",
    "native-app/visual-knowledge.mjs",
    "native-app/visual-revision.mjs",
    "native-app/browser.mjs",
    "native-app/chromium.mjs",
    "native-app/desktop.mjs"
};

/* 1 = superseded by zero-libc ELF64/GS core; 0 = active host harness pending replacement */
static const u8 ALLOW_SUPERSEDED[ALLOWLIST_COUNT] = {
    1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0
};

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

static u16 rd_u16_le(const u8 *p) {
    return (u16)((u16)p[0] | ((u16)p[1] << 8));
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

static int find_allowlist(const char *rel) {
    for (int i = 0; i < ALLOWLIST_COUNT; i++) {
        if (cstr_eq(rel, ALLOW_REL[i])) {
            return i;
        }
    }
    return -1;
}

static void walk_dir(const char *dir, const char *rel_dir, int depth) {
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
            char rel_child[MAX_PATH];
            if (join_path(child, MAX_PATH, dir, name) != 0) {
                gs_sys_close(fd);
                fail(8, "ERR_PATH_TOO_LONG", name);
            }
            if (join_path(rel_child, MAX_PATH, rel_dir, name) != 0) {
                gs_sys_close(fd);
                fail(8, "ERR_RELPATH_TOO_LONG", name);
            }
            if (dtype == DT_LNK) {
                gs_sys_close(fd);
                fail(4, "ERR_SYMLINK", child);
            }
            if (contains_sub(name, ".mcpbackup.")) {
                gs_sys_close(fd);
                fail(5, "ERR_FORBIDDEN_BACKUP", child);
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
                walk_dir(child, rel_child, depth + 1);
            } else if (cm == S_IFREG) {
                if (ends_with(name, ".js") || ends_with(name, ".mjs")) {
                    int idx = find_allowlist(rel_child);
                    if (idx < 0) {
                        gs_sys_close(fd);
                        fail(5, "ERR_UNALLOWLISTED_JS", rel_child);
                    }
                    if (!g_seen[idx]) {
                        g_seen[idx] = 1;
                        g_found_total++;
                        if (ALLOW_SUPERSEDED[idx]) {
                            g_superseded_found++;
                        } else {
                            g_active_found++;
                        }
                    }
                }
            }
        }
    }
    gs_sys_close(fd);
}

static u64 gate_main(i64 argc, char **argv) {
    if (argc != 2 || !argv[1] || !argv[1][0]) {
        fail(2, "ERR_BAD_ARGS", "usage: integration_legacy_js_audit_gate.elf <integration_dir>");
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

    walk_dir(root, "", 0);

    write_cstr(1, "INTEGRATION_LEGACY_JS_AUDIT_GATE=PASS found=");
    write_u64(1, g_found_total);
    write_cstr(1, "/");
    write_u64(1, ALLOWLIST_COUNT);
    write_cstr(1, " superseded=");
    write_u64(1, g_superseded_found);
    write_cstr(1, " active_host=");
    write_u64(1, g_active_found);
    write_cstr(1, " unallowlisted=0 bak=0 syms=0\n");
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
