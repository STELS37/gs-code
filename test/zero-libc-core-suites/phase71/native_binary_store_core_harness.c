/* Phase 71 zero-libc ELF64 core harness for test/native-binary-store.test.mjs
 * Models HTTP byte-range resolution (explicit, open-ended, suffix, clamp,
 * unsatisfiable), streaming publication admission (capacity, checksum, size),
 * encrypted envelope layout (120B header + 16B per-block tags), block-span
 * mapping for ranged authenticated reads, and fail-closed profile/header/block
 * authentication checks.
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

/* 1. HTTP byte-range resolution: start=-1 => suffix(-end), end=-1 => open(start-) */
typedef struct {
    int64_t start;
    int64_t length;
    int64_t partial;
} RangeResult;

static int eval_range(int64_t size, int64_t start, int64_t end, RangeResult *out, const char **err) {
    if (size < 0) { *err = "bad_args"; return 0; }
    if (start == -1 && end == -1) {
        out->start = 0;
        out->length = size;
        out->partial = 0;
        return 1;
    }
    if (size == 0) { *err = "range_not_satisfiable"; return 0; }
    if (start == -1) {
        /* Suffix range: bytes=-end */
        if (end <= 0) { *err = "range_not_satisfiable"; return 0; }
        int64_t take = (end > size) ? size : end;
        out->start = size - take;
        out->length = take;
        out->partial = 1;
        return 1;
    }
    if (start < 0 || start >= size) { *err = "range_not_satisfiable"; return 0; }
    if (end == -1) {
        out->start = start;
        out->length = size - start;
        out->partial = 1;
        return 1;
    }
    if (end < start) { *err = "range_not_satisfiable"; return 0; }
    int64_t clamped_end = (end >= size) ? (size - 1) : end;
    out->start = start;
    out->length = clamped_end - start + 1;
    out->partial = 1;
    return 1;
}

/* 2. Publication admission */
static int eval_put_check(int64_t size, int64_t max_bytes, int64_t hash_ok, int64_t size_ok, const char **err) {
    if (size < 0 || max_bytes < 0) { *err = "bad_args"; return 0; }
    if (size > max_bytes) { *err = "capacity"; return 0; }
    if (!hash_ok) { *err = "checksum_mismatch"; return 0; }
    if (!size_ok) { *err = "size_mismatch"; return 0; }
    return 1;
}

/* 3. Encrypted envelope layout: 120B header + 16B tag per block */
static int eval_enc_layout(int64_t size, int64_t block_size, int64_t *blocks, int64_t *encoded) {
    if (size < 0 || block_size < 1) return 0;
    int64_t b = (size == 0) ? 0 : ((size + block_size - 1) / block_size);
    *blocks = b;
    *encoded = 120 + size + b * 16;
    return 1;
}

/* 4. Block-span mapping for ranged read */
static int eval_block_span(int64_t size, int64_t block_size, int64_t start, int64_t len, int64_t *first, int64_t *last) {
    if (size < 1 || block_size < 1 || start < 0 || len < 1) return 0;
    if (start >= size || start + len > size) return 0;
    *first = start / block_size;
    *last = (start + len - 1) / block_size;
    return 1;
}

/* 5. Auth check */
static int eval_auth_check(int64_t header_ok, int64_t block_ok, int64_t profile_ok, const char **err) {
    if (!profile_ok) { *err = "profile_mismatch"; return 0; }
    if (!header_ok) { *err = "header_auth_failed"; return 0; }
    if (!block_ok) { *err = "block_auth_failed"; return 0; }
    return 1;
}

static int run_selftest(void) {
    int passed = 0;
    RangeResult rr;
    const char *err = 0;
    if (eval_range(2097152, 12345, 67890, &rr, &err) && rr.start == 12345 && rr.length == 55546 && rr.partial == 1) passed++;
    if (eval_range(2097152, -1, 513, &rr, &err) && rr.start == 2096639 && rr.length == 513) passed++;
    if (eval_range(10, 5, 999999, &rr, &err) && rr.start == 5 && rr.length == 5) passed++;
    err = 0;
    if (!eval_range(10, -1, 0, &rr, &err) && err && str_eq(err, "range_not_satisfiable")) passed++;
    err = 0;
    if (!eval_put_check(200, 100, 1, 1, &err) && err && str_eq(err, "capacity")) passed++;
    int64_t blocks = 0, enc = 0;
    if (eval_enc_layout(0, 65536, &blocks, &enc) && blocks == 0 && enc == 120) passed++;
    int64_t f = 0, l = 0;
    if (eval_block_span(262144, 65536, 65530, 16, &f, &l) && f == 0 && l == 1) passed++;
    err = 0;
    if (!eval_auth_check(0, 1, 1, &err) && err && str_eq(err, "header_auth_failed")) passed++;
    write_str("SELFTEST_PASS native_binary_store=");
    write_i64(passed);
    write_str("/8\n");
    return passed == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str("ERR=missing_cmd\n"); return 2; }
    const char *cmd = argv[1];
    if (str_eq(cmd, "--selftest")) return run_selftest();

    if (str_eq(cmd, "range")) {
        if (argc != 5) { write_str("ERR=bad_args\n"); return 2; }
        int64_t sz = 0, s = 0, e = 0;
        if (!parse_i64(argv[2], &sz) || !parse_i64(argv[3], &s) || !parse_i64(argv[4], &e)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        RangeResult rr;
        const char *err = 0;
        if (!eval_range(sz, s, e, &rr, &err)) {
            write_str("ERR="); write_str(err ? err : "range_failed"); write_str("\n");
            return 2;
        }
        write_str("PASS start="); write_i64(rr.start);
        write_str(" length="); write_i64(rr.length);
        write_str(" partial="); write_i64(rr.partial);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "put_check")) {
        if (argc != 6) { write_str("ERR=bad_args\n"); return 2; }
        int64_t sz = 0, mb = 0, ho = 0, so = 0;
        if (!parse_i64(argv[2], &sz) || !parse_i64(argv[3], &mb) ||
            !parse_i64(argv[4], &ho) || !parse_i64(argv[5], &so)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        const char *err = 0;
        if (!eval_put_check(sz, mb, ho, so, &err)) {
            write_str("ERR="); write_str(err ? err : "put_failed"); write_str("\n");
            return 2;
        }
        write_str("PASS status=accepted\n");
        return 0;
    }

    if (str_eq(cmd, "enc_layout")) {
        if (argc != 4) { write_str("ERR=bad_args\n"); return 2; }
        int64_t sz = 0, bs = 0, b = 0, enc = 0;
        if (!parse_i64(argv[2], &sz) || !parse_i64(argv[3], &bs) || !eval_enc_layout(sz, bs, &b, &enc)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        write_str("PASS blocks="); write_i64(b);
        write_str(" encoded="); write_i64(enc);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "block_span")) {
        if (argc != 6) { write_str("ERR=bad_args\n"); return 2; }
        int64_t sz = 0, bs = 0, st = 0, ln = 0, f = 0, l = 0;
        if (!parse_i64(argv[2], &sz) || !parse_i64(argv[3], &bs) ||
            !parse_i64(argv[4], &st) || !parse_i64(argv[5], &ln) ||
            !eval_block_span(sz, bs, st, ln, &f, &l)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        write_str("PASS first="); write_i64(f);
        write_str(" last="); write_i64(l);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "auth_check")) {
        if (argc != 5) { write_str("ERR=bad_args\n"); return 2; }
        int64_t ho = 0, bo = 0, po = 0;
        if (!parse_i64(argv[2], &ho) || !parse_i64(argv[3], &bo) || !parse_i64(argv[4], &po)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        const char *err = 0;
        if (!eval_auth_check(ho, bo, po, &err)) {
            write_str("ERR="); write_str(err ? err : "auth_failed"); write_str("\n");
            return 2;
        }
        write_str("PASS status=verified\n");
        return 0;
    }

    write_str("ERR=unknown_cmd\n");
    return 2;
}
