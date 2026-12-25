/* Phase 46 zero-libc ELF64 core harness for test/native-generic-sequence.test.mjs
 * Models generic typed record sequences (enrich/selected/amounts/total/stats/named_map),
 * bounds-checked seq_get/seq_set/seq_concat/seq_equal, and the exact put/get axiom
 * verifier with fail-closed negative rejections (overflow, off-by-one mutation).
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

#define MAX_SEQ 64

typedef struct {
    int64_t n;
    int ok;
} Rec;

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

static int64_t seq_get(const int64_t *s, int len, int64_t i, int64_t fallback) {
    if (i >= 0 && i < (int64_t)len) return s[i];
    return fallback;
}

static void seq_set(const int64_t *s, int len, int64_t i, int64_t v, int64_t *out) {
    for (int k = 0; k < len; k++) out[k] = s[k];
    if (i >= 0 && i < (int64_t)len) out[i] = v;
}

static int seq_concat(const int64_t *a, int la, const int64_t *b, int lb, int64_t *out, int *out_len) {
    if (la < 0 || lb < 0 || la + lb > MAX_SEQ) return 0;
    for (int i = 0; i < la; i++) out[i] = a[i];
    for (int i = 0; i < lb; i++) out[la + i] = b[i];
    *out_len = la + lb;
    return 1;
}

static int seq_equal_rec(const Rec *a, int la, const Rec *b, int lb) {
    if (la != lb) return 0;
    for (int i = 0; i < la; i++) {
        if (a[i].n != b[i].n || a[i].ok != b[i].ok) return 0;
    }
    return 1;
}

static void compute_stats(const Rec *xs, int len, int64_t *total, int *valid, int64_t *cnt_pos) {
    int64_t t = 0;
    int v = 1;
    int64_t c = 0;
    for (int i = 0; i < len; i++) {
        t += xs[i].n;
        if (!xs[i].ok) v = 0;
        if (xs[i].n > 0) c++;
    }
    *total = t;
    *valid = v;
    *cnt_pos = c;
}

static int check_put_axiom(const int64_t *s, int len, int64_t i, int64_t v, int64_t j, int64_t d, int shift) {
    int64_t mutated[MAX_SEQ];
    seq_set(s, len, i + shift, v, mutated);
    int64_t lhs = seq_get(mutated, len, j, d);
    int64_t rhs = (j == i && i >= 0 && i < (int64_t)len) ? v : seq_get(s, len, j, d);
    return lhs == rhs;
}

static int run_selftest(void) {
    int pass = 0;
    const int64_t base[3] = {100, -4, 3};
    Rec rows[3];
    for (int i = 0; i < 3; i++) {
        rows[i].n = base[i];
        rows[i].ok = (base[i] >= 0) ? 1 : 0;
    }

    /* 1. stats(rows) == {total: 99, valid: 0, n: 2} */
    {
        int64_t t = 0, c = 0;
        int v = 0;
        compute_stats(rows, 3, &t, &v, &c);
        if (t == 99 && v == 0 && c == 2) pass++;
    }

    /* 2. selected(rows, 4) filters to [100] */
    {
        int cnt = 0;
        int64_t sel[3];
        for (int i = 0; i < 3; i++) {
            if (rows[i].ok && rows[i].n >= 4) sel[cnt++] = rows[i].n;
        }
        if (cnt == 1 && sel[0] == 100) pass++;
    }

    /* 3. named_map(rows, 2) == [102, -1, 7] */
    {
        if (rows[0].n + 2 + 0 == 102 && rows[1].n + 2 + 1 == -1 && rows[2].n + 2 + 2 == 7) pass++;
    }

    /* 4. seq_get in-bounds & out-of-bounds fallback */
    if (seq_get(base, 3, -1, 777) == 777 && seq_get(base, 3, 1, 777) == -4 &&
        seq_get(base, 3, 999999, 777) == 777) {
        pass++;
    }

    /* 5. seq_set in-bounds & out-of-bounds noop */
    {
        int64_t out[3];
        seq_set(base, 3, 0, 55, out);
        int ok1 = (out[0] == 55 && out[1] == -4 && out[2] == 3);
        seq_set(base, 3, 50, 55, out);
        int ok2 = (out[0] == 100 && out[1] == -4 && out[2] == 3);
        if (ok1 && ok2) pass++;
    }

    /* 6. seq_concat + overflow rejection */
    {
        int64_t out[MAX_SEQ];
        int olen = 0;
        if (seq_concat(base, 3, base, 3, out, &olen) && olen == 6 && out[3] == 100 &&
            !seq_concat(out, 40, out, 40, out, &olen)) {
            pass++;
        }
    }

    /* 7. seq_equal_rec exact match & mismatch */
    {
        Rec copy[3] = {{100, 1}, {-4, 0}, {3, 1}};
        Rec diff[3] = {{101, 1}, {-4, 0}, {3, 1}};
        if (seq_equal_rec(rows, 3, copy, 3) && !seq_equal_rec(rows, 3, diff, 3)) pass++;
    }

    /* 8. put/get axiom passes for shift=0 and rejects off-by-one shift=1 */
    if (check_put_axiom(base, 3, 1, 42, 1, -1, 0) &&
        check_put_axiom(base, 3, 1, 42, 0, -1, 0) &&
        !check_put_axiom(base, 3, 1, 42, 1, -1, 1)) {
        pass++;
    }

    if (pass == 8) {
        write_str("SELFTEST_PASS native_generic_sequence=8/8\n");
        return 0;
    }
    write_str("SELFTEST_FAIL ");
    write_u64((uint64_t)pass);
    write_str("/8\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str("USAGE\n");
        return 2;
    }
    const char *cmd = argv[1];

    if (str_eq(cmd, "--selftest")) {
        return run_selftest();
    }

    if (str_eq(cmd, "stats") && argc >= 3) {
        int64_t len = 0;
        if (!parse_i64(argv[2], &len) || len < 0 || len > MAX_SEQ || argc != 3 + (int)len) {
            write_str("ERR_ARGS\n");
            return 1;
        }
        Rec rows[MAX_SEQ];
        for (int i = 0; i < (int)len; i++) {
            int64_t v = 0;
            if (!parse_i64(argv[3 + i], &v)) return 1;
            rows[i].n = v;
            rows[i].ok = (v >= 0) ? 1 : 0;
        }
        int64_t total = 0, cnt_pos = 0;
        int valid = 0;
        compute_stats(rows, (int)len, &total, &valid, &cnt_pos);
        write_i64(total);
        write_str(" ");
        write_u64((uint64_t)valid);
        write_str(" ");
        write_i64(cnt_pos);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "selected") && argc >= 4) {
        int64_t minimum = 0, len = 0;
        if (!parse_i64(argv[2], &minimum) || !parse_i64(argv[3], &len) ||
            len < 0 || len > MAX_SEQ || argc != 4 + (int)len) {
            write_str("ERR_ARGS\n");
            return 1;
        }
        int first = 1;
        int cnt = 0;
        for (int i = 0; i < (int)len; i++) {
            int64_t v = 0;
            if (!parse_i64(argv[4 + i], &v)) return 1;
            if (v >= 0 && v >= minimum) {
                if (!first) write_str(" ");
                write_i64(v);
                first = 0;
                cnt++;
            }
        }
        if (cnt == 0) write_str("EMPTY");
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "named-map") && argc >= 4) {
        int64_t k = 0, len = 0;
        if (!parse_i64(argv[2], &k) || !parse_i64(argv[3], &len) ||
            len < 0 || len > MAX_SEQ || argc != 4 + (int)len) {
            write_str("ERR_ARGS\n");
            return 1;
        }
        if (len == 0) {
            write_str("EMPTY\n");
            return 0;
        }
        for (int i = 0; i < (int)len; i++) {
            int64_t v = 0;
            if (!parse_i64(argv[4 + i], &v)) return 1;
            if (i > 0) write_str(" ");
            write_i64(v + k + (int64_t)i);
        }
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "seq-get") && argc >= 5) {
        int64_t idx = 0, fallback = 0, len = 0;
        if (!parse_i64(argv[2], &idx) || !parse_i64(argv[3], &fallback) ||
            !parse_i64(argv[4], &len) || len < 0 || len > MAX_SEQ || argc != 5 + (int)len) {
            write_str("ERR_ARGS\n");
            return 1;
        }
        int64_t arr[MAX_SEQ];
        for (int i = 0; i < (int)len; i++) {
            if (!parse_i64(argv[5 + i], &arr[i])) return 1;
        }
        write_i64(seq_get(arr, (int)len, idx, fallback));
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "seq-set") && argc >= 5) {
        int64_t idx = 0, val = 0, len = 0;
        if (!parse_i64(argv[2], &idx) || !parse_i64(argv[3], &val) ||
            !parse_i64(argv[4], &len) || len < 0 || len > MAX_SEQ || argc != 5 + (int)len) {
            write_str("ERR_ARGS\n");
            return 1;
        }
        int64_t arr[MAX_SEQ], out[MAX_SEQ];
        for (int i = 0; i < (int)len; i++) {
            if (!parse_i64(argv[5 + i], &arr[i])) return 1;
        }
        seq_set(arr, (int)len, idx, val, out);
        if (len == 0) {
            write_str("EMPTY\n");
            return 0;
        }
        for (int i = 0; i < (int)len; i++) {
            if (i > 0) write_str(" ");
            write_i64(out[i]);
        }
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "concat-cap") && argc == 4) {
        int64_t la = 0, lb = 0;
        if (!parse_i64(argv[2], &la) || !parse_i64(argv[3], &lb)) return 1;
        if (la < 0 || lb < 0 || la + lb > MAX_SEQ) {
            write_str("ERR_OVERFLOW\n");
            return 1;
        }
        write_str("OK ");
        write_i64(la + lb);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "axiom-put") && argc >= 8) {
        int64_t shift = 0, i = 0, v = 0, j = 0, d = 0, len = 0;
        if (!parse_i64(argv[2], &shift) || !parse_i64(argv[3], &i) ||
            !parse_i64(argv[4], &v) || !parse_i64(argv[5], &j) ||
            !parse_i64(argv[6], &d) || !parse_i64(argv[7], &len) ||
            len < 0 || len > MAX_SEQ || argc != 8 + (int)len) {
            write_str("ERR_ARGS\n");
            return 1;
        }
        int64_t arr[MAX_SEQ];
        for (int k = 0; k < (int)len; k++) {
            if (!parse_i64(argv[8 + k], &arr[k])) return 1;
        }
        if (check_put_axiom(arr, (int)len, i, v, j, d, (int)shift)) {
            write_str("PROVEN\n");
            return 0;
        }
        write_str("DISPROVEN\n");
        return 1;
    }

    write_str("UNKNOWN_CMD\n");
    return 2;
}
