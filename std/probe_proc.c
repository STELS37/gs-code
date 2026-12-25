/* Zero-libc freestanding integration test for std/proc syscall ABI.
 * Exercises Linux x86-64: pipe2(293), fork(57), dup2(33), execve(59),
 * wait4(61), kill(62), exit_group(231), close(3), read(0), write(1), nanosleep(35).
 * Tests:
 *   1. Spawn /bin/echo with pipe2 stdout capture, verify output + WIFEXITED + WEXITSTATUS==0
 *   2. Spawn /bin/false, verify WIFEXITED + WEXITSTATUS==1
 *   3. Spawn /bin/sleep 30, poll wait4(WNOHANG)==0, timeout->kill(SIGKILL), verify WIFSIGNALED + WTERMSIG==9
 *   4. Reject invalid execve path cleanly (child exit 127)
 */
typedef unsigned long u64;
typedef long i64;
typedef int i32;

#define SYS_READ       0L
#define SYS_WRITE      1L
#define SYS_CLOSE      3L
#define SYS_DUP2       33L
#define SYS_NANOSLEEP  35L
#define SYS_FORK       57L
#define SYS_EXECVE     59L
#define SYS_WAIT4      61L
#define SYS_KILL       62L
#define SYS_EXIT_GROUP 231L
#define SYS_PIPE2      293L

#define O_CLOEXEC      02000000
#define WNOHANG        1
#define SIGKILL        9

#define GS_WTERMSIG(s)     ((s) & 0x7f)
#define GS_WIFEXITED(s)    (GS_WTERMSIG(s) == 0)
#define GS_WIFSIGNALED(s)  (GS_WTERMSIG(s) > 0 && GS_WTERMSIG(s) < 0x7f)
#define GS_WEXITSTATUS(s)  (((s) & 0xff00) >> 8)

static i64 sc1(i64 n, i64 a1) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}
static i64 sc2(i64 n, i64 a1, i64 a2) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
    return r;
}
static i64 sc3(i64 n, i64 a1, i64 a2, i64 a3) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static i64 sc4(i64 n, i64 a1, i64 a2, i64 a3, i64 a4) {
    i64 r;
    register i64 r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static u64 cstr_len(const char *s) {
    u64 i = 0;
    while (s[i]) i++;
    return i;
}

static int str_eq(const char *a, const char *b, u64 n) {
    for (u64 i = 0; i < n; i++) {
        if (a[i] != b[i]) return 0;
    }
    return b[n] == '\0';
}

static void write_str(int fd, const char *s) {
    sc3(SYS_WRITE, fd, (i64)s, (i64)cstr_len(s));
}

struct timespec_min {
    i64 tv_sec;
    i64 tv_nsec;
};

static int spawn_capture(const char *path, char *const argv[], char *out, u64 cap, u64 *out_len, i32 *out_status) {
    i32 fds[2];
    if (sc2(SYS_PIPE2, (i64)fds, O_CLOEXEC) != 0) return -1;
    i64 pid = sc1(SYS_FORK, 0);
    if (pid < 0) {
        sc1(SYS_CLOSE, fds[0]);
        sc1(SYS_CLOSE, fds[1]);
        return -2;
    }
    if (pid == 0) {
        sc1(SYS_CLOSE, fds[0]);
        if (sc2(SYS_DUP2, fds[1], 1) < 0) sc1(SYS_EXIT_GROUP, 126);
        sc1(SYS_CLOSE, fds[1]);
        char *const envp[] = { (char *)0 };
        sc3(SYS_EXECVE, (i64)path, (i64)argv, (i64)envp);
        sc1(SYS_EXIT_GROUP, 127);
    }
    sc1(SYS_CLOSE, fds[1]);
    u64 pos = 0;
    while (pos + 1 < cap) {
        i64 n = sc3(SYS_READ, fds[0], (i64)(out + pos), (i64)(cap - 1 - pos));
        if (n <= 0) break;
        pos += (u64)n;
    }
    out[pos] = '\0';
    sc1(SYS_CLOSE, fds[0]);
    *out_len = pos;
    i32 st = 0;
    if (sc4(SYS_WAIT4, pid, (i64)&st, 0, 0) != pid) return -3;
    *out_status = st;
    return 0;
}

int probe_main(void) {
    char buf[128];
    u64 n = 0;
    i32 st = 0;
    int passed = 0;

    /* 1. echo hello -> stdout="hello\n", exit=0 */
    {
        char *const argv[] = { (char *)"/bin/echo", (char *)"GS_PROC_OK", (char *)0 };
        if (spawn_capture("/bin/echo", argv, buf, sizeof(buf), &n, &st) == 0 &&
            n == 11 && str_eq(buf, "GS_PROC_OK\n", 11) &&
            GS_WIFEXITED(st) && GS_WEXITSTATUS(st) == 0) {
            passed++;
        } else {
            write_str(2, "FAIL echo\n");
            return 1;
        }
    }

    /* 2. false -> exit=1 */
    {
        char *const argv[] = { (char *)"/bin/false", (char *)0 };
        if (spawn_capture("/bin/false", argv, buf, sizeof(buf), &n, &st) == 0 &&
            n == 0 && GS_WIFEXITED(st) && GS_WEXITSTATUS(st) == 1) {
            passed++;
        } else {
            write_str(2, "FAIL false\n");
            return 2;
        }
    }

    /* 3. sleep 30 -> WNOHANG==0, kill(SIGKILL), WIFSIGNALED && WTERMSIG==9 */
    {
        i64 pid = sc1(SYS_FORK, 0);
        if (pid < 0) return 3;
        if (pid == 0) {
            char *const argv[] = { (char *)"/bin/sleep", (char *)"30", (char *)0 };
            char *const envp[] = { (char *)0 };
            sc3(SYS_EXECVE, (i64)"/bin/sleep", (i64)argv, (i64)envp);
            sc1(SYS_EXIT_GROUP, 127);
        }
        struct timespec_min ts = { 0, 20000000 }; /* 20 ms */
        sc2(SYS_NANOSLEEP, (i64)&ts, 0);
        st = 0;
        i64 w0 = sc4(SYS_WAIT4, pid, (i64)&st, WNOHANG, 0);
        if (w0 != 0) {
            write_str(2, "FAIL wnohang\n");
            return 3;
        }
        if (sc2(SYS_KILL, pid, SIGKILL) != 0) {
            write_str(2, "FAIL kill\n");
            return 4;
        }
        st = 0;
        i64 w1 = sc4(SYS_WAIT4, pid, (i64)&st, 0, 0);
        if (w1 == pid && GS_WIFSIGNALED(st) && GS_WTERMSIG(st) == SIGKILL) {
            passed++;
        } else {
            write_str(2, "FAIL wait_sigkill\n");
            return 5;
        }
    }

    /* 4. missing binary -> exit=127 */
    {
        char *const argv[] = { (char *)"/nonexistent/gs_no_such_bin", (char *)0 };
        if (spawn_capture("/nonexistent/gs_no_such_bin", argv, buf, sizeof(buf), &n, &st) == 0 &&
            GS_WIFEXITED(st) && GS_WEXITSTATUS(st) == 127) {
            passed++;
        } else {
            write_str(2, "FAIL enoent\n");
            return 6;
        }
    }

    if (passed == 4) {
        write_str(1, "PROBE_PROC=PASS checks=4/4\n");
        return 0;
    }
    return 7;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "andq $-16, %rsp\n"
        "call probe_main\n"
        "movq %rax, %rdi\n"
        "movl $231, %eax\n"
        "syscall\n"
    );
}
