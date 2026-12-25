#include "../gs_gate_common.h"

extern i64 gs_sys_lstat(const char *path, void *statbuf);
extern void gs_sys_exit_group(i64 code) __attribute__((noreturn));

#define S_IFMT  GS_S_IFMT
#define S_IFDIR 0040000U
#define S_IFREG GS_S_IFREG
#define S_IFLNK 0120000U
#define MAX_PATH 1024

struct linux_stat_x86_64 { u8 raw[144]; };

#define stat_mode(st) gs_stat_mode((st)->raw)

static i64 sys_fork(void) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(57L) : "rcx", "r11", "memory");
    return ret;
}

static i64 sys_execve(const char *path, char *const argv[], char *const envp[]) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(59L), "D"(path), "S"(argv), "d"(envp) : "rcx", "r11", "memory");
    return ret;
}

static i64 sys_wait4(i64 pid, int *status, int options, void *rusage) {
    i64 ret;
    register i64 r10 __asm__("r10") = (i64)rusage;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(61L), "D"(pid), "S"(status), "d"((i64)options), "r"(r10) : "rcx", "r11", "memory");
    return ret;
}

#define cstr_len(s)      gs_cstr_len(s)
#define write_s(fd, s)   gs_write_cstr((fd), (s))
#define write_u64(fd, v) gs_write_u64((fd), (v))

static int join_path(char *out, u64 cap, const char *a, const char *b) {
    u64 la = cstr_len(a), lb = cstr_len(b);
    if (la + 1 + lb + 1 > cap) return -1;
    for (u64 i = 0; i < la; i++) out[i] = a[i];
    out[la] = '/';
    for (u64 i = 0; i < lb; i++) out[la + 1 + i] = b[i];
    out[la + 1 + lb] = '\0';
    return 0;
}

static void fail(i64 code, const char *msg, const char *detail) __attribute__((noreturn));
static void fail(i64 code, const char *msg, const char *detail) {
    write_s(2, "FAIL ");
    write_s(2, msg);
    if (detail && detail[0]) { write_s(2, ": "); write_s(2, detail); }
    write_s(2, "\n");
    gs_sys_exit_group(code);
}

static void run_gate(const char *label, const char *root, const char *rel_bin, const char *rel_arg) {
    char bin[MAX_PATH];
    char arg[MAX_PATH];
    if (join_path(bin, MAX_PATH, root, rel_bin) != 0) fail(8, "ERR_PATH_TOO_LONG", rel_bin);
    if (join_path(arg, MAX_PATH, root, rel_arg) != 0) fail(8, "ERR_PATH_TOO_LONG", rel_arg);

    struct linux_stat_x86_64 st;
    if (gs_sys_lstat(bin, &st) < 0) fail(7, "ERR_GATE_MISSING", bin);
    u32 fmt = stat_mode(&st) & S_IFMT;
    if (fmt == S_IFLNK) fail(4, "ERR_SYMLINK", bin);
    if (fmt != S_IFREG) fail(7, "ERR_GATE_NOT_REG", bin);

    write_s(1, "[GATE] ");
    write_s(1, label);
    write_s(1, ": ");
    i64 pid = sys_fork();
    if (pid < 0) fail(3, "ERR_FORK", label);
    if (pid == 0) {
        char *argv[3];
        char *envp[1];
        argv[0] = bin;
        argv[1] = arg;
        argv[2] = (char *)0;
        envp[0] = (char *)0;
        sys_execve(bin, argv, envp);
        gs_sys_exit_group(127);
    }
    int status = 0;
    i64 w = sys_wait4(pid, &status, 0, (void *)0);
    if (w < 0) fail(3, "ERR_WAIT4", label);
    int exited = ((status & 0x7f) == 0);
    int code = (status >> 8) & 0xff;
    if (!exited || code != 0) {
        write_s(2, "FAIL ERR_CHILD_GATE: ");
        write_s(2, label);
        write_s(2, " rc=");
        write_u64(2, (u64)code);
        write_s(2, "\n");
        gs_sys_exit_group(11);
    }
}

static u64 app_main(i64 argc, char **argv) {
    if (argc != 2) fail(2, "ERR_ARGC", "usage: gs_all_trees_master_gate.elf <repo_root>");
    const char *root = argv[1];
    if (!root || root[0] == '\0') fail(2, "ERR_EMPTY_ARG", "empty path");

    struct linux_stat_x86_64 rst;
    if (gs_sys_lstat(root, &rst) < 0) fail(3, "ERR_ROOT_MISSING", root);
    u32 rfmt = stat_mode(&rst) & S_IFMT;
    if (rfmt == S_IFLNK) fail(4, "ERR_SYMLINK", root);
    if (rfmt != S_IFDIR) fail(3, "ERR_ROOT_NOT_DIR", root);

    run_gate("subsystems", root,
             "selfhost-pure-gs/subsystems/gate/subsystems_master_gate.elf",
             "selfhost-pure-gs/subsystems");
    run_gate("integration", root,
             "integration/gate/integration_master_gate.elf",
             "integration");
    run_gate("native_app", root,
             "integration/native-app/zero-libc/native_app_manifest_gate.elf",
             "integration/native-app/zero-libc");
    run_gate("legacy_convergence", root,
             "selfhost-pure-gs/gates/legacy-convergence/legacy_convergence_master_gate.elf",
             "selfhost-pure-gs/legacy-convergence");
    run_gate("test_suites", root,
             "selfhost-pure-gs/gates/test-suites/test_suites_master_gate.elf",
             "test/zero-libc-core-suites");
    run_gate("scripts_generators", root,
             "selfhost-pure-gs/gates/scripts-generators/scripts_generators_master_gate.elf",
             "scripts/zero-libc-generators");
    run_gate("integration_legacy_js", root,
             "selfhost-pure-gs/gates/integration-legacy-js/integration_legacy_js_audit_gate.elf",
             "integration");
    run_gate("native_app_host_suite", root,
             "selfhost-pure-gs/gates/native-app-host-suite/native_app_host_suite_gate.elf",
             ".");

    write_s(1, "ALL_TREES_MASTER_GATE=PASS gates=8/8 subsystems=PASS integration=PASS native_app=PASS legacy_convergence=PASS test_suites=PASS scripts_generators=PASS integration_legacy_js=PASS native_app_host_suite=PASS zero_libc=PASS\n");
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
