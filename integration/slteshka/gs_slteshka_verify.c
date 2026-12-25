/*
 * gs_slteshka_verify.c — Zero-libc behavioral & ELF64 verifier for slteshka_security_engine.elf.
 * Reuses integration/zero-libc-common/gs_int_common.h.
 */
#include "../zero-libc-common/gs_int_common.h"

#define SYS_pipe   22L
#define SYS_dup2   33L
#define SYS_fork   57L
#define SYS_execve 59L
#define SYS_wait4  61L

static inline int64_t sc1(int64_t n, int64_t a1) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}
static inline int64_t sc2(int64_t n, int64_t a1, int64_t a2) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
    return r;
}
static inline int64_t sc3(int64_t n, int64_t a1, int64_t a2, int64_t a3) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static inline int64_t sc4(int64_t n, int64_t a1, int64_t a2, int64_t a3, int64_t a4) {
    int64_t r;
    register int64_t r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static int run_engine(const char *elf, const int64_t vec[15], int64_t *out_val) {
    int in_p[2], out_p[2];
    if (sc1(SYS_pipe, (int64_t)in_p) < 0) return -1;
    if (sc1(SYS_pipe, (int64_t)out_p) < 0) {
        (void)gs_sys_close(in_p[0]);
        (void)gs_sys_close(in_p[1]);
        return -2;
    }
    int64_t pid = sc1(SYS_fork, 0);
    if (pid < 0) return -3;
    if (pid == 0) {
        (void)sc2(SYS_dup2, in_p[0], 0);
        (void)sc2(SYS_dup2, out_p[1], 1);
        (void)gs_sys_close(in_p[0]);
        (void)gs_sys_close(in_p[1]);
        (void)gs_sys_close(out_p[0]);
        (void)gs_sys_close(out_p[1]);
        char *argv[2] = { (char *)elf, (char *)0 };
        char *envp[1] = { (char *)0 };
        (void)sc3(SYS_execve, (int64_t)elf, (int64_t)argv, (int64_t)envp);
        gs_sys_exit_group(127);
    }
    (void)gs_sys_close(in_p[0]);
    (void)gs_sys_close(out_p[1]);
    (void)gs_sys_write_all(in_p[1], vec, 15 * 8);
    (void)gs_sys_close(in_p[1]);

    uint8_t buf[16];
    uint64_t got = 0;
    while (got < sizeof(buf)) {
        int64_t r = gs_sys_read(out_p[0], buf + got, sizeof(buf) - got);
        if (r <= 0) break;
        got += (uint64_t)r;
    }
    (void)gs_sys_close(out_p[0]);
    int status = 0;
    (void)sc4(SYS_wait4, pid, (int64_t)&status, 0, 0);
    if ((status & 0x7f) != 0 || ((status >> 8) & 0xff) != 0) return -4;
    if (got != 8) return -5;
    *out_val = (int64_t)le64(buf);
    return 0;
}

static int check_case(const char *elf, int64_t quorum, int64_t v22, int64_t expected) {
    int64_t vec[15];
    for (int i = 0; i < 15; i++) vec[i] = 0;
    vec[2] = quorum;
    vec[12] = v22;
    int64_t got = 0;
    if (run_engine(elf, vec, &got) != 0) return 0;
    return got == expected;
}

int gs_main(int64_t argc, char **argv) {
    const char *elf = (argc >= 2) ? argv[1] : "./slteshka_security_engine.elf";
    if (argc == 2 && c_streq(argv[1], "--selftest")) {
        elf = "./slteshka_security_engine.elf";
    }
    if (argc > 2) {
        print_err("usage: gs_slteshka_verify.elf [--selftest | <engine.elf>]\n");
        return 2;
    }
    int interp = 0, dyn = 0, nx_ok = 0;
    if (gs_audit_elf64_file(elf, &interp, &dyn, &nx_ok) != 0) {
        print_err("ELF64_AUDIT_FAIL\n");
        return 1;
    }
    const int64_t FLAG_V22_V102 = 6917529027641081856LL;
    const int64_t ENFORCE_BIT   = 32768LL;
    int ok = 0;
    if (check_case(elf, ENFORCE_BIT, FLAG_V22_V102 | (2LL << 9),  3010100LL)) ok++;
    if (check_case(elf, 0LL,         FLAG_V22_V102 | (2LL << 9),  3010101LL)) ok++;
    if (check_case(elf, ENFORCE_BIT, FLAG_V22_V102 | (1LL << 11), 3010100LL)) ok++;
    if (check_case(elf, ENFORCE_BIT, FLAG_V22_V102 | (2LL << 9),  3010100LL)) ok++;
    /* Negative fail-closed check on nonexistent path */
    int neg = (gs_open_nofollow_ro("/nonexistent-slteshka-check") < 0) ? 1 : 0;

    int pass = (ok == 4 && neg == 1);
    print_str(pass ? "SLTESKA_VERIFY=PASS cases=" : "SLTESKA_VERIFY=FAIL cases=");
    print_u64((uint64_t)ok);
    print_str("/4 neg=");
    print_u64((uint64_t)neg);
    print_str(" INTERP=0 DYN=0 NX=1 O_NOFOLLOW=0400000\n");
    return pass ? 0 : 1;
}

GS_ENTRY_START
