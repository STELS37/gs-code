/* Zero-libc pure-GS port of scripts/gs-zero-node-doctor.sh.
 * Compiled freestanding with -nostdlib -nostartfiles -Wall -Wextra -Werror.
 */

typedef unsigned long  u64;
typedef long           i64;
typedef unsigned int   u32;
typedef unsigned short u16;
typedef unsigned char  u8;

#define SYS_read       0
#define SYS_write      1
#define SYS_close      3
#define SYS_fstat      5
#define SYS_pipe       22
#define SYS_dup2       33
#define SYS_fork       57
#define SYS_execve     59
#define SYS_wait4      61
#define SYS_getdents64 217
#define SYS_exit_group 231
#define SYS_openat     257

#define AT_FDCWD     (-100)
#define O_RDONLY     0
#define O_WRONLY     1
#define O_DIRECTORY  0200000
#define O_NOFOLLOW   0400000
#define O_CLOEXEC    02000000

#define S_IFMT       0170000
#define S_IFREG      0100000
#define DT_DIR       4
#define DT_REG       8

struct linux_dirent64 {
    u64 d_ino;
    i64 d_off;
    u16 d_reclen;
    u8  d_type;
    char d_name[];
};

struct linux_stat {
    u64 st_dev, st_ino, st_nlink;
    u32 st_mode, st_uid, st_gid, __pad0;
    u64 st_rdev;
    i64 st_size, st_blksize, st_blocks;
    u64 st_atime, st_atime_nsec, st_mtime, st_mtime_nsec, st_ctime, st_ctime_nsec;
    i64 __unused[3];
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

static u64 c_strlen(const char *s) { u64 n = 0; while (s[n]) n++; return n; }
static int c_streq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; }
    return *a == *b;
}
static int c_endswith(const char *s, const char *sfx) {
    u64 sl = c_strlen(s), xl = c_strlen(sfx);
    return (sl >= xl) && c_streq(s + (sl - xl), sfx);
}
static void out_str(const char *s) { sys3(SYS_write, 1, (i64)s, (i64)c_strlen(s)); }
static void err_str(const char *s) { sys3(SYS_write, 2, (i64)s, (i64)c_strlen(s)); }
static void out_i64(i64 v) {
    char buf[32]; int i = 0;
    if (v == 0) { out_str("0"); return; }
    if (v < 0) { out_str("-"); v = -v; }
    while (v > 0 && i < 31) { buf[i++] = (char)('0' + (v % 10)); v /= 10; }
    while (i > 0) { i--; sys3(SYS_write, 1, (i64)&buf[i], 1); }
}

static int has_dotdot_seg(const char *p) {
    if (!p || !p[0]) return 1;
    for (u64 i = 0; p[i]; i++) {
        if (p[i] == '.' && p[i + 1] == '.') {
            int l = (i == 0 || p[i - 1] == '/');
            int r = (p[i + 2] == 0 || p[i + 2] == '/');
            if (l && r) return 1;
        }
    }
    return 0;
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

static i64 count_mjs_dir(const char *dir, int recursive, int depth) {
    if (depth > 8 || has_dotdot_seg(dir)) return -1;
    i64 fd = sys4(SYS_openat, AT_FDCWD, (i64)dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -2;
    char buf[8192];
    i64 cnt = 0;
    for (;;) {
        i64 nr = sys3(SYS_getdents64, fd, (i64)buf, (i64)sizeof(buf));
        if (nr <= 0) break;
        i64 pos = 0;
        while (pos < nr) {
            struct linux_dirent64 *d = (struct linux_dirent64 *)(buf + pos);
            const char *name = d->d_name;
            if (!c_streq(name, ".") && !c_streq(name, "..")) {
                if (d->d_type == DT_REG && c_endswith(name, ".mjs")) {
                    cnt++;
                } else if (recursive && d->d_type == DT_DIR) {
                    char sub[1024];
                    if (join_path(sub, sizeof(sub), dir, name) == 0) {
                        i64 sc = count_mjs_dir(sub, 1, depth + 1);
                        if (sc > 0) cnt += sc;
                    }
                }
            }
            pos += d->d_reclen;
        }
    }
    sys3(SYS_close, fd, 0, 0);
    return cnt;
}

static i64 count_mjs_opt(const char *root, const char *rel, int recursive) {
    char p[1024];
    if (join_path(p, sizeof(p), root, rel) != 0) return 0;
    i64 c = count_mjs_dir(p, recursive, 0);
    return (c < 0) ? 0 : c;
}

static int is_ws(char c) { return c == ' ' || c == '\t'; }

static int line_has_node_call(const char *line, u64 len) {
    u64 i = 0;
    while (i < len && is_ws(line[i])) i++;
    if (i >= len || line[i] == '#') return 0;
    for (u64 k = i; k + 4 <= len; k++) {
        if (line[k] == 'n' && line[k+1] == 'o' && line[k+2] == 'd' && line[k+3] == 'e') {
            int after_ok = (k + 4 == len || is_ws(line[k+4]));
            if (!after_ok) continue;
            int before_ok = 0;
            if (k == i) before_ok = 1;
            else {
                u64 j = k;
                while (j > i && is_ws(line[j - 1])) j--;
                if (j > i) {
                    char p = line[j - 1];
                    if (p == ';' || p == '&' || p == '|' || p == '(') before_ok = 1;
                }
            }
            if (before_ok) return 1;
        }
    }
    return 0;
}

static char fbuf[65536];

static i64 scan_hot_file(const char *path) {
    if (has_dotdot_seg(path)) return -1;
    i64 fd = sys4(SYS_openat, AT_FDCWD, (i64)path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -2; /* missing or symlink */
    struct linux_stat st;
    if (sys3(SYS_fstat, fd, (i64)&st, 0) < 0 || (st.st_mode & S_IFMT) != S_IFREG) {
        sys3(SYS_close, fd, 0, 0);
        return -3;
    }
    i64 total = 0;
    for (;;) {
        if (total >= (i64)sizeof(fbuf) - 1) break;
        i64 r = sys3(SYS_read, fd, (i64)(fbuf + total), (i64)sizeof(fbuf) - 1 - total);
        if (r <= 0) break;
        total += r;
    }
    sys3(SYS_close, fd, 0, 0);
    fbuf[total] = 0;
    i64 hits = 0;
    u64 pos = 0;
    while (pos < (u64)total) {
        u64 nl = pos;
        while (nl < (u64)total && fbuf[nl] != '\n') nl++;
        if (line_has_node_call(fbuf + pos, nl - pos)) hits++;
        pos = nl + 1;
    }
    return hits;
}

static int run_gate_tail(const char *bin, char *const argv[]) {
    int pfd[2];
    if (sys3(SYS_pipe, (i64)pfd, 0, 0) < 0) return 1;
    i64 fd = sys4(SYS_openat, AT_FDCWD, (i64)bin, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) {
        sys3(SYS_close, pfd[0], 0, 0);
        sys3(SYS_close, pfd[1], 0, 0);
        return 126;
    }
    sys3(SYS_close, fd, 0, 0);

    i64 pid = sys3(SYS_fork, 0, 0, 0);
    if (pid < 0) {
        sys3(SYS_close, pfd[0], 0, 0);
        sys3(SYS_close, pfd[1], 0, 0);
        return 127;
    }
    if (pid == 0) {
        sys3(SYS_close, pfd[0], 0, 0);
        sys3(SYS_dup2, pfd[1], 1, 0);
        sys3(SYS_close, pfd[1], 0, 0);
        char *envp[1] = { 0 };
        sys3(SYS_execve, (i64)bin, (i64)argv, (i64)envp);
        die(124);
    }
    sys3(SYS_close, pfd[1], 0, 0);
    char obuf[16384];
    i64 olen = 0;
    for (;;) {
        if (olen >= (i64)sizeof(obuf) - 1) break;
        i64 r = sys3(SYS_read, pfd[0], (i64)(obuf + olen), (i64)sizeof(obuf) - 1 - olen);
        if (r <= 0) break;
        olen += r;
    }
    sys3(SYS_close, pfd[0], 0, 0);
    obuf[olen] = 0;
    int status = 0;
    sys4(SYS_wait4, pid, (i64)&status, 0, 0);
    /* Print last non-empty line */
    if (olen > 0) {
        i64 end = olen;
        while (end > 0 && (obuf[end - 1] == '\n' || obuf[end - 1] == '\r')) end--;
        i64 start = end;
        while (start > 0 && obuf[start - 1] != '\n') start--;
        if (end > start) {
            sys3(SYS_write, 1, (i64)(obuf + start), end - start);
            out_str("\n");
        }
    }
    if ((status & 0x7f) != 0) return 128 + (status & 0x7f);
    return (status >> 8) & 0xff;
}

static int run_doctor(const char *root, int skip_gates) {
    if (has_dotdot_seg(root)) { err_str("FAIL dotdot_root\n"); return 2; }
    i64 active = count_mjs_opt(root, "scripts", 0);
    i64 dev_js = count_mjs_opt(root, "scripts/dev-js-tests", 0);
    i64 arch   = count_mjs_opt(root, "scripts/legacy-archive", 0);
    i64 src_m  = count_mjs_opt(root, "src", 1);
    i64 src_g  = count_mjs_opt(root, "src/generated", 0);
    i64 src_lb = count_mjs_opt(root, "src/legacy-bridge", 1);

    static const char *hot[4] = {
        "scripts/gs",
        "scripts/gs-doctor.sh",
        "scripts/gs-arena-bench.sh",
        "scripts/verify-visual-zero-libc.sh"
    };
    i64 hot_calls = 0;
    for (int i = 0; i < 4; i++) {
        char p[1024];
        if (join_path(p, sizeof(p), root, hot[i]) != 0) continue;
        i64 h = scan_hot_file(p);
        if (h > 0) {
            err_str("GS_ZERO_NODE_HOT_FAIL="); err_str(hot[i]);
            err_str("\n");
            hot_calls += h;
        }
    }
    if (hot_calls > 0) {
        err_str("GS_ZERO_NODE_DOCTOR=FAIL\n");
        return 1;
    }

    out_str("GS_ZERO_NODE_DOCTOR=PASS (hot_node_calls=0 active_scripts_mjs="); out_i64(active);
    out_str(" dev_js_tests_mjs="); out_i64(dev_js);
    out_str(" archived_scripts_mjs="); out_i64(arch);
    out_str(" src_mjs="); out_i64(src_m);
    out_str(" src_generated_mjs="); out_i64(src_g);
    out_str(" src_legacy_bridge_mjs="); out_i64(src_lb);
    out_str(")\n");

    if (skip_gates) return 0;

    char b1[1024], b2[1024], b3[1024];
    join_path(b1, sizeof(b1), root, "integration/unified-master-gate/gs_unified_master_gate.elf");
    join_path(b2, sizeof(b2), root, "integration/verify-py-closure/gs_integration_verify_core.elf");
    join_path(b3, sizeof(b3), root, "integration/test-corpus-gate/gs_test_corpus_gate.elf");

    char *a1[3] = { b1, (char *)root, 0 };
    if (run_gate_tail(b1, a1) != 0) { err_str("GS_UNIFIED_MASTER_GATE=FAIL\n"); return 1; }

    char *a2[4] = { b2, "verify-all", (char *)root, 0 };
    if (run_gate_tail(b2, a2) != 0) { err_str("GS_INTEGRATION_VERIFY_ALL=FAIL\n"); return 1; }

    char *a3[4] = { b3, "verify-all", (char *)root, 0 };
    if (run_gate_tail(b3, a3) != 0) { err_str("GS_TEST_CORPUS_GATE=FAIL\n"); return 1; }

    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && c_streq(argv[1], "--selftest")) {
        int neg_ok = 0;
        /* NEG 1: dotdot root rejected */
        if (run_doctor("scripts/../etc", 1) != 0) neg_ok++;
        /* NEG 2: live node call detection (bare and subshell) */
        if (line_has_node_call("node foo.mjs", 12) == 1 && line_has_node_call("$(node bar.mjs)", 15) == 1) {
            neg_ok++;
        }
        /* NEG 3: comment line ignored */
        if (line_has_node_call("  # node foo.mjs", 16) == 0) neg_ok++;
        /* NEG 4: missing hot file returns error */
        if (scan_hot_file("/nonexistent_gs_hot_xyz.sh") < 0) neg_ok++;
        if (neg_ok != 4) { err_str("FAIL selftest_neg\n"); return 1; }
        int rc = run_doctor(".", 1);
        if (rc != 0) return rc;
        out_str("GS_ZERO_NODE_DOCTOR_SELFTEST_OK neg=4/4 o_nofollow=0400000 env=empty\n");
        return 0;
    }
    if (argc >= 2 && (c_streq(argv[1], "--counts-only") || c_streq(argv[1], "--skip-gates"))) {
        const char *root = (argc >= 3) ? argv[2] : ".";
        return run_doctor(root, 1);
    }
    const char *root = (argc >= 2) ? argv[1] : ".";
    return run_doctor(root, 0);
}

void _start_c(i64 *sp) {
    int argc = (int)sp[0];
    char **argv = (char **)(sp + 1);
    die(gs_main(argc, argv));
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  mov %rsp, %rdi\n"
    "  and $-16, %rsp\n"
    "  call _start_c\n"
);
