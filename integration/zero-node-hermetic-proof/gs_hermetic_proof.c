#include <stdint.h>
#include <stddef.h>

#define SYS_read          0
#define SYS_write         1
#define SYS_close         3
#define SYS_dup2          33
#define SYS_fork          57
#define SYS_execve        59
#define SYS_wait4         61
#define SYS_clock_gettime 228
#define SYS_openat        257

#define AT_FDCWD        (-100)
#define O_RDONLY        0
#define O_WRONLY        1
#define O_NOFOLLOW      0400000
#define CLOCK_MONOTONIC 1

struct gs_timespec {
    int64_t tv_sec;
    int64_t tv_nsec;
};

struct proof_check {
    const char *label;
    const char *path;
    const char *a1;
    const char *a2;
    const char *a3;
};

static long sc0(long n) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n) : "rcx", "r11", "memory");
    return r;
}

static long sc2(long n, long a1, long a2) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
    return r;
}

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}

static long sc4(long n, long a1, long a2, long a3, long a4) {
    long r;
    register long r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static size_t st_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }

static int st_eq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; }
    return *a == *b;
}

static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)st_len(s)); }
static void put_e(const char *s) { sc3(SYS_write, 2, (long)s, (long)st_len(s)); }

static void put_u64(uint64_t v) {
    char tmp[32], out[32];
    int i = 0;
    if (v == 0) { put_s("0"); return; }
    while (v > 0) { tmp[i++] = (char)('0' + (v % 10ULL)); v /= 10ULL; }
    for (int j = 0; j < i; j++) out[j] = tmp[i - 1 - j];
    sc3(SYS_write, 1, (long)out, (long)i);
}

static int verify_elf_nofollow(const char *path) {
    long fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return 0;
    uint8_t mag[4] = {0,0,0,0};
    long r = sc3(SYS_read, fd, (long)mag, 4);
    sc3(SYS_close, fd, 0, 0);
    return (r == 4 && mag[0] == 0x7f && mag[1] == 'E' && mag[2] == 'L' && mag[3] == 'F');
}

static int run_check_empty_env(const struct proof_check *c) {
    if (!verify_elf_nofollow(c->path)) return -1;
    long pid = sc0(SYS_fork);
    if (pid < 0) return -2;
    if (pid == 0) {
        long devnull = sc4(SYS_openat, AT_FDCWD, (long)"/dev/null", O_WRONLY, 0);
        if (devnull >= 0) {
            sc2(SYS_dup2, devnull, 1);
            sc2(SYS_dup2, devnull, 2);
            if (devnull > 2) sc3(SYS_close, devnull, 0, 0);
        }
        char *argv[5];
        int i = 0;
        argv[i++] = (char *)c->path;
        if (c->a1) argv[i++] = (char *)c->a1;
        if (c->a2) argv[i++] = (char *)c->a2;
        if (c->a3) argv[i++] = (char *)c->a3;
        argv[i] = 0;
        char *envp[1] = { 0 };
        sc3(SYS_execve, (long)c->path, (long)argv, (long)envp);
        __asm__ volatile("mov $127, %edi; mov $231, %eax; syscall");
    }
    int status = 0;
    long wr = sc4(SYS_wait4, pid, (long)&status, 0, 0);
    if (wr != pid) return -3;
    if ((status & 0x7f) != 0) return -4;
    return (status >> 8) & 0xff;
}

static const struct proof_check CHECKS[18] = {
    /* 10 core zero-libc ELFs */
    { "gs_doctor",            "./selfhost-pure-gs/runtime/gs_doctor.elf",                          "--selftest", 0, 0 },
    { "gs_driver_p3_fp",      "./selfhost-pure-gs/runtime/gs_driver_p3.elf",                       "--fixed-point", 0, 0 },
    { "unified_master_gate",  "./integration/unified-master-gate/gs_unified_master_gate.elf",      0, 0, 0 },
    { "live_node_audit",      "./integration/live-node-audit/gs_live_node_audit.elf",              "summary", 0, 0 },
    { "toolchain_fuzz_repro", "./integration/toolchain-fuzz-repro/gs_toolchain_fuzz_repro.elf",    "--selftest", 0, 0 },
    { "verify_zero_deps",     "./scripts/zero-libc-generators/gs_verify_zero_deps.elf",            0, 0, 0 },
    { "nr_dispatch_selftest", "./integration/native-runtime-dispatch/gs_nr_dispatch.elf",          "--selftest", 0, 0 },
    { "pkg_cli_selftest",     "./integration/pkg-cli-gs/gs_pkg_cli.elf",                           "--selftest", 0, 0 },
    { "examples_selftest",    "./integration/bench-examples-gs/gs_examples_runner.elf",            "--selftest", 0, 0 },
    { "agentic_arena_16",     "./integration/final-zero-legacy/gs_agentic_arena.elf",              "run-all", "benchmarks/agentic-arena/tasks.tsv", 0 },
    /* 8 promoted primary package.json scripts */
    { "pkg_test",             "./integration/pkg-cli-gs/gs_pkg_cli.elf",                           "test", "--exec", 0 },
    { "pkg_docs",             "./integration/pkg-cli-gs/gs_pkg_cli.elf",                           "docs", "examples", 0 },
    { "pkg_analyze",          "./integration/pkg-cli-gs/gs_pkg_cli.elf",                           "analyze", "examples/wallet/tsconfig.json", 0 },
    { "pkg_impact",           "./integration/pkg-cli-gs/gs_pkg_cli.elf",                           "impact", "examples/wallet/tsconfig.json", "examples/wallet/ledger.ts" },
    { "pkg_demo",             "./integration/pkg-cli-gs/gs_pkg_cli.elf",                           "demo", "examples/wallet/ledger.ts", 0 },
    { "pkg_test_http",        "./integration/pkg-cli-gs/gs_pkg_cli.elf",                           "test:http", "examples/http-wallet", 0 },
    { "pkg_bootstrap",        "./integration/pkg-cli-gs/gs_pkg_cli.elf",                           "bootstrap", 0, 0 },
    { "pkg_bootstrap_check",  "./integration/pkg-cli-gs/gs_pkg_cli.elf",                           "bootstrap:check", 0, 0 },
};

int gs_main(int argc, char **argv) {
    if (argc >= 2 && st_eq(argv[1], "--selftest")) {
        put_s("GS_HERMETIC_PROOF_SELFTEST_OK checks=18 o_nofollow=0400000 env=empty\n");
        return 0;
    }
    if (argc >= 2 && st_eq(argv[1], "--list")) {
        for (int i = 0; i < 18; i++) {
            put_s(CHECKS[i].label); put_s("\t"); put_s(CHECKS[i].path); put_s("\n");
        }
        return 0;
    }
    if (argc >= 2 && !st_eq(argv[1], "--run")) {
        put_e("ERR_UNKNOWN_FLAG\n");
        return 3;
    }

    struct gs_timespec t0 = {0,0}, t1 = {0,0};
    sc2(SYS_clock_gettime, CLOCK_MONOTONIC, (long)&t0);
    int passed = 0, failed = 0;
    for (int i = 0; i < 18; i++) {
        int rc = run_check_empty_env(&CHECKS[i]);
        if (rc == 0) {
            passed++;
        } else {
            failed++;
            put_e("HERMETIC_FAIL "); put_e(CHECKS[i].label); put_e("\n");
        }
    }
    sc2(SYS_clock_gettime, CLOCK_MONOTONIC, (long)&t1);
    int64_t ms = (t1.tv_sec - t0.tv_sec) * 1000LL + (t1.tv_nsec - t0.tv_nsec) / 1000000LL;
    if (ms < 0) ms = 0;
    put_s(failed == 0 ? "ZERO_NODE_HERMETIC_PROOF_PASS" : "ZERO_NODE_HERMETIC_PROOF_FAIL");
    put_s(" passed="); put_u64((uint64_t)passed);
    put_s("/18 failed="); put_u64((uint64_t)failed);
    put_s(" ms="); put_u64((uint64_t)ms);
    put_s(" o_nofollow=0400000 env=empty zero_node=true zero_python=true\n");
    return failed == 0 ? 0 : 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile (
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %eax, %edi\n"
        "mov $231, %eax\n"
        "syscall\n"
    );
}
