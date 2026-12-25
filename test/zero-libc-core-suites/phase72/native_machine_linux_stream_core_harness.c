/* Phase 72 zero-libc ELF64 core harness for test/native-machine-linux-stream.test.mjs
 * Models output frame sizing (u64-le count header + element width), output mode
 * classification (borrowed, segments, bounded-page stream), page flush counting,
 * syscall surface profiles, conditional interval reasoning (clamp, add1, sub_clamp),
 * and fail-closed bulk-transfer count verification.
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
        /* Avoid UB on INT64_MIN */
        uint64_t mag = (uint64_t)(-(v + 1)) + 1ULL;
        write_u64(mag);
    } else {
        write_u64((uint64_t)v);
    }
}

static int parse_u64(const char *s, uint64_t *out) {
    if (!s || !*s) return 0;
    uint64_t v = 0;
    for (uint64_t i = 0; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (v > (UINT64_MAX - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    *out = v;
    return 1;
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    } else if (*s == '+') {
        s++;
    }
    if (!*s) return 0;
    uint64_t v = 0;
    uint64_t limit = neg ? ((uint64_t)INT64_MAX + 1ULL) : (uint64_t)INT64_MAX;
    for (uint64_t i = 0; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (v > (limit - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    if (neg) {
        if (v == (uint64_t)INT64_MAX + 1ULL) {
            *out = INT64_MIN;
        } else {
            *out = -(int64_t)v;
        }
    } else {
        *out = (int64_t)v;
    }
    return 1;
}

static int elem_width(const char *type_name, uint64_t *width_out) {
    if (str_eq(type_name, "ints")) {
        *width_out = 8ULL;
        return 1;
    }
    if (str_eq(type_name, "text")) {
        *width_out = 2ULL;
        return 1;
    }
    return 0;
}

static int compute_frame_size(uint64_t width, uint64_t count, uint64_t *total_out) {
    if (width == 0) return 0;
    if (count > (UINT64_MAX - 8ULL) / width) return 0;
    *total_out = 8ULL + count * width;
    return 1;
}

static int compute_page_flushes(uint64_t width, uint64_t count, uint64_t buf_bytes,
                                uint64_t *per_page_out, uint64_t *flushes_out) {
    if (width == 0 || buf_bytes < width) return 0;
    uint64_t per_page = buf_bytes / width;
    *per_page_out = per_page;
    if (count == 0) {
        *flushes_out = 0;
    } else {
        *flushes_out = 1ULL + (count - 1ULL) / per_page;
    }
    return 1;
}

static int verify_transfer_counts(uint64_t declared_count, uint64_t actual_count,
                                  uint64_t width, uint64_t header_bytes,
                                  uint64_t *total_out, const char **err_out) {
    if (header_bytes != 8ULL) {
        *err_out = "bad_header";
        return 0;
    }
    if (declared_count != actual_count) {
        *err_out = "transfer_count_mismatch";
        return 0;
    }
    if (width != 2ULL && width != 8ULL) {
        *err_out = "invalid_width";
        return 0;
    }
    if (!compute_frame_size(width, actual_count, total_out)) {
        *err_out = "overflow";
        return 0;
    }
    return 1;
}

static int clamp_interval_eval(const char *op, int64_t lo, int64_t hi, int64_t n,
                               int64_t *out_lo, int64_t *out_hi, const char **err_out) {
    if (lo > hi) {
        *err_out = "invalid_interval";
        return 0;
    }
    if (str_eq(op, "clamp")) {
        if (n < 0) {
            *err_out = "invalid_bound";
            return 0;
        }
        int64_t rlo = lo < 0 ? 0 : (lo > n ? n : lo);
        int64_t rhi = hi < 0 ? 0 : (hi > n ? n : hi);
        *out_lo = rlo;
        *out_hi = rhi;
        return 1;
    }
    if (str_eq(op, "add1")) {
        if (hi == INT64_MAX) {
            *err_out = "overflow";
            return 0;
        }
        *out_lo = lo + 1;
        *out_hi = hi + 1;
        return 1;
    }
    if (str_eq(op, "sub_clamp")) {
        if (n < 0) {
            *err_out = "invalid_bound";
            return 0;
        }
        *out_lo = -n;
        *out_hi = n;
        return 1;
    }
    *err_out = "unknown_op";
    return 0;
}

static int run_selftest(void) {
    int pass = 0;
    uint64_t w = 0, total = 0, per_page = 0, flushes = 0;
    int64_t rlo = 0, rhi = 0;
    const char *err = 0;

    /* 1. ints frame sizing */
    if (elem_width("ints", &w) && compute_frame_size(w, 512, &total) && total == 4104ULL) pass++;
    /* 2. text frame sizing */
    if (elem_width("text", &w) && compute_frame_size(w, 2048, &total) && total == 4104ULL) pass++;
    /* 3. ints page flushes at 512/513 boundary (4096 B page) */
    if (compute_page_flushes(8, 512, 4096, &per_page, &flushes) && per_page == 512 && flushes == 1 &&
        compute_page_flushes(8, 513, 4096, &per_page, &flushes) && flushes == 2) pass++;
    /* 4. text page flushes at 2048/2049 boundary (4096 B page) */
    if (compute_page_flushes(2, 2048, 4096, &per_page, &flushes) && per_page == 2048 && flushes == 1 &&
        compute_page_flushes(2, 2049, 4096, &per_page, &flushes) && flushes == 2) pass++;
    /* 5. clamp interval */
    if (clamp_interval_eval("clamp", INT64_MIN, INT64_MAX, 2147483647LL, &rlo, &rhi, &err) &&
        rlo == 0 && rhi == 2147483647LL) pass++;
    /* 6. add1 interval + overflow reject */
    if (clamp_interval_eval("add1", 10, 20, 0, &rlo, &rhi, &err) && rlo == 11 && rhi == 21 &&
        !clamp_interval_eval("add1", 0, INT64_MAX, 0, &rlo, &rhi, &err) && str_eq(err, "overflow")) pass++;
    /* 7. sub_clamp interval */
    if (clamp_interval_eval("sub_clamp", 0, 0, 2147483647LL, &rlo, &rhi, &err) &&
        rlo == -2147483647LL && rhi == 2147483647LL) pass++;
    /* 8. transfer verification pass + tampered count fail-closed */
    if (verify_transfer_counts(100, 100, 8, 8, &total, &err) && total == 808ULL &&
        !verify_transfer_counts(116, 100, 8, 8, &total, &err) && str_eq(err, "transfer_count_mismatch")) pass++;

    write_str("SELFTEST_PASS native_machine_linux_stream=");
    write_u64((uint64_t)pass);
    write_str("/8\n");
    return (pass == 8) ? 0 : 1;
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

    if (str_eq(cmd, "frame_size")) {
        if (argc != 4) { write_str("ERR=bad_argc\n"); return 2; }
        uint64_t width = 0, count = 0, total = 0;
        if (!elem_width(argv[2], &width)) { write_str("ERR=invalid_type\n"); return 1; }
        if (!parse_u64(argv[3], &count)) { write_str("ERR=invalid_count\n"); return 1; }
        if (!compute_frame_size(width, count, &total)) { write_str("ERR=overflow\n"); return 1; }
        write_str("OK frame_size width=");
        write_u64(width);
        write_str(" count=");
        write_u64(count);
        write_str(" total=");
        write_u64(total);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "output_mode")) {
        if (argc != 3) { write_str("ERR=bad_argc\n"); return 2; }
        const char *kind = argv[2];
        if (str_eq(kind, "identity") || str_eq(kind, "concat_empty")) {
            write_str("OK output_mode mode=borrowed materialization=zero-copy buffer=0\n");
            return 0;
        }
        if (str_eq(kind, "segments")) {
            write_str("OK output_mode mode=segments materialization=scatter-gather buffer=0\n");
            return 0;
        }
        if (str_eq(kind, "stream")) {
            write_str("OK output_mode mode=stream materialization=bounded-page buffer=4096\n");
            return 0;
        }
        write_str("ERR=unknown_mode\n");
        return 1;
    }

    if (str_eq(cmd, "page_flushes")) {
        if (argc != 5) { write_str("ERR=bad_argc\n"); return 2; }
        uint64_t width = 0, count = 0, buf_bytes = 0, per_page = 0, flushes = 0;
        if (!elem_width(argv[2], &width)) { write_str("ERR=invalid_type\n"); return 1; }
        if (!parse_u64(argv[3], &count)) { write_str("ERR=invalid_count\n"); return 1; }
        if (!parse_u64(argv[4], &buf_bytes)) { write_str("ERR=invalid_buffer\n"); return 1; }
        if (!compute_page_flushes(width, count, buf_bytes, &per_page, &flushes)) {
            write_str("ERR=buffer_too_small\n");
            return 1;
        }
        write_str("OK page_flushes width=");
        write_u64(width);
        write_str(" per_page=");
        write_u64(per_page);
        write_str(" count=");
        write_u64(count);
        write_str(" flushes=");
        write_u64(flushes);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "syscalls")) {
        if (argc != 3) { write_str("ERR=bad_argc\n"); return 2; }
        const char *prof = argv[2];
        if (str_eq(prof, "no_inputs")) {
            write_str("OK syscalls count=2 arena=0 list=write,exit\n");
            return 0;
        }
        if (str_eq(prof, "no_regions")) {
            write_str("OK syscalls count=3 arena=0 list=read,write,exit\n");
            return 0;
        }
        if (str_eq(prof, "regions")) {
            write_str("OK syscalls count=3 arena=1 list=read,write,exit\n");
            return 0;
        }
        write_str("ERR=unknown_profile\n");
        return 1;
    }

    if (str_eq(cmd, "clamp_interval")) {
        if (argc != 6) { write_str("ERR=bad_argc\n"); return 2; }
        int64_t lo = 0, hi = 0, n = 0, rlo = 0, rhi = 0;
        const char *err = 0;
        if (!parse_i64(argv[3], &lo) || !parse_i64(argv[4], &hi) || !parse_i64(argv[5], &n)) {
            write_str("ERR=invalid_int\n");
            return 1;
        }
        if (!clamp_interval_eval(argv[2], lo, hi, n, &rlo, &rhi, &err)) {
            write_str("ERR=");
            write_str(err);
            write_str("\n");
            return 1;
        }
        write_str("OK clamp_interval lo=");
        write_i64(rlo);
        write_str(" hi=");
        write_i64(rhi);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "verify_transfer")) {
        if (argc != 6) { write_str("ERR=bad_argc\n"); return 2; }
        uint64_t declared = 0, actual = 0, width = 0, hdr = 0, total = 0;
        const char *err = 0;
        if (!parse_u64(argv[2], &declared) || !parse_u64(argv[3], &actual) ||
            !parse_u64(argv[4], &width) || !parse_u64(argv[5], &hdr)) {
            write_str("ERR=invalid_arg\n");
            return 1;
        }
        if (!verify_transfer_counts(declared, actual, width, hdr, &total, &err)) {
            write_str("ERR=");
            write_str(err);
            write_str("\n");
            return 1;
        }
        write_str("OK verify_transfer count=");
        write_u64(actual);
        write_str(" total=");
        write_u64(total);
        write_str("\n");
        return 0;
    }

    write_str("ERR=unknown_cmd\n");
    return 2;
}
