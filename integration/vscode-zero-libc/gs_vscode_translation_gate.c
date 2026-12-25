#include <stdint.h>

typedef struct {
    uint8_t *base;
    uint64_t cap;
    uint64_t pos;
} Arena;

extern void gs_arena_init(Arena *a, uint8_t *base, uint64_t cap);
extern int64_t gs_json_validate_strict(const uint8_t *buf, uint64_t len, Arena *tmp);
extern void gs_sha256(const uint8_t *data, uint64_t len, uint8_t out[32]);
extern void gs_hex_encode(const uint8_t *src, uint64_t len, uint8_t *dst);

static inline int64_t sys_write(int fd, const void *buf, uint64_t len) {
    int64_t ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(1), "D"(fd), "S"(buf), "d"(len) : "rcx", "r11", "memory");
    return ret;
}

static inline __attribute__((noreturn)) void sys_exit(int code) {
    __asm__ volatile("syscall" : : "a"(60), "D"(code) : "memory");
    __builtin_unreachable();
}

static uint64_t slen(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static int seq(const char *a, const char *b) {
    while (*a && *a == *b) { a++; b++; }
    return *a == *b;
}

static void write_str(int fd, const char *s) {
    sys_write(fd, s, slen(s));
}

static void write_buf(int fd, const uint8_t *s, uint64_t n) {
    sys_write(fd, s, n);
}

static void write_u64(int fd, uint64_t v) {
    char buf[24];
    int i = 0;
    if (v == 0) { write_str(fd, "0"); return; }
    while (v > 0) { buf[i++] = (char)('0' + (v % 10)); v /= 10; }
    char rev[24];
    for (int j = 0; j < i; j++) rev[j] = buf[i - 1 - j];
    sys_write(fd, rev, (uint64_t)i);
}

static int parse_u64_strict(const char *s, uint64_t *out) {
    if (!s[0]) return 0;
    uint64_t v = 0;
    for (uint64_t i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        uint64_t d = (uint64_t)(s[i] - '0');
        if (v > (UINT64_MAX - d) / 10) return 0;
        v = v * 10 + d;
    }
    *out = v;
    return 1;
}

static int is_ident_char(unsigned char c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
           (c >= '0' && c <= '9') || c == '_';
}

static int is_ident_start(unsigned char c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_';
}

static int count_cyrillic_utf8(const uint8_t *s, uint64_t len, uint64_t *out_count) {
    uint64_t i = 0, cyr = 0;
    while (i < len) {
        uint8_t b0 = s[i];
        if (b0 < 0x80) {
            i++;
        } else if ((b0 & 0xE0) == 0xC0) {
            if (i + 1 >= len) return -1;
            uint8_t b1 = s[i + 1];
            if ((b1 & 0xC0) != 0x80) return -1;
            uint32_t cp = ((uint32_t)(b0 & 0x1F) << 6) | (uint32_t)(b1 & 0x3F);
            if (cp < 0x80) return -1;
            if (cp >= 0x0400 && cp <= 0x04FF) cyr++;
            i += 2;
        } else if ((b0 & 0xF0) == 0xE0) {
            if (i + 2 >= len) return -1;
            uint8_t b1 = s[i + 1], b2 = s[i + 2];
            if ((b1 & 0xC0) != 0x80 || (b2 & 0xC0) != 0x80) return -1;
            uint32_t cp = ((uint32_t)(b0 & 0x0F) << 12) | ((uint32_t)(b1 & 0x3F) << 6) | (uint32_t)(b2 & 0x3F);
            if (cp < 0x800 || (cp >= 0xD800 && cp <= 0xDFFF)) return -1;
            i += 3;
        } else if ((b0 & 0xF8) == 0xF0) {
            if (i + 3 >= len) return -1;
            uint8_t b1 = s[i + 1], b2 = s[i + 2], b3 = s[i + 3];
            if ((b1 & 0xC0) != 0x80 || (b2 & 0xC0) != 0x80 || (b3 & 0xC0) != 0x80) return -1;
            uint32_t cp = ((uint32_t)(b0 & 0x07) << 18) | ((uint32_t)(b1 & 0x3F) << 12) |
                          ((uint32_t)(b2 & 0x3F) << 6) | (uint32_t)(b3 & 0x3F);
            if (cp < 0x10000 || cp > 0x10FFFF) return -1;
            i += 4;
        } else {
            return -1;
        }
    }
    *out_count = cyr;
    return 0;
}

static int check_symbol_id(const char *s, const char **err_out) {
    const char *prefix = "function:";
    uint64_t n = slen(s);
    if (n == 0 || n > 256) { *err_out = "invalid_length"; return 1; }
    if (n > 9) {
        int is_fn = 1;
        for (int i = 0; i < 9; i++) {
            if (s[i] != prefix[i]) { is_fn = 0; break; }
        }
        if (is_fn) {
            if (!is_ident_start((unsigned char)s[9])) { *err_out = "invalid_fn_name"; return 1; }
            for (uint64_t i = 10; i < n; i++) {
                if (!is_ident_char((unsigned char)s[i])) { *err_out = "invalid_fn_name"; return 1; }
            }
            *err_out = "";
            return 0;
        }
    }
    const char *mid = ":parameter:";
    int pos = -1;
    for (uint64_t i = 0; i + 11 < n; i++) {
        int match = 1;
        for (int j = 0; j < 11; j++) {
            if (s[i + (uint64_t)j] != mid[j]) { match = 0; break; }
        }
        if (match) { pos = (int)i; break; }
    }
    if (pos <= 0) { *err_out = "unsupported_symbol_kind"; return 1; }
    if (!is_ident_start((unsigned char)s[0])) { *err_out = "invalid_fn_name"; return 1; }
    for (int i = 1; i < pos; i++) {
        if (!is_ident_char((unsigned char)s[i])) { *err_out = "invalid_fn_name"; return 1; }
    }
    uint64_t idx = 0;
    if (!parse_u64_strict(s + pos + 11, &idx)) { *err_out = "invalid_param_index"; return 1; }
    *err_out = "";
    return 0;
}

static uint8_t g_arena_buf[65536];

static int run_selftest(void) {
    int passed = 0;
    uint64_t cyr = 0;
    const char *err = "";

    const uint8_t ru[] = {0xD0, 0xBF, 0xD1, 0x80, 0xD0, 0xB8, 0xD0, 0xB2, 0xD0, 0xB5, 0xD1, 0x82};
    if (count_cyrillic_utf8(ru, sizeof(ru), &cyr) == 0 && cyr == 6) passed++;
    const uint8_t asc[] = "hello";
    if (count_cyrillic_utf8(asc, 5, &cyr) == 0 && cyr == 0) passed++;
    const uint8_t bad_u8[] = {0xD0};
    if (count_cyrillic_utf8(bad_u8, 1, &cyr) != 0) passed++;
    if (check_symbol_id("function:net_profit", &err) == 0) passed++;
    if (check_symbol_id("net_profit:parameter:0", &err) == 0) passed++;
    if (check_symbol_id("net_profit:parameter:abc", &err) != 0) passed++;
    if (check_symbol_id("var:x", &err) != 0) passed++;

    Arena a;
    gs_arena_init(&a, g_arena_buf, sizeof(g_arena_buf));
    const char *ok_j = "{\"accepted\":3,\"remaining\":0}";
    if (gs_json_validate_strict((const uint8_t *)ok_j, slen(ok_j), &a) == 0) passed++;
    gs_arena_init(&a, g_arena_buf, sizeof(g_arena_buf));
    const char *bad_j = "{\"a\":1,\"a\":2}";
    if (gs_json_validate_strict((const uint8_t *)bad_j, slen(bad_j), &a) != 0) passed++;

    uint8_t dig[32];
    gs_sha256((const uint8_t *)ok_j, slen(ok_j), dig);
    if (dig[0] != 0 || dig[1] != 0) passed++;

    if (passed == 10) {
        write_str(1, "{\"ok\":true,\"selftest\":10}\n");
        return 0;
    }
    write_str(1, "{\"ok\":false,\"selftest\":");
    write_u64(1, (uint64_t)passed);
    write_str(1, "}\n");
    return 1;
}

__attribute__((used)) void gs_main(uint64_t argc, char **argv) {
    if (argc < 2) {
        write_str(2, "usage: --selftest | --check-cyrillic <utf8> | --check-budget <accepted> <remaining> <calls> <expected> | --check-reuse <before> <after> <remaining> | --check-symbol-id <id> | --check-receipt <json>\n");
        sys_exit(2);
    }
    const char *cmd = argv[1];
    if (seq(cmd, "--selftest")) sys_exit(run_selftest());
    if (seq(cmd, "--check-cyrillic") && argc == 3) {
        uint64_t cyr = 0;
        if (count_cyrillic_utf8((const uint8_t *)argv[2], slen(argv[2]), &cyr) != 0) {
            write_str(1, "{\"ok\":false,\"reason\":\"invalid_utf8\"}\n");
            sys_exit(1);
        }
        write_str(1, "{\"ok\":true,\"cyrillic\":");
        write_u64(1, cyr);
        write_str(1, ",\"valid_utf8\":true}\n");
        sys_exit(0);
    }
    if (seq(cmd, "--check-budget") && argc == 6) {
        uint64_t acc = 0, rem = 0, calls = 0, exp = 0;
        if (!parse_u64_strict(argv[2], &acc) || !parse_u64_strict(argv[3], &rem) ||
            !parse_u64_strict(argv[4], &calls) || !parse_u64_strict(argv[5], &exp)) {
            write_str(1, "{\"ok\":false,\"reason\":\"invalid_number\"}\n");
            sys_exit(1);
        }
        if (acc != exp) { write_str(1, "{\"ok\":false,\"reason\":\"accepted_mismatch\"}\n"); sys_exit(1); }
        if (rem != 0) { write_str(1, "{\"ok\":false,\"reason\":\"remaining_nonzero\"}\n"); sys_exit(1); }
        if (calls < 1 || calls > 2) { write_str(1, "{\"ok\":false,\"reason\":\"model_calls_out_of_budget\"}\n"); sys_exit(1); }
        write_str(1, "{\"ok\":true,\"reason\":\"ok\"}\n");
        sys_exit(0);
    }
    if (seq(cmd, "--check-reuse") && argc == 5) {
        uint64_t bef = 0, aft = 0, rem = 0;
        if (!parse_u64_strict(argv[2], &bef) || !parse_u64_strict(argv[3], &aft) || !parse_u64_strict(argv[4], &rem)) {
            write_str(1, "{\"ok\":false,\"reason\":\"invalid_number\"}\n");
            sys_exit(1);
        }
        if (aft != bef) { write_str(1, "{\"ok\":false,\"reason\":\"unexpected_model_call\"}\n"); sys_exit(1); }
        if (rem != 0) { write_str(1, "{\"ok\":false,\"reason\":\"remaining_nonzero\"}\n"); sys_exit(1); }
        write_str(1, "{\"ok\":true,\"reason\":\"ok\"}\n");
        sys_exit(0);
    }
    if (seq(cmd, "--check-symbol-id") && argc == 3) {
        const char *err = "";
        int rc = check_symbol_id(argv[2], &err);
        if (rc == 0) { write_str(1, "{\"ok\":true,\"reason\":\"ok\"}\n"); sys_exit(0); }
        write_str(1, "{\"ok\":false,\"reason\":\"");
        write_str(1, err);
        write_str(1, "\"}\n");
        sys_exit(1);
    }
    if (seq(cmd, "--check-receipt") && argc == 3) {
        const uint8_t *j = (const uint8_t *)argv[2];
        uint64_t jlen = slen(argv[2]);
        Arena a;
        gs_arena_init(&a, g_arena_buf, sizeof(g_arena_buf));
        if (gs_json_validate_strict(j, jlen, &a) != 0) {
            write_str(1, "{\"ok\":false,\"reason\":\"json_invalid\"}\n");
            sys_exit(1);
        }
        uint8_t digest[32], hex[64];
        gs_sha256(j, jlen, digest);
        gs_hex_encode(digest, 32, hex);
        write_str(1, "{\"ok\":true,\"sha256\":\"");
        write_buf(1, hex, 64);
        write_str(1, "\"}\n");
        sys_exit(0);
    }
    write_str(2, "invalid args\n");
    sys_exit(2);
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov $60, %eax\n"
    "  xor %edi, %edi\n"
    "  syscall\n"
);
