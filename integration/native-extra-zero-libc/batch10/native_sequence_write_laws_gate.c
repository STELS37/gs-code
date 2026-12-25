/*
 * native_sequence_write_laws_gate.c
 *
 * Standalone zero-libc ELF64 gate verifying the two exact immutable sequence
 * write laws from:
 *   integration/native-sequence-write-laws/proposal.json
 *
 * Laws verified for total operands (immutable sequence length 0..MAX_LEN):
 *   1. Same-coordinate overwrite:
 *        set(set(s, i, a), i, b) == set(s, i, b)
 *   2. Pointwise write-back / undo:
 *        set(s, i, get(s, i, d)) == s
 *        set(set(s, i, a), i, get(s, i, d)) == s
 *   3. Out-of-range fallback safety:
 *        for i < 0 or i >= len(s): get(s, i, d) == d, set(s, i, a) == s
 *   4. Negative counterexample rejection (wrong index, wrong restore value).
 *
 * Links only selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s (no libc).
 */

typedef long long i64;
typedef unsigned long long u64;
typedef unsigned long usize;

#define MAX_LEN 16
#define I64_MIN (-9223372036854775807LL - 1LL)
#define I64_MAX (9223372036854775807LL)

typedef struct {
    i64 len;
    i64 data[MAX_LEN];
} Seq;

static inline i64 sys_write(i64 fd, const char *buf, usize len) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(1LL), "D"(fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static usize str_len(const char *s) {
    usize n = 0;
    while (s[n] != '\0') n++;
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

static void write_str(i64 fd, const char *s) {
    (void)sys_write(fd, s, str_len(s));
}

static void write_i64(i64 fd, i64 v) {
    char buf[32];
    int i = 0;
    u64 mag;
    if (v < 0) {
        buf[i++] = '-';
        mag = (u64)(-(v + 1)) + 1ULL;
    } else {
        mag = (u64)v;
    }
    char rev[24];
    int r = 0;
    if (mag == 0) {
        rev[r++] = '0';
    } else {
        while (mag > 0) {
            rev[r++] = (char)('0' + (mag % 10ULL));
            mag /= 10ULL;
        }
    }
    while (r > 0) buf[i++] = rev[--r];
    (void)sys_write(fd, buf, (usize)i);
}

static int parse_i64(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    usize i = 0;
    if (s[0] == '-') {
        neg = 1;
        i = 1;
    } else if (s[0] == '+') {
        i = 1;
    }
    if (s[i] == '\0') return 0;
    u64 limit = neg ? ((u64)I64_MAX + 1ULL) : (u64)I64_MAX;
    u64 acc = 0;
    for (; s[i] != '\0'; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        u64 d = (u64)(c - '0');
        if (acc > (limit - d) / 10ULL) return 0;
        acc = acc * 10ULL + d;
    }
    if (neg) {
        *out = (acc == (u64)I64_MAX + 1ULL) ? I64_MIN : -(i64)acc;
    } else {
        *out = (i64)acc;
    }
    return 1;
}

static Seq seq_make_canonical(i64 len) {
    Seq s;
    s.len = len;
    for (i64 k = 0; k < len; k++) {
        s.data[k] = k * 10 + 1;
    }
    return s;
}

static i64 seq_get(const Seq *s, i64 i, i64 fallback) {
    if (i < 0 || i >= s->len) return fallback;
    return s->data[i];
}

static Seq seq_set(const Seq *s, i64 i, i64 val) {
    Seq out = *s;
    if (i >= 0 && i < out.len) {
        out.data[i] = val;
    }
    return out;
}

static int seq_eq(const Seq *a, const Seq *b) {
    if (a->len != b->len) return 0;
    for (i64 k = 0; k < a->len; k++) {
        if (a->data[k] != b->data[k]) return 0;
    }
    return 1;
}

static int check_overwrite(i64 len, i64 idx, i64 a, i64 b) {
    if (len < 0 || len > MAX_LEN) return 0;
    Seq s = seq_make_canonical(len);
    Seq t1 = seq_set(&s, idx, a);
    Seq lhs = seq_set(&t1, idx, b);
    Seq rhs = seq_set(&s, idx, b);
    return seq_eq(&lhs, &rhs);
}

static int check_undo(i64 len, i64 idx, i64 a, i64 fallback) {
    if (len < 0 || len > MAX_LEN) return 0;
    Seq s = seq_make_canonical(len);
    i64 orig = seq_get(&s, idx, fallback);
    Seq wb = seq_set(&s, idx, orig);
    if (!seq_eq(&wb, &s)) return 0;
    Seq tmp = seq_set(&s, idx, a);
    Seq restored = seq_set(&tmp, idx, orig);
    return seq_eq(&restored, &s);
}

static int run_selftest(int json_mode) {
    int ow_ok = 0;
    int undo_ok = 0;
    int oob_ok = 0;
    int neg_ok = 0;

    for (i64 len = 0; len <= 8; len++) {
        Seq s = seq_make_canonical(len);
        for (i64 idx = -2; idx <= len + 1; idx++) {
            /* Law 1: same-coordinate overwrite */
            if (!check_overwrite(len, idx, 777, -42)) return 3;
            ow_ok++;

            /* Law 2: pointwise write-back & undo */
            if (!check_undo(len, idx, 999, -999)) return 3;
            undo_ok++;

            /* Law 3: out-of-bounds invariance */
            if (idx < 0 || idx >= len) {
                if (seq_get(&s, idx, -12345) != -12345) return 3;
                Seq after = seq_set(&s, idx, 54321);
                if (!seq_eq(&after, &s)) return 3;
                oob_ok++;
            }
        }
    }

    /* Negative counterexample rejections */
    {
        Seq s = seq_make_canonical(5);
        /* Different coordinates must NOT collapse under overwrite law */
        Seq t1 = seq_set(&s, 1, 77);
        Seq lhs = seq_set(&t1, 3, -5);
        Seq rhs = seq_set(&s, 3, -5);
        if (seq_eq(&lhs, &rhs)) return 3;
        neg_ok++;

        /* Wrong restore value must NOT equal original */
        Seq bad_undo = seq_set(&t1, 1, 77);
        if (seq_eq(&bad_undo, &s)) return 3;
        neg_ok++;

        /* Valid in-range overwrite must change sequence */
        Seq changed = seq_set(&s, 0, 999);
        if (seq_eq(&changed, &s)) return 3;
        neg_ok++;

        /* Out-of-range fallback must be distinguishable from in-range elem */
        if (seq_get(&s, -1, -777) == seq_get(&s, 0, -777)) return 3;
        neg_ok++;
    }

    if (json_mode) {
        write_str(1, "{\"ok\":true,\"overwrite_cases\":");
        write_i64(1, ow_ok);
        write_str(1, ",\"undo_cases\":");
        write_i64(1, undo_ok);
        write_str(1, ",\"oob_cases\":");
        write_i64(1, oob_ok);
        write_str(1, ",\"neg_rejected\":");
        write_i64(1, neg_ok);
        write_str(1, ",\"laws_verified\":true}\n");
    } else {
        write_str(1, "PASS overwrite=");
        write_i64(1, ow_ok);
        write_str(1, " undo=");
        write_i64(1, undo_ok);
        write_str(1, " oob=");
        write_i64(1, oob_ok);
        write_str(1, " neg_rejected=");
        write_i64(1, neg_ok);
        write_str(1, "\n");
    }
    return 0;
}

int c_main(int argc, char **argv) {
    if (argc == 1 || (argc == 2 && str_eq(argv[1], "--selftest"))) {
        return run_selftest(0);
    }
    if (argc == 2 && str_eq(argv[1], "--json")) {
        return run_selftest(1);
    }
    if (argc == 6 && str_eq(argv[1], "--check-overwrite")) {
        i64 len = 0, idx = 0, a = 0, b = 0;
        if (!parse_i64(argv[2], &len) || !parse_i64(argv[3], &idx) ||
            !parse_i64(argv[4], &a) || !parse_i64(argv[5], &b)) {
            write_str(2, "ERR_PARSE\n");
            return 2;
        }
        if (len < 0 || len > MAX_LEN) {
            write_str(2, "ERR_DOMAIN\n");
            return 2;
        }
        if (!check_overwrite(len, idx, a, b)) {
            write_str(1, "FAIL\n");
            return 3;
        }
        write_str(1, "OK overwrite=true\n");
        return 0;
    }
    if (argc == 5 && str_eq(argv[1], "--check-undo")) {
        i64 len = 0, idx = 0, a = 0;
        if (!parse_i64(argv[2], &len) || !parse_i64(argv[3], &idx) ||
            !parse_i64(argv[4], &a)) {
            write_str(2, "ERR_PARSE\n");
            return 2;
        }
        if (len < 0 || len > MAX_LEN) {
            write_str(2, "ERR_DOMAIN\n");
            return 2;
        }
        if (!check_undo(len, idx, a, -99999)) {
            write_str(1, "FAIL\n");
            return 3;
        }
        write_str(1, "OK undo=true\n");
        return 0;
    }
    if (argc == 5 && str_eq(argv[1], "--check-get")) {
        i64 len = 0, idx = 0, fallback = 0;
        if (!parse_i64(argv[2], &len) || !parse_i64(argv[3], &idx) ||
            !parse_i64(argv[4], &fallback)) {
            write_str(2, "ERR_PARSE\n");
            return 2;
        }
        if (len < 0 || len > MAX_LEN) {
            write_str(2, "ERR_DOMAIN\n");
            return 2;
        }
        Seq s = seq_make_canonical(len);
        write_str(1, "OK val=");
        write_i64(1, seq_get(&s, idx, fallback));
        write_str(1, "\n");
        return 0;
    }
    write_str(2, "ERR_USAGE\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call c_main\n"
        "mov %rax, %rdi\n"
        "mov $60, %rax\n"
        "syscall\n"
    );
}
