/* Phase 84 zero-libc ELF64 core harness for test/native-scram.test.mjs
 * Models SCRAM-SHA-256 state transitions (init -> begin -> continue -> finish
 * with strict failure code 4 on out-of-order/reuse), RFC 5802 username escaping
 * ('=' -> '=3D', ',' -> '=2C'), overflow-safe windowed slice bounds checks, and
 * output capacity gating before publication.
 * No libc, deterministic static link.
 */
#include <stdint.h>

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
        a++; b++;
    }
    return *a == *b;
}

static void write_str(const char *s) {
    (void)gs_sys_write(1, s, str_len(s));
}

static int parse_u64(const char *s, uint64_t *out) {
    uint64_t v = 0;
    if (!s || !*s) return 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (0xFFFFFFFFFFFFFFFFULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
        s++;
    }
    *out = v;
    return 1;
}

static void write_u64(uint64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) buf[i++] = '0';
    else while (v > 0) { buf[i++] = (char)('0' + (v % 10ULL)); v /= 10ULL; }
    char rev[32];
    for (int j = 0; j < i; j++) rev[j] = buf[i - 1 - j];
    (void)gs_sys_write(1, rev, (uint64_t)i);
}

/* SCRAM states: 0=init, 1=begun, 2=continued, 3=authenticated, 4=failed
 * op: 0=begin, 1=continue, 2=finish
 * Returns status code: 1=ok, 3=capacity, 4=invalid state transition
 */
static int scram_step(uint64_t cur_state, uint64_t op, uint64_t capacity, uint64_t *next_state) {
    if (op == 0) {
        if (cur_state != 0) { *next_state = 4; return 4; }
        if (capacity <= 288ULL) { *next_state = 4; return 3; }
        *next_state = 1; return 1;
    }
    if (op == 1) {
        if (cur_state != 1) { *next_state = 4; return 4; }
        if (capacity <= 310ULL) { *next_state = 4; return 3; }
        *next_state = 2; return 1;
    }
    if (op == 2) {
        if (cur_state != 2) { *next_state = 4; return 4; }
        if (capacity <= 288ULL) { *next_state = 4; return 3; }
        *next_state = 3; return 1;
    }
    *next_state = 4;
    return 4;
}

static int window_ok(uint64_t buf_len, uint64_t base, uint64_t n) {
    return (base <= buf_len) && (n <= (buf_len - base));
}

static uint64_t escape_user(const char *src, char *dst, uint64_t cap) {
    uint64_t out = 0;
    for (uint64_t i = 0; src[i]; i++) {
        if (src[i] == '=') {
            if (out + 3 >= cap) return 0;
            dst[out++] = '='; dst[out++] = '3'; dst[out++] = 'D';
        } else if (src[i] == ',') {
            if (out + 3 >= cap) return 0;
            dst[out++] = '='; dst[out++] = '2'; dst[out++] = 'C';
        } else {
            if (out + 1 >= cap) return 0;
            dst[out++] = src[i];
        }
    }
    dst[out] = 0;
    return out;
}

static int run_selftest(void) {
    int ok = 0;
    uint64_t ns = 0;
    /* 1. Happy path: 0 -> 1 -> 2 -> 3 */
    if (scram_step(0, 0, 2048, &ns) == 1 && ns == 1 &&
        scram_step(1, 1, 2048, &ns) == 1 && ns == 2 &&
        scram_step(2, 2, 2048, &ns) == 1 && ns == 3) ok++;
    /* 2. Out-of-order finish from begun -> code 4, state 4 */
    if (scram_step(1, 2, 2048, &ns) == 4 && ns == 4) ok++;
    /* 3. Reuse continue from continued -> code 4, state 4 */
    if (scram_step(2, 1, 2048, &ns) == 4 && ns == 4) ok++;
    /* 4. Reuse finish from authenticated -> code 4, state 4 */
    if (scram_step(3, 2, 2048, &ns) == 4 && ns == 4) ok++;
    /* 5. Capacity gate for begin (<=288) */
    if (scram_step(0, 0, 288, &ns) == 3 && ns == 4) ok++;
    /* 6. Capacity gate for continue (<=310) */
    if (scram_step(1, 1, 310, &ns) == 3 && ns == 4) ok++;
    /* 7. Overflow-safe window check */
    if (window_ok(64, 15, 49) && !window_ok(64, 4294967295ULL, 1) &&
        !window_ok(64, 1, 4294967295ULL) && !window_ok(64, 0, 69)) ok++;
    /* 8. RFC 5802 username escaping */
    char esc[64];
    uint64_t elen = escape_user("a,b=c", esc, sizeof(esc));
    if (elen == 9 && str_eq(esc, "a=2Cb=3Dc")) ok++;

    write_str("SELFTEST_PASS ");
    write_u64((uint64_t)ok);
    write_str("/8\n");
    return (ok == 8) ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 5 && str_eq(argv[1], "step")) {
        uint64_t state = 0, op = 0, cap = 0, ns = 0;
        if (!parse_u64(argv[2], &state) || !parse_u64(argv[3], &op) || !parse_u64(argv[4], &cap)) {
            write_str("ERR\n");
            return 2;
        }
        int code = scram_step(state, op, cap, &ns);
        write_str("code="); write_u64((uint64_t)code);
        write_str(" state="); write_u64(ns);
        write_str(" scrub="); write_u64((code == 1) ? 0ULL : 1ULL);
        write_str("\n");
        return (code == 1) ? 0 : 2;
    }
    if (argc == 5 && str_eq(argv[1], "window")) {
        uint64_t blen = 0, base = 0, n = 0;
        if (!parse_u64(argv[2], &blen) || !parse_u64(argv[3], &base) || !parse_u64(argv[4], &n)) {
            write_str("ERR\n");
            return 2;
        }
        int ok = window_ok(blen, base, n);
        write_str("ok="); write_u64((uint64_t)ok);
        write_str(" code="); write_u64(ok ? 1ULL : 2ULL);
        write_str("\n");
        return ok ? 0 : 2;
    }
    if (argc == 3 && str_eq(argv[1], "escape")) {
        char esc[512];
        uint64_t elen = escape_user(argv[2], esc, sizeof(esc));
        if (elen == 0 && argv[2][0] != 0) {
            write_str("ERR\n");
            return 2;
        }
        write_str("len="); write_u64(elen);
        write_str(" user="); write_str(esc);
        write_str("\n");
        return 0;
    }
    write_str("USAGE: --selftest | step <state> <op> <cap> | window <buf_len> <base> <n> | escape <user>\n");
    return 2;
}
