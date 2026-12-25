typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;
typedef int i32;

extern i64 gs_sys_read(i64 fd, void *buf, u64 len);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern void gs_sys_exit_group(i64 code) __attribute__((noreturn));

#define MAX_IN (1024 * 1024)
static u8 g_in[MAX_IN];
static u64 g_len = 0;
static u64 g_pos = 0;
static u64 g_max_depth = 64;

static u64 cstr_len(const char *s) { u64 n = 0; while (s[n]) n++; return n; }
static int cstr_eq(const char *a, const char *b) { while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b; }
static void write_s(i64 fd, const char *s) { gs_sys_write_all(fd, s, cstr_len(s)); }

static void write_u64(i64 fd, u64 v) {
    char tmp[24], out[24]; int n = 0;
    if (v == 0) tmp[n++] = '0';
    else while (v > 0) { tmp[n++] = (char)('0' + (v % 10)); v /= 10; }
    for (int i = 0; i < n; i++) out[i] = tmp[n - 1 - i];
    gs_sys_write_all(fd, out, (u64)n);
}

static void write_i32(i64 fd, i32 v) {
    if (v < 0) { write_s(fd, "-"); write_u64(fd, (u64)(-(i64)v)); }
    else write_u64(fd, (u64)v);
}

static int parse_u64(const char *s, u64 *out) {
    if (!s || !s[0]) return 0;
    u64 v = 0;
    for (u64 i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 next = v * 10 + (u64)(s[i] - '0');
        if (next < v) return 0;
        v = next;
    }
    *out = v;
    return 1;
}

static u64 read_stdin_all(void) {
    u64 tot = 0;
    while (tot < MAX_IN) {
        i64 n = gs_sys_read(0, g_in + tot, MAX_IN - tot);
        if (n <= 0) break;
        tot += (u64)n;
    }
    return tot;
}

static void skip_ws(void) {
    while (g_pos < g_len) {
        u8 c = g_in[g_pos];
        if (c == ' ' || c == '\t' || c == '\n' || c == '\r') g_pos++;
        else break;
    }
}
static int is_hex(u8 c) { return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F'); }
static int parse_value(u64 depth);

static int parse_string(void) {
    if (g_pos >= g_len || g_in[g_pos] != '"') return 0;
    g_pos++;
    while (g_pos < g_len) {
        u8 c = g_in[g_pos++];
        if (c == '"') return 1;
        if (c < 0x20) return 0;
        if (c == '\\') {
            if (g_pos >= g_len) return 0;
            u8 e = g_in[g_pos++];
            if (e == '"' || e == '\\' || e == '/' || e == 'b' || e == 'f' || e == 'n' || e == 'r' || e == 't') continue;
            if (e == 'u') {
                if (g_pos + 4 > g_len) return 0;
                for (int i = 0; i < 4; i++) if (!is_hex(g_in[g_pos++])) return 0;
                continue;
            }
            return 0;
        }
    }
    return 0;
}

static int parse_number(void) {
    if (g_pos < g_len && g_in[g_pos] == '-') g_pos++;
    if (g_pos >= g_len) return 0;
    if (g_in[g_pos] == '0') g_pos++;
    else if (g_in[g_pos] >= '1' && g_in[g_pos] <= '9') {
        while (g_pos < g_len && g_in[g_pos] >= '0' && g_in[g_pos] <= '9') g_pos++;
    } else return 0;
    if (g_pos < g_len && g_in[g_pos] == '.') {
        g_pos++;
        if (g_pos >= g_len || g_in[g_pos] < '0' || g_in[g_pos] > '9') return 0;
        while (g_pos < g_len && g_in[g_pos] >= '0' && g_in[g_pos] <= '9') g_pos++;
    }
    if (g_pos < g_len && (g_in[g_pos] == 'e' || g_in[g_pos] == 'E')) {
        g_pos++;
        if (g_pos < g_len && (g_in[g_pos] == '+' || g_in[g_pos] == '-')) g_pos++;
        if (g_pos >= g_len || g_in[g_pos] < '0' || g_in[g_pos] > '9') return 0;
        while (g_pos < g_len && g_in[g_pos] >= '0' && g_in[g_pos] <= '9') g_pos++;
    }
    return 1;
}

static int match_lit(const char *s) {
    u64 n = cstr_len(s);
    if (g_pos + n > g_len) return 0;
    for (u64 i = 0; i < n; i++) if (g_in[g_pos + i] != (u8)s[i]) return 0;
    g_pos += n;
    return 1;
}

static int parse_value(u64 depth) {
    skip_ws();
    if (g_pos >= g_len) return 0;
    u8 c = g_in[g_pos];
    if (c == '"') return parse_string();
    if (c == '-' || (c >= '0' && c <= '9')) return parse_number();
    if (c == 't') return match_lit("true");
    if (c == 'f') return match_lit("false");
    if (c == 'n') return match_lit("null");
    if (c == '[') {
        if (depth >= g_max_depth) return 0;
        g_pos++; skip_ws();
        if (g_pos < g_len && g_in[g_pos] == ']') { g_pos++; return 1; }
        for (;;) {
            if (!parse_value(depth + 1)) return 0;
            skip_ws();
            if (g_pos >= g_len) return 0;
            if (g_in[g_pos] == ']') { g_pos++; return 1; }
            if (g_in[g_pos] != ',') return 0;
            g_pos++;
        }
    }
    if (c == '{') {
        if (depth >= g_max_depth) return 0;
        g_pos++; skip_ws();
        if (g_pos < g_len && g_in[g_pos] == '}') { g_pos++; return 1; }
        for (;;) {
            skip_ws();
            if (!parse_string()) return 0;
            skip_ws();
            if (g_pos >= g_len || g_in[g_pos] != ':') return 0;
            g_pos++;
            if (!parse_value(depth + 1)) return 0;
            skip_ws();
            if (g_pos >= g_len) return 0;
            if (g_in[g_pos] == '}') { g_pos++; return 1; }
            if (g_in[g_pos] != ',') return 0;
            g_pos++;
        }
    }
    return 0;
}

static u64 app_main(i64 argc, char **argv) {
    if (argc < 2 || !argv[1] || !argv[1][0]) {
        write_s(2, "FAIL ERR_ARGC: usage: gs_json_runtime_codec.elf <--entries|--state-words D|--pack-u32|--validate [D]>\n");
        return 2;
    }
    if (cstr_eq(argv[1], "--entries") && argc == 2) {
        write_s(1, "[\"json_parse\",\"json_stream_begin\",\"json_feed\",\"json_feed_at\",\"json_validate_begin\",\"json_validate_feed\",\"json_validate_feed_at\",\"json_validate\"]\n");
        return 0;
    }
    if (cstr_eq(argv[1], "--state-words") && argc == 3) {
        u64 depth = 0;
        if (!parse_u64(argv[2], &depth) || depth > 1000000ULL) {
            write_s(2, "FAIL ERR_BAD_DEPTH\n");
            return 2;
        }
        write_u64(1, 16ULL + 10ULL * (depth + 1ULL));
        write_s(1, "\n");
        return 0;
    }
    if (cstr_eq(argv[1], "--pack-u32") && argc == 2) {
        g_len = read_stdin_all();
        u64 words = (g_len + 3ULL) / 4ULL;
        write_s(1, "[");
        for (u64 i = 0; i < words; i++) {
            u32 w = 0;
            for (u64 b = 0; b < 4; b++) {
                u64 idx = i * 4ULL + b;
                if (idx < g_len) w |= ((u32)g_in[idx]) << (b * 8ULL);
            }
            if (i) write_s(1, ",");
            write_i32(1, (i32)w);
        }
        write_s(1, "]\n");
        return 0;
    }
    if (cstr_eq(argv[1], "--validate") && (argc == 2 || argc == 3)) {
        if (argc == 3) {
            if (!parse_u64(argv[2], &g_max_depth) || g_max_depth > 1000000ULL) {
                write_s(2, "FAIL ERR_BAD_DEPTH\n");
                return 2;
            }
        }
        g_len = read_stdin_all();
        g_pos = 0;
        if (!parse_value(0)) { write_s(1, "INVALID\n"); return 1; }
        skip_ws();
        if (g_pos != g_len) { write_s(1, "INVALID\n"); return 1; }
        write_s(1, "VALID\n");
        return 0;
    }
    write_s(2, "FAIL ERR_ARGC\n");
    return 2;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call c_entry\n"
    "  mov %rax, %rdi\n"
    "  call gs_sys_exit_group\n"
);

u64 c_entry(i64 argc, char **argv) { return app_main(argc, argv); }
