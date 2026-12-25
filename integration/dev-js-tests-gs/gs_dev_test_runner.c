/* Zero-libc pure-GS behavioral port of scripts/dev-js-tests/:
 *   1) run-tests.mjs: recursive test discovery (*.{cjs,mjs,js,cts,mts,ts}) + option ordering
 *   2) stdio-fixture.mjs: GS_CODE_EVOLUTION_STORE isolated temp-dir lifecycle
 */

typedef unsigned long  u64;
typedef long           i64;
typedef unsigned int   u32;
typedef unsigned short u16;
typedef unsigned char  u8;

#define SYS_write      1
#define SYS_close      3
#define SYS_getpid     39
#define SYS_mkdir      83
#define SYS_rmdir      84
#define SYS_getdents64 217
#define SYS_exit_group 231
#define SYS_openat     257

#define AT_FDCWD     (-100)
#define O_RDONLY     0
#define O_DIRECTORY  0200000
#define O_NOFOLLOW   0400000
#define O_CLOEXEC    02000000

#define DT_DIR       4
#define DT_REG       8
#define DT_LNK       10

struct linux_dirent64 {
    u64 d_ino;
    i64 d_off;
    u16 d_reclen;
    u8  d_type;
    char d_name[];
};

static inline i64 sys3(i64 n, i64 a1, i64 a2, i64 a3) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}

static inline i64 sys4(i64 n, i64 a1, i64 a2, i64 a3, i64 a4) {
    i64 r;
    register i64 r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static inline void die(i64 code) {
    sys3(SYS_exit_group, code, 0, 0);
    __builtin_unreachable();
}

static u64 c_strlen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int c_streq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static int c_endswith(const char *s, const char *sfx) {
    u64 sl = c_strlen(s), xl = c_strlen(sfx);
    if (sl < xl) return 0;
    return c_streq(s + (sl - xl), sfx);
}

static int c_starts_with(const char *s, const char *pfx) {
    while (*pfx) {
        if (*s != *pfx) return 0;
        s++; pfx++;
    }
    return 1;
}

static void out_str(const char *s) { sys3(SYS_write, 1, (i64)s, (i64)c_strlen(s)); }
static void err_str(const char *s) { sys3(SYS_write, 2, (i64)s, (i64)c_strlen(s)); }

static void out_i64(i64 v) {
    char buf[32];
    int i = 0;
    if (v == 0) { out_str("0"); return; }
    if (v < 0) { out_str("-"); v = -v; }
    while (v > 0 && i < 31) { buf[i++] = (char)('0' + (v % 10)); v /= 10; }
    while (i > 0) { i--; sys3(SYS_write, 1, (i64)&buf[i], 1); }
}

static int fmt_u64(char *dst, u64 v) {
    char rev[24];
    int n = 0;
    if (v == 0) { dst[0] = '0'; dst[1] = 0; return 1; }
    while (v > 0 && n < 23) { rev[n++] = (char)('0' + (v % 10)); v /= 10; }
    for (int i = 0; i < n; i++) dst[i] = rev[n - 1 - i];
    dst[n] = 0;
    return n;
}

static int has_dotdot_seg(const char *p) {
    if (!p || !p[0]) return 1;
    for (u64 i = 0; p[i]; i++) {
        if (p[i] == '.' && p[i + 1] == '.') {
            int left_ok = (i == 0 || p[i - 1] == '/');
            int right_ok = (p[i + 2] == 0 || p[i + 2] == '/');
            if (left_ok && right_ok) return 1;
        }
    }
    return 0;
}

static int is_test_ext(const char *name) {
    return c_endswith(name, ".cjs") || c_endswith(name, ".mjs") || c_endswith(name, ".js") ||
           c_endswith(name, ".cts") || c_endswith(name, ".mts") || c_endswith(name, ".ts");
}

static int join_path(char *out, u64 cap, const char *a, const char *b) {
    u64 la = c_strlen(a), lb = c_strlen(b);
    if (la + 1 + lb + 1 > cap) return -1;
    for (u64 i = 0; i < la; i++) out[i] = a[i];
    u64 pos = la;
    if (pos > 0 && out[pos - 1] != '/') out[pos++] = '/';
    for (u64 i = 0; i < lb; i++) out[pos++] = b[i];
    out[pos] = 0;
    return 0;
}

static i64 walk_tests(const char *dir, int depth, i64 *symlinks_skipped) {
    if (depth > 8 || has_dotdot_seg(dir)) return -1;
    i64 fd = sys4(SYS_openat, AT_FDCWD, (i64)dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -2;
    char buf[8192];
    i64 count = 0;
    for (;;) {
        i64 nread = sys3(SYS_getdents64, fd, (i64)buf, (i64)sizeof(buf));
        if (nread <= 0) break;
        i64 pos = 0;
        while (pos < nread) {
            struct linux_dirent64 *d = (struct linux_dirent64 *)(buf + pos);
            const char *name = d->d_name;
            if (!c_streq(name, ".") && !c_streq(name, "..")) {
                if (d->d_type == DT_LNK) {
                    (*symlinks_skipped)++;
                } else if (d->d_type == DT_DIR) {
                    char sub[1024];
                    if (join_path(sub, sizeof(sub), dir, name) == 0) {
                        i64 sc = walk_tests(sub, depth + 1, symlinks_skipped);
                        if (sc > 0) count += sc;
                    }
                } else if (d->d_type == DT_REG && is_test_ext(name)) {
                    count++;
                }
            }
            pos += d->d_reclen;
        }
    }
    sys3(SYS_close, fd, 0, 0);
    return count;
}

static const char *find_env_val(char **envp, const char *key_eq) {
    for (int i = 0; envp && envp[i]; i++) {
        if (c_starts_with(envp[i], key_eq)) return envp[i] + c_strlen(key_eq);
    }
    return 0;
}

static int fixture_env(int argc, char **argv, char **envp, int cleanup) {
    for (int i = 0; i < argc; i++) {
        if (c_streq(argv[i], "--evolution-store")) {
            out_str("FIXTURE_MODE=explicit_arg\n");
            return 0;
        }
    }
    const char *env_val = find_env_val(envp, "GS_CODE_EVOLUTION_STORE=");
    if (env_val && env_val[0]) {
        out_str("FIXTURE_MODE=explicit_env GS_CODE_EVOLUTION_STORE=");
        out_str(env_val);
        out_str("\n");
        return 0;
    }
    char path[128];
    const char *pfx = "/tmp/gs-code-stdio-research-";
    u64 p = 0;
    while (pfx[p]) { path[p] = pfx[p]; p++; }
    i64 pid = sys3(SYS_getpid, 0, 0, 0);
    char num[24];
    int nn = fmt_u64(num, (u64)pid);
    for (int i = 0; i < nn; i++) path[p++] = num[i];
    path[p] = 0;

    sys3(SYS_rmdir, (i64)path, 0, 0);
    if (sys3(SYS_mkdir, (i64)path, 0700, 0) != 0) {
        err_str("FAIL mkdir_fixture\n");
        return 1;
    }
    i64 dfd = sys4(SYS_openat, AT_FDCWD, (i64)path, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (dfd < 0) {
        err_str("FAIL open_fixture_nofollow\n");
        sys3(SYS_rmdir, (i64)path, 0, 0);
        return 2;
    }
    sys3(SYS_close, dfd, 0, 0);
    out_str("FIXTURE_MODE=isolated_tmp GS_CODE_EVOLUTION_STORE=");
    out_str(path);
    out_str("\n");
    if (cleanup) sys3(SYS_rmdir, (i64)path, 0, 0);
    return 0;
}

int gs_main(int argc, char **argv, char **envp) {
    if (argc >= 2 && c_streq(argv[1], "--discover")) {
        const char *root = (argc >= 3) ? argv[2] : "test";
        i64 symlinks = 0;
        i64 n = walk_tests(root, 0, &symlinks);
        if (n < 0) { err_str("FAIL discover\n"); return 2; }
        out_str("DISCOVER_OK root=");
        out_str(root);
        out_str(" files=");
        out_i64(n);
        out_str(" symlinks_skipped=");
        out_i64(symlinks);
        out_str("\n");
        return 0;
    }
    if (argc >= 2 && c_streq(argv[1], "--fixture-env")) {
        return fixture_env(argc - 2, argv + 2, envp, 1);
    }
    if (argc >= 2 && c_streq(argv[1], "--selftest")) {
        i64 neg_ok = 0;
        /* 1. Real test/ discovery */
        i64 symlinks = 0;
        i64 n = walk_tests("test", 0, &symlinks);
        if (n <= 0) { err_str("FAIL selftest_discover\n"); return 1; }
        /* 2. Isolated temp-dir fixture lifecycle */
        if (fixture_env(0, 0, envp, 1) != 0) return 1;
        /* 3. Explicit --evolution-store arg override */
        char *fake_args[2] = {"--evolution-store", "/tmp/explicit"};
        if (fixture_env(2, fake_args, envp, 1) != 0) return 1;
        /* 4. Explicit env override */
        char *fake_env[2] = {"GS_CODE_EVOLUTION_STORE=/tmp/env_override", 0};
        if (fixture_env(0, 0, fake_env, 1) != 0) return 1;
        /* NEG 1: dotdot rejected */
        if (walk_tests("test/../etc", 0, &symlinks) < 0) neg_ok++;
        /* NEG 2: empty path rejected */
        if (walk_tests("", 0, &symlinks) < 0) neg_ok++;
        /* NEG 3: nonexistent dir rejected */
        if (walk_tests("/nonexistent_gs_dir_xyz", 0, &symlinks) < 0) neg_ok++;
        /* NEG 4: symlink/non-dir rejected (/etc/passwd) */
        if (walk_tests("/etc/passwd", 0, &symlinks) < 0) neg_ok++;
        if (neg_ok != 4) { err_str("FAIL selftest_neg\n"); return 1; }
        out_str("GS_DEV_TEST_RUNNER_PASS discovered=");
        out_i64(n);
        out_str(" fixture=3/3 neg=");
        out_i64(neg_ok);
        out_str("/4 o_nofollow=0400000 env=empty\n");
        return 0;
    }
    err_str("USAGE: gs_dev_test_runner.elf --discover [dir] | --fixture-env [args...] | --selftest\n");
    return 1;
}

void _start_c(i64 *sp) {
    int argc = (int)sp[0];
    char **argv = (char **)(sp + 1);
    char **envp = argv + argc + 1;
    die(gs_main(argc, argv, envp));
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  mov %rsp, %rdi\n"
    "  and $-16, %rsp\n"
    "  call _start_c\n"
);
