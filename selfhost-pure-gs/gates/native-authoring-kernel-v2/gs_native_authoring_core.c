/*
 * gs_native_authoring_core.c — Phase 2 Zero-Libc Native Authoring Kernel v2
 *
 * Freestanding x86-64 Linux ELF64 linked directly with gs_rt_{fs,proc,arena,json,crypto}.o:
 *   gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror
 *   ld -static --no-dynamic-linker -s -nostdlib -e _start
 *
 * Zero libc, zero Python, zero Node, zero heap malloc, INTERP=0 DYN_SEC=0 NEEDED=0.
 * Implements Phase 2 of docs/NATIVE_AUTHORING_KERNEL_V2_SPEC.md:
 *   - maskStringsAndComments lexer mask (string/comment-safe equal-length masking)
 *   - Deterministic auto-fix rewrite rules (JS/Rust/Python idioms, TYPE_ALIASES,
 *     pure guard blocks, brace/paren-less if-else chains, semicolon let,
 *     type-directed methods/.length/len, math idioms, param-type inference, EOF ;)
 *   - Strict gs-code/native-diagnostics-v2 JSON output (in-process validated)
 *   - counterexample_1line formatter (<= 160 B hard cap)
 *   - Exit codes 0..5, O_RDONLY|O_NOFOLLOW safe file reads
 */

typedef unsigned char  u8;
typedef unsigned short u16;
typedef unsigned int   u32;
typedef unsigned long  u64;
typedef long           i64;
typedef int            i32;

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} Arena;

typedef struct {
    i64 tv_sec;
    i64 tv_nsec;
} TimeSpec;

/* Runtime imports: gs_rt_fs.s */
extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);

/* Runtime imports: gs_rt_proc.s */
extern i64 gs_sys_clock_gettime(i64 clk_id, TimeSpec *tp);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

/* Runtime imports: gs_rt_arena.s */
extern void gs_arena_init(Arena *a, u8 *base, u64 cap);
extern void gs_arena_reset(Arena *a);
extern void gs_mem_copy(u8 *dst, const u8 *src, u64 len);
extern i64 gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64 gs_cstr_len(const char *s);
extern i64 gs_arena_append_bytes(Arena *a, const u8 *src, u64 len);
extern i64 gs_arena_append_u8(Arena *a, u8 ch);
extern i64 gs_arena_append_cstr(Arena *a, const char *s);
extern i64 gs_arena_append_i64_dec(Arena *a, i64 val);

/* Runtime imports: gs_rt_json.s */
extern i64 gs_json_validate_strict(const u8 *buf, u64 len, Arena *scratch);
extern i64 gs_json_emit_str(Arena *a, const u8 *s, u64 len);
extern i64 gs_json_emit_kv_str(Arena *a, const u8 *k, u64 klen, const u8 *v, u64 vlen);
extern i64 gs_json_emit_kv_i64(Arena *a, const u8 *k, u64 klen, i64 val);

/* Runtime imports: gs_rt_crypto.s */
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD          (-100)
#define O_RDONLY          0
#define O_NOFOLLOW        0x20000
#define O_CLOEXEC         0x80000
#define STAT_MODE_OFF     24
#define STAT_SIZE_OFF     48
#define S_IFMT            0170000U
#define S_IFREG           0100000U
#define MAX_SRC_BYTES     65536U
#define MAX_FIXES         64U
#define MAX_ENV           32U
#define MAX_OUT_BYTES     131072U
#define MAX_FIX_TEXT      128U
#define CE1_MAX_BYTES     160U

typedef struct {
    const char *kind;
    u32 offset;
    char before[MAX_FIX_TEXT];
    u32 before_len;
    char after[MAX_FIX_TEXT];
    u32 after_len;
    const char *desc;
} FixEntry;

typedef struct {
    char name[48];
    u32 name_len;
    char type[16];
    u32 type_len;
} EnvEntry;

static u8 g_src_a[MAX_SRC_BYTES + 1];
static u8 g_src_b[MAX_SRC_BYTES + 1];
static u8 g_mask[MAX_SRC_BYTES + 1];
static u8 g_tmp[MAX_SRC_BYTES + 1];
static u8 g_out_buf[MAX_OUT_BYTES];
static u8 g_jscratch_buf[8192];
static u8 g_stat[144];
static Arena g_out;
static Arena g_jscratch;
static FixEntry g_fixes[MAX_FIXES];
static u32 g_fix_count;
static u32 g_temp_counter;
static EnvEntry g_env[MAX_ENV];
static u32 g_env_count;
static u8 *g_cur;
static u64 g_cur_len;
static u8 *g_nxt;

/* ---------- Small freestanding char/mem helpers ---------- */
static int is_alpha(u8 c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_';
}
static int is_digit(u8 c) {
    return c >= '0' && c <= '9';
}
static int is_alnum(u8 c) {
    return is_alpha(c) || is_digit(c);
}
static int is_ws(u8 c) {
    return c == ' ' || c == '\t' || c == '\n' || c == '\r';
}
static u8 to_lower(u8 c) {
    return (c >= 'A' && c <= 'Z') ? (u8)(c + 32) : c;
}
static int slice_eq_cstr(const u8 *s, u64 len, const char *c) {
    u64 clen = gs_cstr_len(c);
    if (len != clen) return 0;
    return gs_mem_eq(s, (const u8 *)c, len) == 1;
}
static int starts_with_cstr(const u8 *s, u64 rem, const char *c) {
    u64 clen = gs_cstr_len(c);
    if (rem < clen) return 0;
    return gs_mem_eq(s, (const u8 *)c, clen) == 1;
}
static int parse_u32_cstr(const char *s, u32 *out) {
    u64 v = 0;
    u64 i = 0;
    if (!s[0]) return 0;
    for (i = 0; s[i]; i++) {
        if (!is_digit((u8)s[i])) return 0;
        v = v * 10 + (u64)(s[i] - '0');
        if (v > 100000U) return 0;
    }
    *out = (u32)v;
    return 1;
}
static int is_decl_kw_at(const u8 *m, u64 len, u64 i, u64 *kw_len) {
    static const char *const kws[] = {"export", "pub", "public", "private", "function", "def", "fn"};
    for (u64 k = 0; k < 7; k++) {
        u64 kl = gs_cstr_len(kws[k]);
        if (i + kl <= len && gs_mem_eq(m + i, (const u8 *)kws[k], kl)) {
            if (i + kl == len || !is_alnum(m[i + kl])) {
                *kw_len = kl;
                return 1;
            }
        }
    }
    return 0;
}
static int has_fn_decl(const u8 *s, u64 len) {
    for (u64 i = 0; i + 3 < len; i++) {
        if (i > 0 && is_alnum(s[i - 1])) continue;
        u64 kl = 0;
        if (starts_with_cstr(s + i, len - i, "fn") && is_ws(s[i + 2])) kl = 2;
        else if (starts_with_cstr(s + i, len - i, "def") && is_ws(s[i + 3])) kl = 3;
        else if (starts_with_cstr(s + i, len - i, "function") && is_ws(s[i + 8])) kl = 8;
        if (kl) {
            u64 j = i + kl;
            while (j < len && is_ws(s[j])) j++;
            if (j < len && is_alpha(s[j])) {
                while (j < len && is_alnum(s[j])) j++;
                while (j < len && is_ws(s[j])) j++;
                if (j < len && s[j] == '(') return 1;
            }
        }
    }
    return 0;
}

/* ---------- Lexer mask: maskStringsAndComments ---------- */
static void mask_strings_and_comments(const u8 *src, u64 len, u8 *out) {
    u64 i = 0;
    while (i < len) {
        u8 ch = src[i];
        if (ch == '/' && i + 1 < len && src[i + 1] == '/') {
            while (i < len && src[i] != '\n') {
                out[i] = ' ';
                i++;
            }
            continue;
        }
        if (ch == '"' || ch == '\'') {
            u8 q = ch;
            out[i++] = ' ';
            while (i < len) {
                u8 c = src[i];
                if (c == '\\' && i + 1 < len) {
                    out[i] = ' ';
                    i++;
                    out[i] = (src[i] == '\n') ? '\n' : ' ';
                    i++;
                    continue;
                }
                if (c == q) {
                    out[i++] = ' ';
                    break;
                }
                out[i++] = (c == '\n') ? '\n' : ' ';
            }
            continue;
        }
        out[i] = ch;
        i++;
    }
    out[len] = 0;
}

/* ---------- Safe edit/replace with fix log ---------- */
static int apply_edit(const char *kind, u64 start, u64 end, const u8 *rep, u64 rep_len, const char *desc) {
    if (start > end || end > g_cur_len) return 0;
    u64 blen = end - start;
    if (blen == rep_len && gs_mem_eq(g_cur + start, rep, blen)) return 0;
    u64 new_len = g_cur_len - blen + rep_len;
    if (new_len > MAX_SRC_BYTES) return -1;
    if (g_fix_count < MAX_FIXES) {
        FixEntry *f = &g_fixes[g_fix_count++];
        f->kind = kind;
        f->offset = (u32)start;
        u32 cb = (u32)(blen < MAX_FIX_TEXT - 1 ? blen : MAX_FIX_TEXT - 1);
        gs_mem_copy((u8 *)f->before, g_cur + start, cb);
        f->before[cb] = 0;
        f->before_len = cb;
        u32 ca = (u32)(rep_len < MAX_FIX_TEXT - 1 ? rep_len : MAX_FIX_TEXT - 1);
        gs_mem_copy((u8 *)f->after, rep, ca);
        f->after[ca] = 0;
        f->after_len = ca;
        f->desc = desc;
    }
    gs_mem_copy(g_nxt, g_cur, start);
    if (rep_len) gs_mem_copy(g_nxt + start, rep, rep_len);
    gs_mem_copy(g_nxt + start + rep_len, g_cur + end, g_cur_len - end);
    g_nxt[new_len] = 0;
    u8 *swap = g_cur;
    g_cur = g_nxt;
    g_nxt = swap;
    g_cur_len = new_len;
    return 1;
}

static i64 find_matching(const u8 *m, u64 len, u64 open_idx, u8 open_ch, u8 close_ch) {
    i64 depth = 0;
    for (u64 i = open_idx; i < len; i++) {
        if (m[i] == open_ch) depth++;
        else if (m[i] == close_ch) {
            depth--;
            if (depth == 0) return (i64)i;
        }
    }
    return -1;
}

static void trim_span(const u8 *s, u64 *start, u64 *end) {
    while (*start < *end && is_ws(s[*start])) (*start)++;
    while (*end > *start && is_ws(s[*end - 1])) (*end)--;
}

static int is_atomic_expr(const u8 *s, u64 len) {
    u64 a = 0, b = len;
    trim_span(s, &a, &b);
    if (a == b) return 0;
    if (is_alpha(s[a])) {
        u64 i = a + 1;
        while (i < b && is_alnum(s[i])) i++;
        return i == b;
    }
    if (is_digit(s[a])) {
        u64 i = a + 1;
        while (i < b && is_digit(s[i])) i++;
        return i == b;
    }
    return 0;
}

static int is_ident_word(const u8 *s, u64 len, const char *w) {
    return slice_eq_cstr(s, len, w);
}

static int contains_bad_stmt_kw(const u8 *m, u64 len) {
    for (u64 i = 0; i < len; i++) {
        if (!is_alpha(m[i])) continue;
        u64 j = i;
        while (j < len && is_alnum(m[j])) j++;
        u64 wl = j - i;
        const u8 *w = m + i;
        if (is_ident_word(w, wl, "for") || is_ident_word(w, wl, "while") ||
            is_ident_word(w, wl, "switch") || is_ident_word(w, wl, "try") ||
            is_ident_word(w, wl, "throw") || is_ident_word(w, wl, "var")) {
            return 1;
        }
        i = j;
    }
    return 0;
}

static int has_fn_named(const u8 *m, u64 len, const u8 *name, u64 name_len) {
    for (u64 i = 0; i + 3 < len; i++) {
        if (i > 0 && is_alnum(m[i - 1])) continue;
        u64 kl = 0;
        if (starts_with_cstr(m + i, len - i, "fn") && is_ws(m[i + 2])) kl = 2;
        else if (starts_with_cstr(m + i, len - i, "def") && is_ws(m[i + 3])) kl = 3;
        else if (starts_with_cstr(m + i, len - i, "function") && is_ws(m[i + 8])) kl = 8;
        if (!kl) continue;
        u64 j = i + kl;
        while (j < len && is_ws(m[j])) j++;
        u64 ns = j;
        while (j < len && is_alnum(m[j])) j++;
        if (j - ns == name_len && gs_mem_eq(m + ns, name, name_len)) return 1;
    }
    return 0;
}

/* ---------- Simple enclosing parameter env for type-directed lowering ---------- */
static void collect_enclosing_env(const u8 *m, u64 len, u64 target_pos) {
    g_env_count = 0;
    i64 best_open = -1, best_close = -1;
    for (u64 i = 0; i + 3 < target_pos; i++) {
        if (i > 0 && is_alnum(m[i - 1])) continue;
        if (starts_with_cstr(m + i, len - i, "fn") && is_ws(m[i + 2])) {
            u64 j = i + 2;
            while (j < len && is_ws(m[j])) j++;
            while (j < len && is_alnum(m[j])) j++;
            while (j < len && is_ws(m[j])) j++;
            if (j < len && m[j] == '(') {
                i64 cp = find_matching(m, len, j, '(', ')');
                if (cp > 0 && (u64)cp < target_pos) {
                    best_open = (i64)j;
                    best_close = cp;
                }
            }
        }
    }
    if (best_open < 0) return;
    u64 i = (u64)best_open + 1;
    u64 end = (u64)best_close;
    while (i < end && g_env_count < MAX_ENV) {
        while (i < end && (is_ws(m[i]) || m[i] == ',')) i++;
        u64 ns = i;
        while (i < end && is_alnum(m[i])) i++;
        u64 nl = i - ns;
        while (i < end && is_ws(m[i])) i++;
        if (i < end && m[i] == ':') {
            i++;
            while (i < end && is_ws(m[i])) i++;
            u64 ts = i;
            while (i < end && is_alnum(m[i])) i++;
            u64 tl = i - ts;
            if (nl > 0 && nl < 47 && tl > 0 && tl < 15) {
                EnvEntry *e = &g_env[g_env_count++];
                gs_mem_copy((u8 *)e->name, m + ns, nl);
                e->name[nl] = 0;
                e->name_len = (u32)nl;
                gs_mem_copy((u8 *)e->type, m + ts, tl);
                e->type[tl] = 0;
                e->type_len = (u32)tl;
            }
        }
        while (i < end && m[i] != ',') i++;
    }
}

static const char *lookup_env_type(const u8 *name, u64 name_len) {
    for (u32 i = 0; i < g_env_count; i++) {
        if (g_env[i].name_len == name_len && gs_mem_eq((const u8 *)g_env[i].name, name, name_len)) {
            return g_env[i].type;
        }
    }
    return 0;
}

static const char *map_type_alias(const u8 *t, u64 tlen) {
    if (slice_eq_cstr(t, tlen, "string") || slice_eq_cstr(t, tlen, "str") || slice_eq_cstr(t, tlen, "String"))
        return "text";
    if (slice_eq_cstr(t, tlen, "number") || slice_eq_cstr(t, tlen, "integer") || slice_eq_cstr(t, tlen, "Integer") ||
        slice_eq_cstr(t, tlen, "i64") || slice_eq_cstr(t, tlen, "i32") ||
        slice_eq_cstr(t, tlen, "u64") || slice_eq_cstr(t, tlen, "u32") ||
        slice_eq_cstr(t, tlen, "bigint") || slice_eq_cstr(t, tlen, "BigInt"))
        return "int";
    if (slice_eq_cstr(t, tlen, "boolean") || slice_eq_cstr(t, tlen, "Boolean"))
        return "bool";
    if (slice_eq_cstr(t, tlen, "ints_list") || slice_eq_cstr(t, tlen, "array") || slice_eq_cstr(t, tlen, "list"))
        return "ints";
    return 0;
}

static const char *infer_expr_type_hint(const u8 *expr, u64 elen) {
    u64 a = 0, b = elen;
    trim_span(expr, &a, &b);
    if (a == b) return 0;
    const u8 *t = expr + a;
    u64 tl = b - a;
    if (is_alpha(t[0])) {
        u64 i = 1;
        while (i < tl && is_alnum(t[i])) i++;
        if (i == tl) return lookup_env_type(t, tl);
        u64 j = i;
        while (j < tl && is_ws(t[j])) j++;
        if (j < tl && t[j] == '(') {
            if (slice_eq_cstr(t, i, "text_slice") || slice_eq_cstr(t, i, "text_concat")) return "text";
            if (slice_eq_cstr(t, i, "ints") || slice_eq_cstr(t, i, "ints_concat") || slice_eq_cstr(t, i, "ints_set")) return "ints";
            if (slice_eq_cstr(t, i, "text_len") || slice_eq_cstr(t, i, "text_at") || slice_eq_cstr(t, i, "ints_len")) return "int";
        }
    }
    return 0;
}

static const char *infer_param_type(const u8 *pname, u64 plen, const u8 *body, u64 blen) {
    for (u64 i = 0; i < blen; i++) {
        if (!is_alpha(body[i])) continue;
        u64 j = i;
        while (j < blen && is_alnum(body[j])) j++;
        u64 wl = j - i;
        /* text_*(... p ...) */
        if (slice_eq_cstr(body + i, wl, "text_len") || slice_eq_cstr(body + i, wl, "text_at") ||
            slice_eq_cstr(body + i, wl, "text_slice") || slice_eq_cstr(body + i, wl, "text_concat")) {
            u64 k = j;
            while (k < blen && is_ws(body[k])) k++;
            if (k < blen && body[k] == '(') {
                i64 cp = find_matching(body, blen, k, '(', ')');
                if (cp > 0) {
                    for (u64 p = k + 1; p + plen <= (u64)cp; p++) {
                        if (gs_mem_eq(body + p, pname, plen) &&
                            (p == k + 1 || !is_alnum(body[p - 1])) &&
                            (p + plen == (u64)cp || !is_alnum(body[p + plen])))
                            return "text";
                    }
                }
            }
        }
        /* ints_*(... p ...) */
        if (slice_eq_cstr(body + i, wl, "ints_len") || slice_eq_cstr(body + i, wl, "ints_get") ||
            slice_eq_cstr(body + i, wl, "ints_set") || slice_eq_cstr(body + i, wl, "ints_concat")) {
            u64 k = j;
            while (k < blen && is_ws(body[k])) k++;
            if (k < blen && body[k] == '(') {
                i64 cp = find_matching(body, blen, k, '(', ')');
                if (cp > 0) {
                    for (u64 p = k + 1; p + plen <= (u64)cp; p++) {
                        if (gs_mem_eq(body + p, pname, plen) &&
                            (p == k + 1 || !is_alnum(body[p - 1])) &&
                            (p + plen == (u64)cp || !is_alnum(body[p + plen])))
                            return "ints";
                    }
                }
            }
        }
        /* p.slice/substring/substr/charAt/charCodeAt( */
        if (wl == plen && gs_mem_eq(body + i, pname, plen) && (i == 0 || !is_alnum(body[i - 1]))) {
            u64 k = j;
            while (k < blen && is_ws(body[k])) k++;
            if (k < blen && body[k] == '.') {
                k++;
                while (k < blen && is_ws(body[k])) k++;
                u64 ms = k;
                while (k < blen && is_alnum(body[k])) k++;
                if (slice_eq_cstr(body + ms, k - ms, "slice") ||
                    slice_eq_cstr(body + ms, k - ms, "substring") ||
                    slice_eq_cstr(body + ms, k - ms, "substr") ||
                    slice_eq_cstr(body + ms, k - ms, "charAt") ||
                    slice_eq_cstr(body + ms, k - ms, "charCodeAt"))
                    return "text";
            }
            /* bool cues: p &&, p ||, p ? */
            if (k + 1 < blen && ((body[k] == '&' && body[k + 1] == '&') || (body[k] == '|' && body[k + 1] == '|')))
                return "bool";
            if (k < blen && body[k] == '?')
                return "bool";
            /* !p */
            if (i > 0) {
                i64 back = (i64)i - 1;
                while (back >= 0 && is_ws(body[back])) back--;
                if (back >= 0 && body[back] == '!' && (back == 0 || body[back - 1] != '!'))
                    return "bool";
            }
        }
        i = j;
    }
    return "int";
}

/* ---------- Buffer append helper for building rewrite strings ---------- */
static void buf_put(Arena *a, const u8 *s, u64 l) {
    (void)gs_arena_append_bytes(a, s, l);
}
static void buf_puts(Arena *a, const char *s) {
    (void)gs_arena_append_cstr(a, s);
}
static void buf_putc(Arena *a, u8 c) {
    (void)gs_arena_append_u8(a, c);
}

/* ---------- Rewrite rule: pure-block-to-let ---------- */
typedef struct {
    int kind; /* 0 = bind, 1 = if-return */
    u64 a_s, a_e;
    u64 b_s, b_e;
} GuardStep;

static int try_rewrite_pure_guard_block(u64 open_brace, u64 close_brace, int has_eq) {
    u64 raw_s = open_brace + 1;
    u64 raw_e = close_brace;
    if (contains_bad_stmt_kw(g_mask + raw_s, raw_e - raw_s)) return 0;

    GuardStep steps[16];
    u32 nsteps = 0;
    u64 seen_s[16], seen_e[16];
    u32 nseen = 0;
    u64 i = raw_s;
    u64 final_s = 0, final_e = 0;
    int got_final = 0;

    while (i < raw_e) {
        while (i < raw_e && is_ws(g_mask[i])) i++;
        if (i >= raw_e) break;
        /* if-return guard */
        if (starts_with_cstr(g_mask + i, raw_e - i, "if") && (i + 2 >= raw_e || !is_alnum(g_mask[i + 2]))) {
            u64 j = i + 2;
            while (j < raw_e && is_ws(g_mask[j])) j++;
            u64 cs = 0, ce = 0, after_c = 0;
            if (j < raw_e && g_mask[j] == '(') {
                i64 cp = find_matching(g_mask, raw_e, j, '(', ')');
                if (cp < 0) return 0;
                cs = j + 1; ce = (u64)cp; after_c = (u64)cp + 1;
            } else {
                u64 bi = j;
                while (bi < raw_e && g_mask[bi] != '{') bi++;
                if (bi >= raw_e) return 0;
                cs = j; ce = bi; after_c = bi;
            }
            trim_span(g_cur, &cs, &ce);
            if (cs >= ce) return 0;
            u64 k = after_c;
            while (k < raw_e && is_ws(g_mask[k])) k++;
            u64 ts = 0, te = 0, next_i = 0;
            if (k < raw_e && g_mask[k] == '{') {
                i64 cb = find_matching(g_mask, raw_e, k, '{', '}');
                if (cb < 0) return 0;
                u64 is = k + 1, ie = (u64)cb;
                trim_span(g_cur, &is, &ie);
                while (ie > is && g_cur[ie - 1] == ';') ie--;
                trim_span(g_cur, &is, &ie);
                if (!starts_with_cstr(g_cur + is, ie - is, "return") || !is_ws(g_cur[is + 6])) return 0;
                ts = is + 6; te = ie; trim_span(g_cur, &ts, &te);
                next_i = (u64)cb + 1;
                while (next_i < raw_e && (g_mask[next_i] == ';' || is_ws(g_mask[next_i]))) next_i++;
            } else {
                i64 depth = 0, semi = -1;
                for (u64 p = k; p < raw_e; p++) {
                    u8 ch = g_mask[p];
                    if (ch == '(' || ch == '[' || ch == '{') depth++;
                    else if ((ch == ')' || ch == ']' || ch == '}') && depth > 0) depth--;
                    else if (ch == ';' && depth == 0) { semi = (i64)p; break; }
                }
                if (semi < 0) return 0;
                u64 is = k, ie = (u64)semi;
                trim_span(g_cur, &is, &ie);
                if (!starts_with_cstr(g_cur + is, ie - is, "return") || !is_ws(g_cur[is + 6])) return 0;
                ts = is + 6; te = ie; trim_span(g_cur, &ts, &te);
                next_i = (u64)semi + 1;
            }
            /* Reject else here */
            u64 peek = next_i;
            while (peek < raw_e && is_ws(g_mask[peek])) peek++;
            if (starts_with_cstr(g_mask + peek, raw_e - peek, "else") &&
                (peek + 4 >= raw_e || !is_alnum(g_mask[peek + 4]))) return 0;
            if (nsteps >= 16) return 0;
            steps[nsteps].kind = 1;
            steps[nsteps].a_s = cs; steps[nsteps].a_e = ce;
            steps[nsteps].b_s = ts; steps[nsteps].b_e = te;
            nsteps++;
            i = next_i;
            continue;
        }
        /* Regular statement up to ';' at depth 0 */
        i64 depth = 0, semi = -1;
        for (u64 p = i; p < raw_e; p++) {
            u8 ch = g_mask[p];
            if (ch == '(' || ch == '[' || ch == '{') depth++;
            else if ((ch == ')' || ch == ']' || ch == '}') && depth > 0) depth--;
            else if (ch == ';' && depth == 0) { semi = (i64)p; break; }
        }
        u64 end_s = (semi < 0) ? raw_e : (u64)semi;
        u64 ps = i, pe = end_s;
        trim_span(g_cur, &ps, &pe);
        i = (semi < 0) ? raw_e : (u64)semi + 1;
        if (ps >= pe) continue;

        /* Check if final return */
        if (starts_with_cstr(g_cur + ps, pe - ps, "return") && is_ws(g_cur[ps + 6])) {
            final_s = ps + 6; final_e = pe; trim_span(g_cur, &final_s, &final_e);
            got_final = 1;
            /* Must be last non-empty statement */
            while (i < raw_e && is_ws(g_mask[i])) i++;
            if (i < raw_e) return 0;
            break;
        }
        /* Must be const/let binding */
        u64 bl = 0;
        if (starts_with_cstr(g_cur + ps, pe - ps, "const") && is_ws(g_cur[ps + 5])) bl = 5;
        else if (starts_with_cstr(g_cur + ps, pe - ps, "let") && is_ws(g_cur[ps + 3])) bl = 3;
        if (!bl) return 0;
        u64 p = ps + bl;
        while (p < pe && is_ws(g_cur[p])) p++;
        u64 ns = p;
        if (!is_alpha(g_cur[p])) return 0;
        while (p < pe && is_alnum(g_cur[p])) p++;
        u64 ne = p;
        while (p < pe && is_ws(g_cur[p])) p++;
        if (p < pe && g_cur[p] == ':') {
            p++;
            while (p < pe && g_cur[p] != '=') p++;
        }
        if (p >= pe || g_cur[p] != '=' || (p + 1 < pe && g_cur[p + 1] == '=')) return 0;
        u64 vs = p + 1, ve = pe;
        trim_span(g_cur, &vs, &ve);
        if (vs >= ve) return 0;
        for (u32 s = 0; s < nseen; s++) {
            if (seen_e[s] - seen_s[s] == ne - ns && gs_mem_eq(g_cur + seen_s[s], g_cur + ns, ne - ns))
                return 0; /* duplicate binding / reassignment */
        }
        if (nsteps >= 16 || nseen >= 16) return 0;
        seen_s[nseen] = ns; seen_e[nseen] = ne; nseen++;
        steps[nsteps].kind = 0;
        steps[nsteps].a_s = ns; steps[nsteps].a_e = ne;
        steps[nsteps].b_s = vs; steps[nsteps].b_e = ve;
        nsteps++;
    }
    if (!got_final || final_s >= final_e) return 0;

    /* Build nested expression in g_tmp (inside-out via stack of slices) */
    Arena ta;
    gs_arena_init(&ta, g_tmp, MAX_SRC_BYTES);
    if (!has_eq) buf_puts(&ta, "= ");
    for (u32 k = 0; k < nsteps; k++) {
        if (steps[k].kind == 0) {
            buf_puts(&ta, "let ");
            buf_put(&ta, g_cur + steps[k].a_s, steps[k].a_e - steps[k].a_s);
            buf_puts(&ta, " = ");
            buf_put(&ta, g_cur + steps[k].b_s, steps[k].b_e - steps[k].b_s);
            buf_puts(&ta, " in ");
        } else {
            buf_puts(&ta, "((");
            buf_put(&ta, g_cur + steps[k].a_s, steps[k].a_e - steps[k].a_s);
            buf_puts(&ta, ") ? (");
            buf_put(&ta, g_cur + steps[k].b_s, steps[k].b_e - steps[k].b_s);
            buf_puts(&ta, ") : (");
        }
    }
    buf_put(&ta, g_cur + final_s, final_e - final_s);
    for (u32 k = 0; k < nsteps; k++) {
        if (steps[k].kind == 1) buf_puts(&ta, "))");
    }
    u64 after = close_brace + 1;
    while (after < g_cur_len && is_ws(g_mask[after])) after++;
    if (after >= g_cur_len || g_mask[after] != ';') buf_putc(&ta, ';');

    return apply_edit("pure-block-to-let", open_brace, close_brace + 1, ta.base, ta.pos,
        "Converted pure single-assignment/guard `{ ... }` block into GS expression");
}

/* ---------- Rewrite rule: brace-if-to-ternary ---------- */
static int try_rewrite_brace_if_chain(void) {
    for (u64 i = 0; i + 4 < g_cur_len; i++) {
        if (i > 0 && is_alnum(g_mask[i - 1])) continue;
        if (!starts_with_cstr(g_mask + i, g_cur_len - i, "if") || is_alnum(g_mask[i + 2])) continue;
        u64 cursor = i;
        u64 cs[12], ce[12], ts[12], te[12];
        u32 nb = 0;
        u64 es = 0, ee = 0, end_idx = 0;
        int ok = 1;
        while (ok) {
            if (nb >= 12) { ok = 0; break; }
            if (!starts_with_cstr(g_mask + cursor, g_cur_len - cursor, "if") ||
                (cursor + 2 < g_cur_len && is_alnum(g_mask[cursor + 2]))) { ok = 0; break; }
            u64 j = cursor + 2;
            while (j < g_cur_len && is_ws(g_mask[j])) j++;
            u64 c_s = 0, c_e = 0, ac = 0;
            if (j < g_cur_len && g_mask[j] == '(') {
                i64 cp = find_matching(g_mask, g_cur_len, j, '(', ')');
                if (cp < 0) { ok = 0; break; }
                c_s = j + 1; c_e = (u64)cp; ac = (u64)cp + 1;
            } else {
                u64 bi = j;
                while (bi < g_cur_len && g_mask[bi] != '{' && g_mask[bi] != ';') bi++;
                if (bi >= g_cur_len || g_mask[bi] != '{') { ok = 0; break; }
                c_s = j; c_e = bi; ac = bi;
            }
            trim_span(g_cur, &c_s, &c_e);
            if (c_s >= c_e) { ok = 0; break; }
            u64 k = ac;
            while (k < g_cur_len && is_ws(g_mask[k])) k++;
            if (k >= g_cur_len || g_mask[k] != '{') { ok = 0; break; }
            i64 cb = find_matching(g_mask, g_cur_len, k, '{', '}');
            if (cb < 0) { ok = 0; break; }
            u64 is = k + 1, ie = (u64)cb;
            if (contains_bad_stmt_kw(g_mask + is, ie - is)) { ok = 0; break; }
            for (u64 q = is; q < ie; q++) if (g_mask[q] == '{') { ok = 0; break; }
            if (!ok) break;
            trim_span(g_cur, &is, &ie);
            while (ie > is && g_cur[ie - 1] == ';') ie--;
            trim_span(g_cur, &is, &ie);
            if (starts_with_cstr(g_cur + is, ie - is, "return") && is_ws(g_cur[is + 6])) {
                is += 6; trim_span(g_cur, &is, &ie);
            }
            if (is >= ie) { ok = 0; break; }
            cs[nb] = c_s; ce[nb] = c_e; ts[nb] = is; te[nb] = ie; nb++;

            u64 p = (u64)cb + 1;
            while (p < g_cur_len && is_ws(g_mask[p])) p++;
            if (!starts_with_cstr(g_mask + p, g_cur_len - p, "else") ||
                (p + 4 < g_cur_len && is_alnum(g_mask[p + 4]))) { ok = 0; break; }
            p += 4;
            while (p < g_cur_len && is_ws(g_mask[p])) p++;
            if (starts_with_cstr(g_mask + p, g_cur_len - p, "if") &&
                (p + 2 >= g_cur_len || !is_alnum(g_mask[p + 2]))) {
                cursor = p;
                continue;
            }
            if (p >= g_cur_len || g_mask[p] != '{') { ok = 0; break; }
            i64 ce_b = find_matching(g_mask, g_cur_len, p, '{', '}');
            if (ce_b < 0) { ok = 0; break; }
            u64 eis = p + 1, eie = (u64)ce_b;
            if (contains_bad_stmt_kw(g_mask + eis, eie - eis)) { ok = 0; break; }
            for (u64 q = eis; q < eie; q++) if (g_mask[q] == '{') { ok = 0; break; }
            if (!ok) break;
            trim_span(g_cur, &eis, &eie);
            while (eie > eis && g_cur[eie - 1] == ';') eie--;
            trim_span(g_cur, &eis, &eie);
            if (starts_with_cstr(g_cur + eis, eie - eis, "return") && is_ws(g_cur[eis + 6])) {
                eis += 6; trim_span(g_cur, &eis, &eie);
            }
            if (eis >= eie) { ok = 0; break; }
            es = eis; ee = eie; end_idx = (u64)ce_b + 1;
            break;
        }
        if (ok && nb > 0) {
            Arena ta;
            gs_arena_init(&ta, g_tmp, MAX_SRC_BYTES);
            for (u32 b = 0; b < nb; b++) {
                buf_puts(&ta, "((");
                buf_put(&ta, g_cur + cs[b], ce[b] - cs[b]);
                buf_puts(&ta, ") ? (");
                buf_put(&ta, g_cur + ts[b], te[b] - ts[b]);
                buf_puts(&ta, ") : (");
            }
            buf_put(&ta, g_cur + es, ee - es);
            for (u32 b = 0; b < nb; b++) buf_puts(&ta, "))");
            return apply_edit("brace-if-to-ternary", i, end_idx, ta.base, ta.pos,
                "Converted brace-delimited `if/else` chain to GS ternary");
        }
    }
    return 0;
}

/* ---------- Single auto-fix pass (returns 1 changed, 0 done, -1 arena full) ---------- */
static int autofix_one_pass(void) {
    mask_strings_and_comments(g_cur, g_cur_len, g_mask);

    /* 0a. Strip </think> preamble / trailing commentary */
    i64 think_idx = -1;
    for (u64 i = 0; i + 8 <= g_cur_len; i++) {
        if (g_mask[i] == '<' && g_mask[i + 1] == '/' &&
            to_lower(g_mask[i + 2]) == 't' && to_lower(g_mask[i + 3]) == 'h' &&
            to_lower(g_mask[i + 4]) == 'i' && to_lower(g_mask[i + 5]) == 'n' &&
            to_lower(g_mask[i + 6]) == 'k' && g_mask[i + 7] == '>') {
            think_idx = (i64)i;
        }
    }
    if (think_idx >= 0) {
        u64 as = (u64)think_idx + 8, ae = g_cur_len;
        trim_span(g_cur, &as, &ae);
        u64 bs = 0, be = (u64)think_idx;
        trim_span(g_cur, &bs, &be);
        if (has_fn_decl(g_cur + as, ae - as)) {
            return apply_edit("strip-think-preamble", 0, g_cur_len, g_cur + as, ae - as,
                "Stripped `</think>` reasoning preamble before final function declaration");
        }
        if (has_fn_decl(g_cur + bs, be - bs)) {
            return apply_edit("strip-think-trailing", 0, g_cur_len, g_cur + bs, be - bs,
                "Stripped trailing commentary after `</think>` tag");
        }
    }

    /* 0b. Extract markdown code fence or strip stray triple backticks */
    for (u64 i = 0; i + 3 <= g_cur_len; i++) {
        if (g_mask[i] == '`' && g_mask[i + 1] == '`' && g_mask[i + 2] == '`') {
            u64 nl = i + 3;
            while (nl < g_cur_len && g_mask[nl] != '\n') nl++;
            if (nl < g_cur_len) {
                for (u64 j = nl + 1; j + 3 <= g_cur_len; j++) {
                    if (g_mask[j] == '`' && g_mask[j + 1] == '`' && g_mask[j + 2] == '`') {
                        u64 is = nl + 1, ie = j;
                        trim_span(g_cur, &is, &ie);
                        return apply_edit("strip-markdown-fence", 0, g_cur_len, g_cur + is, ie - is,
                            "Extracted GS source from markdown code fence");
                    }
                }
            }
            Arena ta;
            gs_arena_init(&ta, g_tmp, MAX_SRC_BYTES);
            for (u64 k = 0; k < g_cur_len; ) {
                if (k + 3 <= g_cur_len && g_mask[k] == '`' && g_mask[k + 1] == '`' && g_mask[k + 2] == '`') {
                    k += 3;
                    while (k < g_cur_len && (is_alnum(g_mask[k]) || g_mask[k] == '-')) k++;
                } else {
                    buf_putc(&ta, g_cur[k++]);
                }
            }
            u64 is = 0, ie = ta.pos;
            trim_span(ta.base, &is, &ie);
            return apply_edit("strip-markdown-fence", 0, g_cur_len, ta.base + is, ie - is,
                "Stripped stray markdown code fence marker");
        }
    }

    /* 0c. Strip trailing junk after final ';' (preserve '}' and '//') */
    i64 last_semi = -1;
    for (u64 i = 0; i < g_cur_len; i++) if (g_mask[i] == ';') last_semi = (i64)i;
    if (last_semi >= 0 && (u64)last_semi + 1 < g_cur_len) {
        u64 ts = (u64)last_semi + 1, te = g_cur_len;
        trim_span(g_cur, &ts, &te);
        if (ts < te && g_cur[ts] != '}' && !(ts + 1 < te && g_cur[ts] == '/' && g_cur[ts + 1] == '/')) {
            return apply_edit("strip-trailing-junk", (u64)last_semi + 1, g_cur_len, (const u8 *)"", 0,
                "Stripped trailing non-code text after final semicolon");
        }
    }

    /* 0d. Collapse duplicate empty semicolons */
    for (u64 i = 0; i < g_cur_len; i++) {
        if (g_mask[i] == ';') {
            u64 j = i + 1;
            while (j < g_cur_len && is_ws(g_mask[j])) j++;
            if (j < g_cur_len && g_mask[j] == ';') {
                return apply_edit("collapse-empty-semicolons", i, j + 1, (const u8 *)";", 1,
                    "Collapsed duplicate empty semicolon");
            }
        }
    }

    /* 0e. Slice lowering: ident[a..b] -> text_slice(ident, a, b) */
    for (u64 i = 0; i < g_cur_len; i++) {
        if (!is_alpha(g_mask[i]) || (i > 0 && is_alnum(g_mask[i - 1]))) continue;
        u64 j = i;
        while (j < g_cur_len && is_alnum(g_mask[j])) j++;
        u64 id_e = j;
        while (j < g_cur_len && is_ws(g_mask[j])) j++;
        if (j < g_cur_len && g_mask[j] == '[') {
            i64 cb = find_matching(g_mask, g_cur_len, j, '[', ']');
            if (cb > 0) {
                for (u64 p = j + 1; p + 1 < (u64)cb; p++) {
                    if (g_mask[p] == '.' && g_mask[p + 1] == '.') {
                        u64 as = j + 1, ae = p, bs = p + 2, be = (u64)cb;
                        trim_span(g_cur, &as, &ae);
                        trim_span(g_cur, &bs, &be);
                        if (as < ae && bs < be) {
                            Arena ta;
                            gs_arena_init(&ta, g_tmp, MAX_SRC_BYTES);
                            buf_puts(&ta, "text_slice(");
                            buf_put(&ta, g_cur + i, id_e - i);
                            buf_puts(&ta, ", ");
                            buf_put(&ta, g_cur + as, ae - as);
                            buf_puts(&ta, ", ");
                            buf_put(&ta, g_cur + bs, be - bs);
                            buf_putc(&ta, ')');
                            return apply_edit("text-slice-lowering", i, (u64)cb + 1, ta.base, ta.pos,
                                "Lowered slice syntax `ident[a..b]` to built-in `text_slice(ident, a, b)`");
                        }
                        break;
                    }
                }
            }
        }
        i = id_e;
    }

    /* 1a. Visibility prefix stripping: export|pub|public|private before fn|function|def */
    for (u64 i = 0; i < g_cur_len; i++) {
        if (i > 0 && !(g_mask[i - 1] == ';' || g_mask[i - 1] == '\n' || is_ws(g_mask[i - 1]))) continue;
        static const char *const vis[] = {"export", "public", "private", "pub"};
        for (u64 v = 0; v < 4; v++) {
            u64 vl = gs_cstr_len(vis[v]);
            if (starts_with_cstr(g_mask + i, g_cur_len - i, vis[v]) && i + vl < g_cur_len && is_ws(g_mask[i + vl])) {
                u64 j = i + vl;
                while (j < g_cur_len && is_ws(g_mask[j])) j++;
                if ((starts_with_cstr(g_mask + j, g_cur_len - j, "fn") && is_ws(g_mask[j + 2])) ||
                    (starts_with_cstr(g_mask + j, g_cur_len - j, "function") && is_ws(g_mask[j + 8])) ||
                    (starts_with_cstr(g_mask + j, g_cur_len - j, "def") && is_ws(g_mask[j + 3]))) {
                    return apply_edit("visibility-prefix", i, j, (const u8 *)"", 0,
                        "Removed visibility qualifier before function declaration");
                }
            }
        }
    }

    /* 1. Keyword alias: function|def -> fn */
    for (u64 i = 0; i < g_cur_len; i++) {
        if (i > 0 && is_alnum(g_mask[i - 1])) continue;
        u64 kl = 0;
        if (starts_with_cstr(g_mask + i, g_cur_len - i, "function") && is_ws(g_mask[i + 8])) kl = 8;
        else if (starts_with_cstr(g_mask + i, g_cur_len - i, "def") && is_ws(g_mask[i + 3])) kl = 3;
        if (kl) {
            u64 j = i + kl;
            while (j < g_cur_len && is_ws(g_mask[j])) j++;
            if (j < g_cur_len && is_alpha(g_mask[j])) {
                while (j < g_cur_len && is_alnum(g_mask[j])) j++;
                while (j < g_cur_len && is_ws(g_mask[j])) j++;
                if (j < g_cur_len && g_mask[j] == '(') {
                    return apply_edit("keyword-alias", i, i + kl, (const u8 *)"fn", 2,
                        "Replaced `function`/`def` with `fn`");
                }
            }
        }
    }

    /* 2. Strict equality === / !== -> == / != */
    for (u64 i = 0; i + 3 <= g_cur_len; i++) {
        if (g_mask[i] == '=' && g_mask[i + 1] == '=' && g_mask[i + 2] == '=')
            return apply_edit("operator-alias", i, i + 3, (const u8 *)"==", 2, "Normalized `===` to `==`");
        if (g_mask[i] == '!' && g_mask[i + 1] == '=' && g_mask[i + 2] == '=')
            return apply_edit("operator-alias", i, i + 3, (const u8 *)"!=", 2, "Normalized `!==` to `!=`");
    }

    /* 2b. Python boolean keywords: and / or / not -> && / || / ! */
    for (u64 i = 1; i + 2 < g_cur_len; i++) {
        u8 prev = g_mask[i - 1];
        if (starts_with_cstr(g_mask + i, g_cur_len - i, "and") && (is_ws(prev) || prev == ')') &&
            i + 3 < g_cur_len && (is_ws(g_mask[i + 3]) || g_mask[i + 3] == '('))
            return apply_edit("boolean-keyword", i, i + 3, (const u8 *)"&&", 2, "Normalized Python `and` to `&&`");
        if (starts_with_cstr(g_mask + i, g_cur_len - i, "or") && (is_ws(prev) || prev == ')') &&
            i + 2 < g_cur_len && (is_ws(g_mask[i + 2]) || g_mask[i + 2] == '('))
            return apply_edit("boolean-keyword", i, i + 2, (const u8 *)"||", 2, "Normalized Python `or` to `||`");
        if (starts_with_cstr(g_mask + i, g_cur_len - i, "not") &&
            (is_ws(prev) || prev == '(' || prev == '=' || prev == ':' || prev == '?' || prev == '&' || prev == '|' || prev == ',') &&
            i + 3 < g_cur_len && is_ws(g_mask[i + 3]))
            return apply_edit("boolean-keyword", i, i + 3, (const u8 *)"!", 1, "Normalized Python `not` to `!`");
    }

    /* 3. TYPE_ALIASES normalization after ':' or '->' */
    for (u64 i = 0; i < g_cur_len; i++) {
        u64 j = 0;
        if (g_mask[i] == ':') j = i + 1;
        else if (g_mask[i] == '-' && i + 1 < g_cur_len && g_mask[i + 1] == '>') j = i + 2;
        else continue;
        while (j < g_cur_len && is_ws(g_mask[j])) j++;
        u64 ts = j;
        while (j < g_cur_len && is_alnum(g_mask[j])) j++;
        if (j > ts) {
            const char *canon = map_type_alias(g_mask + ts, j - ts);
            if (canon) {
                return apply_edit("type-alias", ts, j, (const u8 *)canon, gs_cstr_len(canon),
                    "Normalized type alias to canonical GS type");
            }
        }
    }

    /* 3b. Parameter type inference for unannotated `fn name(x, y)` */
    for (u64 i = 0; i + 3 < g_cur_len; i++) {
        if (i > 0 && is_alnum(g_mask[i - 1])) continue;
        if (!starts_with_cstr(g_mask + i, g_cur_len - i, "fn") || !is_ws(g_mask[i + 2])) continue;
        u64 j = i + 2;
        while (j < g_cur_len && is_ws(g_mask[j])) j++;
        if (!is_alpha(g_mask[j])) continue;
        while (j < g_cur_len && is_alnum(g_mask[j])) j++;
        while (j < g_cur_len && is_ws(g_mask[j])) j++;
        if (j >= g_cur_len || g_mask[j] != '(') continue;
        i64 cp = find_matching(g_mask, g_cur_len, j, '(', ')');
        if (cp < 0) continue;
        u64 ps = j + 1, pe = (u64)cp;
        trim_span(g_mask, &ps, &pe);
        if (ps == pe) continue;

        /* Slice body up to next top-level fn */
        u64 bs = (u64)cp + 1, be = g_cur_len;
        for (u64 q = bs; q + 3 < g_cur_len; q++) {
            if (q > bs && (g_mask[q - 1] == ';' || g_mask[q - 1] == '\n') &&
                starts_with_cstr(g_mask + q, g_cur_len - q, "fn") && is_ws(g_mask[q + 2])) {
                be = q; break;
            }
        }
        /* Check if any parameter is untyped */
        Arena ta;
        gs_arena_init(&ta, g_tmp, MAX_SRC_BYTES);
        int any_untyped = 0;
        u64 p = ps;
        int first = 1;
        while (p < pe) {
            u64 comma = p;
            i64 depth = 0;
            while (comma < pe) {
                if (g_mask[comma] == '(') depth++;
                else if (g_mask[comma] == ')' && depth > 0) depth--;
                else if (g_mask[comma] == ',' && depth == 0) break;
                comma++;
            }
            u64 as = p, ae = comma;
            trim_span(g_cur, &as, &ae);
            if (!first) buf_puts(&ta, ", ");
            first = 0;
            int is_bare_ident = (as < ae && is_alpha(g_cur[as]));
            if (is_bare_ident) {
                for (u64 q = as + 1; q < ae; q++) if (!is_alnum(g_cur[q])) { is_bare_ident = 0; break; }
            }
            if (is_bare_ident) {
                const char *inf = infer_param_type(g_cur + as, ae - as, g_mask + bs, be - bs);
                buf_put(&ta, g_cur + as, ae - as);
                buf_puts(&ta, ": ");
                buf_puts(&ta, inf);
                any_untyped = 1;
            } else {
                buf_put(&ta, g_cur + as, ae - as);
            }
            p = (comma < pe) ? comma + 1 : pe;
        }
        if (any_untyped) {
            return apply_edit("param-type-inference", j + 1, (u64)cp, ta.base, ta.pos,
                "Inferred missing parameter types from body usage cues");
        }
    }

    /* 4. Header arrow: fn name(...) ... => expr -> = expr */
    for (u64 i = 0; i + 3 < g_cur_len; i++) {
        if (i > 0 && is_alnum(g_mask[i - 1])) continue;
        if (!starts_with_cstr(g_mask + i, g_cur_len - i, "fn") || !is_ws(g_mask[i + 2])) continue;
        u64 j = i + 2;
        while (j < g_cur_len && g_mask[j] != '(' && g_mask[j] != ';') j++;
        if (j >= g_cur_len || g_mask[j] != '(') continue;
        i64 cp = find_matching(g_mask, g_cur_len, j, '(', ')');
        if (cp < 0) continue;
        for (u64 p = (u64)cp + 1; p + 1 < g_cur_len && g_mask[p] != ';' && g_mask[p] != '='; p++) {
            /* skip -> */
            if (g_mask[p] == '-' && g_mask[p + 1] == '>') { p++; continue; }
            if (g_mask[p] == '=' && g_mask[p + 1] == '>') break;
        }
        for (u64 p = (u64)cp + 1; p + 1 < g_cur_len && g_mask[p] != ';'; p++) {
            if (g_mask[p] == '=' && g_mask[p + 1] == '>') {
                return apply_edit("header-arrow", p, p + 2, (const u8 *)"=", 1,
                    "Replaced `=>` with `=` in `fn` header");
            }
            if (g_mask[p] == '=' && g_mask[p + 1] != '=' && g_mask[p - 1] != '!' &&
                g_mask[p - 1] != '<' && g_mask[p - 1] != '>' && g_mask[p - 1] != '=') break;
        }
    }

    /* 5. Remove `return` immediately after `=` */
    for (u64 i = 0; i + 8 < g_cur_len; i++) {
        if (g_mask[i] != '=') continue;
        if (i > 0 && (g_mask[i - 1] == '=' || g_mask[i - 1] == '!' || g_mask[i - 1] == '<' || g_mask[i - 1] == '>')) continue;
        if (i + 1 < g_cur_len && (g_mask[i + 1] == '=' || g_mask[i + 1] == '>')) continue;
        u64 j = i + 1;
        while (j < g_cur_len && is_ws(g_mask[j])) j++;
        if (starts_with_cstr(g_mask + j, g_cur_len - j, "return") && is_ws(g_mask[j + 6])) {
            u64 re = j + 6;
            while (re < g_cur_len && is_ws(g_mask[re])) re++;
            return apply_edit("remove-return", j, re, (const u8 *)"", 0,
                "Removed `return` from pure GS expression body");
        }
    }

    /* 6a. Brace-delimited if / else if / else (must run before 5b so `= if (c) { return a; } else { return b; }` is not sliced) */
    {
        int r = try_rewrite_brace_if_chain();
        if (r != 0) return r;
    }

    /* 5b. Pure single-assignment + early-return guard `{ ... }` block */
    for (u64 i = 0; i + 3 < g_cur_len; i++) {
        if (i > 0 && is_alnum(g_mask[i - 1])) continue;
        if (!starts_with_cstr(g_mask + i, g_cur_len - i, "fn") || !is_ws(g_mask[i + 2])) continue;
        u64 j = i + 2;
        while (j < g_cur_len && g_mask[j] != '(' && g_mask[j] != ';') j++;
        if (j >= g_cur_len || g_mask[j] != '(') continue;
        i64 cp = find_matching(g_mask, g_cur_len, j, '(', ')');
        if (cp < 0) continue;
        u64 p = (u64)cp + 1;
        int has_eq = 0;
        while (p < g_cur_len && g_mask[p] != ';' && g_mask[p] != '{') {
            if (g_mask[p] == '=' && (p == 0 || (g_mask[p - 1] != '!' && g_mask[p - 1] != '<' && g_mask[p - 1] != '>' && g_mask[p - 1] != '=')) &&
                (p + 1 >= g_cur_len || (g_mask[p + 1] != '=' && g_mask[p + 1] != '>'))) {
                has_eq = 1;
            }
            p++;
        }
        if (p < g_cur_len && g_mask[p] == '{') {
            i64 cb = find_matching(g_mask, g_cur_len, p, '{', '}');
            if (cb > 0) {
                int r = try_rewrite_pure_guard_block(p, (u64)cb, has_eq);
                if (r != 0) return r;
            }
        }
    }

    /* 6. Single-expression if (cond) thenExpr else elseExpr */
    for (u64 i = 0; i + 4 < g_cur_len; i++) {
        if (i > 0 && is_alnum(g_mask[i - 1])) continue;
        if (!starts_with_cstr(g_mask + i, g_cur_len - i, "if") || is_alnum(g_mask[i + 2])) continue;
        u64 j = i + 2;
        while (j < g_cur_len && is_ws(g_mask[j])) j++;
        if (j >= g_cur_len || g_mask[j] != '(') continue;
        i64 cp = find_matching(g_mask, g_cur_len, j, '(', ')');
        if (cp < 0) continue;
        u64 el = 0;
        int found_else = 0;
        for (u64 p = (u64)cp + 1; p + 4 <= g_cur_len && g_mask[p] != ';'; p++) {
            if (starts_with_cstr(g_mask + p, g_cur_len - p, "else") &&
                !is_alnum(g_mask[p - 1]) && (p + 4 >= g_cur_len || !is_alnum(g_mask[p + 4]))) {
                el = p; found_else = 1; break;
            }
        }
        if (!found_else) continue;
        u64 semi = el + 4;
        while (semi < g_cur_len && g_mask[semi] != ';') semi++;
        u64 ts = (u64)cp + 1, te = el, es = el + 4, ee = semi;
        trim_span(g_cur, &ts, &te);
        trim_span(g_cur, &es, &ee);
        int has_brace = 0;
        for (u64 p = ts; p < te; p++) if (g_mask[p] == '{') has_brace = 1;
        for (u64 p = es; p < ee; p++) if (g_mask[p] == '{') has_brace = 1;
        if (ts < te && es < ee && !has_brace) {
            Arena ta;
            gs_arena_init(&ta, g_tmp, MAX_SRC_BYTES);
            buf_put(&ta, g_cur + j, (u64)cp + 1 - j);
            buf_puts(&ta, " ? ");
            buf_put(&ta, g_cur + ts, te - ts);
            buf_puts(&ta, " : ");
            buf_put(&ta, g_cur + es, ee - es);
            return apply_edit("if-to-ternary", i, semi, ta.base, ta.pos,
                "Converted `if (...) ... else ...` to GS ternary `cond ? a : b`");
        }
    }

    /* 6b. Semicolon let/const -> let x = e1 in e2 (only outside `{ ... }` blocks) */
    {
        i64 brace_depth = 0;
        for (u64 i = 0; i + 5 < g_cur_len; i++) {
            if (g_mask[i] == '{') { brace_depth++; continue; }
            if (g_mask[i] == '}' && brace_depth > 0) { brace_depth--; continue; }
            if (brace_depth > 0) continue;
            if (i > 0 && is_alnum(g_mask[i - 1])) continue;
            u64 kl = 0;
            if (starts_with_cstr(g_mask + i, g_cur_len - i, "let") && is_ws(g_mask[i + 3])) kl = 3;
            else if (starts_with_cstr(g_mask + i, g_cur_len - i, "const") && is_ws(g_mask[i + 5])) kl = 5;
            if (!kl) continue;
            u64 p = i + kl;
            while (p < g_cur_len && is_ws(g_mask[p])) p++;
            u64 ns = p;
            if (!is_alpha(g_mask[p])) continue;
            while (p < g_cur_len && is_alnum(g_mask[p])) p++;
            u64 ne = p;
            while (p < g_cur_len && is_ws(g_mask[p])) p++;
            if (p >= g_cur_len || g_mask[p] != '=' || (p + 1 < g_cur_len && g_mask[p + 1] == '=')) continue;
            u64 vs = p + 1;
            u64 semi = vs;
            while (semi < g_cur_len && g_mask[semi] != ';') semi++;
            if (semi >= g_cur_len) continue;
            u64 after = semi + 1;
            while (after < g_cur_len && is_ws(g_mask[after])) after++;
            if (after >= g_cur_len) continue;
            u64 dummy = 0;
            if (is_decl_kw_at(g_mask, g_cur_len, after, &dummy)) continue;
            u64 ve = semi;
            trim_span(g_cur, &vs, &ve);
            if (vs < ve) {
                Arena ta;
                gs_arena_init(&ta, g_tmp, MAX_SRC_BYTES);
                buf_puts(&ta, "let ");
                buf_put(&ta, g_cur + ns, ne - ns);
                buf_puts(&ta, " = ");
                buf_put(&ta, g_cur + vs, ve - vs);
                buf_puts(&ta, " in ");
                return apply_edit("semicolon-let-to-in", i, after, ta.base, ta.pos,
                    "Converted `let`/`const x = ...;` to GS `let x = ... in`");
            }
        }
    }

    /* 6c. Python ternary: = a if cond else b -> = ((cond) ? (a) : (b)) */
    for (u64 i = 0; i < g_cur_len; i++) {
        if (g_mask[i] != '=') continue;
        if (i > 0 && (g_mask[i - 1] == '=' || g_mask[i - 1] == '!' || g_mask[i - 1] == '<' || g_mask[i - 1] == '>')) continue;
        if (i + 1 < g_cur_len && (g_mask[i + 1] == '=' || g_mask[i + 1] == '>')) continue;
        u64 s = i + 1;
        while (s < g_cur_len && is_ws(g_mask[s])) s++;
        u64 e = s;
        while (e < g_cur_len && g_mask[e] != ';' && g_mask[e] != '\n' && g_mask[e] != '{' && g_mask[e] != '}') e++;
        i64 if_p = -1, el_p = -1;
        for (u64 p = s; p + 3 <= e; p++) {
            if (starts_with_cstr(g_mask + p, e - p, "if") &&
                p > s && is_ws(g_mask[p - 1]) && p + 2 < e && is_ws(g_mask[p + 2])) {
                if_p = (i64)p; break;
            }
        }
        if (if_p < 0) continue;
        for (u64 p = (u64)if_p + 2; p + 5 <= e; p++) {
            if (starts_with_cstr(g_mask + p, e - p, "else") &&
                is_ws(g_mask[p - 1]) && p + 4 < e && is_ws(g_mask[p + 4])) {
                el_p = (i64)p; break;
            }
        }
        if (el_p < 0) continue;
        u64 ts = s, te = (u64)if_p, cs = (u64)if_p + 2, ce = (u64)el_p, es = (u64)el_p + 4, ee = e;
        trim_span(g_cur, &ts, &te);
        trim_span(g_cur, &cs, &ce);
        trim_span(g_cur, &es, &ee);
        if (ts < te && cs < ce && es < ee) {
            Arena ta;
            gs_arena_init(&ta, g_tmp, MAX_SRC_BYTES);
            buf_puts(&ta, "((");
            buf_put(&ta, g_cur + cs, ce - cs);
            buf_puts(&ta, ") ? (");
            buf_put(&ta, g_cur + ts, te - ts);
            buf_puts(&ta, ") : (");
            buf_put(&ta, g_cur + es, ee - es);
            buf_puts(&ta, "))");
            return apply_edit("python-ternary", s, e, ta.base, ta.pos,
                "Converted Python `a if cond else b` to GS ternary `(cond) ? (a) : (b)`");
        }
    }

    /* 7a. Type-directed method syntax: s.slice/substring/substr/charCodeAt/charAt/concat(...) */
    for (u64 i = 0; i < g_cur_len; i++) {
        if (!is_alpha(g_mask[i]) || (i > 0 && is_alnum(g_mask[i - 1]))) continue;
        u64 j = i;
        while (j < g_cur_len && is_alnum(g_mask[j])) j++;
        u64 re = j;
        while (j < g_cur_len && is_ws(g_mask[j])) j++;
        if (j >= g_cur_len || g_mask[j] != '.') { i = re; continue; }
        j++;
        while (j < g_cur_len && is_ws(g_mask[j])) j++;
        u64 ms = j;
        while (j < g_cur_len && is_alnum(g_mask[j])) j++;
        u64 me = j;
        while (j < g_cur_len && is_ws(g_mask[j])) j++;
        if (j >= g_cur_len || g_mask[j] != '(') { i = me; continue; }
        i64 cp = find_matching(g_mask, g_cur_len, j, '(', ')');
        if (cp < 0) continue;
        collect_enclosing_env(g_mask, g_cur_len, i);
        const char *rt = lookup_env_type(g_mask + i, re - i);
        if (!rt) continue;
        const char *prim = 0;
        if (slice_eq_cstr(rt ? (const u8 *)rt : (const u8 *)"", rt ? gs_cstr_len(rt) : 0, "text")) {
            if (slice_eq_cstr(g_mask + ms, me - ms, "slice") ||
                slice_eq_cstr(g_mask + ms, me - ms, "substring") ||
                slice_eq_cstr(g_mask + ms, me - ms, "substr")) prim = "text_slice";
            else if (slice_eq_cstr(g_mask + ms, me - ms, "charCodeAt") ||
                     slice_eq_cstr(g_mask + ms, me - ms, "charAt")) prim = "text_at";
            else if (slice_eq_cstr(g_mask + ms, me - ms, "concat")) prim = "text_concat";
        } else if (slice_eq_cstr((const u8 *)rt, gs_cstr_len(rt), "ints") &&
                   slice_eq_cstr(g_mask + ms, me - ms, "concat")) {
            prim = "ints_concat";
        }
        if (prim) {
            u64 as = j + 1, ae = (u64)cp;
            trim_span(g_cur, &as, &ae);
            Arena ta;
            gs_arena_init(&ta, g_tmp, MAX_SRC_BYTES);
            buf_puts(&ta, prim);
            buf_putc(&ta, '(');
            buf_put(&ta, g_cur + i, re - i);
            if (as < ae) { buf_puts(&ta, ", "); buf_put(&ta, g_cur + as, ae - as); }
            buf_putc(&ta, ')');
            return apply_edit("method-to-primitive", i, (u64)cp + 1, ta.base, ta.pos,
                "Lowered method call using parameter type to native GS primitive");
        }
    }

    /* 7b. Type-directed `.length` property on variable or primitive call */
    for (u64 i = 0; i + 7 < g_cur_len; i++) {
        if (!is_alpha(g_mask[i]) || (i > 0 && is_alnum(g_mask[i - 1]))) continue;
        u64 j = i;
        while (j < g_cur_len && is_alnum(g_mask[j])) j++;
        u64 re = j;
        while (j < g_cur_len && is_ws(g_mask[j])) j++;
        if (j < g_cur_len && g_mask[j] == '(') {
            i64 cp = find_matching(g_mask, g_cur_len, j, '(', ')');
            if (cp > 0) { re = (u64)cp + 1; j = re; while (j < g_cur_len && is_ws(g_mask[j])) j++; }
        }
        if (j < g_cur_len && g_mask[j] == '.') {
            j++;
            while (j < g_cur_len && is_ws(g_mask[j])) j++;
            if (starts_with_cstr(g_mask + j, g_cur_len - j, "length") &&
                (j + 6 >= g_cur_len || !is_alnum(g_mask[j + 6]))) {
                collect_enclosing_env(g_mask, g_cur_len, i);
                const char *rt = infer_expr_type_hint(g_cur + i, re - i);
                const char *mapped = 0;
                if (rt && slice_eq_cstr((const u8 *)rt, gs_cstr_len(rt), "text")) mapped = "text_len";
                else if (rt && slice_eq_cstr((const u8 *)rt, gs_cstr_len(rt), "ints")) mapped = "ints_len";
                if (mapped) {
                    Arena ta;
                    gs_arena_init(&ta, g_tmp, MAX_SRC_BYTES);
                    buf_puts(&ta, mapped);
                    buf_putc(&ta, '(');
                    buf_put(&ta, g_cur + i, re - i);
                    buf_putc(&ta, ')');
                    return apply_edit("property-length-to-primitive", i, j + 6, ta.base, ta.pos,
                        "Lowered `.length` using inferred type to native GS primitive");
                }
            }
        }
    }

    /* 7c. Pure math idiom auto-lowering: Math.abs|abs, Math.min|min, Math.max|max, clamp */
    for (u64 i = 0; i + 4 < g_cur_len; i++) {
        if (!is_alpha(g_mask[i]) || (i > 0 && is_alnum(g_mask[i - 1]))) continue;
        int has_math = 0;
        u64 op_s = i;
        if (starts_with_cstr(g_mask + i, g_cur_len - i, "Math")) {
            u64 j = i + 4;
            while (j < g_cur_len && is_ws(g_mask[j])) j++;
            if (j < g_cur_len && g_mask[j] == '.') {
                j++;
                while (j < g_cur_len && is_ws(g_mask[j])) j++;
                has_math = 1;
                op_s = j;
            }
        }
        u64 op_e = op_s;
        while (op_e < g_cur_len && is_alnum(g_mask[op_e])) op_e++;
        u64 ol = op_e - op_s;
        int kind = 0; /* 1=abs, 2=min, 3=max, 4=clamp */
        if (slice_eq_cstr(g_mask + op_s, ol, "abs")) kind = 1;
        else if (slice_eq_cstr(g_mask + op_s, ol, "min")) kind = 2;
        else if (slice_eq_cstr(g_mask + op_s, ol, "max")) kind = 3;
        else if (slice_eq_cstr(g_mask + op_s, ol, "clamp")) kind = 4;
        if (!kind) { i = op_e > i ? op_e - 1 : i; continue; }
        if (!has_math && has_fn_named(g_mask, g_cur_len, g_mask + op_s, ol)) continue;
        u64 j = op_e;
        while (j < g_cur_len && is_ws(g_mask[j])) j++;
        if (j >= g_cur_len || g_mask[j] != '(') continue;
        i64 cp = find_matching(g_mask, g_cur_len, j, '(', ')');
        if (cp < 0) continue;
        /* Prefer innermost call if nested math calls exist inside args */
        int nested = 0;
        for (u64 q = j + 1; q + 3 < (u64)cp; q++) {
            if (!is_alnum(g_mask[q - 1]) &&
                (starts_with_cstr(g_mask + q, (u64)cp - q, "abs(") ||
                 starts_with_cstr(g_mask + q, (u64)cp - q, "min(") ||
                 starts_with_cstr(g_mask + q, (u64)cp - q, "max(") ||
                 starts_with_cstr(g_mask + q, (u64)cp - q, "clamp("))) {
                nested = 1; break;
            }
        }
        if (nested) continue;
        /* Split top-level args */
        u64 as[4], ae[4];
        u32 na = 0;
        u64 p = j + 1;
        i64 depth = 0;
        u64 seg = p;
        while (p <= (u64)cp) {
            if (p == (u64)cp || (g_mask[p] == ',' && depth == 0)) {
                u64 s1 = seg, e1 = p;
                trim_span(g_cur, &s1, &e1);
                if (na < 4) { as[na] = s1; ae[na] = e1; na++; }
                seg = p + 1;
            } else if (g_mask[p] == '(' || g_mask[p] == '[') depth++;
            else if ((g_mask[p] == ')' || g_mask[p] == ']') && depth > 0) depth--;
            p++;
        }
        Arena ta;
        gs_arena_init(&ta, g_tmp, MAX_SRC_BYTES);
        u8 refs[3][32];
        u64 rlen[3];
        if ((kind == 1 && na == 1) || ((kind == 2 || kind == 3) && na == 2) || (kind == 4 && na == 3)) {
            buf_putc(&ta, '(');
            for (u32 a = 0; a < na; a++) {
                if (is_atomic_expr(g_cur + as[a], ae[a] - as[a])) {
                    u64 l = ae[a] - as[a];
                    if (l > 31) l = 31;
                    gs_mem_copy(refs[a], g_cur + as[a], l);
                    rlen[a] = l;
                } else {
                    Arena nm;
                    gs_arena_init(&nm, refs[a], 32);
                    buf_puts(&nm, "__gs_");
                    (void)gs_arena_append_i64_dec(&nm, (i64)(g_temp_counter++));
                    rlen[a] = nm.pos;
                    buf_puts(&ta, "let ");
                    buf_put(&ta, refs[a], rlen[a]);
                    buf_puts(&ta, " = (");
                    buf_put(&ta, g_cur + as[a], ae[a] - as[a]);
                    buf_puts(&ta, ") in ");
                }
            }
            if (kind == 1) {
                buf_put(&ta, refs[0], rlen[0]);
                buf_puts(&ta, " < 0 ? -");
                buf_put(&ta, refs[0], rlen[0]);
                buf_puts(&ta, " : ");
                buf_put(&ta, refs[0], rlen[0]);
            } else if (kind == 2 || kind == 3) {
                buf_put(&ta, refs[0], rlen[0]);
                buf_puts(&ta, kind == 2 ? " < " : " > ");
                buf_put(&ta, refs[1], rlen[1]);
                buf_puts(&ta, " ? ");
                buf_put(&ta, refs[0], rlen[0]);
                buf_puts(&ta, " : ");
                buf_put(&ta, refs[1], rlen[1]);
            } else {
                buf_put(&ta, refs[0], rlen[0]);
                buf_puts(&ta, " < ");
                buf_put(&ta, refs[1], rlen[1]);
                buf_puts(&ta, " ? ");
                buf_put(&ta, refs[1], rlen[1]);
                buf_puts(&ta, " : (");
                buf_put(&ta, refs[0], rlen[0]);
                buf_puts(&ta, " > ");
                buf_put(&ta, refs[2], rlen[2]);
                buf_puts(&ta, " ? ");
                buf_put(&ta, refs[2], rlen[2]);
                buf_puts(&ta, " : ");
                buf_put(&ta, refs[0], rlen[0]);
                buf_putc(&ta, ')');
            }
            buf_putc(&ta, ')');
            return apply_edit("math-idiom-lowering", i, (u64)cp + 1, ta.base, ta.pos,
                "Lowered pure math idiom to canonical GS conditional expression");
        }
    }

    /* 7. Type-directed len(x) / length(x) */
    for (u64 i = 0; i + 4 < g_cur_len; i++) {
        if (!is_alpha(g_mask[i]) || (i > 0 && is_alnum(g_mask[i - 1]))) continue;
        u64 kl = 0;
        if (starts_with_cstr(g_mask + i, g_cur_len - i, "len") && !is_alnum(g_mask[i + 3])) kl = 3;
        else if (starts_with_cstr(g_mask + i, g_cur_len - i, "length") && !is_alnum(g_mask[i + 6])) kl = 6;
        if (!kl) continue;
        u64 j = i + kl;
        while (j < g_cur_len && is_ws(g_mask[j])) j++;
        if (j >= g_cur_len || g_mask[j] != '(') continue;
        i64 cp = find_matching(g_mask, g_cur_len, j, '(', ')');
        if (cp < 0) continue;
        u64 as = j + 1, ae = (u64)cp;
        trim_span(g_mask, &as, &ae);
        int bare = (as < ae && is_alpha(g_mask[as]));
        for (u64 q = as + 1; bare && q < ae; q++) if (!is_alnum(g_mask[q])) bare = 0;
        if (!bare) continue;
        collect_enclosing_env(g_mask, g_cur_len, i);
        const char *rt = lookup_env_type(g_mask + as, ae - as);
        const char *mapped = 0;
        if (rt && slice_eq_cstr((const u8 *)rt, gs_cstr_len(rt), "text")) mapped = "text_len";
        else if (rt && slice_eq_cstr((const u8 *)rt, gs_cstr_len(rt), "ints")) mapped = "ints_len";
        if (mapped) {
            return apply_edit("type-directed-primitive", i, i + kl, (const u8 *)mapped, gs_cstr_len(mapped),
                "Resolved `len`/`length` using parameter type to native GS primitive");
        }
    }

    /* 8. Missing trailing semicolon at EOF (only if valid fn decl and no unclosed brace) */
    {
        u64 te = g_cur_len;
        while (te > 0 && is_ws(g_cur[te - 1])) te--;
        if (te > 0 && g_cur[te - 1] != ';' && g_cur[te - 1] != '}' && has_fn_decl(g_mask, te) && !contains_bad_stmt_kw(g_mask, te)) {
            return apply_edit("missing-semicolon", te, te, (const u8 *)";", 1,
                "Appended missing trailing `;`");
        }
    }

    return 0;
}

/* ---------- Post-autofix structural safety check ---------- */
static const char *check_residual_error(const u8 *src, u64 len) {
    mask_strings_and_comments(src, len, g_mask);
    if (contains_bad_stmt_kw(g_mask, len)) return "dialect_syntax";
    /* Reject remaining mutable reassignment inside `{ ... }` or body */
    for (u64 i = 0; i < len; i++) {
        if (g_mask[i] == '{') return "dialect_syntax";
    }
    if (!has_fn_decl(g_mask, len)) return "syntax_error";
    return 0;
}

/* ---------- counterexample_1line formatter (<= 160 B hard cap) ---------- */
static u64 format_ce1line(u8 *dst, const char *fn, const char *args, const char *actual, const char *clause) {
    u8 raw[512];
    Arena ra;
    gs_arena_init(&ra, raw, sizeof(raw));
    buf_puts(&ra, fn);
    buf_putc(&ra, '(');
    buf_puts(&ra, args);
    buf_puts(&ra, ") => ");
    buf_puts(&ra, actual);
    buf_puts(&ra, " violates ");
    buf_puts(&ra, clause);
    /* Strip newlines */
    for (u64 i = 0; i < ra.pos; i++) {
        if (raw[i] == '\n' || raw[i] == '\r') raw[i] = ' ';
    }
    if (ra.pos <= CE1_MAX_BYTES) {
        gs_mem_copy(dst, raw, ra.pos);
        return ra.pos;
    }
    /* Truncate middle with '...' to strictly <= 160 bytes */
    u64 keep_head = 96;
    u64 keep_tail = CE1_MAX_BYTES - keep_head - 3;
    gs_mem_copy(dst, raw, keep_head);
    dst[keep_head] = '.';
    dst[keep_head + 1] = '.';
    dst[keep_head + 2] = '.';
    gs_mem_copy(dst + keep_head + 3, raw + (ra.pos - keep_tail), keep_tail);
    return CE1_MAX_BYTES;
}

/* ---------- Read file safely with O_RDONLY | O_NOFOLLOW ---------- */
static int read_input_file(const char *path, u8 *buf, u64 *out_len) {
    i64 fd = -1;
    if (path[0] == '-' && path[1] == 0) {
        fd = 0;
    } else {
        fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
        if (fd < 0) return 4;
        if (gs_sys_fstat(fd, g_stat) != 0) { (void)gs_sys_close(fd); return 4; }
        u32 mode = *(const u32 *)(g_stat + STAT_MODE_OFF);
        i64 sz = *(const i64 *)(g_stat + STAT_SIZE_OFF);
        if ((mode & S_IFMT) != S_IFREG || sz < 0 || (u64)sz > MAX_SRC_BYTES) {
            (void)gs_sys_close(fd);
            return (sz > (i64)MAX_SRC_BYTES) ? 5 : 4;
        }
    }
    u64 total = 0;
    while (1) {
        if (total >= MAX_SRC_BYTES) {
            u8 probe;
            i64 r = gs_sys_read(fd, &probe, 1);
            if (fd != 0) (void)gs_sys_close(fd);
            if (r > 0) return 5;
            break;
        }
        i64 r = gs_sys_read(fd, buf + total, MAX_SRC_BYTES - total);
        if (r < 0) { if (fd != 0) (void)gs_sys_close(fd); return 4; }
        if (r == 0) break;
        total += (u64)r;
    }
    if (fd != 0) (void)gs_sys_close(fd);
    buf[total] = 0;
    *out_len = total;
    return 0;
}

/* ---------- Emit gs-code/native-diagnostics-v2 JSON ---------- */
static void emit_sha256_hex(const u8 *src, u64 len, u8 hex64[64]) {
    u8 digest[32];
    gs_sha256(src, len, digest);
    gs_hex_encode(digest, 32, hex64);
}

static int run_json_output(const char *err_code, int autofix_used, i64 elapsed_us, int deterministic) {
    u8 hex[64];
    emit_sha256_hex(g_cur, g_cur_len, hex);
    gs_arena_init(&g_out, g_out_buf, MAX_OUT_BYTES);
    buf_putc(&g_out, '{');
    (void)gs_json_emit_kv_str(&g_out, (const u8 *)"schema", 6, (const u8 *)"gs-code/native-diagnostics-v2", 29);
    buf_puts(&g_out, ",\"ok\":");
    buf_puts(&g_out, err_code ? "false" : "true");
    buf_puts(&g_out, ",");
    (void)gs_json_emit_kv_str(&g_out, (const u8 *)"stage", 5, (const u8 *)"compile", 7);
    buf_puts(&g_out, ",");
    (void)gs_json_emit_kv_str(&g_out, (const u8 *)"semanticHash", 12, hex, 64);
    if (autofix_used) {
        buf_puts(&g_out, ",\"autoFix\":{\"applied\":[");
        for (u32 i = 0; i < g_fix_count; i++) {
            if (i > 0) buf_putc(&g_out, ',');
            FixEntry *f = &g_fixes[i];
            buf_putc(&g_out, '{');
            (void)gs_json_emit_kv_str(&g_out, (const u8 *)"kind", 4, (const u8 *)f->kind, gs_cstr_len(f->kind));
            buf_putc(&g_out, ',');
            (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"offset", 6, (i64)f->offset);
            buf_putc(&g_out, ',');
            (void)gs_json_emit_kv_str(&g_out, (const u8 *)"before", 6, (const u8 *)f->before, f->before_len);
            buf_putc(&g_out, ',');
            (void)gs_json_emit_kv_str(&g_out, (const u8 *)"after", 5, (const u8 *)f->after, f->after_len);
            buf_putc(&g_out, ',');
            (void)gs_json_emit_kv_str(&g_out, (const u8 *)"description", 11, (const u8 *)f->desc, gs_cstr_len(f->desc));
            buf_putc(&g_out, '}');
        }
        buf_puts(&g_out, "],");
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"source", 6, g_cur, g_cur_len);
        buf_putc(&g_out, '}');
    }
    buf_puts(&g_out, ",\"diagnostics\":[");
    if (err_code) {
        buf_putc(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"severity", 8, (const u8 *)"error", 5);
        buf_putc(&g_out, ',');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"code", 4, (const u8 *)err_code, gs_cstr_len(err_code));
        buf_putc(&g_out, ',');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"message", 7, (const u8 *)"Unsupported or unsafe construct rejected by zero-libc kernel", 60);
        buf_putc(&g_out, '}');
    }
    buf_puts(&g_out, "],");
    (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"elapsedUs", 9, deterministic ? 0 : elapsed_us);
    buf_puts(&g_out, "}\n");

    gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
    if (gs_json_validate_strict(g_out.base, g_out.pos - 1, &g_jscratch) != 0) {
        return 5;
    }
    (void)gs_sys_write_all(1, g_out.base, g_out.pos);
    return err_code ? 1 : 0;
}

/* ---------- Built-in deterministic selftest ---------- */
static int run_selftest(void) {
    int passed = 0, total = 0;

    /* T1: maskStringsAndComments preserves length and masks strings + comments */
    total++;
    const char *m_in = "fn f(s: text) = \"export def //\"; // fn bad";
    u64 m_len = gs_cstr_len(m_in);
    mask_strings_and_comments((const u8 *)m_in, m_len, g_mask);
    int m_ok = 1;
    for (u64 i = 0; i < m_len; i++) {
        if (i >= 16 && i < 31 && g_mask[i] != ' ') m_ok = 0;
        if (i >= 33 && g_mask[i] != ' ') m_ok = 0;
    }
    if (m_ok) passed++;

    /* T2: autoFix A01 export fn + Math.abs */
    total++;
    const char *a01 = "export fn dist(a: int, b: int) -> int = Math.abs(a - b);";
    g_cur = g_src_a; g_nxt = g_src_b; g_cur_len = gs_cstr_len(a01);
    gs_mem_copy(g_cur, (const u8 *)a01, g_cur_len + 1);
    g_fix_count = 0; g_temp_counter = 0;
    for (int p = 0; p < 40; p++) { if (autofix_one_pass() <= 0) break; }
    if (check_residual_error(g_cur, g_cur_len) == 0 && g_fix_count >= 2) passed++;

    /* T3: autoFix A08 early return guard block */
    total++;
    const char *a08 = "function fee(amount: number) -> number { if (amount <= 0) return 0; const base = amount * 2; if (base > 100) { return 100; } return base; }";
    g_cur = g_src_a; g_nxt = g_src_b; g_cur_len = gs_cstr_len(a08);
    gs_mem_copy(g_cur, (const u8 *)a08, g_cur_len + 1);
    g_fix_count = 0; g_temp_counter = 0;
    for (int p = 0; p < 40; p++) { if (autofix_one_pass() <= 0) break; }
    if (check_residual_error(g_cur, g_cur_len) == 0) passed++;

    /* T4: negative safety E02 imperative for loop MUST fail */
    total++;
    const char *e02 = "function sum(n: number) -> number { let acc = 0; for (let i = 0; i < n; i++) { acc = acc + i; } return acc; }";
    g_cur = g_src_a; g_nxt = g_src_b; g_cur_len = gs_cstr_len(e02);
    gs_mem_copy(g_cur, (const u8 *)e02, g_cur_len + 1);
    g_fix_count = 0; g_temp_counter = 0;
    for (int p = 0; p < 40; p++) { if (autofix_one_pass() <= 0) break; }
    if (check_residual_error(g_cur, g_cur_len) != 0) passed++;

    /* T5: negative safety E03 reassignment block MUST fail */
    total++;
    const char *e03 = "function mut(x: number) -> number { let a = x; a = a + 1; return a; }";
    g_cur = g_src_a; g_nxt = g_src_b; g_cur_len = gs_cstr_len(e03);
    gs_mem_copy(g_cur, (const u8 *)e03, g_cur_len + 1);
    g_fix_count = 0; g_temp_counter = 0;
    for (int p = 0; p < 40; p++) { if (autofix_one_pass() <= 0) break; }
    if (check_residual_error(g_cur, g_cur_len) != 0) passed++;

    /* T6: counterexample_1line <= 160 B hard cap */
    total++;
    u8 ce[CE1_MAX_BYTES];
    u64 cel = format_ce1line(ce, "withdraw", "bal=5, amt=10", "-5",
        "result >= 0 && result <= 100000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000");
    if (cel == CE1_MAX_BYTES && ce[96] == '.' && ce[97] == '.' && ce[98] == '.') passed++;

    gs_arena_init(&g_out, g_out_buf, MAX_OUT_BYTES);
    buf_puts(&g_out, "KERNEL_V2_SELFTEST: ");
    (void)gs_arena_append_i64_dec(&g_out, passed);
    buf_putc(&g_out, '/');
    (void)gs_arena_append_i64_dec(&g_out, total);
    buf_puts(&g_out, passed == total ? " PASS\n" : " FAIL\n");
    (void)gs_sys_write_all(1, g_out.base, g_out.pos);
    return passed == total ? 0 : 1;
}

/* ---------- Entrypoint ---------- */
i64 gs_kernel_main(i32 argc, char **argv) {
    int autofix = 0, json_mode = 0, det_mode = 0, mask_only = 0;
    u32 max_passes = 40;
    const char *input_path = 0;

    for (i32 i = 1; i < argc; i++) {
        const char *a = argv[i];
        if (slice_eq_cstr((const u8 *)a, gs_cstr_len(a), "--selftest")) {
            return run_selftest();
        } else if (slice_eq_cstr((const u8 *)a, gs_cstr_len(a), "--autofix")) {
            autofix = 1;
        } else if (slice_eq_cstr((const u8 *)a, gs_cstr_len(a), "--json")) {
            json_mode = 1;
        } else if (slice_eq_cstr((const u8 *)a, gs_cstr_len(a), "--deterministic")) {
            det_mode = 1;
        } else if (slice_eq_cstr((const u8 *)a, gs_cstr_len(a), "--mask-only")) {
            mask_only = 1;
        } else if (slice_eq_cstr((const u8 *)a, gs_cstr_len(a), "--max-passes")) {
            if (i + 1 >= argc || !parse_u32_cstr(argv[++i], &max_passes)) return 3;
        } else if (slice_eq_cstr((const u8 *)a, gs_cstr_len(a), "--ce1line")) {
            if (i + 4 >= argc) return 3;
            u8 ce[CE1_MAX_BYTES];
            u64 cel = format_ce1line(ce, argv[i + 1], argv[i + 2], argv[i + 3], argv[i + 4]);
            if (json_mode) {
                gs_arena_init(&g_out, g_out_buf, MAX_OUT_BYTES);
                buf_puts(&g_out, "{\"schema\":\"gs-code/native-diagnostics-v2\",\"ok\":false,\"stage\":\"verify\",\"diagnostics\":[{\"severity\":\"error\",\"code\":\"contract_violation\",");
                (void)gs_json_emit_kv_str(&g_out, (const u8 *)"counterexample_1line", 20, ce, cel);
                buf_puts(&g_out, "}]}\n");
                gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
                if (gs_json_validate_strict(g_out.base, g_out.pos - 1, &g_jscratch) != 0) return 5;
                (void)gs_sys_write_all(1, g_out.base, g_out.pos);
            } else {
                (void)gs_sys_write_all(1, ce, cel);
                (void)gs_sys_write_all(1, "\n", 1);
            }
            return 2;
        } else if (a[0] == '-' && a[1] != 0) {
            return 3;
        } else {
            if (input_path) return 3;
            input_path = a;
        }
    }
    if (!input_path) return 3;

    TimeSpec t0 = {0, 0}, t1 = {0, 0};
    (void)gs_sys_clock_gettime(1 /* CLOCK_MONOTONIC */, &t0);

    g_cur = g_src_a;
    g_nxt = g_src_b;
    int rc = read_input_file(input_path, g_cur, &g_cur_len);
    if (rc != 0) return rc;

    if (mask_only) {
        mask_strings_and_comments(g_cur, g_cur_len, g_mask);
        (void)gs_sys_write_all(1, g_mask, g_cur_len);
        return 0;
    }

    g_fix_count = 0;
    g_temp_counter = 0;
    if (autofix) {
        for (u32 p = 0; p < max_passes; p++) {
            int r = autofix_one_pass();
            if (r < 0) return 5;
            if (r == 0) break;
        }
    }

    const char *err = check_residual_error(g_cur, g_cur_len);
    (void)gs_sys_clock_gettime(1 /* CLOCK_MONOTONIC */, &t1);
    i64 elapsed_us = (t1.tv_sec - t0.tv_sec) * 1000000L + (t1.tv_nsec - t0.tv_nsec) / 1000L;

    if (json_mode) {
        return run_json_output(err, autofix, elapsed_us, det_mode);
    }
    (void)gs_sys_write_all(1, g_cur, g_cur_len);
    return err ? 1 : 0;
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %edi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_kernel_main\n"
    "  mov %eax, %edi\n"
    "  mov $231, %eax\n"
    "  syscall\n"
);
