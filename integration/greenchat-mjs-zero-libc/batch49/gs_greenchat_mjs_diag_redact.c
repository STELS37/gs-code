/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-diag-redact.mjs
 * Mirrors /srv/projects/green_chat/server/src/core/diag_redact.ts
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t my_strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int my_streq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }
static char ascii_lo(char c) { return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : c; }
static int is_alnum(char c) { return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9'); }
static int is_alpha(char c) { return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z'); }
static int is_digit(char c) { return c >= '0' && c <= '9'; }
static int is_word(char c) { return is_alnum(c) || c == '_'; }
static int is_email_local(char c) { return is_alnum(c) || c == '.' || c == '_' || c == '%' || c == '+' || c == '-'; }
static int is_email_dom(char c) { return is_alnum(c) || c == '.' || c == '-'; }
static int is_blob_ch(char c) { return is_alnum(c) || c == '+' || c == '=' || c == '_' || c == '-'; }
static int is_phone_sep(char c) { return c == ' ' || c == '\t' || c == '(' || c == ')' || c == '.' || c == '-'; }

static int is_ws_cp(uint32_t cp) {
    if (cp == 0x20 || cp == 0x09 || cp == 0x0A || cp == 0x0B || cp == 0x0C || cp == 0x0D) return 1;
    if (cp == 0xA0 || cp == 0x1680 || cp == 0x2028 || cp == 0x2029 || cp == 0x202F || cp == 0x205F || cp == 0x3000 || cp == 0xFEFF) return 1;
    if (cp >= 0x2000 && cp <= 0x200A) return 1;
    return 0;
}

static size_t utf8_dec(const uint8_t *s, size_t len, uint32_t *cp) {
    if (len == 0) return 0;
    uint8_t b = s[0];
    if (b < 0x80) { *cp = b; return 1; }
    if ((b & 0xE0) == 0xC0 && len >= 2) { *cp = ((uint32_t)(b & 0x1F) << 6) | (s[1] & 0x3F); return 2; }
    if ((b & 0xF0) == 0xE0 && len >= 3) { *cp = ((uint32_t)(b & 0x0F) << 12) | ((uint32_t)(s[1] & 0x3F) << 6) | (s[2] & 0x3F); return 3; }
    if ((b & 0xF8) == 0xF0 && len >= 4) { *cp = ((uint32_t)(b & 0x07) << 18) | ((uint32_t)(s[1] & 0x3F) << 12) | ((uint32_t)(s[2] & 0x3F) << 6) | (s[3] & 0x3F); return 4; }
    *cp = b; return 1;
}

static void sanitize_diag(const char *raw, char *out, size_t cap) {
    const uint8_t *p = (const uint8_t *)raw;
    size_t len = my_strlen(raw), i = 0, o = 0;
    int pending_sp = 0;
    while (i < len) {
        uint32_t cp = 0; size_t w = utf8_dec(p + i, len - i, &cp);
        if (cp <= 0x1F || cp == 0x7F || is_ws_cp(cp)) {
            if (o > 0) pending_sp = 1;
            i += w; continue;
        }
        if (pending_sp) { if (o + 1 < cap) out[o++] = ' '; pending_sp = 0; }
        for (size_t k = 0; k < w && o + 1 < cap; k++) out[o++] = (char)p[i + k];
        i += w;
    }
    out[o] = '\0';
}

static int starts_ci(const char *s, const char *p) {
    size_t i = 0;
    while (p[i]) { if (!s[i] || ascii_lo(s[i]) != ascii_lo(p[i])) return 0; i++; }
    return 1;
}

static void append_lit(char *out, size_t *o, size_t cap, const char *lit) {
    while (*lit && *o + 1 < cap) out[(*o)++] = *lit++;
}

static void replace_urls(const char *in, char *out, size_t cap) {
    size_t len = my_strlen(in), i = 0, o = 0;
    while (i < len) {
        int wb = (i == 0) || !is_word(in[i - 1]);
        size_t slen = 0;
        if (wb) {
            if (starts_ci(in + i, "https://")) slen = 8;
            else if (starts_ci(in + i, "http://")) slen = 7;
            else if (starts_ci(in + i, "wss://")) slen = 6;
            else if (starts_ci(in + i, "ws://")) slen = 5;
        }
        if (slen > 0 && i + slen < len) {
            size_t j = i + slen;
            while (j < len) {
                uint32_t cp = 0; size_t w = utf8_dec((const uint8_t *)in + j, len - j, &cp);
                if (is_ws_cp(cp) || cp == '"' || cp == '\'' || cp == '<' || cp == '>') break;
                j += w;
            }
            if (j > i + slen) {
                append_lit(out, &o, cap, "<url>");
                i = j;
                continue;
            }
        }
        if (o + 1 < cap) out[o++] = in[i];
        i++;
    }
    out[o] = '\0';
}

static void replace_emails(const char *in, char *out, size_t cap) {
    size_t len = my_strlen(in), i = 0, o = 0;
    while (i < len) {
        if (is_email_local(in[i])) {
            size_t j = i;
            while (j < len && is_email_local(in[j])) j++;
            if (j < len && in[j] == '@') {
                size_t dstart = j + 1, k = dstart;
                while (k < len && is_email_dom(in[k])) k++;
                /* Backtrack from k to find last '.' followed by >= 2 alpha chars */
                size_t best_end = 0;
                for (size_t dot = k; dot > dstart; dot--) {
                    if (in[dot - 1] == '.') {
                        size_t t = dot;
                        while (t < k && is_alpha(in[t])) t++;
                        if (t - dot >= 2) { best_end = t; break; }
                    }
                }
                if (best_end > dstart) {
                    append_lit(out, &o, cap, "e***@***");
                    i = best_end;
                    continue;
                }
            }
        }
        if (o + 1 < cap) out[o++] = in[i];
        i++;
    }
    out[o] = '\0';
}

static void replace_blobs(const char *in, char *out, size_t cap) {
    size_t len = my_strlen(in), i = 0, o = 0;
    while (i < len) {
        if (is_blob_ch(in[i])) {
            size_t j = i;
            while (j < len && is_blob_ch(in[j])) j++;
            if (j - i >= 25) {
                append_lit(out, &o, cap, "<blob>");
                i = j;
                continue;
            }
            while (i < j && o + 1 < cap) out[o++] = in[i++];
            continue;
        }
        if (o + 1 < cap) out[o++] = in[i];
        i++;
    }
    out[o] = '\0';
}

static void replace_phones(const char *in, char *out, size_t cap) {
    size_t len = my_strlen(in), i = 0, o = 0;
    while (i < len) {
        int lookbehind_ok = (i == 0) || !is_alnum(in[i - 1]);
        if (lookbehind_ok) {
            size_t j = i;
            if (j < len && in[j] == '+') j++;
            if (j < len && is_digit(in[j])) {
                size_t best = 0;
                int digits = 1;
                j++;
                while (j < len && digits < 15) {
                    size_t k = j;
                    while (k < len && is_phone_sep(in[k])) k++;
                    if (k < len && is_digit(in[k])) {
                        digits++;
                        j = k + 1;
                        if (digits >= 7) {
                            if (j == len || !is_alnum(in[j])) best = j;
                        }
                    } else break;
                }
                if (best > 0) {
                    append_lit(out, &o, cap, "#######");
                    i = best;
                    continue;
                }
            }
        }
        if (o + 1 < cap) out[o++] = in[i];
        i++;
    }
    out[o] = '\0';
}

static void replace_digits7(const char *in, char *out, size_t cap) {
    size_t len = my_strlen(in), i = 0, o = 0;
    while (i < len) {
        if (is_digit(in[i])) {
            size_t j = i;
            while (j < len && is_digit(in[j])) j++;
            if (j - i >= 7) {
                append_lit(out, &o, cap, "#######");
                i = j;
                continue;
            }
            while (i < j && o + 1 < cap) out[o++] = in[i++];
            continue;
        }
        if (o + 1 < cap) out[o++] = in[i];
        i++;
    }
    out[o] = '\0';
}

static void mask_diag(const char *in, char *out, size_t cap) {
    static char b1[4096], b2[4096], b3[4096], b4[4096];
    replace_urls(in, b1, sizeof(b1));
    replace_emails(b1, b2, sizeof(b2));
    replace_blobs(b2, b3, sizeof(b3));
    replace_phones(b3, b4, sizeof(b4));
    replace_digits7(b4, out, cap);
}

static size_t parse_u64(const char *s, int *ok) {
    *ok = 0;
    if (!s || !*s) return 0;
    size_t v = 0;
    while (*s) {
        if (!is_digit(*s)) return 0;
        v = v * 10u + (size_t)(*s - '0');
        s++;
    }
    *ok = 1;
    return v;
}

static void slice_u16(const char *s, size_t max_chars, char *out, size_t cap) {
    const uint8_t *p = (const uint8_t *)s;
    size_t len = my_strlen(s), i = 0, o = 0, u16 = 0;
    while (i < len && u16 < max_chars) {
        uint32_t cp = 0; size_t w = utf8_dec(p + i, len - i, &cp);
        size_t need = (cp > 0xFFFF) ? 2 : 1;
        if (u16 + need > max_chars) break;
        for (size_t k = 0; k < w && o + 1 < cap; k++) out[o++] = (char)p[i + k];
        u16 += need;
        i += w;
    }
    out[o] = '\0';
}

static int run_selftest(void) {
    static char b[4096];
    int ok = 0;
    sanitize_diag("  a\r\n\t\x01" "b  ", b, sizeof(b));
    if (my_streq(b, "a b")) ok++;
    mask_diag("https://api.greenchat.cc/v1?t=1", b, sizeof(b));
    if (my_streq(b, "<url>")) ok++;
    mask_diag("Contact alice@test.org", b, sizeof(b));
    if (my_streq(b, "Contact e***@***")) ok++;
    mask_diag("abcdefghijklmnopqrstuvwxy", b, sizeof(b));
    if (my_streq(b, "<blob>")) ok++;
    mask_diag("Call +1 (650) 555-0199", b, sizeof(b));
    if (my_streq(b, "Call #######")) ok++;
    mask_diag("123456", b, sizeof(b));
    if (my_streq(b, "123456")) ok++;
    mask_diag("id1234567890", b, sizeof(b));
    if (my_streq(b, "id#######")) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    static char b1[4096], b2[4096], b3[4096];
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--sanitize")) {
        if (argc != 3) return 2;
        sanitize_diag(argv[2], b1, sizeof(b1));
        write_str(1, b1); write_str(1, "\n");
        return 0;
    }
    if (my_streq(argv[1], "--mask")) {
        if (argc != 3) return 2;
        mask_diag(argv[2], b1, sizeof(b1));
        write_str(1, b1); write_str(1, "\n");
        return 0;
    }
    if (my_streq(argv[1], "--redact")) {
        if (argc != 4) return 2;
        int ok = 0; size_t max_chars = parse_u64(argv[2], &ok);
        if (!ok) return 2;
        sanitize_diag(argv[3], b1, sizeof(b1));
        mask_diag(b1, b2, sizeof(b2));
        slice_u16(b2, max_chars, b3, sizeof(b3));
        write_str(1, b3); write_str(1, "\n");
        return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
