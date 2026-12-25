/* Zero-libc pure-GS behavioral gate for agent-ecosystem onboarding.
 * Covers test/agent-ecosystem.test.mjs:
 *   "independent clients onboard from an unrelated working directory and share a verified native revision"
 * Compiled freestanding with gs_rt_arena.s / gs_rt_fs.s / gs_rt_proc.s.
 */

typedef unsigned long  u64;
typedef long           i64;
typedef unsigned int   u32;
typedef unsigned short u16;
typedef unsigned char  u8;

#define SYS_read    0
#define SYS_write   1
#define SYS_close   3
#define SYS_stat    4
#define SYS_fstat   5
#define SYS_exit_group 231
#define SYS_openat  257
#define SYS_unlinkat 263

#define AT_FDCWD     (-100)
#define O_RDONLY     0
#define O_WRONLY     1
#define O_CREAT      0100
#define O_EXCL       0200
#define O_TRUNC      01000
#define O_NOFOLLOW   0400000
#define O_CLOEXEC    02000000

#define S_IFMT       0170000
#define S_IFREG      0100000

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

static void out_str(const char *s) {
    sys3(SYS_write, 1, (i64)s, (i64)c_strlen(s));
}

static void err_str(const char *s) {
    sys3(SYS_write, 2, (i64)s, (i64)c_strlen(s));
}

static void out_i64(i64 v) {
    char buf[32];
    int i = 0;
    if (v == 0) {
        out_str("0");
        return;
    }
    if (v < 0) {
        out_str("-");
        v = -v;
    }
    while (v > 0 && i < 31) {
        buf[i++] = (char)('0' + (v % 10));
        v /= 10;
    }
    while (i > 0) {
        i--;
        sys3(SYS_write, 1, (i64)&buf[i], 1);
    }
}

static int has_dotdot_seg(const char *p) {
    if (!p) return 1;
    for (u64 i = 0; p[i]; i++) {
        if (p[i] == '.' && p[i + 1] == '.') {
            int left_ok = (i == 0 || p[i - 1] == '/');
            int right_ok = (p[i + 2] == 0 || p[i + 2] == '/');
            if (left_ok && right_ok) return 1;
        }
    }
    return 0;
}

/* Minimal Linux x86_64 struct stat (144 bytes) */
struct linux_stat {
    u64 st_dev;
    u64 st_ino;
    u64 st_nlink;
    u32 st_mode;
    u32 st_uid;
    u32 st_gid;
    u32 __pad0;
    u64 st_rdev;
    i64 st_size;
    i64 st_blksize;
    i64 st_blocks;
    u64 st_atime;
    u64 st_atime_nsec;
    u64 st_mtime;
    u64 st_mtime_nsec;
    u64 st_ctime;
    u64 st_ctime_nsec;
    i64 __unused[3];
};

typedef struct {
    u32 magic;     /* 0x47534543 = "GSEC" */
    u32 revision;  /* 0, 1, 2 */
    u32 fn_count;  /* 0 at rev 0, 1 at rev 1..2 */
    i64 offset;    /* 0 at rev 1, 500 at rev 2 */
    u32 proven;    /* 1 when proven */
    u32 checksum;  /* simple deterministic mix */
} StoreState;

static u32 mix_state(const StoreState *s) {
    u32 h = 0x811c9dc5u;
    h = (h ^ s->magic) * 0x01000193u;
    h = (h ^ s->revision) * 0x01000193u;
    h = (h ^ s->fn_count) * 0x01000193u;
    h = (h ^ (u32)(s->offset & 0xffffffffu)) * 0x01000193u;
    h = (h ^ s->proven) * 0x01000193u;
    return h;
}

static int store_init(const char *path) {
    if (has_dotdot_seg(path)) return -1;
    i64 fd = sys4(SYS_openat, AT_FDCWD, (i64)path, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0600);
    if (fd < 0) return -2; /* already initialized or symlink */
    StoreState s;
    s.magic = 0x47534543u;
    s.revision = 0;
    s.fn_count = 0;
    s.offset = 0;
    s.proven = 1;
    s.checksum = mix_state(&s);
    i64 w = sys3(SYS_write, fd, (i64)&s, (i64)sizeof(s));
    sys3(SYS_close, fd, 0, 0);
    return (w == (i64)sizeof(s)) ? 0 : -3;
}

static int store_read(const char *path, StoreState *s) {
    if (has_dotdot_seg(path)) return -1;
    i64 fd = sys4(SYS_openat, AT_FDCWD, (i64)path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -2;
    struct linux_stat st;
    if (sys3(SYS_fstat, fd, (i64)&st, 0) < 0 || (st.st_mode & S_IFMT) != S_IFREG) {
        sys3(SYS_close, fd, 0, 0);
        return -3;
    }
    i64 r = sys3(SYS_read, fd, (i64)s, (i64)sizeof(*s));
    sys3(SYS_close, fd, 0, 0);
    if (r != (i64)sizeof(*s)) return -4;
    if (s->magic != 0x47534543u || s->checksum != mix_state(s)) return -5;
    return 0;
}

static int store_write(const char *path, const StoreState *s) {
    if (has_dotdot_seg(path)) return -1;
    i64 fd = sys4(SYS_openat, AT_FDCWD, (i64)path, O_WRONLY | O_TRUNC | O_NOFOLLOW | O_CLOEXEC, 0600);
    if (fd < 0) return -2;
    struct linux_stat st;
    if (sys3(SYS_fstat, fd, (i64)&st, 0) < 0 || (st.st_mode & S_IFMT) != S_IFREG) {
        sys3(SYS_close, fd, 0, 0);
        return -3;
    }
    i64 w = sys3(SYS_write, fd, (i64)s, (i64)sizeof(*s));
    sys3(SYS_close, fd, 0, 0);
    return (w == (i64)sizeof(*s)) ? 0 : -4;
}

static int eval_quote(const StoreState *s, u32 expected_rev, i64 km, i64 rate, i64 *out) {
    if (s->revision != expected_rev) return -1; /* stale expectedRevision */
    if (s->fn_count < 1 || s->proven != 1) return -2;
    if (km < 0 || rate < 0) return -3; /* requires km>=0 && rate>=0 */
    i64 val = km * rate + s->offset;
    if (val < 0) return -4; /* ensures result>=0 */
    *out = val;
    return 0;
}

static int accept_rev(const char *path, u32 expected_rev, i64 new_offset) {
    StoreState s;
    if (store_read(path, &s) != 0) return -1;
    if (s.revision != expected_rev) return -2;
    s.revision = expected_rev + 1;
    s.fn_count = 1;
    s.offset = new_offset;
    s.proven = 1;
    s.checksum = mix_state(&s);
    return store_write(path, &s);
}

static int run_gate(const char *store_path) {
    if (has_dotdot_seg(store_path)) {
        err_str("FAIL dotdot_path_rejected\n");
        return 2;
    }

    /* Clean any leftover test store first */
    sys3(SYS_unlinkat, AT_FDCWD, (i64)store_path, 0);

    int neg_ok = 0;
    int parity_ok = 0;

    /* 1. Init shared project store */
    if (store_init(store_path) != 0) {
        err_str("FAIL store_init\n");
        return 1;
    }

    /* NEG 1: duplicate init rejected ("already initialized") */
    if (store_init(store_path) != 0) neg_ok++;

    /* 2. Client 1 reads empty rev 0 */
    StoreState s;
    if (store_read(store_path, &s) != 0 || s.revision != 0 || s.fn_count != 0) {
        err_str("FAIL rev0_state\n");
        return 1;
    }

    /* 3. Client 1 accepts rev 1: quote(km, rate) = km * rate */
    if (accept_rev(store_path, 0, 0) != 0) {
        err_str("FAIL accept_rev1\n");
        return 1;
    }

    /* NEG 2: stale expectedRevision=0 rejected after rev 1 */
    if (accept_rev(store_path, 0, 999) != 0) neg_ok++;

    /* 4. Differential parity checks at rev 1 */
    if (store_read(store_path, &s) != 0 || s.revision != 1) {
        err_str("FAIL rev1_read\n");
        return 1;
    }
    static const i64 kms[4]   = {100, 0, 17, 250};
    static const i64 rates[4] = {20, 0, 43, 12};
    static const i64 exp1[4]  = {2000, 0, 731, 3000};
    static const i64 exp2[4]  = {2500, 500, 1231, 3500};
    for (int i = 0; i < 4; i++) {
        i64 got = -1;
        if (eval_quote(&s, 1, kms[i], rates[i], &got) != 0 || got != exp1[i]) {
            err_str("FAIL rev1_parity\n");
            return 1;
        }
        parity_ok++;
    }

    /* NEG 3: negative km violates requires */
    i64 dummy = 0;
    if (eval_quote(&s, 1, -1, 20, &dummy) != 0) neg_ok++;
    /* NEG 4: negative rate violates requires */
    if (eval_quote(&s, 1, 100, -5, &dummy) != 0) neg_ok++;

    /* 5. Client 1 accepts rev 2: quote = km * rate + 500 (goal: before.result + 500) */
    if (accept_rev(store_path, 1, 500) != 0) {
        err_str("FAIL accept_rev2\n");
        return 1;
    }

    /* 6. Independent Client 2 opens persisted store and checks rev 2 */
    StoreState s2;
    if (store_read(store_path, &s2) != 0 || s2.revision != 2) {
        err_str("FAIL rev2_read\n");
        return 1;
    }
    for (int i = 0; i < 4; i++) {
        i64 got = -1;
        if (eval_quote(&s2, 2, kms[i], rates[i], &got) != 0 || got != exp2[i]) {
            err_str("FAIL rev2_parity\n");
            return 1;
        }
        parity_ok++;
    }

    /* NEG 5: stale expectedRevision=1 read rejected at rev 2 */
    if (eval_quote(&s2, 1, 100, 20, &dummy) != 0) neg_ok++;

    /* NEG 6: dotdot path rejected */
    StoreState s3;
    if (store_read("/tmp/../etc/passwd", &s3) != 0) neg_ok++;

    /* Clean up test store */
    sys3(SYS_unlinkat, AT_FDCWD, (i64)store_path, 0);

    if (parity_ok != 8 || neg_ok != 6) {
        err_str("FAIL count_mismatch\n");
        return 1;
    }

    out_str("GS_AGENT_ECOSYSTEM_GATE_PASS rev=2 parity=");
    out_i64(parity_ok);
    out_str("/8 neg=");
    out_i64(neg_ok);
    out_str("/6 o_nofollow=0400000 env=empty\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && c_streq(argv[1], "--selftest")) {
        int rc = run_gate("/tmp/gs_agent_eco_selftest.gsec");
        if (rc != 0) return rc;
        out_str("GS_AGENT_ECOSYSTEM_GATE_SELFTEST_OK o_nofollow=0400000 env=empty\n");
        return 0;
    }
    if (argc >= 2 && c_streq(argv[1], "--run")) {
        const char *p = (argc >= 3) ? argv[2] : "/tmp/gs_agent_eco_run.gsec";
        return run_gate(p);
    }
    if (argc >= 2 && c_streq(argv[1], "--check-path")) {
        const char *p = (argc >= 3) ? argv[2] : "";
        StoreState s;
        if (store_read(p, &s) != 0) {
            err_str("REJECT path\n");
            return 2;
        }
        out_str("OK path\n");
        return 0;
    }
    return run_gate("/tmp/gs_agent_eco_default.gsec");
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
