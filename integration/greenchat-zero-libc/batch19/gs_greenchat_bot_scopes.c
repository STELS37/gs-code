/*
 * Standalone zero-libc ELF64 verifier for integration/greenchat/bot-scopes.gs
 * Target: x86_64 Linux freestanding (-ffreestanding -nostdlib -nostartfiles)
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,json,crypto}.s
 */

#include <stdint.h>
#include <stddef.h>

#define SYS_write      1

#define BS_FULL_MASK   8191 /* 0x1FFF */

#define CLS_LEGACY_FULL      1
#define CLS_EXPLICIT_SCOPES  2
#define CLS_CORRUPT_ROOT     3
#define CLS_CORRUPT_PLATFORM 4
#define CLS_CORRUPT_SCOPES   5

static long sys_write(int fd, const void *buf, size_t len) {
    long ret;
    __asm__ volatile (
        "syscall"
        : "=a"(ret)
        : "a"(SYS_write), "D"(fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static size_t my_strlen(const char *s) {
    size_t n = 0;
    while (s[n]) n++;
    return n;
}

static int my_streq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static int my_streq_len(const char *a, size_t alen, const char *b) {
    size_t i = 0;
    while (i < alen && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return i == alen && b[i] == '\0';
}

static void write_str(int fd, const char *s) {
    sys_write(fd, s, my_strlen(s));
}

static void write_u64(int fd, uint64_t v) {
    char buf[24];
    size_t n = 0;
    if (v == 0) {
        buf[n++] = '0';
    } else {
        char tmp[24];
        size_t t = 0;
        while (v > 0) {
            tmp[t++] = (char)('0' + (v % 10));
            v /= 10;
        }
        while (t > 0) {
            buf[n++] = tmp[--t];
        }
    }
    sys_write(fd, buf, n);
}

static int parse_u64_strict(const char *s, uint64_t *out) {
    if (!s || !s[0]) return 0;
    uint64_t v = 0;
    for (size_t i = 0; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (v > (UINT64_MAX - d) / 10) return 0;
        v = v * 10 + d;
    }
    *out = v;
    return 1;
}

/* Canonical 13 BOT_SCOPES */
struct ScopeEntry {
    const char *name;
    uint32_t bit;
};

static const struct ScopeEntry BOT_SCOPES[13] = {
    { "updates",        1u    },
    { "messages",       2u    },
    { "media",          4u    },
    { "polls",          8u    },
    { "reactions",      16u   },
    { "message_manage", 32u   },
    { "chat_read",      64u   },
    { "chat_manage",    128u  },
    { "files",          256u  },
    { "webhooks",       512u  },
    { "commands",       1024u },
    { "payments",       2048u },
    { "miniapps",       4096u },
};

static uint32_t scope_bit_for_name(const char *s, size_t len) {
    for (size_t i = 0; i < 13; i++) {
        if (my_streq_len(s, len, BOT_SCOPES[i].name)) {
            return BOT_SCOPES[i].bit;
        }
    }
    return 0;
}

/* Strict RFC 8259 JSON parser state */
#define MAX_DEPTH 64
#define MAX_STR_BUF 256

struct Parser {
    const char *s;
    size_t len;
    size_t pos;
    int depth;
};

static void skip_ws(struct Parser *p) {
    while (p->pos < p->len) {
        char c = p->s[p->pos];
        if (c == ' ' || c == '\t' || c == '\n' || c == '\r') {
            p->pos++;
        } else {
            break;
        }
    }
}

static int hex_val(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return 10 + (c - 'a');
    if (c >= 'A' && c <= 'F') return 10 + (c - 'A');
    return -1;
}

static int parse_hex4(struct Parser *p, uint32_t *out) {
    if (p->pos + 4 > p->len) return 0;
    uint32_t v = 0;
    for (int i = 0; i < 4; i++) {
        int h = hex_val(p->s[p->pos + i]);
        if (h < 0) return 0;
        v = (v << 4) | (uint32_t)h;
    }
    p->pos += 4;
    *out = v;
    return 1;
}

static void emit_utf8(char *buf, size_t *out_len, size_t max_len, int *overflow, uint32_t cp) {
    char tmp[4];
    size_t n = 0;
    if (cp <= 0x7F) {
        tmp[n++] = (char)cp;
    } else if (cp <= 0x7FF) {
        tmp[n++] = (char)(0xC0 | (cp >> 6));
        tmp[n++] = (char)(0x80 | (cp & 0x3F));
    } else if (cp <= 0xFFFF) {
        tmp[n++] = (char)(0xE0 | (cp >> 12));
        tmp[n++] = (char)(0x80 | ((cp >> 6) & 0x3F));
        tmp[n++] = (char)(0x80 | (cp & 0x3F));
    } else {
        tmp[n++] = (char)(0xF0 | (cp >> 18));
        tmp[n++] = (char)(0x80 | ((cp >> 12) & 0x3F));
        tmp[n++] = (char)(0x80 | ((cp >> 6) & 0x3F));
        tmp[n++] = (char)(0x80 | (cp & 0x3F));
    }
    if (buf) {
        if (*out_len + n > max_len) {
            if (overflow) *overflow = 1;
        } else {
            for (size_t i = 0; i < n; i++) {
                buf[(*out_len)++] = tmp[i];
            }
        }
    }
}

/* Parse a JSON string strictly. Optionally decode into buf[0..max_len]. */
static int parse_string(struct Parser *p, char *buf, size_t max_len, size_t *out_len, int *overflow) {
    if (p->pos >= p->len || p->s[p->pos] != '"') return 0;
    p->pos++;
    if (out_len) *out_len = 0;
    if (overflow) *overflow = 0;

    while (p->pos < p->len) {
        unsigned char c = (unsigned char)p->s[p->pos++];
        if (c == '"') {
            return 1;
        }
        if (c < 0x20) {
            return 0; /* unescaped control character */
        }
        if (c == '\\') {
            if (p->pos >= p->len) return 0;
            char esc = p->s[p->pos++];
            char decoded = 0;
            switch (esc) {
                case '"':  decoded = '"'; break;
                case '\\': decoded = '\\'; break;
                case '/':  decoded = '/'; break;
                case 'b':  decoded = '\b'; break;
                case 'f':  decoded = '\f'; break;
                case 'n':  decoded = '\n'; break;
                case 'r':  decoded = '\r'; break;
                case 't':  decoded = '\t'; break;
                case 'u': {
                    uint32_t u1 = 0;
                    if (!parse_hex4(p, &u1)) return 0;
                    if (u1 >= 0xD800 && u1 <= 0xDBFF) {
                        if (p->pos + 2 > p->len || p->s[p->pos] != '\\' || p->s[p->pos + 1] != 'u') {
                            return 0;
                        }
                        p->pos += 2;
                        uint32_t u2 = 0;
                        if (!parse_hex4(p, &u2)) return 0;
                        if (u2 < 0xDC00 || u2 > 0xDFFF) return 0;
                        uint32_t cp = 0x10000 + (((u1 - 0xD800) << 10) | (u2 - 0xDC00));
                        emit_utf8(buf, out_len, max_len, overflow, cp);
                    } else if (u1 >= 0xDC00 && u1 <= 0xDFFF) {
                        return 0;
                    } else {
                        emit_utf8(buf, out_len, max_len, overflow, u1);
                    }
                    continue;
                }
                default:
                    return 0;
            }
            if (buf) {
                if (*out_len >= max_len) {
                    if (overflow) *overflow = 1;
                } else {
                    buf[(*out_len)++] = decoded;
                }
            }
        } else {
            if (buf) {
                if (*out_len >= max_len) {
                    if (overflow) *overflow = 1;
                } else {
                    buf[(*out_len)++] = (char)c;
                }
            }
        }
    }
    return 0; /* unterminated string */
}

static int parse_number(struct Parser *p) {
    if (p->pos >= p->len) return 0;
    if (p->s[p->pos] == '-') p->pos++;
    if (p->pos >= p->len) return 0;
    if (p->s[p->pos] == '0') {
        p->pos++;
    } else if (p->s[p->pos] >= '1' && p->s[p->pos] <= '9') {
        p->pos++;
        while (p->pos < p->len && p->s[p->pos] >= '0' && p->s[p->pos] <= '9') p->pos++;
    } else {
        return 0;
    }
    if (p->pos < p->len && p->s[p->pos] == '.') {
        p->pos++;
        if (p->pos >= p->len || p->s[p->pos] < '0' || p->s[p->pos] > '9') return 0;
        while (p->pos < p->len && p->s[p->pos] >= '0' && p->s[p->pos] <= '9') p->pos++;
    }
    if (p->pos < p->len && (p->s[p->pos] == 'e' || p->s[p->pos] == 'E')) {
        p->pos++;
        if (p->pos < p->len && (p->s[p->pos] == '+' || p->s[p->pos] == '-')) p->pos++;
        if (p->pos >= p->len || p->s[p->pos] < '0' || p->s[p->pos] > '9') return 0;
        while (p->pos < p->len && p->s[p->pos] >= '0' && p->s[p->pos] <= '9') p->pos++;
    }
    return 1;
}

static int parse_literal(struct Parser *p, const char *lit, size_t n) {
    if (p->pos + n > p->len) return 0;
    for (size_t i = 0; i < n; i++) {
        if (p->s[p->pos + i] != lit[i]) return 0;
    }
    p->pos += n;
    return 1;
}

static int skip_value(struct Parser *p);

static int skip_array(struct Parser *p) {
    if (p->depth >= MAX_DEPTH) return 0;
    if (p->pos >= p->len || p->s[p->pos] != '[') return 0;
    p->pos++;
    p->depth++;
    skip_ws(p);
    if (p->pos < p->len && p->s[p->pos] == ']') {
        p->pos++;
        p->depth--;
        return 1;
    }
    for (;;) {
        if (!skip_value(p)) {
            p->depth--;
            return 0;
        }
        skip_ws(p);
        if (p->pos >= p->len) {
            p->depth--;
            return 0;
        }
        if (p->s[p->pos] == ']') {
            p->pos++;
            p->depth--;
            return 1;
        }
        if (p->s[p->pos] != ',') {
            p->depth--;
            return 0;
        }
        p->pos++;
        skip_ws(p);
    }
}

static int skip_object(struct Parser *p) {
    if (p->depth >= MAX_DEPTH) return 0;
    if (p->pos >= p->len || p->s[p->pos] != '{') return 0;
    p->pos++;
    p->depth++;
    skip_ws(p);
    if (p->pos < p->len && p->s[p->pos] == '}') {
        p->pos++;
        p->depth--;
        return 1;
    }
    for (;;) {
        skip_ws(p);
        if (!parse_string(p, NULL, 0, NULL, NULL)) {
            p->depth--;
            return 0;
        }
        skip_ws(p);
        if (p->pos >= p->len || p->s[p->pos] != ':') {
            p->depth--;
            return 0;
        }
        p->pos++;
        skip_ws(p);
        if (!skip_value(p)) {
            p->depth--;
            return 0;
        }
        skip_ws(p);
        if (p->pos >= p->len) {
            p->depth--;
            return 0;
        }
        if (p->s[p->pos] == '}') {
            p->pos++;
            p->depth--;
            return 1;
        }
        if (p->s[p->pos] != ',') {
            p->depth--;
            return 0;
        }
        p->pos++;
    }
}

static int skip_value(struct Parser *p) {
    skip_ws(p);
    if (p->pos >= p->len) return 0;
    char c = p->s[p->pos];
    if (c == '"') return parse_string(p, NULL, 0, NULL, NULL);
    if (c == '{') return skip_object(p);
    if (c == '[') return skip_array(p);
    if (c == 't') return parse_literal(p, "true", 4);
    if (c == 'f') return parse_literal(p, "false", 5);
    if (c == 'n') return parse_literal(p, "null", 4);
    if (c == '-' || (c >= '0' && c <= '9')) return parse_number(p);
    return 0;
}

/* Parse scopes array value; sets *out_mask and *out_valid (1 if all elements are known strings). */
static int parse_scopes_array(struct Parser *p, uint32_t *out_mask, int *out_valid) {
    if (p->depth >= MAX_DEPTH) return 0;
    if (p->pos >= p->len || p->s[p->pos] != '[') return 0;
    p->pos++;
    p->depth++;
    uint32_t mask = 0;
    int valid = 1;
    skip_ws(p);
    if (p->pos < p->len && p->s[p->pos] == ']') {
        p->pos++;
        p->depth--;
        *out_mask = 0;
        *out_valid = 1;
        return 1;
    }
    for (;;) {
        skip_ws(p);
        if (p->pos >= p->len) {
            p->depth--;
            return 0;
        }
        if (p->s[p->pos] == '"') {
            char buf[MAX_STR_BUF];
            size_t slen = 0;
            int ovf = 0;
            if (!parse_string(p, buf, sizeof(buf), &slen, &ovf)) {
                p->depth--;
                return 0;
            }
            if (ovf) {
                valid = 0;
            } else {
                uint32_t bit = scope_bit_for_name(buf, slen);
                if (bit == 0) {
                    valid = 0;
                } else {
                    mask |= bit;
                }
            }
        } else {
            valid = 0;
            if (!skip_value(p)) {
                p->depth--;
                return 0;
            }
        }
        skip_ws(p);
        if (p->pos >= p->len) {
            p->depth--;
            return 0;
        }
        if (p->s[p->pos] == ']') {
            p->pos++;
            p->depth--;
            *out_mask = valid ? mask : 0;
            *out_valid = valid;
            return 1;
        }
        if (p->s[p->pos] != ',') {
            p->depth--;
            return 0;
        }
        p->pos++;
    }
}

/* Parse bot_platform object value with last-key-wins for "scopes". */
static int parse_platform_object(struct Parser *p, uint32_t *out_mask, int *out_cls) {
    if (p->depth >= MAX_DEPTH) return 0;
    if (p->pos >= p->len || p->s[p->pos] != '{') return 0;
    p->pos++;
    p->depth++;
    int has_scopes = 0;
    uint32_t mask = BS_FULL_MASK;
    int cls = CLS_LEGACY_FULL;

    skip_ws(p);
    if (p->pos < p->len && p->s[p->pos] == '}') {
        p->pos++;
        p->depth--;
        *out_mask = BS_FULL_MASK;
        *out_cls = CLS_LEGACY_FULL;
        return 1;
    }

    for (;;) {
        skip_ws(p);
        char kbuf[MAX_STR_BUF];
        size_t klen = 0;
        int kovf = 0;
        if (!parse_string(p, kbuf, sizeof(kbuf), &klen, &kovf)) {
            p->depth--;
            return 0;
        }
        skip_ws(p);
        if (p->pos >= p->len || p->s[p->pos] != ':') {
            p->depth--;
            return 0;
        }
        p->pos++;
        skip_ws(p);

        if (!kovf && my_streq_len(kbuf, klen, "scopes")) {
            has_scopes = 1;
            if (p->pos < p->len && p->s[p->pos] == '[') {
                uint32_t smask = 0;
                int svalid = 0;
                if (!parse_scopes_array(p, &smask, &svalid)) {
                    p->depth--;
                    return 0;
                }
                if (svalid) {
                    mask = smask;
                    cls = CLS_EXPLICIT_SCOPES;
                } else {
                    mask = 0;
                    cls = CLS_CORRUPT_SCOPES;
                }
            } else {
                if (!skip_value(p)) {
                    p->depth--;
                    return 0;
                }
                mask = 0;
                cls = CLS_CORRUPT_SCOPES;
            }
        } else {
            if (!skip_value(p)) {
                p->depth--;
                return 0;
            }
        }

        skip_ws(p);
        if (p->pos >= p->len) {
            p->depth--;
            return 0;
        }
        if (p->s[p->pos] == '}') {
            p->pos++;
            p->depth--;
            if (!has_scopes) {
                *out_mask = BS_FULL_MASK;
                *out_cls = CLS_LEGACY_FULL;
            } else {
                *out_mask = mask;
                *out_cls = cls;
            }
            return 1;
        }
        if (p->s[p->pos] != ',') {
            p->depth--;
            return 0;
        }
        p->pos++;
    }
}

struct EvalResult {
    uint32_t mask;
    int cls;
};

static struct EvalResult bot_scopes_from_settings(const char *raw) {
    struct EvalResult res = { 0, CLS_CORRUPT_ROOT };
    if (!raw) return res;

    struct Parser p;
    p.s = raw;
    p.len = my_strlen(raw);
    p.pos = 0;
    p.depth = 0;

    skip_ws(&p);
    if (p.pos >= p.len || p.s[p.pos] != '{') {
        return res;
    }

    p.pos++;
    p.depth++;
    int has_platform = 0;
    uint32_t mask = BS_FULL_MASK;
    int cls = CLS_LEGACY_FULL;

    skip_ws(&p);
    if (p.pos < p.len && p.s[p.pos] == '}') {
        p.pos++;
        p.depth--;
        skip_ws(&p);
        if (p.pos != p.len) {
            res.mask = 0;
            res.cls = CLS_CORRUPT_ROOT;
            return res;
        }
        res.mask = BS_FULL_MASK;
        res.cls = CLS_LEGACY_FULL;
        return res;
    }

    for (;;) {
        skip_ws(&p);
        char kbuf[MAX_STR_BUF];
        size_t klen = 0;
        int kovf = 0;
        if (!parse_string(&p, kbuf, sizeof(kbuf), &klen, &kovf)) {
            res.mask = 0;
            res.cls = CLS_CORRUPT_ROOT;
            return res;
        }
        skip_ws(&p);
        if (p.pos >= p.len || p.s[p.pos] != ':') {
            res.mask = 0;
            res.cls = CLS_CORRUPT_ROOT;
            return res;
        }
        p.pos++;
        skip_ws(&p);

        if (!kovf && my_streq_len(kbuf, klen, "bot_platform")) {
            has_platform = 1;
            if (p.pos < p.len && p.s[p.pos] == '{') {
                uint32_t pmask = 0;
                int pcls = 0;
                if (!parse_platform_object(&p, &pmask, &pcls)) {
                    res.mask = 0;
                    res.cls = CLS_CORRUPT_ROOT;
                    return res;
                }
                mask = pmask;
                cls = pcls;
            } else {
                if (!skip_value(&p)) {
                    res.mask = 0;
                    res.cls = CLS_CORRUPT_ROOT;
                    return res;
                }
                mask = 0;
                cls = CLS_CORRUPT_PLATFORM;
            }
        } else {
            if (!skip_value(&p)) {
                res.mask = 0;
                res.cls = CLS_CORRUPT_ROOT;
                return res;
            }
        }

        skip_ws(&p);
        if (p.pos >= p.len) {
            res.mask = 0;
            res.cls = CLS_CORRUPT_ROOT;
            return res;
        }
        if (p.s[p.pos] == '}') {
            p.pos++;
            p.depth--;
            break;
        }
        if (p.s[p.pos] != ',') {
            res.mask = 0;
            res.cls = CLS_CORRUPT_ROOT;
            return res;
        }
        p.pos++;
    }

    skip_ws(&p);
    if (p.pos != p.len) {
        res.mask = 0;
        res.cls = CLS_CORRUPT_ROOT;
        return res;
    }

    if (!has_platform) {
        res.mask = BS_FULL_MASK;
        res.cls = CLS_LEGACY_FULL;
    } else {
        res.mask = mask;
        res.cls = cls;
    }
    return res;
}

static int run_selftest(void) {
    int passed = 0;
    int total = 8;

    /* 1. Full mask sum */
    uint32_t sum = 0;
    for (size_t i = 0; i < 13; i++) sum |= BOT_SCOPES[i].bit;
    if (sum == BS_FULL_MASK) passed++;

    /* 2. Empty object -> legacy_full */
    struct EvalResult r = bot_scopes_from_settings("{}");
    if (r.mask == BS_FULL_MASK && r.cls == CLS_LEGACY_FULL) passed++;

    /* 3. bot_platform without scopes -> legacy_full */
    r = bot_scopes_from_settings("{\"bot_platform\":{\"enabled\":true}}");
    if (r.mask == BS_FULL_MASK && r.cls == CLS_LEGACY_FULL) passed++;

    /* 4. Valid explicit scopes with dedup */
    r = bot_scopes_from_settings("{\"bot_platform\":{\"scopes\":[\"updates\",\"payments\",\"updates\",\"miniapps\"]}}");
    if (r.mask == (1u | 2048u | 4096u) && r.cls == CLS_EXPLICIT_SCOPES) passed++;

    /* 5. Corrupt root */
    r = bot_scopes_from_settings("{bad json");
    if (r.mask == 0 && r.cls == CLS_CORRUPT_ROOT) passed++;

    /* 6. Corrupt platform (non-object) */
    r = bot_scopes_from_settings("{\"bot_platform\":123}");
    if (r.mask == 0 && r.cls == CLS_CORRUPT_PLATFORM) passed++;

    /* 7. Corrupt scopes (unknown element) */
    r = bot_scopes_from_settings("{\"bot_platform\":{\"scopes\":[\"updates\",\"admin\"]}}");
    if (r.mask == 0 && r.cls == CLS_CORRUPT_SCOPES) passed++;

    /* 8. Last-key-wins */
    r = bot_scopes_from_settings("{\"bot_platform\":\"bad\",\"bot_platform\":{\"scopes\":[\"bad\"],\"scopes\":[\"media\",\"polls\"]}}");
    if (r.mask == (4u | 8u) && r.cls == CLS_EXPLICIT_SCOPES) passed++;

    write_str(1, "{\"selftest_pass\":");
    write_u64(1, (uint64_t)passed);
    write_str(1, ",\"selftest_total\":");
    write_u64(1, (uint64_t)total);
    write_str(1, "}\n");
    return (passed == total) ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "usage: --selftest | --eval <json> | --scope-bit <name> | --has-scope <mask> <name>\n");
        return 2;
    }

    if (my_streq(argv[1], "--selftest")) {
        return run_selftest();
    }

    if (my_streq(argv[1], "--eval") && argc == 3) {
        struct EvalResult r = bot_scopes_from_settings(argv[2]);
        write_str(1, "{\"status\":1,\"mask\":");
        write_u64(1, r.mask);
        write_str(1, ",\"cls\":");
        write_u64(1, (uint64_t)r.cls);
        write_str(1, "}\n");
        return 0;
    }

    if (my_streq(argv[1], "--scope-bit") && argc == 3) {
        uint32_t bit = scope_bit_for_name(argv[2], my_strlen(argv[2]));
        if (bit == 0) {
            write_str(1, "{\"status\":0,\"bit\":0}\n");
            return 1;
        }
        write_str(1, "{\"status\":1,\"bit\":");
        write_u64(1, bit);
        write_str(1, "}\n");
        return 0;
    }

    if (my_streq(argv[1], "--has-scope") && argc == 4) {
        uint64_t mask = 0;
        if (!parse_u64_strict(argv[2], &mask) || mask > BS_FULL_MASK) {
            write_str(1, "{\"status\":0,\"has\":0}\n");
            return 1;
        }
        uint32_t bit = scope_bit_for_name(argv[3], my_strlen(argv[3]));
        if (bit == 0) {
            write_str(1, "{\"status\":0,\"has\":0}\n");
            return 1;
        }
        write_str(1, "{\"status\":1,\"has\":");
        write_u64(1, ((mask & bit) != 0) ? 1u : 0u);
        write_str(1, "}\n");
        return 0;
    }

    write_str(2, "invalid arguments\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile (
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %eax, %edi\n"
        "mov $231, %eax\n"
        "syscall\n"
    );
}
