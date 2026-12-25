#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la);
}

static char *fmt_u64(char *p, uint64_t v) {
    char tmp[24];
    int i = 0;
    if (v == 0) {
        *p++ = '0';
        return p;
    }
    while (v > 0) {
        tmp[i++] = (char)('0' + (v % 10u));
        v /= 10u;
    }
    while (i > 0) {
        *p++ = tmp[--i];
    }
    return p;
}

static char *fmt_str(char *p, const char *s) {
    while (*s) *p++ = *s++;
    return p;
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return -1;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    } else if (*s == '+') {
        s++;
    }
    if (!*s) return -1;
    uint64_t acc = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return -1;
        uint64_t d = (uint64_t)(*s - '0');
        if (acc > 922337203685477580ULL) return -1;
        acc = acc * 10ULL + d;
        s++;
    }
    if (neg) {
        if (acc > 9223372036854775808ULL) return -1;
        *out = (acc == 9223372036854775808ULL)
            ? ((int64_t)-9223372036854775807LL - 1LL)
            : -(int64_t)acc;
    } else {
        if (acc > 9223372036854775807ULL) return -1;
        *out = (int64_t)acc;
    }
    return 0;
}

static int64_t ascii_lower(int64_t c, int mutate) {
    return (c >= 65 && c <= 90) ? (c + (mutate ? 33 : 32)) : c;
}

static int ecma_trim_unit(int64_t c) {
    return (c >= 9 && c <= 13) || c == 32 || c == 160 || c == 5760 ||
           (c >= 8192 && c <= 8202) || c == 8232 || c == 8233 ||
           c == 8239 || c == 8287 || c == 12288 || c == 65279;
}

static int request_limb16(int64_t v) {
    return (v >= 0 && v <= 65535);
}

static int check_contracts(uint64_t *checks, uint64_t *trim_count, int *mut_rejected) {
    int contracts = 0;

    /* 1. ascii-lower-range */
    int range_ok = 1;
    for (int64_t c = -100; c <= 65535; c++) {
        int64_t y = ascii_lower(c, 0);
        (*checks)++;
        if (!(y >= c && y <= c + 32)) range_ok = 0;
    }
    if (range_ok) contracts++;

    /* 2. ascii-lower-idempotence */
    int idem_ok = 1;
    for (int64_t c = -100; c <= 65535; c++) {
        int64_t y = ascii_lower(c, 0);
        int64_t y2 = ascii_lower(y, 0);
        (*checks)++;
        if (y2 != y) idem_ok = 0;
    }
    if (idem_ok) contracts++;

    /* 3. ECMAScript-trim-code-range */
    int trim_ok = 1;
    uint64_t tc = 0;
    for (int64_t c = -100; c <= 65635; c++) {
        int t = ecma_trim_unit(c);
        (*checks)++;
        if (t) {
            tc++;
            if (!(c >= 9 && c <= 65279)) trim_ok = 0;
        }
    }
    *trim_count = tc;
    if (trim_ok && tc == 25u) contracts++;

    /* 4. limb16-domain */
    int limb_ok = 1;
    for (int64_t v = -100; v <= 65635; v++) {
        (*checks)++;
        if (request_limb16(v) != (v >= 0 && v <= 65535)) limb_ok = 0;
    }
    if (limb_ok) contracts++;

    /* Changed-helper negative regression (c+32 -> c+33) */
    int mut_ok = 1;
    for (int64_t c = 0; c <= 127; c++) {
        int64_t y = ascii_lower(c, 1);
        (*checks)++;
        if (!(y >= c && y <= c + 32)) mut_ok = 0;
    }
    *mut_rejected = !mut_ok;

    return contracts;
}

int gs_main(int argc, char **argv) {
    char out[256];

    if (argc == 3 && cstr_eq(argv[1], "--check-trim")) {
        int64_t c = 0;
        if (parse_i64(argv[2], &c) != 0) {
            const char err[] = "{\"ok\":false,\"error\":\"invalid_int\"}\n";
            gs_sys_write_all(2, err, sizeof(err) - 1u);
            return 2;
        }
        int is_trim = ecma_trim_unit(c);
        char *p = out;
        p = fmt_str(p, "{\"trim\":");
        p = fmt_str(p, is_trim ? "true" : "false");
        p = fmt_str(p, "}\n");
        gs_sys_write_all(1, out, (uint64_t)(p - out));
        return is_trim ? 0 : 3;
    }

    if (argc == 3 && cstr_eq(argv[1], "--check-limb16")) {
        int64_t v = 0;
        if (parse_i64(argv[2], &v) != 0) {
            const char err[] = "{\"ok\":false,\"error\":\"invalid_int\"}\n";
            gs_sys_write_all(2, err, sizeof(err) - 1u);
            return 2;
        }
        int valid = request_limb16(v);
        char *p = out;
        p = fmt_str(p, "{\"limb16\":");
        p = fmt_str(p, valid ? "true" : "false");
        p = fmt_str(p, "}\n");
        gs_sys_write_all(1, out, (uint64_t)(p - out));
        return valid ? 0 : 3;
    }

    if (argc == 1 || (argc == 2 && (cstr_eq(argv[1], "--selftest") || cstr_eq(argv[1], "--json")))) {
        uint64_t checks = 0;
        uint64_t trim_count = 0;
        int mut_rejected = 0;
        int contracts = check_contracts(&checks, &trim_count, &mut_rejected);
        int ok = (contracts == 4 && trim_count == 25u && mut_rejected);
        char *p = out;
        p = fmt_str(p, "{\"ok\":");
        p = fmt_str(p, ok ? "true" : "false");
        p = fmt_str(p, ",\"contracts\":");
        p = fmt_u64(p, (uint64_t)contracts);
        p = fmt_str(p, ",\"trim_units\":");
        p = fmt_u64(p, trim_count);
        p = fmt_str(p, ",\"changed_helper_rejected\":");
        p = fmt_str(p, mut_rejected ? "true" : "false");
        p = fmt_str(p, ",\"checks\":");
        p = fmt_u64(p, checks);
        p = fmt_str(p, "}\n");
        gs_sys_write_all(1, out, (uint64_t)(p - out));
        return ok ? 0 : 1;
    }

    const char err[] = "{\"ok\":false,\"error\":\"bad_args\"}\n";
    gs_sys_write_all(2, err, sizeof(err) - 1u);
    return 2;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %eax\n"
    "  syscall\n"
);
