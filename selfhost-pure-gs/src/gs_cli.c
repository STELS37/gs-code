/* Zero-libc static x86-64 ELF64 native CLI & Service Scaffolder (gs.elf)
 * Eliminates /bin/sh runtime dependency for the universal GS platform CLI.
 * Invokes Pure-GS service_scaffold.elf directly via Linux pipe2+fork+execve
 * with empty envp={0} to enforce NO-PER-PROJECT-KERNELS in Pure-GS machine code.
 * Syscalls only: read(0), write(1), close(3), fstat(5), dup2(33), fork(57),
 *                execve(59), exit(60), wait4(61), openat(257), mkdirat(258),
 *                readlinkat(267), pipe2(293).
 */
typedef unsigned char u8;
typedef int i32;
typedef unsigned int u32;
typedef long long i64;
typedef unsigned long long u64;

#define AT_FDCWD (-100)
#define O_RDONLY 0
#define O_NOFOLLOW 0400000
#define O_CLOEXEC 02000000
#define O_WRONLY 1
#define O_CREAT  64
#define O_TRUNC  512
#define EEXIST   (-17)

static inline i64 sc1(i64 n, i64 a1) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sc2(i64 n, i64 a1, i64 a2) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sc3(i64 n, i64 a1, i64 a2, i64 a3) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sc4(i64 n, i64 a1, i64 a2, i64 a3, i64 a4) {
    i64 r;
    register i64 r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static i64 sys_read(int fd, void *buf, u64 len) { return sc3(0, fd, (i64)buf, (i64)len); }
static i64 sys_write(int fd, const void *buf, u64 len) { return sc3(1, fd, (i64)buf, (i64)len); }
static i64 sys_close(int fd) { return sc1(3, fd); }
static i64 sys_dup2(int oldfd, int newfd) { return sc2(33, oldfd, newfd); }
static i64 sys_fork(void) { i64 r; __asm__ volatile("syscall" : "=a"(r) : "a"(57) : "rcx", "r11", "memory"); return r; }
static i64 sys_execve(const char *p, char *const argv[], char *const envp[]) { return sc3(59, (i64)p, (i64)argv, (i64)envp); }
static void sys_exit(int code) { sc1(60, code); __builtin_unreachable(); }
static i64 sys_wait4(int pid, int *status) { return sc4(61, pid, (i64)status, 0, 0); }
static i64 sys_openat(const char *p, int flags, int mode) { return sc4(257, AT_FDCWD, (i64)p, flags, mode); }
static i64 sys_mkdirat(const char *p, int mode) { return sc3(258, AT_FDCWD, (i64)p, mode); }
static i64 sys_readlinkat(const char *p, char *buf, u64 sz) { return sc4(267, AT_FDCWD, (i64)p, (i64)buf, (i64)sz); }
static i64 sys_pipe2(int fds[2], int flags) { return sc2(293, (i64)fds, flags); }

static u64 slen(const char *s) { u64 n = 0; while (s[n]) n++; return n; }
static int seq(const char *a, const char *b) {
    while (*a && *a == *b) { a++; b++; }
    return *a == 0 && *b == 0;
}
static void w_all(int fd, const void *p, u64 n) {
    const u8 *b = (const u8 *)p;
    while (n > 0) {
        i64 r = sys_write(fd, b, n);
        if (r <= 0) break;
        b += (u64)r; n -= (u64)r;
    }
}
static void w_str(int fd, const char *s) { w_all(fd, s, slen(s)); }
static void w_int(int fd, i64 v) {
    char buf[32]; int i = 31; int neg = 0;
    if (v < 0) { neg = 1; v = -v; }
    if (v == 0) buf[i--] = '0';
    while (v > 0) { buf[i--] = (char)('0' + (v % 10)); v /= 10; }
    if (neg) buf[i--] = '-';
    w_all(fd, buf + i + 1, (u64)(31 - i));
}
static int join2(char *dst, u64 cap, const char *a, const char *b) {
    u64 la = slen(a), lb = slen(b);
    if (la + lb + 1 > cap) return -1;
    for (u64 i = 0; i < la; i++) dst[i] = a[i];
    for (u64 i = 0; i < lb; i++) dst[la + i] = b[i];
    dst[la + lb] = 0;
    return 0;
}
static int join3(char *dst, u64 cap, const char *a, const char *b, const char *c) {
    u64 la = slen(a), lb = slen(b), lc = slen(c);
    if (la + lb + lc + 1 > cap) return -1;
    for (u64 i = 0; i < la; i++) dst[i] = a[i];
    for (u64 i = 0; i < lb; i++) dst[la + i] = b[i];
    for (u64 i = 0; i < lc; i++) dst[la + lb + i] = c[i];
    dst[la + lb + lc] = 0;
    return 0;
}

static int find_root(char *root, u64 cap) {
    char exe[1024];
    i64 n = sys_readlinkat("/proc/self/exe", exe, sizeof(exe) - 1);
    if (n <= 0) return -1;
    exe[n] = 0;
    /* Strip 3 path components: /selfhost-pure-gs/bin/gs.elf */
    int slashes = 0;
    i64 i = n - 1;
    while (i >= 0) {
        if (exe[i] == '/') {
            slashes++;
            if (slashes == 3) {
                if ((u64)i + 1 > cap) return -1;
                for (i64 j = 0; j < i; j++) root[j] = exe[j];
                root[i] = 0;
                return 0;
            }
        }
        i--;
    }
    return -1;
}

static int mkdir_p(const char *path) {
    char tmp[1024];
    u64 n = slen(path);
    if (n == 0 || n >= sizeof(tmp)) return -1;
    for (u64 i = 0; i <= n; i++) tmp[i] = path[i];
    for (u64 i = 1; i < n; i++) {
        if (tmp[i] == '/') {
            tmp[i] = 0;
            i64 r = sys_mkdirat(tmp, 0700);
            if (r < 0 && r != EEXIST) return -1;
            tmp[i] = '/';
        }
    }
    i64 r = sys_mkdirat(tmp, 0700);
    return (r == 0 || r == EEXIST) ? 0 : -1;
}

/* Call Pure-GS service_scaffold.elf with empty envp={0} */
static int call_pure_gs_scaffold(const char *root, i64 mode, const char *name, const char *path) {
    char elf[1024];
    if (join2(elf, sizeof(elf), root, "/selfhost-pure-gs/subsystems/service-scaffold/bin/service_scaffold.elf") < 0)
        return -1;
    int in_p[2], out_p[2];
    if (sys_pipe2(in_p, 0) < 0 || sys_pipe2(out_p, 0) < 0) return -2;

    i64 pid = sys_fork();
    if (pid < 0) return -3;
    if (pid == 0) {
        sys_dup2(in_p[0], 0);
        sys_dup2(out_p[1], 1);
        sys_close(in_p[0]); sys_close(in_p[1]);
        sys_close(out_p[0]); sys_close(out_p[1]);
        char *argv[2] = { elf, 0 };
        char *envp[1] = { 0 };
        sys_execve(elf, argv, envp);
        sys_exit(127);
    }
    sys_close(in_p[0]); sys_close(out_p[1]);

    /* Frame: u64(256) + i64(mode) + i64(nlen) + i64(plen) + i32[256] */
    struct {
        u64 rlen;
        i64 mode;
        i64 nlen;
        i64 plen;
        i32 buf[256];
    } __attribute__((packed)) frame;
    frame.rlen = 256;
    frame.mode = mode;
    u64 nl = slen(name), pl = slen(path);
    frame.nlen = (i64)nl;
    frame.plen = (i64)pl;
    for (int i = 0; i < 256; i++) frame.buf[i] = 0;
    for (u64 i = 0; i < nl && i < 64; i++) frame.buf[i] = (i32)(u8)name[i];
    for (u64 i = 0; i < pl && i < 192; i++) frame.buf[64 + i] = (i32)(u8)path[i];

    w_all(in_p[1], &frame, sizeof(frame));
    sys_close(in_p[1]);

    i32 out[256];
    u8 *op = (u8 *)out;
    u64 got = 0;
    while (got < sizeof(out)) {
        i64 r = sys_read(out_p[0], op + got, sizeof(out) - got);
        if (r <= 0) break;
        got += (u64)r;
    }
    sys_close(out_p[0]);
    int st = 0;
    sys_wait4((int)pid, &st);
    if (st != 0 || got != sizeof(out)) return -4;
    return out[255];
}

static int run_exec_wait(const char *prog, char *const argv[], char *const envp[]) {
    i64 pid = sys_fork();
    if (pid < 0) return -1;
    if (pid == 0) {
        sys_execve(prog, argv, envp);
        sys_exit(127);
    }
    int st = 0;
    sys_wait4((int)pid, &st);
    return (st >> 8) & 0xff;
}

static void print_help(void) {
    w_str(1,
        "GS Native Zero-Libc CLI (selfhost-pure-gs/bin/gs.elf — 0 sh, 0 libc)\n"
        "Usage: gs.elf <command> [args...]\n\n"
        "Native Zero-Sh Commands:\n"
        "  help                         Show this help\n"
        "  selftest                     Run Pure-GS service_scaffold.elf 12/12 self-test\n"
        "  check-path <name> <dir>      Enforce NO-PER-PROJECT-KERNELS via Pure-GS kernel\n"
        "  list-std                     Stream std/manifest.tsv directly via syscalls\n"
        "  new-service <name> <dir>     Scaffold & compile thin zero-libc service\n\n"
        "Platform Dispatch Commands:\n"
        "  doctor | test | bench | seal | verify-deps | bootstrap | compile | parity | apps | init | build\n");
}

static const char *MAIN_GS_TEMPLATE =
    "// Thin Pure-GS service built on universal src/stdlib/service-kit.gs\n"
    "// Linked via --dep src/stdlib/service-kit.gs (NO-PER-PROJECT-KERNELS)\n"
    "// mode: 0=http_gate, 1=backoff, 2=overlay_route, 3=chunk_count, 4=selftest\n"
    "fn svc_main(mode:int, a:int, b:int, c:int, d:int) -> int =\n"
    "  mode == 0 ? sk_http_gate(a, b, c, d, 65536) :\n"
    "  (mode == 1 ? sk_exp_backoff_sec(a, b, c) :\n"
    "   (mode == 2 ? sk_overlay_route(a, b, c) :\n"
    "    (mode == 3 ? sk_chunk_count(a, b) :\n"
    "     (mode == 4 ? (sk_exp_backoff_sec(2, 8, 900) + sk_overlay_route(1, 1, 1) + sk_chunk_count(100, 32)) : -1))));\n";

static int cmd_list_std(const char *root) {
    char p[1024];
    if (join2(p, sizeof(p), root, "/std/manifest.tsv") < 0) return 1;
    i64 fd = sys_openat(p, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) { w_str(2, "GS_CLI_ERR: cannot open std/manifest.tsv\n"); return 1; }
    char buf[4096];
    for (;;) {
        i64 r = sys_read((int)fd, buf, sizeof(buf));
        if (r <= 0) break;
        w_all(1, buf, (u64)r);
    }
    sys_close((int)fd);
    return 0;
}

static int verify_zero_libc_elf64(const char *path) {
    i64 fd = sys_openat(path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -1;
    u8 hdr[64];
    if (sys_read((int)fd, hdr, 64) != 64) { sys_close((int)fd); return -2; }
    if (hdr[0] != 0x7f || hdr[1] != 'E' || hdr[2] != 'L' || hdr[3] != 'F' || hdr[4] != 2) {
        sys_close((int)fd); return -3;
    }
    u64 phoff = *(const u64 *)(hdr + 32);
    u32 phentsz = (u32)(hdr[54] | ((u32)hdr[55] << 8));
    u32 phnum = (u32)(hdr[56] | ((u32)hdr[57] << 8));
    if (phentsz < 56 || phnum == 0 || phnum > 32 || phoff != 64) {
        sys_close((int)fd); return -4;
    }
    u8 phbuf[56];
    for (u32 i = 0; i < phnum; i++) {
        if (sys_read((int)fd, phbuf, 56) != 56) { sys_close((int)fd); return -5; }
        u32 p_type = *(const u32 *)phbuf;
        if (p_type == 2 || p_type == 3) { /* PT_DYNAMIC or PT_INTERP forbidden */
            sys_close((int)fd); return -6;
        }
    }
    sys_close((int)fd);
    return 0;
}

static int cmd_new_service(const char *root, const char *name, const char *tdir, char *const envp[]) {
    int v = call_pure_gs_scaffold(root, 0, name, tdir);
    if (v != 0) {
        w_str(2, "GS_NEW_SERVICE=FAIL pure_gs_verdict=");
        w_int(2, v);
        if (v == 104) w_str(2, " reason=FORBIDDEN_APPS_PURE_GS_KERNEL (NO-PER-PROJECT-KERNELS)\n");
        else if (v == 103) w_str(2, " reason=PATH_TRAVERSAL\n");
        else if (v == 102) w_str(2, " reason=INVALID_NAME_CHAR\n");
        else w_str(2, " reason=INVALID_INPUT\n");
        return 1;
    }

    char svc_dir[1024], bin_dir[1024], main_gs[1024], out_elf[1024], kit_gs[1024], comp_sh[1024];
    if (join3(svc_dir, sizeof(svc_dir), tdir, "/", name) < 0 ||
        join2(bin_dir, sizeof(bin_dir), svc_dir, "/bin") < 0 ||
        join2(main_gs, sizeof(main_gs), svc_dir, "/main.gs") < 0 ||
        join3(out_elf, sizeof(out_elf), bin_dir, "/", name) < 0 ||
        join2(kit_gs, sizeof(kit_gs), root, "/src/stdlib/service-kit.gs") < 0 ||
        join2(comp_sh, sizeof(comp_sh), root, "/scripts/gs-selfhost-compile.sh") < 0) {
        w_str(2, "GS_NEW_SERVICE=FAIL path_too_long\n");
        return 1;
    }
    char out_elf_ext[1024];
    if (join2(out_elf_ext, sizeof(out_elf_ext), out_elf, ".elf") < 0) return 1;

    if (mkdir_p(bin_dir) < 0) { w_str(2, "GS_NEW_SERVICE=FAIL mkdir_bin_dir\n"); return 1; }
    i64 fd = sys_openat(main_gs, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW, 0644);
    if (fd < 0) { w_str(2, "GS_NEW_SERVICE=FAIL write_main_gs\n"); return 1; }
    w_str((int)fd, MAIN_GS_TEMPLATE);
    sys_close((int)fd);

    char *c_argv[] = {
        comp_sh, main_gs, out_elf_ext,
        "--dep", kit_gs,
        "--regions", "0", "--scalars", "5", "--scalar-result",
        0
    };
    if (run_exec_wait(comp_sh, c_argv, envp) != 0) {
        w_str(2, "GS_NEW_SERVICE=FAIL compile_failed\n");
        return 1;
    }

    if (verify_zero_libc_elf64(out_elf_ext) != 0) {
        w_str(2, "GS_NEW_SERVICE=FAIL elf64_guard_failed\n");
        return 1;
    }

    w_str(1, "GS_NEW_SERVICE=PASS name=");
    w_str(1, name);
    w_str(1, " pure_gs_gate=PASS zero_libc=1 zero_sh_cli=1 out=");
    w_str(1, out_elf_ext);
    w_str(1, "\n");
    return 0;
}

int gs_main(int argc, char **argv, char **envp) {
    char root[1024];
    if (find_root(root, sizeof(root)) < 0) {
        w_str(2, "GS_CLI_ERR: cannot resolve repo root from /proc/self/exe\n");
        return 1;
    }
    if (argc < 2 || seq(argv[1], "help") || seq(argv[1], "-h") || seq(argv[1], "--help")) {
        print_help();
        return 0;
    }
    const char *cmd = argv[1];
    if (seq(cmd, "list-std")) return cmd_list_std(root);
    if (seq(cmd, "selftest")) {
        int r = call_pure_gs_scaffold(root, 2, "", "");
        int r_forbid = call_pure_gs_scaffold(root, 0, "bad-svc", "/srv/projects/gs-code/apps/pure-gs/bad-svc");
        if (r == 12 && r_forbid == 104) {
            w_str(1, "GS_NATIVE_CLI_SELFTEST=PASS (pure_gs_service_scaffold=12/12 forbid_apps_pure_gs=104 zero_sh=1 zero_libc=1)\n");
            return 0;
        }
        w_str(2, "GS_NATIVE_CLI_SELFTEST=FAIL r="); w_int(2, r);
        w_str(2, " forbid="); w_int(2, r_forbid); w_str(2, "\n");
        return 1;
    }
    if (seq(cmd, "check-path")) {
        if (argc < 4) { w_str(2, "Usage: gs.elf check-path <name> <target-dir>\n"); return 2; }
        int v = call_pure_gs_scaffold(root, 0, argv[2], argv[3]);
        int l = call_pure_gs_scaffold(root, 1, argv[2], argv[3]);
        w_str(1, "GS_CHECK_PATH verdict="); w_int(1, v);
        w_str(1, " layer="); w_int(1, l); w_str(1, "\n");
        return v == 0 ? 0 : 1;
    }
    if (seq(cmd, "new-service")) {
        if (argc < 4) { w_str(2, "Usage: gs.elf new-service <name> <target-dir>\n"); return 2; }
        return cmd_new_service(root, argv[2], argv[3], envp);
    }

    /* Dispatch other platform commands directly via execve */
    const char *rel = 0;
    if (seq(cmd, "doctor")) rel = "/scripts/gs-doctor.sh";
    else if (seq(cmd, "test")) rel = "/scripts/gs-self-test.sh";
    else if (seq(cmd, "bench")) rel = "/integration/native-bench-zero-libc/run.sh";
    else if (seq(cmd, "seal")) rel = "/scripts/seal-native-runtime.sh";
    else if (seq(cmd, "verify-deps")) rel = "/scripts/verify-zero-deps.sh";
    else if (seq(cmd, "bootstrap")) rel = "/scripts/gs-selfhost-bootstrap.sh";
    else if (seq(cmd, "compile")) rel = "/scripts/gs-selfhost-compile.sh";
    else if (seq(cmd, "parity")) rel = "/selfhost-pure-gs/gates/parity-3775/parity_3775_runner.elf";
    else if (seq(cmd, "apps")) rel = "/scripts/verify-pure-gs-revolution.sh";
    else if (seq(cmd, "init")) rel = "/scripts/gs-init.sh";
    else if (seq(cmd, "build")) rel = "/scripts/gs-build.sh";
    else {
        w_str(2, "GS_CLI_ERR: unknown command: "); w_str(2, cmd); w_str(2, "\n");
        return 2;
    }
    char target[1024];
    if (join2(target, sizeof(target), root, rel) < 0) return 1;
    char *dargv[64];
    dargv[0] = target;
    int k = 1;
    for (int i = 2; i < argc && k < 63; i++) dargv[k++] = argv[i];
    dargv[k] = 0;
    sys_execve(target, dargv, envp);
    w_str(2, "GS_CLI_ERR: execve failed for "); w_str(2, target); w_str(2, "\n");
    return 127;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "lea 16(%rsp,%rdi,8), %rdx\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %rax, %rdi\n"
        "mov $60, %rax\n"
        "syscall\n"
    );
}
