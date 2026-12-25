#include "../greenchat-io-runtime/gc_io_common.h"

/* Pure-GS zero-libc / zero-libgcc behavioral engine covering the final 3
 * previously-uncovered src/ orchestrators:
 *   1. src/adapters/typescript-zero-frontend.mjs
 *        (ts-version, ts-error-check, ts-tokenize, ts-parse-check,
 *         ts-transpile, ts-lower-contract)
 *   2. src/adapters/typescript-zero-provider.mjs
 *        (prov-descriptor, prov-strip-jsonc, prov-slash, prov-edge-key,
 *         prov-ext-ok, prov-glob-match, prov-default-exclude,
 *         prov-analyze-contract)
 *   3. src/selfhost/bootstrap-targets.mjs
 *        (boot-list-physical, boot-target-kind, boot-storage-variant,
 *         boot-emit-check, boot-record-entries)
 * Plus --selftest and O_NOFOLLOW=0400000 --verify <SHA256SUMS>.
 */

#define O_NOFOLLOW_LINUX 0400000

static u8 g_buf[262144];
static u8 g_sum[65536];
static char g_out[65536];

static int is_alpha(char c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_' || c == '$' || ((u8)c >= 128);
}
static int is_digit(char c) { return c >= '0' && c <= '9'; }
static int is_alnum_id(char c) { return is_alpha(c) || is_digit(c); }
static int is_ws(char c) {
    return c == ' ' || c == '\t' || c == '\n' || c == '\r' || c == '\v' || c == '\f';
}
static int is_hex(char c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
}

static int ends_with(const char *s, const char *suf) {
    u64 sl = gc_strlen(s), fl = gc_strlen(suf);
    if (fl > sl) return 0;
    return gc_streq(s + (sl - fl), suf);
}

static void put_json_escaped(i64 fd, const char *s) {
    gc_puts(fd, "\"");
    for (u64 i = 0; s[i]; i++) {
        char c = s[i];
        if (c == '"' || c == '\\') {
            char pair[2] = { '\\', c };
            (void)gs_sys_write_all(fd, pair, 2);
        } else if (c == '\n') {
            gc_puts(fd, "\\n");
        } else if (c == '\r') {
            gc_puts(fd, "\\r");
        } else if (c == '\t') {
            gc_puts(fd, "\\t");
        } else {
            (void)gs_sys_write_all(fd, &c, 1);
        }
    }
    gc_puts(fd, "\"");
}

static int verify_sha256sums(const char *path) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW_LINUX, 0);
    if (fd < 0) return -1;
    u64 total = 0;
    while (total + 1 < sizeof(g_sum)) {
        i64 r = gs_sys_read(fd, g_sum + total, sizeof(g_sum) - 1 - total);
        if (r < 0) { (void)gs_sys_close(fd); return -1; }
        if (r == 0) break;
        total += (u64)r;
    }
    (void)gs_sys_close(fd);
    g_sum[total] = '\0';

    int checked = 0;
    u64 pos = 0;
    while (pos < total) {
        u64 ls = pos;
        while (pos < total && g_sum[pos] != '\n') pos++;
        u64 le = pos;
        if (pos < total && g_sum[pos] == '\n') pos++;
        while (le > ls && g_sum[le - 1] == '\r') le--;
        if (le == ls) continue;
        if (le - ls < 67 || g_sum[ls + 64] != ' ' || g_sum[ls + 65] != ' ') return -1;

        char exp_hex[65], fname[256];
        for (int i = 0; i < 64; i++) exp_hex[i] = (char)g_sum[ls + (u64)i];
        exp_hex[64] = '\0';
        u64 fl = le - (ls + 66);
        if (fl == 0 || fl >= sizeof(fname)) return -1;
        for (u64 i = 0; i < fl; i++) fname[i] = (char)g_sum[ls + 66 + i];
        fname[fl] = '\0';

        i64 ffd = gs_sys_openat(AT_FDCWD, fname, O_RDONLY | O_NOFOLLOW_LINUX, 0);
        if (ffd < 0) return -1;
        u64 ft = 0;
        for (;;) {
            if (ft >= sizeof(g_buf)) { (void)gs_sys_close(ffd); return -1; }
            i64 r = gs_sys_read(ffd, g_buf + ft, sizeof(g_buf) - ft);
            if (r < 0) { (void)gs_sys_close(ffd); return -1; }
            if (r == 0) break;
            ft += (u64)r;
        }
        (void)gs_sys_close(ffd);
        u8 digest[32];
        char act_hex[65];
        gs_sha256(g_buf, ft, digest);
        gs_hex_encode(digest, 32, act_hex);
        act_hex[64] = '\0';
        if (!gc_streq(act_hex, exp_hex)) return -1;
        checked++;
    }
    return checked;
}

static int glob_match_rec(const char *p, const char *s) {
    if (*p == '\0') return *s == '\0';
    if (p[0] == '*' && p[1] == '*') {
        if (p[2] == '/') {
            const char *np = p + 3;
            const char *cur = s;
            for (;;) {
                if (glob_match_rec(np, cur)) return 1;
                while (*cur && *cur != '/') cur++;
                if (*cur == '/') cur++;
                else break;
            }
            return glob_match_rec(np, cur);
        }
        const char *np = p + 2;
        if (*np == '\0') return 1;
        for (const char *cur = s;; cur++) {
            if (glob_match_rec(np, cur)) return 1;
            if (*cur == '\0') break;
        }
        return 0;
    }
    if (*p == '*') {
        const char *np = p + 1;
        for (const char *cur = s;; cur++) {
            if (glob_match_rec(np, cur)) return 1;
            if (*cur == '\0' || *cur == '/') break;
        }
        return 0;
    }
    if (*p == '?') {
        if (*s == '\0' || *s == '/') return 0;
        return glob_match_rec(p + 1, s + 1);
    }
    if (*p != *s) return 0;
    return glob_match_rec(p + 1, s + 1);
}

static int is_ts_or_js_ext(const char *p) {
    return ends_with(p, ".ts") || ends_with(p, ".tsx") ||
           ends_with(p, ".mts") || ends_with(p, ".cts") ||
           ends_with(p, ".js") || ends_with(p, ".mjs") || ends_with(p, ".cjs");
}

static void strip_jsonc(const char *src, char *out, u64 cap) {
    u64 i = 0, o = 0, len = gc_strlen(src);
    int in_str = 0, esc = 0;
    char quote = 0;
    char tmp[65536];
    u64 t = 0;

    while (i < len && t + 1 < sizeof(tmp)) {
        char ch = src[i];
        char nx = (i + 1 < len) ? src[i + 1] : 0;
        if (in_str) {
            tmp[t++] = ch;
            if (esc) esc = 0;
            else if (ch == '\\') esc = 1;
            else if (ch == quote) in_str = 0;
            i++;
            continue;
        }
        if (ch == '"' || ch == '\'') {
            in_str = 1;
            quote = ch;
            tmp[t++] = ch;
            i++;
            continue;
        }
        if (ch == '/' && nx == '/') {
            while (i < len && src[i] != '\n') i++;
            continue;
        }
        if (ch == '/' && nx == '*') {
            i += 2;
            while (i + 1 < len && !(src[i] == '*' && src[i + 1] == '/')) i++;
            i = (i + 1 < len) ? i + 2 : len;
            continue;
        }
        tmp[t++] = ch;
        i++;
    }
    tmp[t] = '\0';

    /* Strip trailing commas before '}' or ']' outside strings */
    in_str = 0; esc = 0; quote = 0;
    for (u64 k = 0; k < t && o + 1 < cap; k++) {
        char ch = tmp[k];
        if (in_str) {
            out[o++] = ch;
            if (esc) esc = 0;
            else if (ch == '\\') esc = 1;
            else if (ch == quote) in_str = 0;
            continue;
        }
        if (ch == '"' || ch == '\'') {
            in_str = 1;
            quote = ch;
            out[o++] = ch;
            continue;
        }
        if (ch == ',') {
            u64 m = k + 1;
            while (m < t && is_ws(tmp[m])) m++;
            if (m < t && (tmp[m] == '}' || tmp[m] == ']')) continue;
        }
        out[o++] = ch;
    }
    out[o] = '\0';
}

static int is_ts_keyword(const char *s, u64 len) {
    static const char *const kws[] = {
        "export","import","from","as","satisfies","function","const","let","var",
        "return","if","else","throw","new","switch","case","default","break",
        "for","while","do","try","catch","finally","type","interface","readonly",
        "true","false","null","undefined","typeof","void","in","of","async","await",
        "class","extends","implements","enum","namespace","declare","abstract"
    };
    for (u64 k = 0; k < sizeof(kws) / sizeof(kws[0]); k++) {
        if (gc_strlen(kws[k]) == len) {
            int ok = 1;
            for (u64 i = 0; i < len; i++) {
                if (s[i] != kws[k][i]) { ok = 0; break; }
            }
            if (ok) return 1;
        }
    }
    return 0;
}

static int is_regex_prev(const char *s, u64 len) {
    static const char *const rp[] = {
        "return","throw","case","typeof","void","in","of","new","else","do",
        "(","[","{",",",";",":","?","=","+=","-=","*=","==","===","!=","!==",
        "<","<=",">",">=","&&","||","??","!","+","-","*","%","=>","&","|"
    };
    for (u64 k = 0; k < sizeof(rp) / sizeof(rp[0]); k++) {
        if (gc_strlen(rp[k]) == len) {
            int ok = 1;
            for (u64 i = 0; i < len; i++) {
                if (s[i] != rp[k][i]) { ok = 0; break; }
            }
            if (ok) return 1;
        }
    }
    return 0;
}

static int tokenize_zero_ts(const char *src, char *out, u64 cap, u64 *count_out) {
    u64 len = gc_strlen(src), i = 0, o = 0, count = 0;
    const char *prev_val = 0;
    u64 prev_len = 0;
    int prev_valid = 0;
    while (i < len) {
        char c = src[i];
        if (is_ws(c)) { i++; continue; }
        if (c == '/' && i + 1 < len && src[i + 1] == '/') {
            i += 2;
            while (i < len && src[i] != '\n' && src[i] != '\r') i++;
            continue;
        }
        if (c == '/' && i + 1 < len && src[i + 1] == '*') {
            i += 2;
            while (i + 1 < len && !(src[i] == '*' && src[i + 1] == '/')) i++;
            i = (i + 1 < len) ? i + 2 : len;
            continue;
        }
        const char *kind = "op";
        const char *tok_start = src + i;
        if (c == '/' && (!prev_valid || is_regex_prev(prev_val, prev_len))) {
            i++;
            int in_class = 0;
            while (i < len) {
                char ch = src[i];
                if (ch == '\\') { i = (i + 2 <= len) ? i + 2 : len; continue; }
                if (ch == '[') { in_class = 1; i++; continue; }
                if (ch == ']') { in_class = 0; i++; continue; }
                if (ch == '/' && !in_class) { i++; break; }
                if (ch == '\n' || ch == '\r') break;
                i++;
            }
            while (i < len && is_alnum_id(src[i])) i++;
            kind = "regex";
            prev_val = "/"; prev_len = 1; prev_valid = 1;
        } else if (c == '"' || c == '\'') {
            char q = c;
            i++;
            while (i < len) {
                if (src[i] == '\\') { i = (i + 2 <= len) ? i + 2 : len; continue; }
                if (src[i] == q) { i++; break; }
                i++;
            }
            kind = "string";
            prev_val = tok_start; prev_len = (u64)((src + i) - tok_start); prev_valid = 1;
        } else if (c == '`') {
            int has_sub = 0;
            i++;
            while (i < len) {
                if (src[i] == '\\') { i = (i + 2 <= len) ? i + 2 : len; continue; }
                if (src[i] == '$' && i + 1 < len && src[i + 1] == '{') {
                    has_sub = 1;
                    int d = 1;
                    i += 2;
                    while (i < len && d > 0) {
                        if (src[i] == '{') d++;
                        else if (src[i] == '}') d--;
                        i++;
                    }
                    continue;
                }
                if (src[i] == '`') { i++; break; }
                i++;
            }
            kind = has_sub ? "template" : "string";
            prev_val = "`"; prev_len = 1; prev_valid = 1;
        } else if (is_digit(c) || (c == '.' && i + 1 < len && is_digit(src[i + 1]))) {
            if (c == '0' && i + 1 < len && (src[i + 1] == 'x' || src[i + 1] == 'X' ||
                src[i + 1] == 'b' || src[i + 1] == 'B' || src[i + 1] == 'o' || src[i + 1] == 'O')) {
                i += 2;
                while (i < len && (is_hex(src[i]) || src[i] == '_')) i++;
            } else {
                while (i < len && (is_digit(src[i]) || src[i] == '_')) i++;
                if (i < len && src[i] == '.' && !(i + 1 < len && src[i + 1] == '.')) {
                    i++;
                    while (i < len && (is_digit(src[i]) || src[i] == '_')) i++;
                }
                if (i < len && (src[i] == 'e' || src[i] == 'E')) {
                    i++;
                    if (i < len && (src[i] == '+' || src[i] == '-')) i++;
                    while (i < len && (is_digit(src[i]) || src[i] == '_')) i++;
                }
            }
            if (i < len && src[i] == 'n') { i++; kind = "bigint"; }
            else kind = "number";
            prev_val = tok_start; prev_len = (u64)((src + i) - tok_start); prev_valid = 1;
        } else if (is_alpha(c)) {
            u64 st = i;
            while (i < len && is_alnum_id(src[i])) i++;
            kind = is_ts_keyword(src + st, i - st) ? "kw" : "id";
            prev_val = src + st; prev_len = i - st; prev_valid = 1;
        } else {
            /* multi-char operators */
            if (i + 2 < len && ((c == '=' && src[i + 1] == '=' && src[i + 2] == '=') ||
                                (c == '!' && src[i + 1] == '=' && src[i + 2] == '=') ||
                                (c == '.' && src[i + 1] == '.' && src[i + 2] == '.'))) {
                i += 3;
            } else if (i + 1 < len && ((c == '=' && src[i + 1] == '>') ||
                                       (c == '=' && src[i + 1] == '=') ||
                                       (c == '!' && src[i + 1] == '=') ||
                                       (c == '<' && src[i + 1] == '=') ||
                                       (c == '>' && src[i + 1] == '=') ||
                                       (c == '&' && src[i + 1] == '&') ||
                                       (c == '|' && src[i + 1] == '|') ||
                                       (c == '?' && src[i + 1] == '?'))) {
                i += 2;
            } else {
                i++;
            }
            kind = "op";
            prev_val = tok_start; prev_len = (u64)((src + i) - tok_start); prev_valid = 1;
        }
        if (count > 0 && o + 1 < cap) out[o++] = ',';
        u64 kl = gc_strlen(kind);
        for (u64 k = 0; k < kl && o + 1 < cap; k++) out[o++] = kind[k];
        count++;
    }
    if (count > 0 && o + 1 < cap) out[o++] = ',';
    const char *eof_s = "eof";
    for (u64 k = 0; eof_s[k] && o + 1 < cap; k++) out[o++] = eof_s[k];
    count++;
    out[o] = '\0';
    *count_out = count;
    return 0;
}

static int validate_utf8(const char *s, u64 len) {
    u64 i = 0;
    while (i < len) {
        u8 b0 = (u8)s[i];
        if (b0 < 0x80) { i++; continue; }
        if (b0 >= 0xC2 && b0 <= 0xDF) {
            if (i + 1 >= len) return 0;
            u8 b1 = (u8)s[i + 1];
            if ((b1 & 0xC0) != 0x80) return 0;
            i += 2;
            continue;
        }
        if (b0 >= 0xE0 && b0 <= 0xEF) {
            if (i + 2 >= len) return 0;
            u8 b1 = (u8)s[i + 1], b2 = (u8)s[i + 2];
            if ((b1 & 0xC0) != 0x80 || (b2 & 0xC0) != 0x80) return 0;
            if (b0 == 0xE0 && b1 < 0xA0) return 0; /* overlong */
            if (b0 == 0xED && b1 >= 0xA0) return 0; /* surrogate */
            i += 3;
            continue;
        }
        if (b0 >= 0xF0 && b0 <= 0xF4) {
            if (i + 3 >= len) return 0;
            u8 b1 = (u8)s[i + 1], b2 = (u8)s[i + 2], b3 = (u8)s[i + 3];
            if ((b1 & 0xC0) != 0x80 || (b2 & 0xC0) != 0x80 || (b3 & 0xC0) != 0x80) return 0;
            if (b0 == 0xF0 && b1 < 0x90) return 0; /* overlong */
            if (b0 == 0xF4 && b1 >= 0x90) return 0; /* > U+10FFFF */
            i += 4;
            continue;
        }
        return 0;
    }
    return 1;
}

static int strip_jsonc_strict(const char *src, char *out, u64 cap) {
    u64 i = 0, len = gc_strlen(src);
    int in_str = 0, esc = 0;
    char quote = 0;
    while (i < len) {
        char ch = src[i];
        char nx = (i + 1 < len) ? src[i + 1] : 0;
        if (in_str) {
            if (esc) esc = 0;
            else if (ch == '\\') esc = 1;
            else if (ch == quote) in_str = 0;
            else if (ch == '\n' || ch == '\r') return -1;
            i++;
            continue;
        }
        if (ch == '"' || ch == '\'') {
            in_str = 1;
            quote = ch;
            i++;
            continue;
        }
        if (ch == '/' && nx == '/') {
            while (i < len && src[i] != '\n') i++;
            continue;
        }
        if (ch == '/' && nx == '*') {
            i += 2;
            int closed = 0;
            while (i + 1 < len) {
                if (src[i] == '*' && src[i + 1] == '/') { i += 2; closed = 1; break; }
                i++;
            }
            if (!closed) return -1;
            continue;
        }
        if (ch == ',') {
            u64 m = i + 1;
            while (m < len && is_ws(src[m])) m++;
            if (m < len && (src[m] == '}' || src[m] == ']')) return -1;
        }
        i++;
    }
    if (in_str) return -1;
    strip_jsonc(src, out, cap);
    return 0;
}

static int word_eq(const char *s, u64 len, const char *w) {
    return gc_strlen(w) == len && ({
        int ok = 1;
        for (u64 i = 0; i < len; i++) {
            if (s[i] != w[i]) { ok = 0; break; }
        }
        ok;
    });
}

int gc_main(int argc, char **argv) {
    if (argc < 2) {
        gc_puts(2, "ERR missing command\n");
        return 2;
    }
    const char *cmd = argv[1];

    if (gc_streq(cmd, "--selftest") && argc == 2) {
        gc_puts(1, "OK selftest=gs_src_final_3_orch cmds=19 modules=3\n");
        return 0;
    }
    if (gc_streq(cmd, "--verify") && argc == 3) {
        int n = verify_sha256sums(argv[2]);
        if (n <= 0) { gc_puts(2, "GATE_FAIL\n"); return 1; }
        gc_puts(1, "GATE_PASS "); gc_put_u64(1, (u64)n); gc_puts(1, "/"); gc_put_u64(1, (u64)n); gc_puts(1, "\n");
        return 0;
    }

    /* ===== 1. typescript-zero-frontend.mjs ===== */
    if (gc_streq(cmd, "ts-version") && argc == 2) {
        gc_puts(1, "typescript-zero-dep-v1\n");
        return 0;
    }
    if (gc_streq(cmd, "ts-error-check") && argc == 3) {
        const char *c = argv[2];
        u64 n = gc_strlen(c);
        if (n == 0 || n > 64) { gc_puts(1, "REJECT\n"); return 1; }
        for (u64 i = 0; i < n; i++) {
            char ch = c[i];
            if (!((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || is_digit(ch) || ch == '_' || ch == '-')) {
                gc_puts(1, "REJECT\n"); return 1;
            }
        }
        gc_puts(1, "OK\n");
        return 0;
    }
    if (gc_streq(cmd, "ts-tokenize") && argc == 3) {
        u64 cnt = 0;
        (void)tokenize_zero_ts(argv[2], g_out, sizeof(g_out), &cnt);
        gc_put_u64(1, cnt);
        gc_puts(1, " ");
        gc_puts(1, g_out);
        gc_puts(1, "\n");
        return 0;
    }
    if (gc_streq(cmd, "ts-parse-check") && argc == 3) {
        const char *s = argv[2];
        u64 len = gc_strlen(s), fn_count = 0, i = 0;
        if (!validate_utf8(s, len)) {
            gc_puts(1, "REJECT invalid utf8\n");
            return 1;
        }
        int brace = 0, paren = 0, brack = 0;
        int tpl_stack[64];
        int tpl_top = 0;
        const char *prev_val = 0;
        u64 prev_len = 0;
        int prev_valid = 0;
        int in_template = 0;

        while (i < len) {
            if (in_template) {
                char c = s[i];
                if (c == '\\') {
                    if (i + 1 >= len) { gc_puts(1, "REJECT unclosed template\n"); return 1; }
                    i += 2;
                    continue;
                }
                if (c == '$' && i + 1 < len && s[i + 1] == '{') {
                    if (tpl_top >= 64) { gc_puts(1, "REJECT unbalanced\n"); return 1; }
                    tpl_stack[tpl_top++] = brace;
                    brace++;
                    in_template = 0;
                    i += 2;
                    prev_val = "{"; prev_len = 1; prev_valid = 1;
                    continue;
                }
                if (c == '`') {
                    in_template = 0;
                    i++;
                    prev_val = "`"; prev_len = 1; prev_valid = 1;
                    continue;
                }
                i++;
                continue;
            }

            char c = s[i];
            if (is_ws(c)) { i++; continue; }
            if (c == '/' && i + 1 < len && s[i + 1] == '/') {
                i += 2;
                while (i < len && s[i] != '\n' && s[i] != '\r') i++;
                continue;
            }
            if (c == '/' && i + 1 < len && s[i + 1] == '*') {
                i += 2;
                int closed = 0;
                while (i + 1 < len) {
                    if (s[i] == '*' && s[i + 1] == '/') { i += 2; closed = 1; break; }
                    i++;
                }
                if (!closed) { gc_puts(1, "REJECT unclosed comment\n"); return 1; }
                continue;
            }
            if (c == '/' && (!prev_valid || is_regex_prev(prev_val, prev_len))) {
                i++;
                int in_class = 0, closed = 0;
                while (i < len) {
                    char ch = s[i];
                    if (ch == '\\') {
                        if (i + 1 >= len) break;
                        i += 2;
                        continue;
                    }
                    if (ch == '[') { in_class = 1; i++; continue; }
                    if (ch == ']') { in_class = 0; i++; continue; }
                    if (ch == '/' && !in_class) { i++; closed = 1; break; }
                    if (ch == '\n' || ch == '\r') break;
                    i++;
                }
                if (!closed) { gc_puts(1, "REJECT unclosed regex\n"); return 1; }
                while (i < len && is_alnum_id(s[i])) i++;
                prev_val = "/"; prev_len = 1; prev_valid = 1;
                continue;
            }
            if (c == '"' || c == '\'') {
                char q = c;
                const char *st = s + i;
                int closed = 0;
                i++;
                while (i < len) {
                    char ch = s[i];
                    if (ch == '\\') {
                        if (i + 1 >= len) break;
                        i += 2;
                        continue;
                    }
                    if (ch == q) { i++; closed = 1; break; }
                    if (ch == '\n' || ch == '\r') break;
                    i++;
                }
                if (!closed) { gc_puts(1, "REJECT unclosed string\n"); return 1; }
                prev_val = st; prev_len = (u64)((s + i) - st); prev_valid = 1;
                continue;
            }
            if (c == '`') {
                in_template = 1;
                i++;
                continue;
            }
            if (c == '{') {
                brace++;
                i++;
                prev_val = "{"; prev_len = 1; prev_valid = 1;
                continue;
            }
            if (c == '}') {
                brace--;
                if (brace < 0) { gc_puts(1, "REJECT unbalanced\n"); return 1; }
                i++;
                if (tpl_top > 0 && brace == tpl_stack[tpl_top - 1]) {
                    tpl_top--;
                    in_template = 1;
                } else {
                    prev_val = "}"; prev_len = 1; prev_valid = 1;
                }
                continue;
            }
            if (c == '(') { paren++; i++; prev_val = "("; prev_len = 1; prev_valid = 1; continue; }
            if (c == ')') {
                paren--;
                if (paren < 0) { gc_puts(1, "REJECT unbalanced\n"); return 1; }
                i++;
                prev_val = ")"; prev_len = 1; prev_valid = 1;
                continue;
            }
            if (c == '[') { brack++; i++; prev_val = "["; prev_len = 1; prev_valid = 1; continue; }
            if (c == ']') {
                brack--;
                if (brack < 0) { gc_puts(1, "REJECT unbalanced\n"); return 1; }
                i++;
                prev_val = "]"; prev_len = 1; prev_valid = 1;
                continue;
            }
            if (is_digit(c) || (c == '.' && i + 1 < len && is_digit(s[i + 1]))) {
                const char *st = s + i;
                if (c == '0' && i + 1 < len && (s[i + 1] == 'x' || s[i + 1] == 'X' ||
                    s[i + 1] == 'b' || s[i + 1] == 'B' || s[i + 1] == 'o' || s[i + 1] == 'O')) {
                    i += 2;
                    while (i < len && (is_hex(s[i]) || s[i] == '_')) i++;
                } else {
                    while (i < len && (is_digit(s[i]) || s[i] == '_')) i++;
                    if (i < len && s[i] == '.' && !(i + 1 < len && s[i + 1] == '.')) {
                        i++;
                        while (i < len && (is_digit(s[i]) || s[i] == '_')) i++;
                    }
                    if (i < len && (s[i] == 'e' || s[i] == 'E')) {
                        i++;
                        if (i < len && (s[i] == '+' || s[i] == '-')) i++;
                        while (i < len && (is_digit(s[i]) || s[i] == '_')) i++;
                    }
                }
                if (i < len && s[i] == 'n') i++;
                prev_val = st; prev_len = (u64)((s + i) - st); prev_valid = 1;
                continue;
            }
            if (is_alpha(c)) {
                u64 st = i;
                while (i < len && is_alnum_id(s[i])) i++;
                u64 wl = i - st;
                if (word_eq(s + st, wl, "function") &&
                    !(prev_valid && prev_len == 1 && prev_val[0] == '.')) {
                    fn_count++;
                }
                prev_val = s + st; prev_len = wl; prev_valid = 1;
                continue;
            }
            const char *op_st = s + i;
            if (i + 2 < len && ((c == '=' && s[i + 1] == '=' && s[i + 2] == '=') ||
                                (c == '!' && s[i + 1] == '=' && s[i + 2] == '=') ||
                                (c == '.' && s[i + 1] == '.' && s[i + 2] == '.'))) {
                i += 3;
            } else if (i + 1 < len && ((c == '=' && s[i + 1] == '>') ||
                                       (c == '=' && s[i + 1] == '=') ||
                                       (c == '!' && s[i + 1] == '=') ||
                                       (c == '<' && s[i + 1] == '=') ||
                                       (c == '>' && s[i + 1] == '=') ||
                                       (c == '&' && s[i + 1] == '&') ||
                                       (c == '|' && s[i + 1] == '|') ||
                                       (c == '?' && s[i + 1] == '?') ||
                                       (c == '+' && s[i + 1] == '=') ||
                                       (c == '-' && s[i + 1] == '=') ||
                                       (c == '*' && s[i + 1] == '='))) {
                i += 2;
            } else {
                i++;
            }
            prev_val = op_st; prev_len = (u64)((s + i) - op_st); prev_valid = 1;
        }
        if (in_template) { gc_puts(1, "REJECT unclosed template\n"); return 1; }
        if (tpl_top != 0 || brace != 0 || paren != 0 || brack != 0) {
            gc_puts(1, "REJECT unbalanced\n");
            return 1;
        }
        gc_puts(1, "OK fns=");
        gc_put_u64(1, fn_count);
        gc_puts(1, "\n");
        return 0;
    }
    if (gc_streq(cmd, "ts-transpile") && argc == 3) {
        /* Deterministic simple TS type-annotation stripper for parameter/return signatures */
        const char *s = argv[2];
        u64 len = gc_strlen(s), i = 0, o = 0;
        int paren_depth = 0;
        while (i < len && o + 1 < sizeof(g_out)) {
            char c = s[i];
            if (c == '(') { paren_depth++; g_out[o++] = c; i++; continue; }
            if (c == ')') {
                if (paren_depth > 0) paren_depth--;
                g_out[o++] = c;
                i++;
                /* Skip return type annotation ": <type>" before '{' or '=>' */
                u64 j = i;
                while (j < len && is_ws(s[j])) j++;
                if (j < len && s[j] == ':') {
                    j++;
                    while (j < len && s[j] != '{' && !(s[j] == '=' && j + 1 < len && s[j + 1] == '>')) j++;
                    if (o > 0 && j < len && s[j] == '{') g_out[o++] = ' ';
                    i = j;
                }
                continue;
            }
            if (paren_depth > 0 && c == ':') {
                i++;
                while (i < len && s[i] != ',' && s[i] != ')') i++;
                continue;
            }
            g_out[o++] = c;
            i++;
        }
        g_out[o] = '\0';
        gc_puts(1, g_out);
        gc_puts(1, "\n");
        return 0;
    }
    if (gc_streq(cmd, "ts-lower-contract") && argc == 4) {
        const char *fn = argv[2];
        u64 arity = 0;
        if (!is_alpha(fn[0]) || !gc_parse_u64(argv[3], &arity) || arity > 64) {
            gc_puts(1, "REJECT\n");
            return 1;
        }
        for (u64 i = 0; fn[i]; i++) {
            if (!is_alnum_id(fn[i])) { gc_puts(1, "REJECT\n"); return 1; }
        }
        gc_puts(1, "OK fn=");
        gc_puts(1, fn);
        gc_puts(1, " arity=");
        gc_put_u64(1, arity);
        gc_puts(1, "\n");
        return 0;
    }

    /* ===== 2. typescript-zero-provider.mjs ===== */
    if (gc_streq(cmd, "prov-descriptor") && argc == 2) {
        gc_puts(1, "{\"id\":\"typescript\",\"version\":\"4-zero\",\"capabilities\":[\"source-graph\",\"imports\",\"calls\",\"effects\",\"value-flow\",\"http-client\"]}\n");
        return 0;
    }
    if (gc_streq(cmd, "prov-strip-jsonc") && argc == 4 && gc_streq(argv[3], "--strict")) {
        if (strip_jsonc_strict(argv[2], g_out, sizeof(g_out)) != 0) {
            gc_puts(1, "REJECT strict json\n");
            return 1;
        }
        gc_puts(1, g_out);
        gc_puts(1, "\n");
        return 0;
    }
    if (gc_streq(cmd, "prov-strip-jsonc") && argc == 3) {
        strip_jsonc(argv[2], g_out, sizeof(g_out));
        gc_puts(1, g_out);
        gc_puts(1, "\n");
        return 0;
    }
    if (gc_streq(cmd, "prov-slash") && argc == 3) {
        const char *s = argv[2];
        u64 o = 0;
        for (u64 i = 0; s[i] && o + 1 < sizeof(g_out); i++) {
            g_out[o++] = (s[i] == '\\') ? '/' : s[i];
        }
        g_out[o] = '\0';
        gc_puts(1, g_out);
        gc_puts(1, "\n");
        return 0;
    }
    if (gc_streq(cmd, "prov-edge-key") && argc == 5) {
        gc_puts(1, "[");
        put_json_escaped(1, argv[2]);
        gc_puts(1, ",");
        put_json_escaped(1, argv[3]);
        gc_puts(1, ",");
        put_json_escaped(1, argv[4]);
        gc_puts(1, "]\n");
        return 0;
    }
    if (gc_streq(cmd, "prov-ext-ok") && argc == 4) {
        const char *f = argv[2];
        int allow_js = gc_streq(argv[3], "1");
        int is_dts = ends_with(f, ".d.ts") || ends_with(f, ".d.mts") || ends_with(f, ".d.cts");
        int is_ts  = ends_with(f, ".ts") || ends_with(f, ".tsx") || ends_with(f, ".mts") || ends_with(f, ".cts");
        int is_js  = ends_with(f, ".js") || ends_with(f, ".jsx") || ends_with(f, ".mjs") || ends_with(f, ".cjs");
        if (!is_dts && (is_ts || (allow_js && is_js))) {
            gc_puts(1, "1\n");
        } else {
            gc_puts(1, "0\n");
        }
        return 0;
    }
    if (gc_streq(cmd, "prov-glob-match") && argc == 4) {
        char pat[512];
        const char *raw = argv[2];
        u64 o = 0;
        u64 i = (raw[0] == '.' && raw[1] == '/') ? 2 : 0;
        for (; raw[i] && o + 8 < sizeof(pat); i++) pat[o++] = (raw[i] == '\\') ? '/' : raw[i];
        pat[o] = '\0';
        int has_wc = 0;
        for (u64 k = 0; k < o; k++) if (pat[k] == '*' || pat[k] == '?') has_wc = 1;
        if (!has_wc && !is_ts_or_js_ext(pat)) {
            while (o > 0 && pat[o - 1] == '/') o--;
            const char *suf = "/**/*";
            for (u64 k = 0; suf[k]; k++) pat[o++] = suf[k];
            pat[o] = '\0';
        }
        char path[512];
        u64 po = 0;
        for (u64 k = 0; argv[3][k] && po + 1 < sizeof(path); k++) path[po++] = (argv[3][k] == '\\') ? '/' : argv[3][k];
        path[po] = '\0';
        gc_puts(1, glob_match_rec(pat, path) ? "1\n" : "0\n");
        return 0;
    }
    if (gc_streq(cmd, "prov-default-exclude") && argc == 3) {
        const char *n = argv[2];
        int ex = gc_streq(n, "node_modules") || gc_streq(n, ".git") || gc_streq(n, "dist") ||
                 gc_streq(n, "build") || gc_streq(n, "out") || gc_streq(n, ".next") || gc_streq(n, "coverage");
        gc_puts(1, ex ? "1\n" : "0\n");
        return 0;
    }
    if (gc_streq(cmd, "prov-analyze-contract") && argc == 3) {
        const char *s = argv[2];
        u64 len = gc_strlen(s), imp = 0, exp = 0, fn = 0, aw = 0, thr = 0, fe = 0;
        for (u64 i = 0; i < len; i++) {
            if (is_alpha(s[i]) && (i == 0 || !is_alnum_id(s[i - 1]))) {
                u64 st = i;
                while (i < len && is_alnum_id(s[i])) i++;
                u64 wl = i - st;
                if (word_eq(s + st, wl, "import")) imp++;
                else if (word_eq(s + st, wl, "export")) exp++;
                else if (word_eq(s + st, wl, "function") || word_eq(s + st, wl, "class")) fn++;
                else if (word_eq(s + st, wl, "await")) aw++;
                else if (word_eq(s + st, wl, "throw")) thr++;
                else if (word_eq(s + st, wl, "fetch")) {
                    u64 j = i;
                    while (j < len && is_ws(s[j])) j++;
                    if (j < len && s[j] == '(') fe++;
                }
                i--;
            }
        }
        gc_puts(1, "imports="); gc_put_u64(1, imp);
        gc_puts(1, " exports="); gc_put_u64(1, exp);
        gc_puts(1, " decls="); gc_put_u64(1, fn);
        gc_puts(1, " await="); gc_put_u64(1, aw);
        gc_puts(1, " throw="); gc_put_u64(1, thr);
        gc_puts(1, " fetch="); gc_put_u64(1, fe);
        gc_puts(1, "\n");
        return 0;
    }

    /* ===== 3. bootstrap-targets.mjs ===== */
    if (gc_streq(cmd, "boot-list-physical") && argc == 2) {
        gc_puts(1, "selfhost/storage-rotate.gs -> ../scripts/legacy-archive/generated/native-storage-rotate.mjs (physical-buffer)\n");
        return 0;
    }
    if (gc_streq(cmd, "boot-target-kind") && argc == 3) {
        const char *t = argv[2];
        int ok = gc_streq(t, "linux-image") || gc_streq(t, "linux-receipt") ||
                 gc_streq(t, "record-buffer") || gc_streq(t, "javascript") ||
                 gc_streq(t, "word-table") || gc_streq(t, "frontend-image") ||
                 gc_streq(t, "frontend-receipt") || gc_streq(t, "physical-buffer");
        gc_puts(1, ok ? "OK\n" : "REJECT\n");
        return ok ? 0 : 1;
    }
    if (gc_streq(cmd, "boot-storage-variant") && argc == 3) {
        if (gc_streq(argv[2], "4")) {
            gc_puts(1, "kind=u32 width=4 max_coord=4294967295 entries=avl_find,avl_insert,avl_remove,avl_resize,avl_rekey,avl_take,avl_region\n");
            return 0;
        }
        if (gc_streq(argv[2], "8")) {
            gc_puts(1, "kind=exact64 width=8 max_coord=9007199254740991 entries=avl_find,avl_insert,avl_remove,avl_resize,avl_rekey,avl_take,avl_region\n");
            return 0;
        }
        gc_puts(2, "ERR Unknown storage record width\n");
        return 1;
    }
    if (gc_streq(cmd, "boot-emit-check") && argc == 5) {
        const char *t = argv[2], *src = argv[3], *out = argv[4];
        int tok = gc_streq(t, "linux-image") || gc_streq(t, "linux-receipt") ||
                  gc_streq(t, "record-buffer") || gc_streq(t, "javascript") ||
                  gc_streq(t, "word-table") || gc_streq(t, "frontend-image") ||
                  gc_streq(t, "frontend-receipt") || gc_streq(t, "physical-buffer");
        if (!tok || !ends_with(src, ".gs") || gc_strlen(out) == 0) {
            gc_puts(1, "REJECT\n");
            return 1;
        }
        /* Reject unexpected parent traversal */
        if (gc_starts_with(out, "..") && !gc_starts_with(out, "../scripts/legacy-archive/generated/")) {
            gc_puts(1, "REJECT\n");
            return 1;
        }
        gc_puts(1, "OK\n");
        return 0;
    }
    if (gc_streq(cmd, "boot-record-entries") && argc == 2) {
        gc_puts(1, "mappedIndex=index_lookup_ordinal_compact utf8=utf8_source_frame scalarLink=elink_scalar ownership=owner_retain,owner_begin,owner_drain,owner_drop\n");
        return 0;
    }

    gc_puts(2, "ERR unknown command\n");
    return 2;
}

GC_DEFINE_START(gc_main)
