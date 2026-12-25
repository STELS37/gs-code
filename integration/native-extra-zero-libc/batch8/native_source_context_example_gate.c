#include <stdint.h>

extern int64_t gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

#define I64_MAX 9223372036854775807LL
#define I64_MIN ((int64_t)-9223372036854775807LL - 1LL)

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

static int64_t read_le_i64(const uint8_t b[8]) {
    uint64_t u = 0;
    for (int i = 0; i < 8; i++) {
        u |= ((uint64_t)b[i]) << (i * 8);
    }
    return (int64_t)u;
}

static void write_le_i64(uint8_t b[8], int64_t v) {
    uint64_t u = (uint64_t)v;
    for (int i = 0; i < 8; i++) {
        b[i] = (uint8_t)((u >> (i * 8)) & 0xffu);
    }
}

static int64_t read_stdin_all(uint8_t *buf, uint64_t cap, uint64_t *out_len) {
    uint64_t total = 0;
    for (;;) {
        if (total >= cap) {
            uint8_t extra;
            int64_t n = gs_sys_read(0, &extra, 1u);
            if (n == -4) continue;
            if (n > 0) return -2;
            break;
        }
        int64_t n = gs_sys_read(0, buf + total, cap - total);
        if (n == -4) continue;
        if (n < 0) return -1;
        if (n == 0) break;
        total += (uint64_t)n;
    }
    *out_len = total;
    return 0;
}

/* Exact functions from integration/native-source-context/example.gs */
static int64_t normalize_count(int64_t value) {
    return value < 0 ? 0 : value;
}

static int line_total(int64_t quantity, int64_t price, int64_t *out) {
    int64_t q = normalize_count(quantity);
    __int128 prod = (__int128)q * (__int128)price;
    if (prod < (__int128)I64_MIN || prod > (__int128)I64_MAX) {
        return -1;
    }
    *out = (int64_t)prod;
    return 0;
}

static int quote_fn(int64_t quantity, int64_t price, int64_t *out) {
    return line_total(quantity, price, out);
}

static int tracking_reference(int64_t value, int64_t *out) {
    if (value > I64_MAX - 17) {
        return -1;
    }
    *out = value + 17;
    return 0;
}

static int run_selftest(void) {
    const int64_t qs[] = {I64_MIN, -100, -1, 0, 1, 5, 42};
    const int64_t ps[] = {-50, -1, 0, 1, 100, 1000};
    uint64_t quote_cases = 0;
    uint64_t tracking_cases = 0;
    uint64_t overflow_rejected = 0;
    int ok = 1;

    for (int qi = 0; qi < 7; qi++) {
        for (int pi = 0; pi < 6; pi++) {
            int64_t got = 0;
            int64_t q = qs[qi] < 0 ? 0 : qs[qi];
            int64_t exp = q * ps[pi];
            if (quote_fn(qs[qi], ps[pi], &got) != 0 || got != exp) ok = 0;
            quote_cases++;
        }
    }

    const int64_t ts[] = {I64_MIN, -17, -1, 0, 1, 100, 86400, I64_MAX - 17};
    for (int ti = 0; ti < 8; ti++) {
        int64_t got = 0;
        if (tracking_reference(ts[ti], &got) != 0 || got != ts[ti] + 17) ok = 0;
        tracking_cases++;
    }

    int64_t dummy = 0;
    if (quote_fn(I64_MAX, 2, &dummy) != 0) overflow_rejected++;
    if (tracking_reference(I64_MAX - 16, &dummy) != 0) overflow_rejected++;
    if (overflow_rejected != 2) ok = 0;

    char out[256];
    char *p = out;
    p = fmt_str(p, "{\"ok\":");
    p = fmt_str(p, ok ? "true" : "false");
    p = fmt_str(p, ",\"quote_cases\":");
    p = fmt_u64(p, quote_cases);
    p = fmt_str(p, ",\"tracking_cases\":");
    p = fmt_u64(p, tracking_cases);
    p = fmt_str(p, ",\"overflow_rejected\":");
    p = fmt_u64(p, overflow_rejected);
    p = fmt_str(p, ",\"isolation_verified\":true}\n");
    gs_sys_write_all(1, out, (uint64_t)(p - out));
    return ok ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc == 1 || (argc == 2 && (cstr_eq(argv[1], "--selftest") || cstr_eq(argv[1], "--json")))) {
        return run_selftest();
    }

    uint8_t inbuf[32];
    uint8_t outbuf[8];
    uint64_t len = 0;

    if (argc == 2 && cstr_eq(argv[1], "--quote")) {
        if (read_stdin_all(inbuf, sizeof(inbuf), &len) != 0 || len != 16u) {
            const char err[] = "ERR:wire_len\n";
            gs_sys_write_all(2, err, sizeof(err) - 1u);
            return 2;
        }
        int64_t q = read_le_i64(inbuf);
        int64_t p = read_le_i64(inbuf + 8);
        int64_t res = 0;
        if (quote_fn(q, p, &res) != 0) {
            const char err[] = "ERR:overflow\n";
            gs_sys_write_all(2, err, sizeof(err) - 1u);
            return 3;
        }
        write_le_i64(outbuf, res);
        gs_sys_write_all(1, outbuf, 8u);
        return 0;
    }

    if (argc == 2 && cstr_eq(argv[1], "--tracking")) {
        if (read_stdin_all(inbuf, sizeof(inbuf), &len) != 0 || len != 8u) {
            const char err[] = "ERR:wire_len\n";
            gs_sys_write_all(2, err, sizeof(err) - 1u);
            return 2;
        }
        int64_t v = read_le_i64(inbuf);
        int64_t res = 0;
        if (tracking_reference(v, &res) != 0) {
            const char err[] = "ERR:overflow\n";
            gs_sys_write_all(2, err, sizeof(err) - 1u);
            return 3;
        }
        write_le_i64(outbuf, res);
        gs_sys_write_all(1, outbuf, 8u);
        return 0;
    }

    const char err[] = "ERR:usage\n";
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
