/*
 * Standalone zero-libc ELF64 kernel for GreenChat reactionPolicyAllows JSON evaluator
 * (batch33 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/reaction-policy-json.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out_str(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static int streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}
static int is_ws(unsigned char c) { return c == ' ' || c == '\t' || c == '\n' || c == '\r'; }

struct Cur { const char *s; u64 n; u64 i; };
static void skip_ws(struct Cur *c) { while (c->i < c->n && is_ws((unsigned char)c->s[c->i])) c->i++; }

static int parse_hex4(const char *s, u64 *out) {
    u64 v = 0;
    for (int k = 0; k < 4; k++) {
        unsigned char ch = (unsigned char)s[k];
        u64 d;
        if (ch >= '0' && ch <= '9') d = (u64)(ch - '0');
        else if (ch >= 'a' && ch <= 'f') d = (u64)(ch - 'a' + 10);
        else if (ch >= 'A' && ch <= 'F') d = (u64)(ch - 'A' + 10);
        else return 0;
        v = (v << 4) | d;
    }
    *out = v;
    return 1;
}

static int encode_utf8(u64 cp, char *dst, u64 cap, u64 *len) {
    if (cp < 0x80) {
        if (*len + 1 >= cap) return 0;
        dst[(*len)++] = (char)cp;
    } else if (cp < 0x800) {
        if (*len + 2 >= cap) return 0;
        dst[(*len)++] = (char)(0xC0 | (cp >> 6));
        dst[(*len)++] = (char)(0x80 | (cp & 0x3F));
    } else if (cp < 0x10000) {
        if (*len + 3 >= cap) return 0;
        dst[(*len)++] = (char)(0xE0 | (cp >> 12));
        dst[(*len)++] = (char)(0x80 | ((cp >> 6) & 0x3F));
        dst[(*len)++] = (char)(0x80 | (cp & 0x3F));
    } else {
        if (*len + 4 >= cap) return 0;
        dst[(*len)++] = (char)(0xF0 | (cp >> 18));
        dst[(*len)++] = (char)(0x80 | ((cp >> 12) & 0x3F));
        dst[(*len)++] = (char)(0x80 | ((cp >> 6) & 0x3F));
        dst[(*len)++] = (char)(0x80 | (cp & 0x3F));
    }
    return 1;
}

static int parse_string(struct Cur *c, char *dst, u64 cap) {
    if (c->i >= c->n || c->s[c->i] != '"') return 0;
    c->i++;
    u64 len = 0;
    while (c->i < c->n) {
        unsigned char ch = (unsigned char)c->s[c->i++];
        if (ch == '"') { dst[len] = 0; return 1; }
        if (ch == '\\') {
            if (c->i >= c->n) return 0;
            unsigned char e = (unsigned char)c->s[c->i++];
            char outc;
            if (e == '"' || e == '\\' || e == '/') outc = (char)e;
            else if (e == 'b') outc = '\b';
            else if (e == 'f') outc = '\f';
            else if (e == 'n') outc = '\n';
            else if (e == 'r') outc = '\r';
            else if (e == 't') outc = '\t';
            else if (e == 'u') {
                if (c->i + 4 > c->n) return 0;
                u64 cp = 0;
                if (!parse_hex4(c->s + c->i, &cp)) return 0;
                c->i += 4;
                if (cp >= 0xD800 && cp <= 0xDBFF && c->i + 6 <= c->n && c->s[c->i] == '\\' && c->s[c->i + 1] == 'u') {
                    u64 lo = 0;
                    if (!parse_hex4(c->s + c->i + 2, &lo) || lo < 0xDC00 || lo > 0xDFFF) return 0;
                    c->i += 6;
                    cp = 0x10000 + (((cp - 0xD800) << 10) | (lo - 0xDC00));
                }
                if (!encode_utf8(cp, dst, cap, &len)) return 0;
                continue;
            } else return 0;
            if (len + 1 >= cap) return 0;
            dst[len++] = outc;
        } else {
            if (ch < 0x20 || len + 1 >= cap) return 0;
            dst[len++] = (char)ch;
        }
    }
    return 0;
}

static int skip_value(struct Cur *c, int depth, int *truthy) {
    if (depth > 32) return 0;
    skip_ws(c);
    if (c->i >= c->n) return 0;
    char ch = c->s[c->i];
    if (ch == '{') {
        c->i++; skip_ws(c);
        if (truthy) *truthy = 1;
        if (c->i < c->n && c->s[c->i] == '}') { c->i++; return 1; }
        char key[256];
        for (;;) {
            skip_ws(c);
            if (!parse_string(c, key, sizeof(key))) return 0;
            skip_ws(c);
            if (c->i >= c->n || c->s[c->i] != ':') return 0;
            c->i++;
            if (!skip_value(c, depth + 1, 0)) return 0;
            skip_ws(c);
            if (c->i >= c->n) return 0;
            if (c->s[c->i] == ',') { c->i++; continue; }
            if (c->s[c->i] == '}') { c->i++; return 1; }
            return 0;
        }
    }
    if (ch == '[') {
        c->i++; skip_ws(c);
        if (truthy) *truthy = 1;
        if (c->i < c->n && c->s[c->i] == ']') { c->i++; return 1; }
        for (;;) {
            if (!skip_value(c, depth + 1, 0)) return 0;
            skip_ws(c);
            if (c->i >= c->n) return 0;
            if (c->s[c->i] == ',') { c->i++; continue; }
            if (c->s[c->i] == ']') { c->i++; return 1; }
            return 0;
        }
    }
    if (ch == '"') {
        char buf[256];
        if (!parse_string(c, buf, sizeof(buf))) return 0;
        if (truthy) *truthy = (buf[0] != 0) ? 1 : 0;
        return 1;
    }
    if (ch == 't' && c->i + 4 <= c->n && c->s[c->i+1]=='r' && c->s[c->i+2]=='u' && c->s[c->i+3]=='e') {
        c->i += 4; if (truthy) *truthy = 1; return 1;
    }
    if (ch == 'f' && c->i + 5 <= c->n && c->s[c->i+1]=='a' && c->s[c->i+2]=='l' && c->s[c->i+3]=='s' && c->s[c->i+4]=='e') {
        c->i += 5; if (truthy) *truthy = 0; return 1;
    }
    if (ch == 'n' && c->i + 4 <= c->n && c->s[c->i+1]=='u' && c->s[c->i+2]=='l' && c->s[c->i+3]=='l') {
        c->i += 4; if (truthy) *truthy = 0; return 1;
    }
    if (ch == '-' || (ch >= '0' && ch <= '9')) {
        int nz = 0;
        int in_exp = 0;
        if (ch == '-') c->i++;
        if (c->i >= c->n || c->s[c->i] < '0' || c->s[c->i] > '9') return 0;
        while (c->i < c->n) {
            char d = c->s[c->i];
            if (d >= '0' && d <= '9') { if (!in_exp && d >= '1') nz = 1; c->i++; }
            else if (d == '.' && !in_exp) c->i++;
            else if ((d == 'e' || d == 'E') && !in_exp) {
                in_exp = 1; c->i++;
                if (c->i < c->n && (c->s[c->i] == '+' || c->s[c->i] == '-')) c->i++;
            } else break;
        }
        if (truthy) *truthy = nz;
        return 1;
    }
    return 0;
}

/* Fail-open for malformed or non-object JSON, JS truthiness for disabled, last-key-wins */
static int reaction_policy_allows(const char *raw, const char *emoji) {
    struct Cur c = { raw, gs_cstr_len(raw), 0 };
    skip_ws(&c);
    if (c.i >= c.n || c.s[c.i] != '{') return 1;
    c.i++;
    int has_dis = 0, dis_truthy = 0;
    int has_all = 0, all_is_arr = 0, all_hit = 0;
    skip_ws(&c);
    if (c.i < c.n && c.s[c.i] == '}') { c.i++; skip_ws(&c); return (c.i == c.n) ? 1 : 1; }
    char key[256];
    for (;;) {
        skip_ws(&c);
        if (!parse_string(&c, key, sizeof(key))) return 1;
        skip_ws(&c);
        if (c.i >= c.n || c.s[c.i] != ':') return 1;
        c.i++;
        skip_ws(&c);
        if (streq(key, "disabled")) {
            int t = 0;
            if (!skip_value(&c, 1, &t)) return 1;
            has_dis = 1; dis_truthy = t;
        } else if (streq(key, "allowed")) {
            if (c.i < c.n && c.s[c.i] == '[') {
                has_all = 1; all_is_arr = 1; all_hit = 0;
                c.i++; skip_ws(&c);
                if (c.i < c.n && c.s[c.i] == ']') { c.i++; }
                else {
                    for (;;) {
                        skip_ws(&c);
                        if (c.i < c.n && c.s[c.i] == '"') {
                            char item[256];
                            if (!parse_string(&c, item, sizeof(item))) return 1;
                            if (streq(item, emoji)) all_hit = 1;
                        } else {
                            if (!skip_value(&c, 1, 0)) return 1;
                        }
                        skip_ws(&c);
                        if (c.i >= c.n) return 1;
                        if (c.s[c.i] == ',') { c.i++; continue; }
                        if (c.s[c.i] == ']') { c.i++; break; }
                        return 1;
                    }
                }
            } else {
                has_all = 1; all_is_arr = 0; all_hit = 0;
                if (!skip_value(&c, 1, 0)) return 1;
            }
        } else {
            if (!skip_value(&c, 1, 0)) return 1;
        }
        skip_ws(&c);
        if (c.i >= c.n) return 1;
        if (c.s[c.i] == ',') { c.i++; continue; }
        if (c.s[c.i] == '}') { c.i++; break; }
        return 1;
    }
    skip_ws(&c);
    if (c.i != c.n) return 1;
    if (has_dis && dis_truthy) return 0;
    if (!has_all || !all_is_arr) return 1;
    return all_hit ? 1 : 0;
}

static int run_selftest(void) {
    if (reaction_policy_allows("{\"disabled\":true}", "ok") != 0) return 1;
    if (reaction_policy_allows("{\"disabled\":0}", "ok") != 1) return 1;
    if (reaction_policy_allows("{\"disabled\":true,\"disabled\":false}", "ok") != 1) return 1;
    if (reaction_policy_allows("{\"allowed\":[\"a\",\"b\"]}", "a") != 1) return 1;
    if (reaction_policy_allows("{\"allowed\":[\"a\",\"b\"]}", "c") != 0) return 1;
    if (reaction_policy_allows("{bad json", "c") != 1) return 1;
    out_str("SELFTEST_OK=6/6\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc != 3) { out_str("ERR_USAGE\n"); return 2; }
    int ok = reaction_policy_allows(argv[1], argv[2]);
    out_str(ok ? "1\n" : "0\n");
    return 0;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %eax, %edi\n"
        "call gs_sys_exit_group\n"
    );
}
