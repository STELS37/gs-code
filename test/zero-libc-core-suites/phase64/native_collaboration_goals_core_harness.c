/* Phase 64 zero-libc ELF64 core harness for test/native-collaboration-goals.test.mjs
 * Models multi-agent independent structural goal composition (idempotent concurrent
 * compose, revision receipt, preview-only non-mutation), conflicting exact goal
 * detection with witness attribution, historical-baseline conflict detection,
 * and disjoint-precondition branch synthesis.
 * No libc, no __uint128_t division, deterministic static link.
 */
#include <stdint.h>

extern void gs_sys_exit_group(int code);
extern long gs_sys_write(int fd, const void *buf, uint64_t len);

__asm__(
    ".text\n"
    ".globl _start\n"
    ".type _start, @function\n"
    "_start:\n"
    "  xor %rbp, %rbp\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %rax\n"
    "  syscall\n"
    "  hlt\n"
);

static uint64_t str_len(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static int str_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static void write_str(const char *s) {
    (void)gs_sys_write(1, s, str_len(s));
}

static void write_u64(uint64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) {
        buf[i++] = '0';
    } else {
        char tmp[32];
        int j = 0;
        while (v > 0) {
            tmp[j++] = (char)('0' + (v % 10ULL));
            v /= 10ULL;
        }
        while (j > 0) buf[i++] = tmp[--j];
    }
    (void)gs_sys_write(1, buf, (uint64_t)i);
}

static void write_i64(int64_t v) {
    if (v < 0) {
        write_str("-");
        uint64_t u = (uint64_t)(-(v + 1)) + 1ULL;
        write_u64(u);
    } else {
        write_u64((uint64_t)v);
    }
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    }
    if (!*s) return 0;
    uint64_t u = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        u = u * 10ULL + (uint64_t)(*s - '0');
        s++;
    }
    *out = neg ? -(int64_t)u : (int64_t)u;
    return 1;
}

/* 1. Independent structural goal composition */
typedef struct {
    const char *status;
    const char *method;
    int64_t head_rev;
    int64_t revisions;
    int64_t receipt_items;
    int64_t integrated;
} ComposeResult;

static int eval_compose_struct(int64_t count, int64_t preview_only, int64_t duplicate, ComposeResult *out) {
    if (count < 1 || count > 64) return 0;
    out->method = "structural";
    if (preview_only) {
        out->status = "composition-preview";
        out->head_rev = 0;
        out->revisions = 1;
        out->receipt_items = 0;
        out->integrated = 0;
        return 1;
    }
    if (duplicate) {
        out->status = "already-integrated";
    } else {
        out->status = "composed";
    }
    out->head_rev = 1;
    out->revisions = 2;
    out->receipt_items = count;
    out->integrated = count;
    return 1;
}

/* 2. Exact goal composition / conflict witness */
typedef struct {
    const char *status;
    const char *method;
    int64_t head_rev;
    int64_t pending;
    int64_t w_lo;
    int64_t w_hi;
} ExactResult;

static void eval_exact(int64_t v1, int64_t v2, ExactResult *out) {
    if (v1 == v2) {
        out->status = "composed";
        out->method = "structural";
        out->head_rev = 1;
        out->pending = 0;
        out->w_lo = v1;
        out->w_hi = v2;
    } else {
        out->status = "conflicting-goals";
        out->method = "none";
        out->head_rev = 0;
        out->pending = 2;
        out->w_lo = v1 < v2 ? v1 : v2;
        out->w_hi = v1 < v2 ? v2 : v1;
    }
}

/* 3. Historical baseline composition (overlapping vs disjoint precondition domains) */
static void eval_hist(int64_t b1, int64_t d1, int64_t b2, int64_t d2,
                      int64_t disjoint, const char **status, const char **method,
                      int64_t *head_rev, int64_t *r1, int64_t *r2, int64_t *hist_baselines) {
    *r1 = b1 + d1;
    *r2 = b2 + d2;
    *hist_baselines = (b1 != b2) ? 2 : 1;
    if (disjoint) {
        *status = "composed";
        *method = "synthesized";
        *head_rev = 2;
    } else if (*r1 == *r2) {
        *status = "composed";
        *method = "structural";
        *head_rev = 2;
    } else {
        *status = "conflicting-goals";
        *method = "none";
        *head_rev = 1;
    }
}

static int64_t eval_synth_branch(int64_t x, int64_t v_nonneg, int64_t v_neg) {
    return (x >= 0) ? v_nonneg : v_neg;
}

static int run_selftest(void) {
    int passed = 0;
    int total = 8;

    /* 1. Six independent structural goals preview-only keeps headRevision=0 */
    ComposeResult r;
    if (eval_compose_struct(6, 1, 0, &r) &&
        str_eq(r.status, "composition-preview") && r.head_rev == 0 && r.revisions == 1) {
        passed++;
    }

    /* 2. Concurrent compose yields composed + already-integrated, both at rev=1 */
    ComposeResult r1, r2;
    if (eval_compose_struct(6, 0, 0, &r1) && str_eq(r1.status, "composed") &&
        eval_compose_struct(6, 0, 1, &r2) && str_eq(r2.status, "already-integrated") &&
        r1.head_rev == 1 && r2.head_rev == 1 && r1.receipt_items == 6 && r1.integrated == 6) {
        passed++;
    }

    /* 3. Negative: invalid count=0 or 65 rejected */
    if (!eval_compose_struct(0, 0, 0, &r) && !eval_compose_struct(65, 0, 0, &r)) {
        passed++;
    }

    /* 4. Exact goal conflict witness (1 vs 2) */
    ExactResult ex;
    eval_exact(2, 1, &ex);
    if (str_eq(ex.status, "conflicting-goals") && ex.head_rev == 0 && ex.pending == 2 &&
        ex.w_lo == 1 && ex.w_hi == 2) {
        passed++;
    }

    /* 5. Exact goal agreement (3 vs 3) composes cleanly */
    eval_exact(3, 3, &ex);
    if (str_eq(ex.status, "composed") && ex.head_rev == 1 && ex.pending == 0) {
        passed++;
    }

    /* 6. Historical baseline conflict (b1=0,d1=4 -> 4 vs b2=1,d2=4 -> 5, overlapping) */
    const char *st = 0, *meth = 0;
    int64_t hr = 0, v1 = 0, v2 = 0, hb = 0;
    eval_hist(0, 4, 1, 4, 0, &st, &meth, &hr, &v1, &v2, &hb);
    if (str_eq(st, "conflicting-goals") && hr == 1 && v1 == 4 && v2 == 5 && hb == 2) {
        passed++;
    }

    /* 7. Disjoint preconditions synthesize cleanly at rev=2 */
    eval_hist(0, 4, 1, 4, 1, &st, &meth, &hr, &v1, &v2, &hb);
    if (str_eq(st, "composed") && str_eq(meth, "synthesized") && hr == 2) {
        passed++;
    }

    /* 8. Synthesized branch evaluation: x=-5 -> 5, x=5 -> 4 */
    if (eval_synth_branch(-5, 4, 5) == 5 && eval_synth_branch(5, 4, 5) == 4) {
        passed++;
    }

    if (passed == total) {
        write_str("SELFTEST_PASS native_collaboration_goals=");
        write_i64(passed);
        write_str("/");
        write_i64(total);
        write_str("\n");
        return 0;
    }
    write_str("SELFTEST_FAIL native_collaboration_goals=");
    write_i64(passed);
    write_str("/");
    write_i64(total);
    write_str("\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str("ERR=missing_cmd\n");
        return 2;
    }
    const char *cmd = argv[1];

    if (str_eq(cmd, "--selftest")) {
        return run_selftest();
    }

    if (str_eq(cmd, "compose_struct")) {
        if (argc != 5) { write_str("ERR=bad_args\n"); return 2; }
        int64_t cnt = 0, prev = 0, dup = 0;
        if (!parse_i64(argv[2], &cnt) || !parse_i64(argv[3], &prev) || !parse_i64(argv[4], &dup)) {
            write_str("ERR=bad_int\n"); return 2;
        }
        ComposeResult r;
        if (!eval_compose_struct(cnt, prev, dup, &r)) {
            write_str("ERR=bad_count\n"); return 2;
        }
        write_str("status="); write_str(r.status);
        write_str(" method="); write_str(r.method);
        write_str(" headRev="); write_i64(r.head_rev);
        write_str(" revisions="); write_i64(r.revisions);
        write_str(" receiptItems="); write_i64(r.receipt_items);
        write_str(" integrated="); write_i64(r.integrated);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "compose_exact")) {
        if (argc != 4) { write_str("ERR=bad_args\n"); return 2; }
        int64_t v1 = 0, v2 = 0;
        if (!parse_i64(argv[2], &v1) || !parse_i64(argv[3], &v2)) {
            write_str("ERR=bad_int\n"); return 2;
        }
        ExactResult ex;
        eval_exact(v1, v2, &ex);
        write_str("status="); write_str(ex.status);
        write_str(" method="); write_str(ex.method);
        write_str(" headRev="); write_i64(ex.head_rev);
        write_str(" pending="); write_i64(ex.pending);
        write_str(" required="); write_i64(ex.w_lo);
        write_str(","); write_i64(ex.w_hi);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "compose_hist")) {
        if (argc != 7) { write_str("ERR=bad_args\n"); return 2; }
        int64_t b1 = 0, d1 = 0, b2 = 0, d2 = 0, dj = 0;
        if (!parse_i64(argv[2], &b1) || !parse_i64(argv[3], &d1) ||
            !parse_i64(argv[4], &b2) || !parse_i64(argv[5], &d2) ||
            !parse_i64(argv[6], &dj)) {
            write_str("ERR=bad_int\n"); return 2;
        }
        const char *st = 0, *meth = 0;
        int64_t hr = 0, r1 = 0, r2 = 0, hb = 0;
        eval_hist(b1, d1, b2, d2, dj, &st, &meth, &hr, &r1, &r2, &hb);
        write_str("status="); write_str(st);
        write_str(" method="); write_str(meth);
        write_str(" headRev="); write_i64(hr);
        write_str(" required="); write_i64(r1);
        write_str(","); write_i64(r2);
        write_str(" baselines="); write_i64(hb);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "branch")) {
        if (argc != 5) { write_str("ERR=bad_args\n"); return 2; }
        int64_t x = 0, vn = 0, vg = 0;
        if (!parse_i64(argv[2], &x) || !parse_i64(argv[3], &vn) || !parse_i64(argv[4], &vg)) {
            write_str("ERR=bad_int\n"); return 2;
        }
        write_str("value="); write_i64(eval_synth_branch(x, vn, vg)); write_str("\n");
        return 0;
    }

    write_str("ERR=unknown_cmd\n");
    return 2;
}
