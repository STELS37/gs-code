#include <stdint.h>

extern int64_t gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);
extern void gs_sha256(const uint8_t *data, uint64_t len, uint8_t out[32]);

#define MAX_INPUT_BYTES (4u * 1024u * 1024u)
static uint8_t g_input[MAX_INPUT_BYTES];

static int64_t read_stdin_all(uint8_t *buf, uint64_t cap, uint64_t *out_len) {
    uint64_t total = 0;
    for (;;) {
        if (total >= cap) {
            uint8_t extra;
            int64_t n = gs_sys_read(0, &extra, 1u);
            if (n == -4) {
                continue;
            }
            if (n > 0) {
                return -2;
            }
            break;
        }
        int64_t n = gs_sys_read(0, buf + total, cap - total);
        if (n == -4) {
            continue;
        }
        if (n < 0) {
            return -1;
        }
        if (n == 0) {
            break;
        }
        total += (uint64_t)n;
    }
    *out_len = total;
    return 0;
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) {
        return 0;
    }
    return gs_mem_eq(a, b, la);
}

static int hex_nibble(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return 10 + (c - 'a');
    if (c >= 'A' && c <= 'F') return 10 + (c - 'A');
    return -1;
}

static int parse_hex32(const char *s, uint8_t out[32]) {
    if (gs_cstr_len(s) != 64u) {
        return -1;
    }
    for (int i = 0; i < 32; i++) {
        int hi = hex_nibble(s[i * 2]);
        int lo = hex_nibble(s[i * 2 + 1]);
        if (hi < 0 || lo < 0) {
            return -1;
        }
        out[i] = (uint8_t)((hi << 4) | lo);
    }
    return 0;
}

static void to_hex64(const uint8_t in[32], char out[65]) {
    static const char H[] = "0123456789abcdef";
    for (int i = 0; i < 32; i++) {
        out[i * 2]     = H[(in[i] >> 4) & 0xf];
        out[i * 2 + 1] = H[in[i] & 0xf];
    }
    out[64] = '\0';
}

/* Constant-time 32-byte digest compare to avoid timing side-channels. */
static int ct_eq32(const uint8_t a[32], const uint8_t b[32]) {
    uint8_t diff = 0;
    for (int i = 0; i < 32; i++) {
        diff |= (uint8_t)(a[i] ^ b[i]);
    }
    return diff == 0;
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
    while (*s) {
        *p++ = *s++;
    }
    return p;
}

/* Modes:
 *  (no args) / --hash              : hash stdin, emit {"ok":true,"bytes":N,"sha256":"..."}
 *  --pin <64-hex-expected-digest>  : verify stdin SHA-256 matches pinned root/digest (exit 0 or 3)
 */
int gs_main(int argc, char **argv) {
    int check_pin = 0;
    uint8_t expected[32];

    if (argc == 1 || (argc == 2 && cstr_eq(argv[1], "--hash"))) {
        check_pin = 0;
    } else if (argc == 3 && cstr_eq(argv[1], "--pin")) {
        if (parse_hex32(argv[2], expected) != 0) {
            const char *e = "ERR:invalid_pin_hex\n";
            (void)gs_sys_write_all(2, e, gs_cstr_len(e));
            return 2;
        }
        check_pin = 1;
    } else {
        const char *u = "ERR:usage\n";
        (void)gs_sys_write_all(2, u, gs_cstr_len(u));
        return 2;
    }

    uint64_t len = 0;
    if (read_stdin_all(g_input, MAX_INPUT_BYTES, &len) != 0) {
        const char *e = "ERR:stdin_limit\n";
        (void)gs_sys_write_all(2, e, gs_cstr_len(e));
        return 2;
    }

    uint8_t digest[32];
    gs_sha256(g_input, len, digest);

    char hex[65];
    to_hex64(digest, hex);

    if (!check_pin) {
        char out[192];
        char *p = out;
        p = fmt_str(p, "{\"ok\":true,\"bytes\":");
        p = fmt_u64(p, len);
        p = fmt_str(p, ",\"sha256\":\"");
        p = fmt_str(p, hex);
        p = fmt_str(p, "\"}\n");
        (void)gs_sys_write_all(1, out, (uint64_t)(p - out));
        return 0;
    }

    int matched = ct_eq32(digest, expected);
    char out[256];
    char *p = out;
    p = fmt_str(p, matched ? "{\"ok\":true,\"matched\":true,\"bytes\":" : "{\"ok\":false,\"matched\":false,\"bytes\":");
    p = fmt_u64(p, len);
    p = fmt_str(p, ",\"sha256\":\"");
    p = fmt_str(p, hex);
    p = fmt_str(p, "\"}\n");
    (void)gs_sys_write_all(matched ? 1 : 2, out, (uint64_t)(p - out));
    return matched ? 0 : 3;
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
