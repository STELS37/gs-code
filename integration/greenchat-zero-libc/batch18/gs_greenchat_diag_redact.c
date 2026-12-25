/*
 * GreenChat Batch 18: Standalone Zero-Libc ELF64 Diagnostic Redaction Engine
 * Mirrors integration/greenchat/diag-redact.gs verbatim:
 *   op 1 (--sanitize <text>):          ctrl->space, collapse whitespace, trim
 *   op 2 (--mask <text>):              URL -> <url>, EMAIL -> e***@***, BLOB(>=25) -> <blob>,
 *                                      PHONE(7..15) -> #######, DIGITS(>=7) -> #######
 *   op 3 (--redact <text> <maxChars>): sanitize -> mask -> truncate to maxChars
 */

typedef unsigned long  u64;
typedef long           i64;
typedef unsigned int   u32;
typedef unsigned char  u8;

#define CAP 4096

static char g_buf_a[CAP];
static char g_buf_b[CAP];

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

static int is_ctrl(u8 c) { return c <= 31 || c == 127; }
static int is_ws(u8 c)   { return c == ' ' || (c >= 9 && c <= 13); }
static int is_digit(u8 c){ return c >= '0' && c <= '9'; }
static int is_alpha(u8 c){ return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z'); }
static int is_alnum(u8 c){ return is_alpha(c) || is_digit(c); }
static int is_word(u8 c) { return is_alnum(c) || c == '_'; }
static u8  to_lower(u8 c){ return (c >= 'A' && c <= 'Z') ? (u8)(c + 32) : c; }

static int is_url_char(u8 c)     { return !is_ws(c) && c != '"' && c != '\'' && c != '<' && c != '>'; }
static int is_email_local(u8 c)  { return is_alnum(c) || c == '.' || c == '_' || c == '%' || c == '+' || c == '-'; }
static int is_email_domain(u8 c) { return is_alnum(c) || c == '.' || c == '-'; }
static int is_blob_char(u8 c)    { return is_alnum(c) || c == '+' || c == '=' || c == '_' || c == '-'; }
static int is_phone_sep(u8 c)    { return is_ws(c) || c == '(' || c == ')' || c == '.' || c == '-'; }

static int parse_u32(const char *s, u32 *out) {
    if (!s || !*s) return 0;
    u64 v = 0;
    for (u64 i = 0; s[i]; i++) {
        if (!is_digit((u8)s[i])) return 0;
        v = v * 10u + (u64)(s[i] - '0');
        if (v > 0xFFFFFFFFULL) return 0;
    }
    *out = (u32)v;
    return 1;
}

static int emit_bytes(char *dst, u64 *w, u64 cap, const char *src, u64 n) {
    if (*w + n > cap) return 0;
    for (u64 i = 0; i < n; i++) dst[*w + i] = src[i];
    *w += n;
    return 1;
}

static int pass_sanitize(const char *src, u64 len, char *dst, u64 cap, u64 *out_len) {
    u64 w = 0;
    int pend = 0;
    for (u64 i = 0; i < len; i++) {
        u8 u = (u8)src[i];
        if (is_ctrl(u) || is_ws(u)) {
            if (w > 0) pend = 1;
        } else {
            if (pend) {
                if (w + 2 > cap) return 0;
                dst[w++] = ' ';
                dst[w++] = (char)u;
                pend = 0;
            } else {
                if (w + 1 > cap) return 0;
                dst[w++] = (char)u;
            }
        }
    }
    *out_len = w;
    return 1;
}

static u64 url_scheme_len(const char *s, u64 pos, u64 len) {
    if (pos + 8 <= len && to_lower((u8)s[pos]) == 'h' && to_lower((u8)s[pos + 1]) == 't' &&
        to_lower((u8)s[pos + 2]) == 't' && to_lower((u8)s[pos + 3]) == 'p' &&
        to_lower((u8)s[pos + 4]) == 's' && s[pos + 5] == ':' && s[pos + 6] == '/' && s[pos + 7] == '/') return 8;
    if (pos + 7 <= len && to_lower((u8)s[pos]) == 'h' && to_lower((u8)s[pos + 1]) == 't' &&
        to_lower((u8)s[pos + 2]) == 't' && to_lower((u8)s[pos + 3]) == 'p' &&
        s[pos + 4] == ':' && s[pos + 5] == '/' && s[pos + 6] == '/') return 7;
    if (pos + 6 <= len && to_lower((u8)s[pos]) == 'w' && to_lower((u8)s[pos + 1]) == 's' &&
        to_lower((u8)s[pos + 2]) == 's' && s[pos + 3] == ':' && s[pos + 4] == '/' && s[pos + 5] == '/') return 6;
    if (pos + 5 <= len && to_lower((u8)s[pos]) == 'w' && to_lower((u8)s[pos + 1]) == 's' &&
        s[pos + 2] == ':' && s[pos + 3] == '/' && s[pos + 4] == '/') return 5;
    return 0;
}

static int pass_url(const char *src, u64 len, char *dst, u64 cap, u64 *out_len) {
    u64 w = 0, i = 0;
    while (i < len) {
        u64 slen = 0;
        if ((i == 0 || !is_word((u8)src[i - 1])) &&
            (slen = url_scheme_len(src, i, len)) > 0 &&
            i + slen < len && is_url_char((u8)src[i + slen])) {
            u64 end = i + slen;
            while (end < len && is_url_char((u8)src[end])) end++;
            if (!emit_bytes(dst, &w, cap, "<url>", 5)) return 0;
            i = end;
        } else {
            if (!emit_bytes(dst, &w, cap, &src[i], 1)) return 0;
            i++;
        }
    }
    *out_len = w;
    return 1;
}

static i64 email_match_end(const char *s, u64 pos, u64 len) {
    if (!is_email_local((u8)s[pos])) return -1;
    u64 p = pos;
    while (p < len && is_email_local((u8)s[p])) p++;
    if (p >= len || s[p] != '@') return -1;
    u64 dstart = p + 1;
    if (dstart + 3 > len) return -1;
    u64 dend = dstart;
    while (dend < len && is_email_domain((u8)s[dend])) dend++;
    if (dend - dstart < 4) return -1;
    u32 alpha_run = 0;
    for (u64 idx = dend; idx > dstart; idx--) {
        u8 c = (u8)s[idx - 1];
        if (is_alpha(c)) {
            alpha_run++;
        } else if (c == '.' && alpha_run >= 2 && (idx - 1) > dstart) {
            return (i64)(idx + alpha_run);
        } else {
            alpha_run = 0;
        }
    }
    return -1;
}

static int pass_email(const char *src, u64 len, char *dst, u64 cap, u64 *out_len) {
    u64 w = 0, i = 0;
    while (i < len) {
        i64 mend = email_match_end(src, i, len);
        if (mend > (i64)i) {
            if (!emit_bytes(dst, &w, cap, "e***@***", 8)) return 0;
            i = (u64)mend;
        } else {
            if (!emit_bytes(dst, &w, cap, &src[i], 1)) return 0;
            i++;
        }
    }
    *out_len = w;
    return 1;
}

static int pass_blob(const char *src, u64 len, char *dst, u64 cap, u64 *out_len) {
    u64 w = 0, i = 0;
    while (i < len) {
        if (!is_blob_char((u8)src[i])) {
            if (!emit_bytes(dst, &w, cap, &src[i], 1)) return 0;
            i++;
        } else {
            u64 end = i;
            while (end < len && is_blob_char((u8)src[end])) end++;
            if (end - i >= 25) {
                if (!emit_bytes(dst, &w, cap, "<blob>", 6)) return 0;
                i = end;
            } else {
                if (!emit_bytes(dst, &w, cap, &src[i], 1)) return 0;
                i++;
            }
        }
    }
    *out_len = w;
    return 1;
}

static i64 phone_match_end(const char *s, u64 pos, u64 len) {
    if (pos > 0 && is_alnum((u8)s[pos - 1])) return -1;
    u64 p = (s[pos] == '+') ? pos + 1 : pos;
    if (p >= len || !is_digit((u8)s[p])) return -1;
    u32 digs = 0;
    i64 best = -1;
    while (p < len) {
        u8 c = (u8)s[p];
        if (is_digit(c)) {
            digs++;
            if (digs >= 7 && digs <= 15 && (p + 1 >= len || !is_alnum((u8)s[p + 1]))) {
                best = (i64)(p + 1);
            }
            if (digs >= 15) break;
        } else if (!is_phone_sep(c)) {
            break;
        }
        p++;
    }
    return best;
}

static int pass_phone(const char *src, u64 len, char *dst, u64 cap, u64 *out_len) {
    u64 w = 0, i = 0;
    while (i < len) {
        i64 mend = phone_match_end(src, i, len);
        if (mend > (i64)i) {
            if (!emit_bytes(dst, &w, cap, "#######", 7)) return 0;
            i = (u64)mend;
        } else {
            if (!emit_bytes(dst, &w, cap, &src[i], 1)) return 0;
            i++;
        }
    }
    *out_len = w;
    return 1;
}

static int pass_digits(const char *src, u64 len, char *dst, u64 cap, u64 *out_len) {
    u64 w = 0, i = 0;
    while (i < len) {
        if (!is_digit((u8)src[i])) {
            if (!emit_bytes(dst, &w, cap, &src[i], 1)) return 0;
            i++;
        } else {
            u64 end = i;
            while (end < len && is_digit((u8)src[end])) end++;
            if (end - i >= 7) {
                if (!emit_bytes(dst, &w, cap, "#######", 7)) return 0;
                i = end;
            } else {
                if (!emit_bytes(dst, &w, cap, &src[i], 1)) return 0;
                i++;
            }
        }
    }
    *out_len = w;
    return 1;
}

static int run_mask(const char *src, u64 len, char *out, u64 cap, u64 *out_len) {
    u64 l1 = 0, l2 = 0, l3 = 0, l4 = 0, l5 = 0;
    if (!pass_url(src, len, g_buf_b, cap, &l1)) return 0;
    if (!pass_email(g_buf_b, l1, g_buf_a, cap, &l2)) return 0;
    if (!pass_blob(g_buf_a, l2, g_buf_b, cap, &l3)) return 0;
    if (!pass_phone(g_buf_b, l3, g_buf_a, cap, &l4)) return 0;
    if (!pass_digits(g_buf_a, l4, out, cap, &l5)) return 0;
    *out_len = l5;
    return 1;
}

static void print_json_escaped(int fd, const char *s, u64 len) {
    print_str(fd, "{\"status\":0,\"text\":\"");
    for (u64 i = 0; i < len; i++) {
        u8 c = (u8)s[i];
        if (c == '"' || c == '\\') {
            char e[2] = {'\\', (char)c};
            write_all(fd, e, 2);
        } else if (c == '\n') {
            write_all(fd, "\\n", 2);
        } else if (c == '\r') {
            write_all(fd, "\\r", 2);
        } else if (c == '\t') {
            write_all(fd, "\\t", 2);
        } else {
            write_all(fd, &s[i], 1);
        }
    }
    print_str(fd, "\"}\n");
}

static int buf_eq(const char *a, u64 alen, const char *b) {
    u64 blen = str_len(b);
    if (alen != blen) return 0;
    for (u64 i = 0; i < alen; i++) {
        if (a[i] != b[i]) return 0;
    }
    return 1;
}

static int run_selftest(void) {
    u64 ol = 0;
    if (!pass_sanitize("  hi\x07\t\n  there  ", 16, g_buf_b, CAP, &ol) || !buf_eq(g_buf_b, ol, "hi there")) return 0;
    if (!run_mask("visit https://example.com/a?b=1 now", 35, g_buf_b, CAP, &ol) || !buf_eq(g_buf_b, ol, "visit <url> now")) return 0;
    if (!run_mask("mail alice.bob+1@sub.example.org!", 33, g_buf_b, CAP, &ol) || !buf_eq(g_buf_b, ol, "mail e***@***!")) return 0;
    if (!run_mask("tok ABCDEFGHIJKLMNOPQRSTUVWXYZ0123", 34, g_buf_b, CAP, &ol) || !buf_eq(g_buf_b, ol, "tok <blob>")) return 0;
    if (!run_mask("call +1 (555) 123-4567 ok", 25, g_buf_b, CAP, &ol) || !buf_eq(g_buf_b, ol, "call ####### ok")) return 0;
    if (!run_mask("id 123456789 end", 16, g_buf_b, CAP, &ol) || !buf_eq(g_buf_b, ol, "id ####### end")) return 0;
    return 1;
}

int gs_main(int argc, char **argv) {
    u64 ol = 0;
    if (argc < 2) {
        print_str(1, "{\"status\":2,\"text\":\"\"}\n");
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
    if (str_eq(argv[1], "--sanitize") && argc == 3) {
        u64 len = str_len(argv[2]);
        if (len >= CAP || !pass_sanitize(argv[2], len, g_buf_b, CAP, &ol)) {
            print_str(1, "{\"status\":1,\"text\":\"\"}\n");
            return 1;
        }
        print_json_escaped(1, g_buf_b, ol);
        return 0;
    }
    if (str_eq(argv[1], "--mask") && argc == 3) {
        u64 len = str_len(argv[2]);
        if (len >= CAP || !run_mask(argv[2], len, g_buf_b, CAP, &ol)) {
            print_str(1, "{\"status\":1,\"text\":\"\"}\n");
            return 1;
        }
        print_json_escaped(1, g_buf_b, ol);
        return 0;
    }
    if (str_eq(argv[1], "--redact") && argc == 4) {
        u32 max_chars = 0;
        u64 len = str_len(argv[2]);
        if (!parse_u32(argv[3], &max_chars) || len >= CAP) {
            print_str(1, "{\"status\":2,\"text\":\"\"}\n");
            return 1;
        }
        u64 slen = 0;
        if (!pass_sanitize(argv[2], len, g_buf_a, CAP, &slen) ||
            !run_mask(g_buf_a, slen, g_buf_b, CAP, &ol)) {
            print_str(1, "{\"status\":1,\"text\":\"\"}\n");
            return 1;
        }
        if (ol > (u64)max_chars) ol = (u64)max_chars;
        print_json_escaped(1, g_buf_b, ol);
        return 0;
    }
    print_str(1, "{\"status\":2,\"text\":\"\"}\n");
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
