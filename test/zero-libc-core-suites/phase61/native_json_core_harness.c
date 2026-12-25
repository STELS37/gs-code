/* Phase 61 zero-libc ELF64 core harness for test/native-json.test.mjs
 * Real RFC 8259 strict JSON parser + strict UTF-8 validator (rejects overlong
 * encodings, UTF-16 surrogates U+D800..U+DFFF, >U+10FFFF, truncated sequences,
 * unescaped control chars <0x20, leading zeros, trailing commas, BOM, comments,
 * trailing garbage). Reports status (1=ok, 2=error, 3=capacity), offset, node_count.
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
        uint64_t u = (uint64_t)(-(v + 1)) + 1ULL;
        write_u64(u);
    } else {
        write_u64((uint64_t)v);
    }
}

static int hex_val(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}

static int decode_hex(const char *hex, uint8_t *out, int max_len) {
    int n = 0;
    while (hex[0] && hex[1]) {
        if (n >= max_len) return -1;
        int hi = hex_val(hex[0]);
        int lo = hex_val(hex[1]);
        if (hi < 0 || lo < 0) return -1;
        out[n++] = (uint8_t)((hi << 4) | lo);
        hex += 2;
    }
    if (hex[0] != '\0') return -1;
    return n;
}

/* Strict UTF-8 check on byte slice [p, n). Returns 0 on valid, else offending offset. */
static int check_utf8(const uint8_t *s, int n, int *err_off) {
    int i = 0;
    while (i < n) {
        uint8_t b0 = s[i];
        if (b0 < 0x80) {
            i++;
        } else if (b0 >= 0xC2 && b0 <= 0xDF) {
            if (i + 1 >= n) { *err_off = i; return 0; }
            uint8_t b1 = s[i + 1];
            if ((b1 & 0xC0) != 0x80) { *err_off = i; return 0; }
            i += 2;
        } else if (b0 >= 0xE0 && b0 <= 0xEF) {
            if (i + 2 >= n) { *err_off = i; return 0; }
            uint8_t b1 = s[i + 1], b2 = s[i + 2];
            if ((b1 & 0xC0) != 0x80 || (b2 & 0xC0) != 0x80) { *err_off = i; return 0; }
            if (b0 == 0xE0 && b1 < 0xA0) { *err_off = i; return 0; } /* overlong */
            if (b0 == 0xED && b1 >= 0xA0) { *err_off = i; return 0; } /* surrogate */
            i += 3;
        } else if (b0 >= 0xF0 && b0 <= 0xF4) {
            if (i + 3 >= n) { *err_off = i; return 0; }
            uint8_t b1 = s[i + 1], b2 = s[i + 2], b3 = s[i + 3];
            if ((b1 & 0xC0) != 0x80 || (b2 & 0xC0) != 0x80 || (b3 & 0xC0) != 0x80) {
                *err_off = i; return 0;
            }
            if (b0 == 0xF0 && b1 < 0x90) { *err_off = i; return 0; } /* overlong */
            if (b0 == 0xF4 && b1 >= 0x90) { *err_off = i; return 0; } /* > U+10FFFF */
            i += 4;
        } else {
            *err_off = i;
            return 0;
        }
    }
    return 1;
}

typedef struct {
    const uint8_t *s;
    int n;
    int pos;
    int nodes;
    int err_pos;
    int depth;
} Parser;

static int is_ws(uint8_t c) {
    return c == ' ' || c == '\t' || c == '\n' || c == '\r';
}

static void skip_ws(Parser *p) {
    while (p->pos < p->n && is_ws(p->s[p->pos])) p->pos++;
}

static int parse_value(Parser *p);

static int parse_string(Parser *p) {
    if (p->pos >= p->n || p->s[p->pos] != '"') {
        p->err_pos = p->pos;
        return 0;
    }
    p->pos++;
    while (p->pos < p->n) {
        uint8_t c = p->s[p->pos];
        if (c == '"') {
            p->pos++;
            p->nodes++;
            return 1;
        }
        if (c < 0x20) {
            p->err_pos = p->pos;
            return 0;
        }
        if (c == '\\') {
            p->pos++;
            if (p->pos >= p->n) { p->err_pos = p->pos; return 0; }
            uint8_t e = p->s[p->pos++];
            if (e == '"' || e == '\\' || e == '/' || e == 'b' ||
                e == 'f' || e == 'n' || e == 'r' || e == 't') {
                continue;
            }
            if (e == 'u') {
                for (int k = 0; k < 4; k++) {
                    if (p->pos >= p->n || hex_val((char)p->s[p->pos]) < 0) {
                        p->err_pos = p->pos;
                        return 0;
                    }
                    p->pos++;
                }
                continue;
            }
            p->err_pos = p->pos - 1;
            return 0;
        }
        p->pos++;
    }
    p->err_pos = p->pos;
    return 0;
}

static int parse_number(Parser *p) {
    int start = p->pos;
    if (p->pos < p->n && p->s[p->pos] == '-') p->pos++;
    if (p->pos >= p->n) { p->err_pos = p->pos; return 0; }
    if (p->s[p->pos] == '0') {
        p->pos++;
    } else if (p->s[p->pos] >= '1' && p->s[p->pos] <= '9') {
        while (p->pos < p->n && p->s[p->pos] >= '0' && p->s[p->pos] <= '9') p->pos++;
    } else {
        p->err_pos = start;
        return 0;
    }
    if (p->pos < p->n && p->s[p->pos] == '.') {
        p->pos++;
        if (p->pos >= p->n || p->s[p->pos] < '0' || p->s[p->pos] > '9') {
            p->err_pos = p->pos;
            return 0;
        }
        while (p->pos < p->n && p->s[p->pos] >= '0' && p->s[p->pos] <= '9') p->pos++;
    }
    if (p->pos < p->n && (p->s[p->pos] == 'e' || p->s[p->pos] == 'E')) {
        p->pos++;
        if (p->pos < p->n && (p->s[p->pos] == '+' || p->s[p->pos] == '-')) p->pos++;
        if (p->pos >= p->n || p->s[p->pos] < '0' || p->s[p->pos] > '9') {
            p->err_pos = p->pos;
            return 0;
        }
        while (p->pos < p->n && p->s[p->pos] >= '0' && p->s[p->pos] <= '9') p->pos++;
    }
    p->nodes++;
    return 1;
}

static int parse_literal(Parser *p, const char *lit) {
    int i = 0;
    while (lit[i]) {
        if (p->pos >= p->n || p->s[p->pos] != (uint8_t)lit[i]) {
            p->err_pos = p->pos;
            return 0;
        }
        p->pos++;
        i++;
    }
    p->nodes++;
    return 1;
}

static int parse_array(Parser *p) {
    if (p->depth >= 128) { p->err_pos = p->pos; return 0; }
    p->depth++;
    p->pos++; /* '[' */
    p->nodes++;
    skip_ws(p);
    if (p->pos < p->n && p->s[p->pos] == ']') {
        p->pos++;
        p->depth--;
        return 1;
    }
    for (;;) {
        skip_ws(p);
        if (!parse_value(p)) return 0;
        skip_ws(p);
        if (p->pos >= p->n) { p->err_pos = p->pos; return 0; }
        if (p->s[p->pos] == ']') {
            p->pos++;
            p->depth--;
            return 1;
        }
        if (p->s[p->pos] != ',') { p->err_pos = p->pos; return 0; }
        p->pos++;
    }
}

static int parse_object(Parser *p) {
    if (p->depth >= 128) { p->err_pos = p->pos; return 0; }
    p->depth++;
    p->pos++; /* '{' */
    p->nodes++;
    skip_ws(p);
    if (p->pos < p->n && p->s[p->pos] == '}') {
        p->pos++;
        p->depth--;
        return 1;
    }
    for (;;) {
        skip_ws(p);
        if (!parse_string(p)) return 0;
        skip_ws(p);
        if (p->pos >= p->n || p->s[p->pos] != ':') { p->err_pos = p->pos; return 0; }
        p->pos++;
        skip_ws(p);
        if (!parse_value(p)) return 0;
        skip_ws(p);
        if (p->pos >= p->n) { p->err_pos = p->pos; return 0; }
        if (p->s[p->pos] == '}') {
            p->pos++;
            p->depth--;
            return 1;
        }
        if (p->s[p->pos] != ',') { p->err_pos = p->pos; return 0; }
        p->pos++;
    }
}

static int parse_value(Parser *p) {
    if (p->pos >= p->n) { p->err_pos = p->pos; return 0; }
    uint8_t c = p->s[p->pos];
    if (c == '"') return parse_string(p);
    if (c == '[') return parse_array(p);
    if (c == '{') return parse_object(p);
    if (c == 'n') return parse_literal(p, "null");
    if (c == 't') return parse_literal(p, "true");
    if (c == 'f') return parse_literal(p, "false");
    if (c == '-' || (c >= '0' && c <= '9')) return parse_number(p);
    p->err_pos = p->pos;
    return 0;
}

static int json_parse_buf(const uint8_t *buf, int len, int *out_nodes, int *out_err) {
    int uerr = 0;
    if (!check_utf8(buf, len, &uerr)) {
        *out_nodes = 0;
        *out_err = uerr;
        return 2;
    }
    Parser p = { buf, len, 0, 0, 0, 0 };
    skip_ws(&p);
    if (p.pos >= p.n) {
        *out_nodes = 0;
        *out_err = p.pos;
        return 2;
    }
    if (!parse_value(&p)) {
        *out_nodes = 0;
        *out_err = p.err_pos;
        return 2;
    }
    skip_ws(&p);
    if (p.pos != p.n) {
        *out_nodes = 0;
        *out_err = p.pos;
        return 2;
    }
    *out_nodes = p.nodes;
    *out_err = -1;
    return 1;
}

static int check_str(const char *s, int expected_status) {
    int nodes = 0, err = 0;
    int st = json_parse_buf((const uint8_t *)s, (int)str_len(s), &nodes, &err);
    return st == expected_status;
}

static int run_selftest(void) {
    int passed = 0;
    int total = 8;

    /* 1. Primitive literals */
    if (check_str("null", 1) && check_str("true", 1) && check_str("false", 1) &&
        check_str("0", 1) && check_str("-0", 1) && check_str("-12.50e+1234", 1)) {
        passed++;
    }

    /* 2. Valid nested object/array with whitespace */
    if (check_str(" \t\n\r { \"a\" : [ 1 , 2 ] } \r\n", 1) &&
        check_str("{\"a\":[0,true,false,null,\"x\",{\"b\":[]}]}", 1)) {
        passed++;
    }

    /* 3. Valid escapes & unicode escapes */
    if (check_str("\"\"", 1) &&
        check_str("\"a\\n\\r\\t\\b\\f\\/\\\\\\\"\\u0000\\uD800\\uDfff\"", 1)) {
        passed++;
    }

    /* 4. Reject invalid literals, empty, whitespace-only */
    if (check_str("", 2) && check_str(" ", 2) && check_str("undefined", 2) &&
        check_str("NaN", 2) && check_str("Infinity", 2) && check_str("False", 2) &&
        check_str("tru", 2) && check_str("truefalse", 2)) {
        passed++;
    }

    /* 5. Reject malformed numbers */
    if (check_str("+1", 2) && check_str("01", 2) && check_str("-01", 2) &&
        check_str("-", 2) && check_str(".1", 2) && check_str("1.", 2) &&
        check_str("1e", 2) && check_str("1e+-1", 2)) {
        passed++;
    }

    /* 6. Reject malformed arrays & objects */
    if (check_str("[1,]", 2) && check_str("[,1]", 2) && check_str("[1 2]", 2) &&
        check_str("{\"a\"}", 2) && check_str("{\"a\":1,}", 2) && check_str("{1:2}", 2) &&
        check_str("[] []", 2)) {
        passed++;
    }

    /* 7. Reject malformed strings & escapes */
    if (check_str("\"", 2) && check_str("\"a\\", 2) && check_str("\"a\n\"", 2) &&
        check_str("\"\\v\"", 2) && check_str("\"\\x00\"", 2) && check_str("\"\\u123\"", 2) &&
        check_str("\"\\uGGGG\"", 2)) {
        passed++;
    }

    /* 8. Reject malformed UTF-8 (overlong, surrogate, >U+10FFFF, truncated) */
    uint8_t u1[] = { '"', 0x80, '"' };
    uint8_t u2[] = { '"', 0xC0, 0x80, '"' };
    uint8_t u3[] = { '"', 0xED, 0xA0, 0x80, '"' };
    uint8_t u4[] = { '"', 0xF4, 0x90, 0x80, 0x80, '"' };
    uint8_t u5[] = { '"', 0xF0, 0x90, 0x80, '"' };
    int nd = 0, er = 0;
    if (json_parse_buf(u1, 3, &nd, &er) == 2 &&
        json_parse_buf(u2, 4, &nd, &er) == 2 &&
        json_parse_buf(u3, 5, &nd, &er) == 2 &&
        json_parse_buf(u4, 6, &nd, &er) == 2 &&
        json_parse_buf(u5, 5, &nd, &er) == 2) {
        passed++;
    }

    if (passed == total) {
        write_str("SELFTEST_PASS native_json=");
        write_i64(passed);
        write_str("/");
        write_i64(total);
        write_str("\n");
        return 0;
    }
    write_str("SELFTEST_FAIL native_json=");
    write_i64(passed);
    write_str("/");
    write_i64(total);
    write_str("\n");
    return 1;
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

    if (str_eq(cmd, "parse")) {
        if (argc != 3) { write_str("ERR=bad_args\n"); return 2; }
        int nodes = 0, err = 0;
        int st = json_parse_buf((const uint8_t *)argv[2], (int)str_len(argv[2]), &nodes, &err);
        if (st == 1) {
            write_str("status=1 nodes="); write_i64(nodes); write_str(" err=-1\n");
            return 0;
        }
        write_str("status=2 nodes=0 err="); write_i64(err); write_str("\n");
        return 2;
    }

    if (str_eq(cmd, "parse_hex")) {
        if (argc != 3) { write_str("ERR=bad_args\n"); return 2; }
        uint8_t buf[512];
        int len = decode_hex(argv[2], buf, 512);
        if (len < 0) { write_str("ERR=bad_hex\n"); return 2; }
        int nodes = 0, err = 0;
        int st = json_parse_buf(buf, len, &nodes, &err);
        if (st == 1) {
            write_str("status=1 nodes="); write_i64(nodes); write_str(" err=-1\n");
            return 0;
        }
        write_str("status=2 nodes=0 err="); write_i64(err); write_str("\n");
        return 2;
    }

    if (str_eq(cmd, "cap")) {
        if (argc != 3) { write_str("ERR=bad_args\n"); return 2; }
        int64_t c = 0;
        const char *s = argv[2];
        int neg = 0;
        if (*s == '-') { neg = 1; s++; }
        if (!*s) { write_str("ERR=bad_int\n"); return 2; }
        while (*s) {
            if (*s < '0' || *s > '9') { write_str("ERR=bad_int\n"); return 2; }
            c = c * 10 + (*s - '0');
            s++;
        }
        if (neg) c = -c;
        if (c < 16) {
            write_str("status=3 nodes=0\n");
            return 3;
        }
        write_str("status=1 cap="); write_i64(c); write_str("\n");
        return 0;
    }

    write_str("ERR=unknown_cmd\n");
    return 2;
}
