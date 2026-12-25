#include <stdint.h>

extern int64_t gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

#define MAX_BATCH_BYTES 65536u
static uint8_t g_buf[MAX_BATCH_BYTES];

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

static int64_t ascii_lower(int64_t c) {
    return (c >= 65 && c <= 90) ? (c + 32) : c;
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

static int run_selftest(void) {
    int64_t extras[5] = {
        (int64_t)-9223372036854775807LL - 1LL,
        -1LL,
        65279LL,
        1114111LL,
        9223372036854775807LL
    };
    uint64_t samples = 0;
    uint64_t upper_converted = 0;
    uint64_t idempotent = 0;
    int ok = 1;

    for (int i = 0; i < 5; i++) {
        int64_t x = extras[i];
        int64_t y = ascii_lower(x);
        int64_t y2 = ascii_lower(y);
        samples++;
        if (y != x) ok = 0;
        if (y2 == y) idempotent++;
        else ok = 0;
    }

    for (int64_t c = 0; c < 256; c++) {
        int64_t y = ascii_lower(c);
        int64_t y2 = ascii_lower(y);
        int64_t exp = (c >= 65 && c <= 90) ? (c + 32) : c;
        samples++;
        if (y != exp) ok = 0;
        if (y != c) upper_converted++;
        if (y2 == y) idempotent++;
        else ok = 0;
    }

    if (samples != 261 || upper_converted != 26 || idempotent != 261) {
        ok = 0;
    }

    char out[192];
    char *p = out;
    p = fmt_str(p, "{\"ok\":");
    p = fmt_str(p, ok ? "true" : "false");
    p = fmt_str(p, ",\"samples\":");
    p = fmt_u64(p, samples);
    p = fmt_str(p, ",\"upper_converted\":");
    p = fmt_u64(p, upper_converted);
    p = fmt_str(p, ",\"idempotent\":");
    p = fmt_u64(p, idempotent);
    p = fmt_str(p, "}\n");
    gs_sys_write_all(1, out, (uint64_t)(p - out));
    return ok ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && (cstr_eq(argv[1], "--selftest") || cstr_eq(argv[1], "--json"))) {
        return run_selftest();
    }

    int batch = 0;
    if (argc == 1 || (argc == 2 && cstr_eq(argv[1], "--wire"))) {
        batch = 0;
    } else if (argc == 2 && cstr_eq(argv[1], "--batch")) {
        batch = 1;
    } else {
        const char err[] = "ERR:usage\n";
        gs_sys_write_all(2, err, sizeof(err) - 1u);
        return 2;
    }

    uint64_t len = 0;
    if (read_stdin_all(g_buf, MAX_BATCH_BYTES, &len) != 0) {
        const char err[] = "ERR:stdin_limit\n";
        gs_sys_write_all(2, err, sizeof(err) - 1u);
        return 2;
    }

    if (!batch && len != 8u) {
        const char err[] = "ERR:wire_len\n";
        gs_sys_write_all(2, err, sizeof(err) - 1u);
        return 2;
    }
    if (batch && (len % 8u) != 0u) {
        const char err[] = "ERR:batch_align\n";
        gs_sys_write_all(2, err, sizeof(err) - 1u);
        return 2;
    }

    for (uint64_t off = 0; off < len; off += 8u) {
        int64_t x = read_le_i64(g_buf + off);
        int64_t y = ascii_lower(x);
        write_le_i64(g_buf + off, y);
    }

    if (gs_sys_write_all(1, g_buf, len) < 0) {
        return 1;
    }
    return 0;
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
