/*
 * GreenChat Batch 17: Standalone Zero-Libc ELF64 Exact-Amount Engine
 * Mirrors integration/greenchat/exact-amount.gs verbatim:
 *   op 0 (--parse-units <s>):             canonical integer syntax (0|[1-9][0-9]*|-[1-9][0-9]*, <=4096 digits)
 *   op 1 (--parse-decimal <s> <scale>):   decimal string -> exact scaled integer units
 *   op 2 (--format-decimal <s> <scale>):  exact integer units -> trimmed canonical decimal string
 *   op 3 (--rescale <s> <from> <to>):     exact power-of-10 rescale (fails closed on precision loss)
 *   op 4 (--assert-i64 <s>):              SQLite signed int64 bounds check
 *   op 5 (--notional <a> <b> <scale>):    floor((a * b) / 10^scale) exact base-10 arbitrary precision
 * Status codes: 1=ok, 10=bad_scale, 11=bad_int, 12=too_long, 13=bad_dec, 14=frac_overflow,
 *               15=neg_zero, 16=lossy_rescale, 17=not_i64, 18=bad_notional, 19=cap_too_small.
 */

typedef unsigned long  u64;
typedef long           i64;
typedef unsigned int   u32;
typedef unsigned char  u8;

#define MAX_DIGITS 4096
#define OUT_CAP    8208

static char g_out[OUT_CAP];
static u8   g_acc[OUT_CAP];

static i64 sys_write(int fd, const void *buf, u64 len) {
    i64 ret;
    __asm__ volatile ("syscall" : "=a"(ret) : "a"(1), "D"(fd), "S"(buf), "d"(len) : "rcx", "r11", "memory");
    return ret;
}

static u64 str_len(const char *s) {
    u64 n = 0;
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

static void write_all(int fd, const char *s, u64 n) {
    u64 off = 0;
    while (off < n) {
        i64 r = sys_write(fd, s + off, n - off);
        if (r <= 0) break;
        off += (u64)r;
    }
}

static void print_str(int fd, const char *s) {
    write_all(fd, s, str_len(s));
}

static void print_u32(int fd, u32 v) {
    char buf[16], out[16];
    int i = 0;
    if (v == 0) {
        write_all(fd, "0", 1);
        return;
    }
    while (v > 0) {
        buf[i++] = (char)('0' + (v % 10));
        v /= 10;
    }
    for (int j = 0; j < i; j++) out[j] = buf[i - 1 - j];
    write_all(fd, out, (u64)i);
}

static int is_digit(char c) {
    return c >= '0' && c <= '9';
}

static int all_digits(const char *s, u64 len) {
    if (len == 0) return 0;
    for (u64 i = 0; i < len; i++) {
        if (!is_digit(s[i])) return 0;
    }
    return 1;
}

static int all_zeros(const char *s, u64 len) {
    for (u64 i = 0; i < len; i++) {
        if (s[i] != '0') return 0;
    }
    return 1;
}

static int parse_u32(const char *s, u32 *out) {
    if (!s || !*s) return 0;
    u64 v = 0;
    for (u64 i = 0; s[i]; i++) {
        if (!is_digit(s[i])) return 0;
        v = v * 10u + (u64)(s[i] - '0');
        if (v > 0xFFFFFFFFULL) return 0;
    }
    *out = (u32)v;
    return 1;
}

static void copy_bytes(char *dst, const char *src, u64 n) {
    for (u64 i = 0; i < n; i++) dst[i] = src[i];
}

static int check_int(const char *s, u64 len) {
    if (len == 0) return 11;
    u64 neg = (s[0] == '-') ? 1u : 0u;
    const char *d = s + neg;
    u64 dLen = len - neg;
    if (dLen == 0) return 11;
    if (!all_digits(d, dLen)) return 11;
    if (neg && d[0] == '0') return 11;
    if (dLen > 1 && d[0] == '0') return 11;
    if (dLen > MAX_DIGITS) return 12;
    return 0;
}

static int op_parse_units(const char *s, u64 len, u64 *out_len) {
    int rc = check_int(s, len);
    if (rc != 0) { *out_len = 0; return rc; }
    if (len >= OUT_CAP) { *out_len = 0; return 19; }
    copy_bytes(g_out, s, len);
    *out_len = len;
    return 1;
}

static int op_parse_decimal(const char *s, u64 len, u32 scale, u64 *out_len) {
    *out_len = 0;
    if (scale > 255u) return 10;
    if (len == 0) return 13;
    u64 neg = (s[0] == '-') ? 1u : 0u;
    const char *b = s + neg;
    u64 bLen = len - neg;
    if (bLen == 0) return 13;

    u64 dot = bLen;
    for (u64 i = 0; i < bLen; i++) {
        if (b[i] == '.') { dot = i; break; }
    }
    const char *w = b;
    u64 wLen = (dot == bLen) ? bLen : dot;
    const char *f = (dot == bLen) ? b : (b + dot + 1);
    u64 fLen = (dot == bLen) ? 0u : (bLen - dot - 1);

    if (wLen == 0 || !all_digits(w, wLen)) return 13;
    if (wLen > 1 && w[0] == '0') return 13;
    if (dot != bLen && (fLen == 0 || !all_digits(f, fLen))) return 13;
    if (fLen > scale) return 14;
    if (wLen + fLen > MAX_DIGITS) return 12;

    u64 totalRaw = wLen + fLen;
    u64 firstNz = totalRaw;
    for (u64 i = 0; i < totalRaw; i++) {
        char c = (i < wLen) ? w[i] : f[i - wLen];
        if (c != '0') { firstNz = i; break; }
    }
    if (firstNz == totalRaw) {
        if (neg) return 15;
        g_out[0] = '0';
        *out_len = 1;
        return 1;
    }

    u64 outDigits = (wLen + (u64)scale) - firstNz;
    if (outDigits > MAX_DIGITS) return 12;
    u64 ol = neg + outDigits;
    if (ol >= OUT_CAP) return 19;
    if (neg) g_out[0] = '-';
    for (u64 i = 0; i < outDigits; i++) {
        u64 pos = firstNz + i;
        char c = (pos < wLen) ? w[pos] : (pos < wLen + fLen ? f[pos - wLen] : '0');
        g_out[neg + i] = c;
    }
    *out_len = ol;
    return 1;
}

static int op_format_decimal(const char *s, u64 len, u32 scale, u64 *out_len) {
    *out_len = 0;
    if (scale > 255u) return 10;
    int rc = check_int(s, len);
    if (rc != 0) return rc;
    if (scale == 0u) return op_parse_units(s, len, out_len);

    u64 neg = (s[0] == '-') ? 1u : 0u;
    const char *d = s + neg;
    u64 dLen = len - neg;

    u64 pad = (dLen < (u64)scale) ? ((u64)scale - dLen) : 0u;
    u64 fracTrim = 0;
    for (u64 i = 0; i < (u64)scale; i++) {
        char c = (i < pad) ? '0' : d[(dLen - (u64)scale) + i];
        if (c != '0') fracTrim = i + 1;
    }
    u64 wholeLen = (dLen > (u64)scale) ? (dLen - (u64)scale) : 1u;
    u64 hasFrac = (fracTrim > 0) ? 1u : 0u;
    u64 ol = neg + wholeLen + hasFrac + fracTrim;
    if (ol >= OUT_CAP) return 19;

    u64 p = 0;
    if (neg) g_out[p++] = '-';
    if (dLen > (u64)scale) {
        copy_bytes(g_out + p, d, wholeLen);
        p += wholeLen;
    } else {
        g_out[p++] = '0';
    }
    if (hasFrac) {
        g_out[p++] = '.';
        for (u64 i = 0; i < fracTrim; i++) {
            char c = (i < pad) ? '0' : d[(dLen - (u64)scale) + i];
            g_out[p++] = c;
        }
    }
    *out_len = ol;
    return 1;
}

static int op_rescale(const char *s, u64 len, u32 fromScale, u32 toScale, u64 *out_len) {
    *out_len = 0;
    if (fromScale > 255u || toScale > 255u) return 10;
    int rc = check_int(s, len);
    if (rc != 0) return rc;
    if (fromScale == toScale) return op_parse_units(s, len, out_len);

    u64 neg = (s[0] == '-') ? 1u : 0u;
    u64 dLen = len - neg;
    if (dLen == 1 && s[0] == '0') {
        g_out[0] = '0';
        *out_len = 1;
        return 1;
    }
    if (toScale > fromScale) {
        u64 diff = (u64)(toScale - fromScale);
        if (dLen + diff > MAX_DIGITS) return 12;
        u64 ol = len + diff;
        if (ol >= OUT_CAP) return 19;
        copy_bytes(g_out, s, len);
        for (u64 i = 0; i < diff; i++) g_out[len + i] = '0';
        *out_len = ol;
        return 1;
    } else {
        u64 diff = (u64)(fromScale - toScale);
        if (dLen <= diff) return 16;
        if (!all_zeros(s + len - diff, diff)) return 16;
        u64 ol = len - diff;
        if (ol >= OUT_CAP) return 19;
        copy_bytes(g_out, s, ol);
        *out_len = ol;
        return 1;
    }
}

static int op_assert_i64(const char *s, u64 len, u64 *out_len) {
    *out_len = 0;
    int rc = check_int(s, len);
    if (rc != 0) return rc;
    u64 neg = (s[0] == '-') ? 1u : 0u;
    const char *d = s + neg;
    u64 dLen = len - neg;
    if (dLen > 19u) return 17;
    if (dLen == 19u) {
        const char *bound = neg ? "9223372036854775808" : "9223372036854775807";
        for (u64 i = 0; i < 19u; i++) {
            if (d[i] < bound[i]) break;
            if (d[i] > bound[i]) return 17;
        }
    }
    return op_parse_units(s, len, out_len);
}

static int op_notional(const char *a, u64 lenA, const char *b, u64 lenB, u32 scale, u64 *out_len) {
    *out_len = 0;
    if (scale > 255u) return 10;
    if (check_int(a, lenA) != 0 || check_int(b, lenB) != 0) return 18;
    if (a[0] == '-' || b[0] == '-') return 18;
    u64 prodMax = lenA + lenB + 2;
    if (prodMax >= OUT_CAP) return 19;

    for (u64 i = 0; i < prodMax; i++) g_acc[i] = 0;
    for (u64 i = 0; i < lenA; i++) {
        u32 da = (u32)(a[lenA - 1 - i] - '0');
        if (da == 0) continue;
        u32 carry = 0;
        for (u64 j = 0; j < lenB; j++) {
            u32 db = (u32)(b[lenB - 1 - j] - '0');
            u32 sum = da * db + (u32)g_acc[i + j] + carry;
            g_acc[i + j] = (u8)(sum % 10u);
            carry = sum / 10u;
        }
        u64 k = i + lenB;
        while (carry > 0) {
            u32 sum = (u32)g_acc[k] + carry;
            g_acc[k] = (u8)(sum % 10u);
            carry = sum / 10u;
            k++;
        }
    }

    u64 prodLen = 0;
    for (u64 i = 0; i < prodMax; i++) {
        if (g_acc[i] != 0) prodLen = i + 1;
    }
    if (prodLen <= (u64)scale) {
        g_out[0] = '0';
        *out_len = 1;
        return 1;
    }
    u64 outDigits = prodLen - (u64)scale;
    if (outDigits > MAX_DIGITS) return 12;
    for (u64 i = 0; i < outDigits; i++) {
        g_out[i] = (char)('0' + g_acc[prodLen - 1 - i]);
    }
    *out_len = outDigits;
    return 1;
}

static void print_result(int fd, int status, u64 out_len) {
    print_str(fd, "{\"status\":");
    print_u32(fd, (u32)status);
    print_str(fd, ",\"value\":\"");
    if (status == 1 && out_len > 0) {
        write_all(fd, g_out, out_len);
    }
    print_str(fd, "\"}\n");
}

static int out_eq(u64 len, const char *s) {
    u64 sl = str_len(s);
    if (len != sl) return 0;
    for (u64 i = 0; i < len; i++) {
        if (g_out[i] != s[i]) return 0;
    }
    return 1;
}

static int run_selftest(void) {
    u64 ol = 0;
    /* 1. parse-units */
    if (op_parse_units("12345", 5, &ol) != 1 || !out_eq(ol, "12345")) return 0;
    if (op_parse_units("-0", 2, &ol) != 11) return 0;
    /* 2. parse-decimal */
    if (op_parse_decimal("12.34", 5, 6, &ol) != 1 || !out_eq(ol, "12340000")) return 0;
    if (op_parse_decimal("-0.00", 5, 2, &ol) != 15) return 0;
    /* 3. format-decimal */
    if (op_format_decimal("12340000", 8, 6, &ol) != 1 || !out_eq(ol, "12.34")) return 0;
    if (op_format_decimal("50", 2, 4, &ol) != 1 || !out_eq(ol, "0.005")) return 0;
    /* 4. rescale */
    if (op_rescale("123", 3, 2, 5, &ol) != 1 || !out_eq(ol, "123000")) return 0;
    if (op_rescale("123000", 6, 5, 2, &ol) != 1 || !out_eq(ol, "123")) return 0;
    if (op_rescale("123001", 6, 5, 2, &ol) != 16) return 0;
    /* 5. assert-i64 */
    if (op_assert_i64("9223372036854775807", 19, &ol) != 1) return 0;
    if (op_assert_i64("9223372036854775808", 19, &ol) != 17) return 0;
    if (op_assert_i64("-9223372036854775808", 20, &ol) != 1) return 0;
    if (op_assert_i64("-9223372036854775809", 20, &ol) != 17) return 0;
    /* 6. notional */
    if (op_notional("150000000", 9, "60000000000000", 14, 8, &ol) != 1 || !out_eq(ol, "90000000000000")) return 0;
    return 1;
}

int gs_main(int argc, char **argv) {
    u64 ol = 0;
    if (argc < 2) {
        print_result(1, 11, 0);
        return 1;
    }
    if (str_eq(argv[1], "--selftest")) {
        if (run_selftest()) {
            print_str(1, "{\"ok\":true,\"selftest\":6}\n");
            return 0;
        }
        print_str(1, "{\"ok\":false}\n");
        return 1;
    }
    if (str_eq(argv[1], "--parse-units") && argc == 3) {
        int st = op_parse_units(argv[2], str_len(argv[2]), &ol);
        print_result(1, st, ol);
        return st == 1 ? 0 : 1;
    }
    if (str_eq(argv[1], "--parse-decimal") && argc == 4) {
        u32 sc = 0;
        if (!parse_u32(argv[3], &sc)) { print_result(1, 10, 0); return 1; }
        int st = op_parse_decimal(argv[2], str_len(argv[2]), sc, &ol);
        print_result(1, st, ol);
        return st == 1 ? 0 : 1;
    }
    if (str_eq(argv[1], "--format-decimal") && argc == 4) {
        u32 sc = 0;
        if (!parse_u32(argv[3], &sc)) { print_result(1, 10, 0); return 1; }
        int st = op_format_decimal(argv[2], str_len(argv[2]), sc, &ol);
        print_result(1, st, ol);
        return st == 1 ? 0 : 1;
    }
    if (str_eq(argv[1], "--rescale") && argc == 5) {
        u32 fs = 0, ts = 0;
        if (!parse_u32(argv[3], &fs) || !parse_u32(argv[4], &ts)) { print_result(1, 10, 0); return 1; }
        int st = op_rescale(argv[2], str_len(argv[2]), fs, ts, &ol);
        print_result(1, st, ol);
        return st == 1 ? 0 : 1;
    }
    if (str_eq(argv[1], "--assert-i64") && argc == 3) {
        int st = op_assert_i64(argv[2], str_len(argv[2]), &ol);
        print_result(1, st, ol);
        return st == 1 ? 0 : 1;
    }
    if (str_eq(argv[1], "--notional") && argc == 5) {
        u32 sc = 0;
        if (!parse_u32(argv[4], &sc)) { print_result(1, 10, 0); return 1; }
        int st = op_notional(argv[2], str_len(argv[2]), argv[3], str_len(argv[3]), sc, &ol);
        print_result(1, st, ol);
        return st == 1 ? 0 : 1;
    }
    print_result(1, 11, 0);
    return 1;
}

void _start(void) __attribute__((naked));
void _start(void) {
    __asm__ volatile (
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %rax, %rdi\n"
        "mov $231, %eax\n"
        "syscall\n"
    );
}
