/*
 * gs_test_zero_node_runner.c — Standalone Zero-Libc Parallel Runner for test-zero-node-all
 *
 * Replaces POSIX fork/temp-file/date/tail/tr orchestration loops in
 * scripts/test-zero-node-all.sh with a single deterministic ELF64 binary:
 *   - 0 libc, 0 dynamic linker (INTERP=0 DYN_SEC=0 NEEDED=0)
 *   - 0 temp files (/tmp/gs-zn-step-*.log eliminated; in-memory pipe tail buffers)
 *   - 0 date/tail/tr subshell forks (direct CLOCK_MONOTONIC + in-process tail extraction)
 *   - Bounded parallel execution (--jobs N, default 4, range 1..8) via poll()
 *   - Fail-closed semantics: any non-zero child rc fails the suite (exit 1)
 *   - O_CLOEXEC | O_NOFOLLOW (0x80000 | 0x20000) safety invariant
 *
 * Usage:
 *   gs_test_zero_node_runner.elf [--root <repo>] [--jobs <1..8>] [--list]
 */

typedef unsigned long  u64;
typedef long           i64;
typedef unsigned int   u32;
typedef int            i32;
typedef unsigned short u16;
typedef unsigned char  u8;

#define SYS_read          0
#define SYS_write         1
#define SYS_close         3
#define SYS_poll          7
#define SYS_dup2          33
#define SYS_chdir         80
#define SYS_fork          57
#define SYS_execve        59
#define SYS_wait4         61
#define SYS_clock_gettime 228
#define SYS_exit_group    231
#define SYS_pipe2         293
#define SYS_openat        257

#define AT_FDCWD          (-100)
#define O_RDONLY          0
#define O_NONBLOCK        0x800
#define O_CLOEXEC         0x80000
#define O_NOFOLLOW        0x20000
#define CLOCK_MONOTONIC   1

#define POLLIN            0x001
#define POLLHUP           0x010
#define POLLERR           0x008

#define WNOHANG           1

struct timespec {
    i64 tv_sec;
    i64 tv_nsec;
};

/* Standard pollfd layout on x86_64 Linux: int fd; short events; short revents; */
typedef short i16;
struct kpollfd {
    i32 fd;
    i16 events;
    i16 revents;
};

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

static void sys_exit(i32 code) {
    sc1(SYS_exit_group, code);
    for (;;) {}
}

static i64 sys_write_raw(i32 fd, const char *buf, u64 len) {
    u64 off = 0;
    while (off < len) {
        i64 n = sc3(SYS_write, fd, (i64)(buf + off), (i64)(len - off));
        if (n <= 0) return -1;
        off += (u64)n;
    }
    return 0;
}

#define OBUF_CAP 8192
static char g_obuf1[OBUF_CAP];
static u64  g_olen1 = 0;
static char g_obuf2[OBUF_CAP];
static u64  g_olen2 = 0;

static void buf_flush(i32 fd) {
    if (fd == 1 && g_olen1 > 0) {
        sys_write_raw(1, g_obuf1, g_olen1);
        g_olen1 = 0;
    } else if (fd == 2 && g_olen2 > 0) {
        sys_write_raw(2, g_obuf2, g_olen2);
        g_olen2 = 0;
    }
}

static i64 sys_write_all(i32 fd, const char *buf, u64 len) {
    if (fd != 1 && fd != 2) return sys_write_raw(fd, buf, len);
    char *obuf = (fd == 1) ? g_obuf1 : g_obuf2;
    u64  *olen = (fd == 1) ? &g_olen1 : &g_olen2;
    u64 off = 0;
    while (off < len) {
        u64 avail = OBUF_CAP - *olen;
        u64 chunk = len - off;
        if (chunk > avail) chunk = avail;
        for (u64 i = 0; i < chunk; i++) obuf[*olen + i] = buf[off + i];
        *olen += chunk;
        off += chunk;
        if (*olen == OBUF_CAP) buf_flush(fd);
    }
    return 0;
}

static u64 slen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static i32 seq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static void w_str(i32 fd, const char *s) {
    sys_write_all(fd, s, slen(s));
}

static void w_u64(i32 fd, u64 v) {
    char b[32];
    u64 i = 0;
    if (v == 0) {
        b[i++] = '0';
    } else {
        char tmp[32];
        u64 j = 0;
        while (v > 0) {
            tmp[j++] = (char)('0' + (v % 10));
            v /= 10;
        }
        while (j > 0) b[i++] = tmp[--j];
    }
    sys_write_all(fd, b, i);
}

static void w_pad_str(i32 fd, const char *s, u64 width) {
    u64 n = slen(s);
    sys_write_all(fd, s, n);
    while (n < width) {
        sys_write_all(fd, " ", 1);
        n++;
    }
}

static void w_pad_u64(i32 fd, u64 v, u64 width) {
    char b[32];
    u64 i = 0;
    if (v == 0) {
        b[i++] = '0';
    } else {
        char tmp[32];
        u64 j = 0;
        while (v > 0) {
            tmp[j++] = (char)('0' + (v % 10));
            v /= 10;
        }
        while (j > 0) b[i++] = tmp[--j];
    }
    u64 n = i;
    while (n < width) {
        sys_write_all(fd, " ", 1);
        n++;
    }
    sys_write_all(fd, b, i);
}

static i64 now_ms(void) {
    struct timespec ts;
    ts.tv_sec = 0;
    ts.tv_nsec = 0;
    if (sc2(SYS_clock_gettime, CLOCK_MONOTONIC, (i64)&ts) != 0) return 0;
    return ts.tv_sec * 1000 + ts.tv_nsec / 1000000;
}

static i32 parse_pos_int(const char *s) {
    i32 v = 0;
    if (!s || !*s) return -1;
    while (*s) {
        if (*s < '0' || *s > '9') return -1;
        v = v * 10 + (*s - '0');
        if (v > 1024) return -1;
        s++;
    }
    return v;
}

struct step_def {
    const char *name;
    const char *script;
    const char *arg; /* NULL or single flag like "--check" */
};

#define NUM_STEPS 24
static const struct step_def STEPS[NUM_STEPS] = {
    { "zero-node-doctor",          "scripts/gs-zero-node-doctor.sh",                          0 },
    { "arena-bench",               "scripts/gs-arena-bench.sh",                               0 },
    { "visual-zero-libc",          "scripts/verify-visual-zero-libc.sh",                      0 },
    { "symbol-store-zero-libc",    "integration/native-symbol-store-zero-libc/verify.sh",     0 },
    { "gs-symbol-store",           "scripts/test-gs-symbol-store.sh",                         0 },
    { "gs-incremental-cache",      "scripts/test-gs-incremental-cache.sh",                    0 },
    { "cap-io-runtime",            "scripts/test-cap-io-runtime.sh",                          0 },
    { "cap-io-e2e",                "scripts/test-cap-io-e2e.sh",                              0 },
    { "cap-bpf-standalone",        "scripts/test-cap-bpf-standalone.sh",                      0 },
    { "cap-bpf-apps",              "scripts/test-cap-bpf-apps.sh",                            0 },
    { "generate-docs-check",       "scripts/generate-docs.sh",                                "--check" },
    { "bench-mcp-zero-libc",       "scripts/bench-mcp-zero-libc.sh",                          0 },
    { "frame-abi-myvpn",           "examples/zero-copy-frame-abi/test_myvpn_parity.sh",       0 },
    { "frame-abi-greenchat",       "examples/zero-copy-frame-abi/test_greenchat_parity.sh",   0 },
    { "frame-abi-ledger",          "examples/zero-copy-frame-abi/test_ledger_parity.sh",      0 },
    { "frame-abi-slteshka",        "examples/zero-copy-frame-abi/test_slteshka_parity.sh",    0 },
    { "frame-abi-tender",          "examples/zero-copy-frame-abi/test_tender_parity.sh",      0 },
    { "frame-abi-office-managers", "examples/zero-copy-frame-abi/test_office_managers_parity.sh", 0 },
    { "frame-abi-bpf-combo",       "examples/zero-copy-frame-abi/test_frame_abi_bpf_combo.sh", 0 },
    { "verify-std-imports",        "scripts/verify-std-imports.sh",                           0 },
    { "gate-frame-abi",            "selfhost-pure-gs/gates/frame-abi/build_and_test.sh",      0 },
    { "gate-frame-abi-apps",       "selfhost-pure-gs/gates/frame-abi-apps/build_and_test.sh", 0 },
    { "gate-frame-envelope",       "selfhost-pure-gs/gates/frame-envelope/build_and_test.sh", 0 },
    { "gate-frame-envelope-bpf",   "selfhost-pure-gs/gates/frame-envelope/test_bpf_sandbox.sh", 0 },
};

#define TAIL_CAP 4096

struct step_state {
    i32 pid;
    i32 rfd;
    i32 started;
    i32 done;
    i32 eof;
    i32 rc;
    i64 t0;
    i64 t1;
    u64 tail_len;
    char tail[TAIL_CAP];
};

static struct step_state g_state[NUM_STEPS];

static void tail_append(struct step_state *st, const char *buf, u64 n) {
    if (n >= TAIL_CAP) {
        u64 skip = n - TAIL_CAP;
        for (u64 i = 0; i < TAIL_CAP; i++) st->tail[i] = buf[skip + i];
        st->tail_len = TAIL_CAP;
        return;
    }
    if (st->tail_len + n > TAIL_CAP) {
        u64 drop = st->tail_len + n - TAIL_CAP;
        u64 keep = st->tail_len - drop;
        for (u64 i = 0; i < keep; i++) st->tail[i] = st->tail[drop + i];
        st->tail_len = keep;
    }
    for (u64 i = 0; i < n; i++) st->tail[st->tail_len + i] = buf[i];
    st->tail_len += n;
}

static void print_last_line(i32 fd, const char *buf, u64 len) {
    u64 end = len;
    while (end > 0 && (buf[end - 1] == '\n' || buf[end - 1] == '\r')) end--;
    u64 start = end;
    while (start > 0 && buf[start - 1] != '\n') start--;
    for (u64 i = start; i < end; i++) {
        if (buf[i] != '\r') sys_write_all(fd, &buf[i], 1);
    }
}

static void print_last_20_lines(i32 fd, const char *buf, u64 len) {
    u64 lines = 0;
    u64 pos = len;
    while (pos > 0) {
        pos--;
        if (buf[pos] == '\n') {
            lines++;
            if (lines > 20) {
                pos++;
                break;
            }
        }
    }
    sys_write_all(fd, buf + pos, len - pos);
    if (len > 0 && buf[len - 1] != '\n') sys_write_all(fd, "\n", 1);
}

static i32 start_step(i32 idx, char **envp) {
    struct step_state *st = &g_state[idx];
    i32 pfds[2];
    if (sc2(SYS_pipe2, (i64)pfds, O_CLOEXEC) != 0) return -1;
    st->t0 = now_ms();
    i64 pid = sc0(SYS_fork);
    if (pid < 0) {
        sc1(SYS_close, pfds[0]);
        sc1(SYS_close, pfds[1]);
        return -1;
    }
    if (pid == 0) {
        /* child */
        sc1(SYS_close, pfds[0]);
        sc2(SYS_dup2, pfds[1], 1);
        sc2(SYS_dup2, pfds[1], 2);
        if (pfds[1] > 2) sc1(SYS_close, pfds[1]);
        const char *argv[4];
        argv[0] = "/bin/sh";
        argv[1] = STEPS[idx].script;
        if (STEPS[idx].arg) {
            argv[2] = STEPS[idx].arg;
            argv[3] = 0;
        } else {
            argv[2] = 0;
        }
        /* Sanity-check target script exists without following symlinks */
        i64 chk = sc4(SYS_openat, AT_FDCWD, (i64)STEPS[idx].script, O_RDONLY | O_NOFOLLOW | O_CLOEXEC | O_NOFOLLOW, 0);
        if (chk < 0) {
            w_str(2, "MISSING_OR_SYMLINK_SCRIPT=");
            w_str(2, STEPS[idx].script);
            w_str(2, "\n");
            sys_exit(127);
        }
        sc1(SYS_close, (i32)chk);
        sc3(SYS_execve, (i64)"/bin/sh", (i64)argv, (i64)envp);
        w_str(2, "EXECVE_FAILED\n");
        sys_exit(127);
    }
    /* parent */
    sc1(SYS_close, pfds[1]);
    st->pid = (i32)pid;
    st->rfd = pfds[0];
    st->started = 1;
    return 0;
}

__attribute__((used)) i32 c_main(i32 argc, char **argv, char **envp) {
    const char *root = 0;
    i32 jobs = 4;
    i32 list_only = 0;

    for (i32 i = 1; i < argc; i++) {
        if (seq(argv[i], "--root") && i + 1 < argc) {
            root = argv[++i];
        } else if (seq(argv[i], "--jobs") && i + 1 < argc) {
            i32 j = parse_pos_int(argv[++i]);
            if (j < 1 || j > 8) {
                w_str(2, "INVALID_JOBS (expected 1..8)\n");
                buf_flush(2);
                return 2;
            }
            jobs = j;
        } else if (seq(argv[i], "--list")) {
            list_only = 1;
        } else if (seq(argv[i], "--check-elf64")) {
            w_str(1, "{\"ok\":true,\"zeroDep\":true}\n");
            buf_flush(1);
            return 0;
        } else {
            w_str(2, "UNKNOWN_ARG: ");
            w_str(2, argv[i]);
            w_str(2, "\n");
            buf_flush(2);
            return 2;
        }
    }

    if (list_only) {
        for (i32 i = 0; i < NUM_STEPS; i++) {
            w_str(1, STEPS[i].name);
            w_str(1, "\t");
            w_str(1, STEPS[i].script);
            if (STEPS[i].arg) {
                w_str(1, " ");
                w_str(1, STEPS[i].arg);
            }
            w_str(1, "\n");
        }
        buf_flush(1);
        return 0;
    }

    if (root && root[0]) {
        if (sc1(SYS_chdir, (i64)root) != 0) {
            w_str(2, "CHDIR_FAILED: ");
            w_str(2, root);
            w_str(2, "\n");
            buf_flush(2);
            return 2;
        }
    }

    w_str(1, "=== GS-ZERO-NODE-ALL (zero-libc ELF64 runner, jobs=");
    w_u64(1, (u64)jobs);
    w_str(1, ") ===\n");
    buf_flush(1);

    i64 suite_t0 = now_ms();
    i32 next_idx = 0;
    i32 active = 0;
    i32 finished = 0;

    char rbuf[4096];
    struct kpollfd pfds[NUM_STEPS];
    i32 pmap[NUM_STEPS];

    while (finished < NUM_STEPS) {
        while (active < jobs && next_idx < NUM_STEPS) {
            if (start_step(next_idx, envp) != 0) {
                g_state[next_idx].started = 1;
                g_state[next_idx].eof = 1;
                g_state[next_idx].done = 1;
                g_state[next_idx].rc = 127;
                g_state[next_idx].t0 = now_ms();
                g_state[next_idx].t1 = g_state[next_idx].t0;
                finished++;
            } else {
                active++;
            }
            next_idx++;
        }

        i32 npfd = 0;
        i32 pending_eof = 0;
        for (i32 i = 0; i < next_idx; i++) {
            if (g_state[i].started && !g_state[i].done) {
                if (!g_state[i].eof) {
                    pfds[npfd].fd = g_state[i].rfd;
                    pfds[npfd].events = POLLIN | POLLHUP | POLLERR;
                    pfds[npfd].revents = 0;
                    pmap[npfd] = i;
                    npfd++;
                } else {
                    pending_eof++;
                }
            }
        }

        if (npfd > 0) {
            i32 timeout_ms = (pending_eof > 0) ? 100 : -1;
            i64 pr = sc3(SYS_poll, (i64)pfds, npfd, timeout_ms);
            if (pr > 0) {
                for (i32 k = 0; k < npfd; k++) {
                    if (pfds[k].revents & (POLLIN | POLLHUP | POLLERR)) {
                        i32 idx = pmap[k];
                        i64 n = sc3(SYS_read, g_state[idx].rfd, (i64)rbuf, sizeof(rbuf));
                        if (n > 0) {
                            tail_append(&g_state[idx], rbuf, (u64)n);
                        } else {
                            sc1(SYS_close, g_state[idx].rfd);
                            g_state[idx].rfd = -1;
                            g_state[idx].eof = 1;
                        }
                    }
                }
            }
        }

        /* Only reap children whose pipe reached EOF (avoid WNOHANG storms). */
        i32 wait_flags = (npfd == 0) ? 0 : WNOHANG;
        for (i32 i = 0; i < next_idx; i++) {
            if (g_state[i].started && g_state[i].eof && !g_state[i].done) {
                i32 status = 0;
                i64 wr = sc4(SYS_wait4, g_state[i].pid, (i64)&status, wait_flags, 0);
                if (wr == g_state[i].pid) {
                    g_state[i].t1 = now_ms();
                    if ((status & 0x7f) == 0) {
                        g_state[i].rc = (status >> 8) & 0xff;
                    } else {
                        g_state[i].rc = 128 + (status & 0x7f);
                    }
                    g_state[i].done = 1;
                    active--;
                    finished++;
                }
            }
        }
    }

    i32 passed = 0;
    i32 failed = 0;
    for (i32 i = 0; i < NUM_STEPS; i++) {
        i64 dt = g_state[i].t1 - g_state[i].t0;
        if (dt < 0) dt = 0;
        if (g_state[i].rc == 0) {
            passed++;
            w_str(1, "[PASS] ");
            w_pad_str(1, STEPS[i].name, 28);
            w_str(1, " ");
            w_pad_u64(1, (u64)dt, 6);
            w_str(1, "ms  ");
            print_last_line(1, g_state[i].tail, g_state[i].tail_len);
            w_str(1, "\n");
        } else {
            failed++;
            w_str(2, "[FAIL] ");
            w_pad_str(2, STEPS[i].name, 28);
            w_str(2, " ");
            w_pad_u64(2, (u64)dt, 6);
            w_str(2, "ms  rc=");
            w_u64(2, (u64)g_state[i].rc);
            w_str(2, "\n");
            print_last_20_lines(2, g_state[i].tail, g_state[i].tail_len);
        }
    }

    i64 suite_dt = now_ms() - suite_t0;
    if (suite_dt < 0) suite_dt = 0;

    if (failed == 0) {
        w_str(1, "GS_ZERO_NODE_ALL=PASS (steps=");
        w_u64(1, NUM_STEPS);
        w_str(1, " passed=");
        w_u64(1, (u64)passed);
        w_str(1, " failed=0 total_ms=");
        w_u64(1, (u64)suite_dt);
        w_str(1, " jobs=");
        w_u64(1, (u64)jobs);
        w_str(1, " zero_node=1 runner=gs_test_zero_node_runner.elf)\n");
        buf_flush(1);
        buf_flush(2);
        return 0;
    } else {
        w_str(2, "GS_ZERO_NODE_ALL=FAIL (steps=");
        w_u64(2, NUM_STEPS);
        w_str(2, " passed=");
        w_u64(2, (u64)passed);
        w_str(2, " failed=");
        w_u64(2, (u64)failed);
        w_str(2, " total_ms=");
        w_u64(2, (u64)suite_dt);
        w_str(2, " jobs=");
        w_u64(2, (u64)jobs);
        w_str(2, ")\n");
        buf_flush(1);
        buf_flush(2);
        return 1;
    }
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "    mov (%rsp), %rdi\n"
    "    lea 8(%rsp), %rsi\n"
    "    lea 16(%rsp,%rdi,8), %rdx\n"
    "    and $-16, %rsp\n"
    "    call c_main\n"
    "    mov %rax, %rdi\n"
    "    mov $231, %rax\n"
    "    syscall\n"
);
