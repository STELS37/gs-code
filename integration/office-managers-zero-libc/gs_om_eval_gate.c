/* Zero-libc ELF64 differential parity harness for office-managers-zero-libc batches 1..20.
 * Replaces all 20 embedded python3 parity blocks with direct syscall(execve) execution
 * under empty envp (PATH="") and O_NOFOLLOW (0400000) validation.
 */
#include "gs_om_eval_vectors.h"

typedef unsigned long u64;
typedef long i64;

#define SYS_read       0
#define SYS_write      1
#define SYS_close      3
#define SYS_pipe      22
#define SYS_dup2      33
#define SYS_fork      57
#define SYS_execve    59
#define SYS_wait4     61
#define SYS_exit_grp 231
#define SYS_openat   257

#define AT_FDCWD     (-100)
#define O_RDONLY     0
#define O_NOFOLLOW   0400000

static inline i64 sc0(i64 n) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n) : "rcx", "r11", "memory");
    return r;
}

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

static u64 slen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int seq(const char *a, const char *b) {
    while (*a && *b && *a == *b) { a++; b++; }
    return (*a == 0 && *b == 0);
}

static void wfd(int fd, const char *s, u64 n) {
    while (n > 0) {
        i64 w = sc3(SYS_write, fd, (i64)s, (i64)n);
        if (w <= 0) break;
        s += w;
        n -= (u64)w;
    }
}

static void wstr(int fd, const char *s) {
    wfd(fd, s, slen(s));
}

static void wnum(int fd, i64 v) {
    char buf[32];
    int i = 0;
    if (v < 0) {
        buf[i++] = '-';
        v = -v;
    }
    if (v == 0) {
        buf[i++] = '0';
    } else {
        char tmp[32];
        int k = 0;
        while (v > 0) {
            tmp[k++] = (char)('0' + (v % 10));
            v /= 10;
        }
        while (k > 0) buf[i++] = tmp[--k];
    }
    wfd(fd, buf, (u64)i);
}

static int parse_int(const char *s, int *ok) {
    int neg = 0;
    int v = 0;
    if (*s == '-') { neg = 1; s++; }
    if (!*s) { *ok = 0; return 0; }
    while (*s) {
        if (*s < '0' || *s > '9') { *ok = 0; return 0; }
        v = v * 10 + (*s - '0');
        s++;
    }
    *ok = 1;
    return neg ? -v : v;
}

static int build_path(char *dst, u64 cap, const char *dir, const char *sub, const char *exe) {
    u64 p = 0;
    u64 ld = slen(dir);
    u64 ls = sub ? slen(sub) : 0;
    u64 le = slen(exe);
    if (ld + (ls ? ls + 1 : 0) + 1 + le + 1 > cap) return 0;
    for (u64 i = 0; i < ld; i++) dst[p++] = dir[i];
    if (p > 0 && dst[p - 1] != '/') dst[p++] = '/';
    if (sub && ls > 0) {
        for (u64 i = 0; i < ls; i++) dst[p++] = sub[i];
        dst[p++] = '/';
    }
    for (u64 i = 0; i < le; i++) dst[p++] = exe[i];
    dst[p] = 0;
    return 1;
}

static int check_nofollow_regular(const char *path) {
    i64 fd = sc4(SYS_openat, AT_FDCWD, (i64)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return 0;
    sc1(SYS_close, fd);
    return 1;
}

static int run_eval_check(const char *path, const om_eval_vec_t *v, char *got_buf, u64 got_cap) {
    if (!check_nofollow_regular(path)) {
        return -1;
    }
    int fds[2];
    if (sc1(SYS_pipe, (i64)fds) < 0) return -2;

    i64 pid = sc0(SYS_fork);
    if (pid < 0) {
        sc1(SYS_close, fds[0]);
        sc1(SYS_close, fds[1]);
        return -3;
    }
    if (pid == 0) {
        sc1(SYS_close, fds[0]);
        sc2(SYS_dup2, fds[1], 1);
        sc1(SYS_close, fds[1]);
        const char *argv[GS_OM_EVAL_MAX_ARGS + 4];
        int k = 0;
        argv[k++] = path;
        argv[k++] = "--eval";
        argv[k++] = v->mode;
        for (int i = 0; i < v->argc; i++) argv[k++] = v->args[i];
        argv[k] = 0;
        const char *envp[2] = { "PATH=", 0 };
        sc3(SYS_execve, (i64)path, (i64)argv, (i64)envp);
        sc1(SYS_exit_grp, 127);
    }

    sc1(SYS_close, fds[1]);
    u64 off = 0;
    while (off + 1 < got_cap) {
        i64 n = sc3(SYS_read, fds[0], (i64)(got_buf + off), (i64)(got_cap - 1 - off));
        if (n <= 0) break;
        off += (u64)n;
    }
    sc1(SYS_close, fds[0]);
    got_buf[off] = 0;
    while (off > 0 && (got_buf[off - 1] == '\n' || got_buf[off - 1] == '\r' || got_buf[off - 1] == ' ' || got_buf[off - 1] == '\t')) {
        got_buf[--off] = 0;
    }

    int status = 0;
    sc4(SYS_wait4, pid, (i64)&status, 0, 0);
    if ((status & 0x7f) != 0 || ((status >> 8) & 0xff) != 0) {
        return -4;
    }
    return seq(got_buf, v->expected) ? 1 : 0;
}

static int run_batch(int bid, const char *dir, int *out_pass, int *out_fail) {
    int pass = 0, fail = 0;
    char path[512];
    char got[128];
    for (int i = 0; i < GS_OM_EVAL_VEC_COUNT; i++) {
        const om_eval_vec_t *v = &OM_EVAL_VECS[i];
        if (v->batch != bid) continue;
        if (!build_path(path, sizeof(path), dir, 0, v->exe)) {
            fail++;
            continue;
        }
        int r = run_eval_check(path, v, got, sizeof(got));
        if (r == 1) {
            pass++;
        } else {
            fail++;
            wstr(2, "FAIL batch=");
            wnum(2, bid);
            wstr(2, " exe=");
            wstr(2, v->exe);
            wstr(2, " mode=");
            wstr(2, v->mode);
            wstr(2, " exp=");
            wstr(2, v->expected);
            wstr(2, " got=");
            wstr(2, got);
            wstr(2, " rc=");
            wnum(2, r);
            wstr(2, "\n");
        }
    }
    *out_pass = pass;
    *out_fail = fail;
    return (pass > 0 && fail == 0) ? 0 : 1;
}

static int run_all(const char *root_dir) {
    int total_pass = 0, total_fail = 0;
    char bdir[512];
    for (int b = 1; b <= 20; b++) {
        const char *sub = 0;
        char sbuf[16];
        if (b >= 2) {
            int k = 0;
            sbuf[k++] = 'b'; sbuf[k++] = 'a'; sbuf[k++] = 't'; sbuf[k++] = 'c'; sbuf[k++] = 'h';
            if (b >= 10) sbuf[k++] = (char)('0' + (b / 10));
            sbuf[k++] = (char)('0' + (b % 10));
            sbuf[k] = 0;
            sub = sbuf;
        }
        if (!build_path(bdir, sizeof(bdir), root_dir, sub, "")) {
            total_fail++;
            continue;
        }
        u64 bl = slen(bdir);
        if (bl > 1 && bdir[bl - 1] == '/') bdir[bl - 1] = 0;
        int bp = 0, bf = 0;
        run_batch(b, bdir, &bp, &bf);
        total_pass += bp;
        total_fail += bf;
    }
    wstr(1, "OM_EVAL_GATE_ALL pass=");
    wnum(1, total_pass);
    wstr(1, " fail=");
    wnum(1, total_fail);
    wstr(1, " total=");
    wnum(1, total_pass + total_fail);
    wstr(1, " batches=20 o_nofollow=0400000 env=empty\n");
    return (total_pass == GS_OM_EVAL_VEC_COUNT && total_fail == 0) ? 0 : 1;
}

static int run_self_test_negative(void) {
    int ok = 0;
    char got[64];
    /* 1. Missing binary must be rejected (-1 via O_NOFOLLOW openat) */
    om_eval_vec_t dummy = {1, "nonexistent_verify.elf", "price", "0", 0, {0}};
    if (run_eval_check("/nonexistent_om_eval_gate_target.elf", &dummy, got, sizeof(got)) == -1) ok++;
    /* 2. Invalid batch ID must fail */
    int p = 0, f = 0;
    if (run_batch(999, ".", &p, &f) != 0 && p == 0) ok++;
    /* 3. Vector count sanity */
    if (GS_OM_EVAL_VEC_COUNT == 347) ok++;
    wstr(1, "OM_EVAL_GATE_NEG=");
    wnum(1, ok);
    wstr(1, "/3 ");
    wstr(1, (ok == 3) ? "PASS\n" : "FAIL\n");
    return (ok == 3) ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && seq(argv[1], "--json")) {
        wstr(1, "{\"gate\":\"gs_om_eval_gate\",\"batches\":20,\"vectors\":");
        wnum(1, GS_OM_EVAL_VEC_COUNT);
        wstr(1, ",\"o_nofollow\":\"0400000\",\"env\":\"empty\",\"libc\":false}\n");
        return 0;
    }
    if (argc == 2 && seq(argv[1], "--self-test-negative")) {
        return run_self_test_negative();
    }
    if (argc == 3 && seq(argv[1], "--all")) {
        return run_all(argv[2]);
    }
    if (argc == 4 && seq(argv[1], "--batch")) {
        int ok = 0;
        int bid = parse_int(argv[2], &ok);
        if (!ok || bid < 1 || bid > 20) {
            wstr(2, "invalid batch id\n");
            return 2;
        }
        int bp = 0, bf = 0;
        int rc = run_batch(bid, argv[3], &bp, &bf);
        wstr(1, "OM_EVAL_GATE batch=");
        wnum(1, bid);
        wstr(1, " pass=");
        wnum(1, bp);
        wstr(1, " fail=");
        wnum(1, bf);
        wstr(1, " total=");
        wnum(1, bp + bf);
        wstr(1, " o_nofollow=0400000 env=empty\n");
        return rc;
    }
    wstr(2, "usage: gs_om_eval_gate.elf --batch <1..20> <dir> | --all <root_dir> | --json | --self-test-negative\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "xor %rbp, %rbp\n"
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %eax, %edi\n"
        "mov $231, %eax\n"
        "syscall\n"
    );
}
