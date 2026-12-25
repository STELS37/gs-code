/* Phase 79 zero-libc ELF64 core harness for test/native-machine-region.test.mjs
 * Models read-only bounded region layout & guard-page extent planning (ints 8B,
 * text 2B UTF-16), 6-lane register ABI validation, unsigned bounds-checked
 * element indexing (cmp; jae semantics), and counted whole-region equality.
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

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') { neg = 1; s++; }
    else if (*s == '+') { s++; }
    uint64_t u = 0;
    if (!parse_u64(s, &u)) return 0;
    uint64_t limit = neg ? (1ULL << 63) : ((1ULL << 63) - 1ULL);
    if (u > limit) return 0;
    if (neg) *out = (u == (1ULL << 63)) ? (-9223372036854775807LL - 1LL) : -(int64_t)u;
    else *out = (int64_t)u;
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

static void write_i64(int64_t v) {
    if (v < 0) {
        write_str("-");
        write_u64((uint64_t)(-(v + 1)) + 1ULL);
    } else {
        write_u64((uint64_t)v);
    }
}

static uint64_t align_page(uint64_t bytes) {
    if (bytes == 0) return 0;
    return ((bytes + 4095ULL) / 4096ULL) * 4096ULL;
}

/* Signature uses 'i','b' (1 lane) and 'I','T' (2 lanes). Returns lane count or -1. */
static int count_abi_lanes(const char *sig) {
    int lanes = 0;
    if (!sig) return -1;
    while (*sig) {
        char c = *sig++;
        if (c == 'i' || c == 'b') lanes += 1;
        else if (c == 'I' || c == 'T') lanes += 2;
        else return -1;
        if (lanes > 6) return -1;
    }
    return lanes;
}

static int region_eq_str(const char *a, const char *b) {
    uint64_t la = str_len(a), lb = str_len(b);
    if (la != lb) return 0;
    for (uint64_t i = 0; i < la; i++) {
        if (a[i] != b[i]) return 0;
    }
    return 1;
}

static int run_selftest(void) {
    int ok = 0;
    /* 1. Guarded extent for empty region */
    if (align_page(0) == 0 && align_page(0) + 8192ULL == 8192ULL) ok++;
    /* 2. Guarded extent for 8193 ints (65544 bytes -> 69632 extent) */
    uint64_t b_ints = 8193ULL * 8ULL;
    if (b_ints == 65544ULL && align_page(b_ints) == 69632ULL) ok++;
    /* 3. Guarded extent for 8193 text UTF-16 (16386 bytes -> 20480 extent) */
    uint64_t b_txt = 8193ULL * 2ULL;
    if (b_txt == 16386ULL && align_page(b_txt) == 20480ULL) ok++;
    /* 4. 6-lane ABI budgeting */
    if (count_abi_lanes("TTi") == 5 && count_abi_lanes("TTT") == 6 && count_abi_lanes("TTTi") == -1) ok++;
    /* 5. Signed-as-unsigned bounds check: -1 wraps above len */
    int64_t neg1 = -1, len = 4;
    if (!((uint64_t)neg1 < (uint64_t)len) && ((uint64_t)3 < (uint64_t)len) && !((uint64_t)4 < (uint64_t)len)) ok++;
    /* 6. Whole-region equality exact length and bytes */
    if (region_eq_str("gs", "gs") && !region_eq_str("gs", "gS") && !region_eq_str("gs", "gs0")) ok++;
    /* 7. Empty regions are equal */
    if (region_eq_str("", "")) ok++;
    /* 8. Single-byte / right-edge placement offset */
    uint64_t ext = align_page(10ULL);
    if (ext == 4096ULL && (ext - 10ULL) == 4086ULL) ok++;

    write_str("SELFTEST_PASS ");
    write_u64((uint64_t)ok);
    write_str("/8\n");
    return (ok == 8) ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 4 && str_eq(argv[1], "layout")) {
        char kind = argv[2][0];
        uint64_t len = 0;
        if (str_len(argv[2]) != 1 || (kind != 'I' && kind != 'T') || !parse_u64(argv[3], &len) || len > 1000000ULL) {
            write_str("ERR\n");
            return 2;
        }
        uint64_t width = (kind == 'I') ? 8ULL : 2ULL;
        uint64_t bytes = len * width;
        uint64_t extent = align_page(bytes);
        uint64_t right_off = extent - bytes;
        uint64_t total = extent + 8192ULL;
        write_str("width="); write_u64(width);
        write_str(" bytes="); write_u64(bytes);
        write_str(" extent="); write_u64(extent);
        write_str(" right_off="); write_u64(right_off);
        write_str(" total="); write_u64(total);
        write_str("\n");
        return 0;
    }
    if (argc == 3 && str_eq(argv[1], "abi")) {
        int lanes = count_abi_lanes(argv[2]);
        if (lanes < 0) {
            write_str("valid=0 lanes=0\n");
            return 2;
        }
        write_str("valid=1 lanes="); write_u64((uint64_t)lanes);
        write_str("\n");
        return 0;
    }
    if (argc == 5 && str_eq(argv[1], "bounds")) {
        uint64_t len = 0;
        int64_t idx = 0, fallback = 0;
        if (!parse_u64(argv[2], &len) || !parse_i64(argv[3], &idx) || !parse_i64(argv[4], &fallback)) {
            write_str("ERR\n");
            return 2;
        }
        int in_bounds = ((uint64_t)idx < len);
        write_str("in_bounds="); write_u64((uint64_t)in_bounds);
        write_str(" fallback="); write_i64(in_bounds ? 0 : fallback);
        write_str("\n");
        return 0;
    }
    if (argc == 4 && str_eq(argv[1], "eq")) {
        int eq = region_eq_str(argv[2], argv[3]);
        write_str("eq="); write_u64((uint64_t)eq);
        write_str(" len_a="); write_u64(str_len(argv[2]));
        write_str(" len_b="); write_u64(str_len(argv[3]));
        write_str("\n");
        return 0;
    }
    write_str("USAGE: --selftest | layout <I|T> <len> | abi <sig> | bounds <len> <idx> <fallback> | eq <a> <b>\n");
    return 2;
}
