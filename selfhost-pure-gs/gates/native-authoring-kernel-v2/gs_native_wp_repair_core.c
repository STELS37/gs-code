/*
 * gs_native_wp_repair_core.c — Phase 3 Zero-Libc Pure WP Precondition Synthesis Engine
 *
 * Freestanding x86-64 Linux ELF64 linked directly with gs_rt_{fs,proc,arena,json,crypto}.o:
 *   gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror
 *   ld -static --no-dynamic-linker -s -nostdlib -e _start
 *
 * Zero libc, zero Python, zero Node, zero heap malloc, INTERP=0 DYN_SEC=0 NEEDED=0.
 * Implements Phase 3 of docs/NATIVE_AUTHORING_KERNEL_V2_SPEC.md (parity with src/native-pure-repair.mjs):
 *   Stage 1: Pure GS function/expression parser (supports optional `-> T`, multi-requires/ensures)
 *   Stage 2: Pure-helper inlining (`inlinePureCalls`) + algebraic/Boolean `simplifyPureExpr`
 *            (constant folding, linear shifts, De Morgan/flip, branch-discharge)
 *   Stage 3: Piecewise conditional `splitConditionalWP` + `collectCallSites` (pathConds)
 *            + bottom-up `topologicalSortTargets`
 *   Stage 4: Safe multi-`requires` source injection (`injectRequiresIntoFn`)
 *   Stage 5: Greedy backward minimal guard pruning (sound linear/interval/branch entailment)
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
#define MAX_OUT_BYTES     131072U
#define MAX_AST_NODES     4096U
#define MAX_AST_ARGS      16U
#define MAX_FNS           64U
#define MAX_PARAMS        16U
#define MAX_CLAUSES       32U
#define MAX_CALLSITES     64U
#define MAX_PATHCONDS     8U
#define MAX_GUARDS        64U
#define MAX_GUARD_STR     384U
#define MAX_NAME          64U
#define MAX_STR_POOL      32768U
#define MAX_ATOMS         64U
#define MAX_TARGETS       64U
#define MAX_ORIG_STR      96U

/* AST opcodes */
enum {
    OP_INT = 1,
    OP_BOOL,
    OP_STR,
    OP_VAR,
    OP_LET,
    OP_NEG,
    OP_NOT,
    OP_ADD,
    OP_SUB,
    OP_MUL,
    OP_EQ,
    OP_NE,
    OP_LT,
    OP_LE,
    OP_GT,
    OP_GE,
    OP_AND,
    OP_OR,
    OP_IF,
    OP_CALL
};

enum {
    MODE_AUTO = 0,
    MODE_CALLEE = 1,
    MODE_ENSURES = 2,
    MODE_BOTH = 3
};

typedef struct {
    u8 op;
    u8 nargs;
    u8 bool_val;
    u8 pad;
    i64 int_val;
    u32 str_off;
    u32 str_len;
    i32 args[MAX_AST_ARGS];
} AstNode;

typedef struct {
    char name[MAX_NAME];
    u32 name_len;
    u32 span_start;
    u32 span_end;
    char params[MAX_PARAMS][MAX_NAME];
    u32 param_lens[MAX_PARAMS];
    u32 param_count;
    i32 reqs[MAX_CLAUSES];
    u32 req_count;
    i32 ens[MAX_CLAUSES];
    u32 ens_count;
    i32 body;
} FnDef;

typedef struct {
    char name[MAX_NAME];
    u32 name_len;
    i32 args[MAX_AST_ARGS];
    u32 nargs;
    i32 path_conds[MAX_PATHCONDS];
    u32 path_count;
} CallSite;

typedef struct {
    i32 fn_idx;
    char fn_name[MAX_NAME];
    u32 fn_name_len;
    char guard[MAX_GUARD_STR];
    u32 guard_len;
    char origin[MAX_ORIG_STR];
    u32 origin_len;
    i32 ast;
    u8 active;
} GuardEntry;

typedef struct {
    u8 kind; /* 0 = var op int, 1 = var == bool */
    char var[MAX_NAME];
    u32 var_len;
    u8 op;   /* OP_EQ, OP_NE, OP_LT, OP_LE, OP_GT, OP_GE */
    i64 c;
} LinearAtom;

/* Static BSS pools — zero heap */
static u8 g_src_in[MAX_SRC_BYTES + 1];
static u8 g_src_work_a[MAX_SRC_BYTES + 1];
static u8 g_src_work_b[MAX_SRC_BYTES + 1];
static u8 g_out_buf[MAX_OUT_BYTES];
static u8 g_jscratch_buf[8192];
static u8 g_stat[144];
static char g_str_pool[MAX_STR_POOL];
static u32 g_str_pos;
static AstNode g_nodes[MAX_AST_NODES];
static u32 g_node_count;
static FnDef g_fns[MAX_FNS];
static u32 g_fn_count;
static CallSite g_calls[MAX_CALLSITES];
static u32 g_call_count;
static GuardEntry g_guards[MAX_GUARDS];
static u32 g_guard_count;
static GuardEntry g_pruned[MAX_GUARDS];
static u32 g_pruned_count;
static char g_filter_fns[MAX_TARGETS][MAX_NAME];
static u32 g_filter_count;
static i32 g_topo_order[MAX_FNS];
static u32 g_topo_count;
static u8 g_topo_vis[MAX_FNS];
static i32 g_eff_reqs[MAX_FNS][MAX_CLAUSES];
static u32 g_eff_req_cnt[MAX_FNS];
static char g_atoms[MAX_ATOMS][MAX_GUARD_STR];
static u32 g_atom_lens[MAX_ATOMS];
static u32 g_atom_cnt;
static i32 g_atom_asts[MAX_ATOMS];
static char g_render_tmp[MAX_GUARD_STR];
static Arena g_out;
static Arena g_jscratch;
static int g_parse_error;
static int g_mode_used;

/* ---------- Small freestanding helpers ---------- */
static int is_space(u8 c) {
    return c == ' ' || c == '\t' || c == '\r' || c == '\n';
}

static int is_digit(u8 c) {
    return c >= '0' && c <= '9';
}

static int is_alpha(u8 c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_';
}

static int is_alnum(u8 c) {
    return is_alpha(c) || is_digit(c);
}

static u64 cstr_len(const char *s) {
    return gs_cstr_len(s);
}

static int str_eq_lit(const char *s, u32 slen, const char *lit) {
    u64 llen = cstr_len(lit);
    if ((u64)slen != llen) return 0;
    return gs_mem_eq((const u8 *)s, (const u8 *)lit, llen) != 0;
}

static int str_eq(const char *a, u32 alen, const char *b, u32 blen) {
    if (alen != blen) return 0;
    if (alen == 0) return 1;
    return gs_mem_eq((const u8 *)a, (const u8 *)b, alen) != 0;
}

static void copy_str_clamp(char *dst, u32 cap, const char *src, u32 len, u32 *out_len) {
    u32 n = len < cap - 1 ? len : cap - 1;
    if (n > 0) gs_mem_copy((u8 *)dst, (const u8 *)src, n);
    dst[n] = '\0';
    if (out_len) *out_len = n;
}

static u32 pool_add(const char *s, u32 len) {
    if (g_str_pos + len + 1 > MAX_STR_POOL) {
        g_parse_error = 1;
        return 0;
    }
    u32 off = g_str_pos;
    if (len > 0) gs_mem_copy((u8 *)(g_str_pool + off), (const u8 *)s, len);
    g_str_pool[off + len] = '\0';
    g_str_pos += len + 1;
    return off;
}

static i32 node_alloc(u8 op) {
    if (g_node_count >= MAX_AST_NODES) {
        g_parse_error = 1;
        return -1;
    }
    i32 idx = (i32)g_node_count++;
    AstNode *n = &g_nodes[idx];
    n->op = op;
    n->nargs = 0;
    n->bool_val = 0;
    n->pad = 0;
    n->int_val = 0;
    n->str_off = 0;
    n->str_len = 0;
    for (u32 i = 0; i < MAX_AST_ARGS; i++) n->args[i] = -1;
    return idx;
}

static i32 make_int(i64 v) {
    i32 id = node_alloc(OP_INT);
    if (id >= 0) g_nodes[id].int_val = v;
    return id;
}

static i32 make_bool(u8 v) {
    i32 id = node_alloc(OP_BOOL);
    if (id >= 0) g_nodes[id].bool_val = v ? 1 : 0;
    return id;
}

static i32 make_unary(u8 op, i32 a) {
    i32 id = node_alloc(op);
    if (id >= 0) {
        g_nodes[id].nargs = 1;
        g_nodes[id].args[0] = a;
    }
    return id;
}

static i32 make_bin(u8 op, i32 a, i32 b) {
    i32 id = node_alloc(op);
    if (id >= 0) {
        g_nodes[id].nargs = 2;
        g_nodes[id].args[0] = a;
        g_nodes[id].args[1] = b;
    }
    return id;
}

static i32 make_if(i32 c, i32 t, i32 e) {
    i32 id = node_alloc(OP_IF);
    if (id >= 0) {
        g_nodes[id].nargs = 3;
        g_nodes[id].args[0] = c;
        g_nodes[id].args[1] = t;
        g_nodes[id].args[2] = e;
    }
    return id;
}

static int is_cmp_op(u8 op) {
    return op == OP_EQ || op == OP_NE || op == OP_LT || op == OP_LE || op == OP_GT || op == OP_GE;
}

static u8 flip_cmp_op(u8 op) {
    switch (op) {
        case OP_LT: return OP_GE;
        case OP_LE: return OP_GT;
        case OP_GT: return OP_LE;
        case OP_GE: return OP_LT;
        case OP_EQ: return OP_NE;
        case OP_NE: return OP_EQ;
        default: return 0;
    }
}

/* ---------- Expression Renderer ---------- */
static void buf_append_ch(char *buf, u32 cap, u32 *pos, char ch) {
    if (*pos + 1 < cap) {
        buf[(*pos)++] = ch;
        buf[*pos] = '\0';
    }
}

static void buf_append_bytes(char *buf, u32 cap, u32 *pos, const char *s, u32 len) {
    for (u32 i = 0; i < len; i++) buf_append_ch(buf, cap, pos, s[i]);
}

static void buf_append_cstr(char *buf, u32 cap, u32 *pos, const char *s) {
    buf_append_bytes(buf, cap, pos, s, (u32)cstr_len(s));
}

static void buf_append_i64(char *buf, u32 cap, u32 *pos, i64 v) {
    char tmp[32];
    u32 n = 0;
    u64 uv;
    if (v < 0) {
        buf_append_ch(buf, cap, pos, '-');
        uv = (u64)(-(v + 1)) + 1ULL;
    } else {
        uv = (u64)v;
    }
    if (uv == 0) {
        buf_append_ch(buf, cap, pos, '0');
        return;
    }
    while (uv > 0 && n < 30) {
        tmp[n++] = (char)('0' + (uv % 10));
        uv /= 10;
    }
    while (n > 0) buf_append_ch(buf, cap, pos, tmp[--n]);
}

static const char *bin_op_sym(u8 op) {
    switch (op) {
        case OP_ADD: return "+";
        case OP_SUB: return "-";
        case OP_MUL: return "*";
        case OP_EQ:  return "==";
        case OP_NE:  return "!=";
        case OP_LT:  return "<";
        case OP_LE:  return "<=";
        case OP_GT:  return ">";
        case OP_GE:  return ">=";
        case OP_AND: return "&&";
        case OP_OR:  return "||";
        default:     return "?";
    }
}

static int bin_op_prec(u8 op) {
    if (op == OP_OR) return 1;
    if (op == OP_AND) return 2;
    if (is_cmp_op(op)) return 3;
    if (op == OP_ADD || op == OP_SUB) return 4;
    if (op == OP_MUL) return 5;
    return 6;
}

static void render_expr_into(i32 id, int parent_prec, char *buf, u32 cap, u32 *pos, int depth) {
    if (id < 0 || depth > 48) {
        buf_append_cstr(buf, cap, pos, "true");
        return;
    }
    const AstNode *n = &g_nodes[id];
    switch (n->op) {
        case OP_INT:
            buf_append_i64(buf, cap, pos, n->int_val);
            return;
        case OP_BOOL:
            buf_append_cstr(buf, cap, pos, n->bool_val ? "true" : "false");
            return;
        case OP_STR:
            buf_append_bytes(buf, cap, pos, g_str_pool + n->str_off, n->str_len);
            return;
        case OP_VAR:
            buf_append_bytes(buf, cap, pos, g_str_pool + n->str_off, n->str_len);
            return;
        case OP_NOT: {
            i32 ch = n->args[0];
            if (ch >= 0 && is_cmp_op(g_nodes[ch].op) && g_nodes[ch].nargs == 2) {
                u8 flipped = flip_cmp_op(g_nodes[ch].op);
                if (parent_prec > 3) buf_append_ch(buf, cap, pos, '(');
                render_expr_into(g_nodes[ch].args[0], 4, buf, cap, pos, depth + 1);
                buf_append_ch(buf, cap, pos, ' ');
                buf_append_cstr(buf, cap, pos, bin_op_sym(flipped));
                buf_append_ch(buf, cap, pos, ' ');
                render_expr_into(g_nodes[ch].args[1], 4, buf, cap, pos, depth + 1);
                if (parent_prec > 3) buf_append_ch(buf, cap, pos, ')');
                return;
            }
            buf_append_ch(buf, cap, pos, '!');
            render_expr_into(ch, 7, buf, cap, pos, depth + 1);
            return;
        }
        case OP_NEG:
            buf_append_ch(buf, cap, pos, '-');
            render_expr_into(n->args[0], 7, buf, cap, pos, depth + 1);
            return;
        case OP_IF:
            if (parent_prec > 1) buf_append_ch(buf, cap, pos, '(');
            render_expr_into(n->args[0], 1, buf, cap, pos, depth + 1);
            buf_append_cstr(buf, cap, pos, " ? ");
            render_expr_into(n->args[1], 1, buf, cap, pos, depth + 1);
            buf_append_cstr(buf, cap, pos, " : ");
            render_expr_into(n->args[2], 1, buf, cap, pos, depth + 1);
            if (parent_prec > 1) buf_append_ch(buf, cap, pos, ')');
            return;
        case OP_CALL:
            buf_append_bytes(buf, cap, pos, g_str_pool + n->str_off, n->str_len);
            buf_append_ch(buf, cap, pos, '(');
            for (u8 i = 0; i < n->nargs; i++) {
                if (i > 0) buf_append_cstr(buf, cap, pos, ", ");
                render_expr_into(n->args[i], 0, buf, cap, pos, depth + 1);
            }
            buf_append_ch(buf, cap, pos, ')');
            return;
        case OP_LET:
            buf_append_cstr(buf, cap, pos, "let ");
            buf_append_bytes(buf, cap, pos, g_str_pool + n->str_off, n->str_len);
            buf_append_cstr(buf, cap, pos, " = ");
            render_expr_into(n->args[0], 0, buf, cap, pos, depth + 1);
            buf_append_cstr(buf, cap, pos, " in ");
            render_expr_into(n->args[1], 0, buf, cap, pos, depth + 1);
            return;
        default: {
            /* Idiomatic (A - B) >= 0 ==> A >= B, (A - B) > 0 ==> A > B */
            if ((n->op == OP_GE || n->op == OP_GT) && n->nargs == 2) {
                i32 lhs = n->args[0];
                i32 rhs = n->args[1];
                if (lhs >= 0 && g_nodes[lhs].op == OP_SUB && g_nodes[lhs].nargs == 2 &&
                    rhs >= 0 && g_nodes[rhs].op == OP_INT && g_nodes[rhs].int_val == 0) {
                    if (parent_prec > 3) buf_append_ch(buf, cap, pos, '(');
                    render_expr_into(g_nodes[lhs].args[0], 4, buf, cap, pos, depth + 1);
                    buf_append_cstr(buf, cap, pos, n->op == OP_GE ? " >= " : " > ");
                    render_expr_into(g_nodes[lhs].args[1], 4, buf, cap, pos, depth + 1);
                    if (parent_prec > 3) buf_append_ch(buf, cap, pos, ')');
                    return;
                }
            }
            int prec = bin_op_prec(n->op);
            if (parent_prec > prec) buf_append_ch(buf, cap, pos, '(');
            render_expr_into(n->args[0], prec, buf, cap, pos, depth + 1);
            buf_append_ch(buf, cap, pos, ' ');
            buf_append_cstr(buf, cap, pos, bin_op_sym(n->op));
            buf_append_ch(buf, cap, pos, ' ');
            render_expr_into(n->args[1], prec + 1, buf, cap, pos, depth + 1);
            if (parent_prec > prec) buf_append_ch(buf, cap, pos, ')');
            return;
        }
    }
}

static u32 render_expr_str(i32 id, char *out, u32 cap) {
    u32 pos = 0;
    out[0] = '\0';
    render_expr_into(id, 0, out, cap, &pos, 0);
    return pos;
}

static int expr_eq_rendered(i32 a, i32 b) {
    char ba[MAX_GUARD_STR], bb[MAX_GUARD_STR];
    u32 la = render_expr_str(a, ba, sizeof(ba));
    u32 lb = render_expr_str(b, bb, sizeof(bb));
    return str_eq(ba, la, bb, lb);
}

/* ---------- Stage 1: Pure GS Lexer & Recursive-Descent Parser ---------- */
typedef struct {
    const u8 *src;
    u32 len;
    u32 pos;
} Parser;

static void skip_ws_comments(Parser *p) {
    while (p->pos < p->len) {
        u8 c = p->src[p->pos];
        if (is_space(c)) {
            p->pos++;
            continue;
        }
        if (c == '/' && p->pos + 1 < p->len && p->src[p->pos + 1] == '/') {
            p->pos += 2;
            while (p->pos < p->len && p->src[p->pos] != '\n') p->pos++;
            continue;
        }
        if (c == '/' && p->pos + 1 < p->len && p->src[p->pos + 1] == '*') {
            p->pos += 2;
            while (p->pos + 1 < p->len && !(p->src[p->pos] == '*' && p->src[p->pos + 1] == '/')) p->pos++;
            if (p->pos + 1 < p->len) p->pos += 2;
            continue;
        }
        break;
    }
}

static int match_kw(Parser *p, const char *kw) {
    skip_ws_comments(p);
    u64 klen = cstr_len(kw);
    if (p->pos + klen > p->len) return 0;
    if (!gs_mem_eq(p->src + p->pos, (const u8 *)kw, klen)) return 0;
    if (p->pos + klen < p->len && is_alnum(p->src[p->pos + klen])) return 0;
    p->pos += (u32)klen;
    return 1;
}

static int peek_kw(Parser *p, const char *kw) {
    u32 saved = p->pos;
    int ok = match_kw(p, kw);
    p->pos = saved;
    return ok;
}

static int match_sym(Parser *p, const char *sym) {
    skip_ws_comments(p);
    u64 slen = cstr_len(sym);
    if (p->pos + slen > p->len) return 0;
    if (!gs_mem_eq(p->src + p->pos, (const u8 *)sym, slen)) return 0;
    p->pos += (u32)slen;
    return 1;
}

static int parse_ident(Parser *p, char *out, u32 cap, u32 *out_len) {
    skip_ws_comments(p);
    if (p->pos >= p->len || !is_alpha(p->src[p->pos])) return 0;
    u32 start = p->pos;
    while (p->pos < p->len && is_alnum(p->src[p->pos])) p->pos++;
    u32 len = p->pos - start;
    copy_str_clamp(out, cap, (const char *)(p->src + start), len, out_len);
    return 1;
}

static i32 parse_expr(Parser *p, int depth);

static i32 parse_primary(Parser *p, int depth) {
    if (depth > 40) {
        g_parse_error = 1;
        return -1;
    }
    skip_ws_comments(p);
    if (p->pos >= p->len) {
        g_parse_error = 1;
        return -1;
    }
    u8 c = p->src[p->pos];

    if (c == '(') {
        p->pos++;
        i32 inner = parse_expr(p, depth + 1);
        if (!match_sym(p, ")")) g_parse_error = 1;
        return inner;
    }

    if (c == '"') {
        u32 start = p->pos++;
        while (p->pos < p->len) {
            if (p->src[p->pos] == '\\' && p->pos + 1 < p->len) {
                p->pos += 2;
                continue;
            }
            if (p->src[p->pos] == '"') {
                p->pos++;
                break;
            }
            p->pos++;
        }
        i32 id = node_alloc(OP_STR);
        if (id >= 0) {
            g_nodes[id].str_off = pool_add((const char *)(p->src + start), p->pos - start);
            g_nodes[id].str_len = p->pos - start;
        }
        return id;
    }

    if (is_digit(c)) {
        i64 v = 0;
        while (p->pos < p->len && is_digit(p->src[p->pos])) {
            v = v * 10 + (i64)(p->src[p->pos] - '0');
            p->pos++;
        }
        return make_int(v);
    }

    if (match_kw(p, "true")) return make_bool(1);
    if (match_kw(p, "false")) return make_bool(0);

    if (match_kw(p, "if")) {
        i32 cond = parse_expr(p, depth + 1);
        if (!match_kw(p, "then")) {
            g_parse_error = 1;
            return -1;
        }
        i32 tbr = parse_expr(p, depth + 1);
        if (!match_kw(p, "else")) {
            g_parse_error = 1;
            return -1;
        }
        i32 ebr = parse_expr(p, depth + 1);
        return make_if(cond, tbr, ebr);
    }

    if (match_kw(p, "let")) {
        char name[MAX_NAME];
        u32 nlen = 0;
        if (!parse_ident(p, name, sizeof(name), &nlen)) {
            g_parse_error = 1;
            return -1;
        }
        if (!match_sym(p, "=")) {
            g_parse_error = 1;
            return -1;
        }
        i32 val = parse_expr(p, depth + 1);
        if (!match_kw(p, "in")) {
            g_parse_error = 1;
            return -1;
        }
        i32 body = parse_expr(p, depth + 1);
        i32 id = node_alloc(OP_LET);
        if (id >= 0) {
            g_nodes[id].str_off = pool_add(name, nlen);
            g_nodes[id].str_len = nlen;
            g_nodes[id].nargs = 2;
            g_nodes[id].args[0] = val;
            g_nodes[id].args[1] = body;
        }
        return id;
    }

    if (is_alpha(c)) {
        char name[MAX_NAME];
        u32 nlen = 0;
        parse_ident(p, name, sizeof(name), &nlen);
        skip_ws_comments(p);
        if (p->pos < p->len && p->src[p->pos] == '(') {
            p->pos++;
            i32 id = node_alloc(OP_CALL);
            if (id < 0) return -1;
            g_nodes[id].str_off = pool_add(name, nlen);
            g_nodes[id].str_len = nlen;
            skip_ws_comments(p);
            if (p->pos < p->len && p->src[p->pos] != ')') {
                while (1) {
                    i32 arg = parse_expr(p, depth + 1);
                    if (g_nodes[id].nargs < MAX_AST_ARGS) {
                        g_nodes[id].args[g_nodes[id].nargs++] = arg;
                    }
                    skip_ws_comments(p);
                    if (match_sym(p, ",")) continue;
                    break;
                }
            }
            if (!match_sym(p, ")")) g_parse_error = 1;
            return id;
        }
        i32 id = node_alloc(OP_VAR);
        if (id >= 0) {
            g_nodes[id].str_off = pool_add(name, nlen);
            g_nodes[id].str_len = nlen;
        }
        return id;
    }

    g_parse_error = 1;
    return -1;
}

static i32 parse_unary(Parser *p, int depth) {
    skip_ws_comments(p);
    if (p->pos < p->len && p->src[p->pos] == '!' && !(p->pos + 1 < p->len && p->src[p->pos + 1] == '=')) {
        p->pos++;
        return make_unary(OP_NOT, parse_unary(p, depth + 1));
    }
    if (p->pos < p->len && p->src[p->pos] == '-') {
        p->pos++;
        i32 inner = parse_unary(p, depth + 1);
        if (inner >= 0 && g_nodes[inner].op == OP_INT) {
            return make_int(-g_nodes[inner].int_val);
        }
        return make_unary(OP_NEG, inner);
    }
    return parse_primary(p, depth + 1);
}

static i32 parse_mul(Parser *p, int depth) {
    i32 lhs = parse_unary(p, depth + 1);
    while (match_sym(p, "*")) {
        i32 rhs = parse_unary(p, depth + 1);
        lhs = make_bin(OP_MUL, lhs, rhs);
    }
    return lhs;
}

static i32 parse_add(Parser *p, int depth) {
    i32 lhs = parse_mul(p, depth + 1);
    while (1) {
        skip_ws_comments(p);
        if (match_sym(p, "+")) {
            lhs = make_bin(OP_ADD, lhs, parse_mul(p, depth + 1));
        } else if (match_sym(p, "-")) {
            lhs = make_bin(OP_SUB, lhs, parse_mul(p, depth + 1));
        } else {
            break;
        }
    }
    return lhs;
}

static i32 parse_cmp(Parser *p, int depth) {
    i32 lhs = parse_add(p, depth + 1);
    while (1) {
        skip_ws_comments(p);
        if (match_sym(p, "<=")) lhs = make_bin(OP_LE, lhs, parse_add(p, depth + 1));
        else if (match_sym(p, ">=")) lhs = make_bin(OP_GE, lhs, parse_add(p, depth + 1));
        else if (match_sym(p, "==")) lhs = make_bin(OP_EQ, lhs, parse_add(p, depth + 1));
        else if (match_sym(p, "!=")) lhs = make_bin(OP_NE, lhs, parse_add(p, depth + 1));
        else if (match_sym(p, "<")) lhs = make_bin(OP_LT, lhs, parse_add(p, depth + 1));
        else if (match_sym(p, ">")) lhs = make_bin(OP_GT, lhs, parse_add(p, depth + 1));
        else break;
    }
    return lhs;
}

static i32 parse_and(Parser *p, int depth) {
    i32 lhs = parse_cmp(p, depth + 1);
    while (match_sym(p, "&&")) {
        lhs = make_bin(OP_AND, lhs, parse_cmp(p, depth + 1));
    }
    return lhs;
}

static i32 parse_or(Parser *p, int depth) {
    i32 lhs = parse_and(p, depth + 1);
    while (match_sym(p, "||")) {
        lhs = make_bin(OP_OR, lhs, parse_and(p, depth + 1));
    }
    return lhs;
}

static i32 parse_expr(Parser *p, int depth) {
    i32 cond = parse_or(p, depth + 1);
    if (match_sym(p, "?")) {
        i32 tbr = parse_expr(p, depth + 1);
        if (!match_sym(p, ":")) {
            g_parse_error = 1;
            return -1;
        }
        i32 ebr = parse_expr(p, depth + 1);
        return make_if(cond, tbr, ebr);
    }
    return cond;
}

static void skip_type_expr(Parser *p) {
    int paren = 0, angle = 0;
    while (p->pos < p->len) {
        skip_ws_comments(p);
        if (paren == 0 && angle == 0) {
            if (peek_kw(p, "requires") || peek_kw(p, "ensures")) break;
            if (p->pos < p->len && (p->src[p->pos] == '=' || p->src[p->pos] == ';')) break;
        }
        if (p->pos >= p->len) break;
        u8 c = p->src[p->pos++];
        if (c == '(') paren++;
        else if (c == ')' && paren > 0) paren--;
        else if (c == '<') angle++;
        else if (c == '>' && angle > 0) angle--;
    }
}

static int parse_program(const u8 *src, u32 len) {
    g_node_count = 0;
    g_str_pos = 0;
    g_fn_count = 0;
    g_parse_error = 0;

    Parser p;
    p.src = src;
    p.len = len;
    p.pos = 0;

    while (p.pos < p.len) {
        skip_ws_comments(&p);
        if (p.pos >= p.len) break;
        u32 fn_start = p.pos;
        if (!match_kw(&p, "fn")) {
            /* Skip unknown top-level token up to ';' */
            while (p.pos < p.len && p.src[p.pos] != ';') p.pos++;
            if (p.pos < p.len) p.pos++;
            continue;
        }
        if (g_fn_count >= MAX_FNS) {
            g_parse_error = 1;
            return 0;
        }
        FnDef *fn = &g_fns[g_fn_count];
        fn->span_start = fn_start;
        fn->param_count = 0;
        fn->req_count = 0;
        fn->ens_count = 0;
        fn->body = -1;

        if (!parse_ident(&p, fn->name, MAX_NAME, &fn->name_len)) {
            g_parse_error = 1;
            return 0;
        }
        if (!match_sym(&p, "(")) {
            g_parse_error = 1;
            return 0;
        }
        skip_ws_comments(&p);
        if (p.pos < p.len && p.src[p.pos] != ')') {
            while (1) {
                char pname[MAX_NAME];
                u32 plen = 0;
                if (!parse_ident(&p, pname, MAX_NAME, &plen)) {
                    g_parse_error = 1;
                    return 0;
                }
                if (fn->param_count < MAX_PARAMS) {
                    copy_str_clamp(fn->params[fn->param_count], MAX_NAME, pname, plen,
                                   &fn->param_lens[fn->param_count]);
                    fn->param_count++;
                }
                if (match_sym(&p, ":")) {
                    /* Skip parameter type until ',' or ')' */
                    int paren = 0, angle = 0;
                    while (p.pos < p.len) {
                        u8 tc = p.src[p.pos];
                        if (paren == 0 && angle == 0 && (tc == ',' || tc == ')')) break;
                        if (tc == '(') paren++;
                        else if (tc == ')' && paren > 0) paren--;
                        else if (tc == '<') angle++;
                        else if (tc == '>' && angle > 0) angle--;
                        p.pos++;
                    }
                }
                if (match_sym(&p, ",")) continue;
                break;
            }
        }
        if (!match_sym(&p, ")")) {
            g_parse_error = 1;
            return 0;
        }
        /* Optional `-> T` return type annotation */
        if (match_sym(&p, "->")) {
            skip_type_expr(&p);
        }
        while (1) {
            if (match_kw(&p, "requires")) {
                i32 r = parse_expr(&p, 0);
                if (fn->req_count < MAX_CLAUSES) fn->reqs[fn->req_count++] = r;
            } else if (match_kw(&p, "ensures")) {
                i32 e = parse_expr(&p, 0);
                if (fn->ens_count < MAX_CLAUSES) fn->ens[fn->ens_count++] = e;
            } else {
                break;
            }
        }
        if (!match_sym(&p, "=")) {
            g_parse_error = 1;
            return 0;
        }
        fn->body = parse_expr(&p, 0);
        if (!match_sym(&p, ";")) {
            g_parse_error = 1;
            return 0;
        }
        fn->span_end = p.pos;
        if (g_parse_error) return 0;
        g_fn_count++;
    }
    return g_fn_count > 0 && !g_parse_error;
}

/* ---------- Stage 2: Substitution, Inlining & simplifyPureExpr ---------- */
static int find_fn_idx(const char *name, u32 nlen) {
    for (u32 i = 0; i < g_fn_count; i++) {
        if (str_eq(g_fns[i].name, g_fns[i].name_len, name, nlen)) return (int)i;
    }
    return -1;
}

typedef struct {
    const char *names[MAX_PARAMS];
    u32 lens[MAX_PARAMS];
    i32 vals[MAX_PARAMS];
    u32 count;
} SubstMap;

static i32 subst_expr(i32 id, const SubstMap *m, int depth) {
    if (id < 0 || depth > 48) return id;
    const AstNode *n = &g_nodes[id];
    if (n->op == OP_VAR) {
        const char *vn = g_str_pool + n->str_off;
        for (u32 i = 0; i < m->count; i++) {
            if (str_eq(vn, n->str_len, m->names[i], m->lens[i])) {
                return m->vals[i];
            }
        }
        return id;
    }
    if (n->nargs == 0) return id;
    i32 nid = node_alloc(n->op);
    if (nid < 0) return id;
    g_nodes[nid].nargs = n->nargs;
    g_nodes[nid].int_val = n->int_val;
    g_nodes[nid].bool_val = n->bool_val;
    g_nodes[nid].str_off = n->str_off;
    g_nodes[nid].str_len = n->str_len;
    for (u8 i = 0; i < n->nargs; i++) {
        g_nodes[nid].args[i] = subst_expr(n->args[i], m, depth + 1);
    }
    return nid;
}

static i32 inline_pure_calls(i32 id, int depth) {
    if (id < 0 || depth <= 0) return id;
    const AstNode *n = &g_nodes[id];
    if (n->nargs == 0) return id;
    i32 new_args[MAX_AST_ARGS];
    for (u8 i = 0; i < n->nargs; i++) {
        new_args[i] = inline_pure_calls(n->args[i], depth);
    }
    if (n->op == OP_CALL) {
        const char *cname = g_str_pool + n->str_off;
        int fi = find_fn_idx(cname, n->str_len);
        if (fi >= 0 && g_fns[fi].body >= 0 && g_fns[fi].param_count == n->nargs) {
            SubstMap sm;
            sm.count = g_fns[fi].param_count;
            for (u32 i = 0; i < sm.count; i++) {
                sm.names[i] = g_fns[fi].params[i];
                sm.lens[i] = g_fns[fi].param_lens[i];
                sm.vals[i] = new_args[i];
            }
            i32 inlined = subst_expr(g_fns[fi].body, &sm, 0);
            return inline_pure_calls(inlined, depth - 1);
        }
    }
    i32 nid = node_alloc(n->op);
    if (nid < 0) return id;
    g_nodes[nid].nargs = n->nargs;
    g_nodes[nid].int_val = n->int_val;
    g_nodes[nid].bool_val = n->bool_val;
    g_nodes[nid].str_off = n->str_off;
    g_nodes[nid].str_len = n->str_len;
    for (u8 i = 0; i < n->nargs; i++) g_nodes[nid].args[i] = new_args[i];
    return nid;
}

static int expr_uses_only_params(i32 id, const FnDef *fn, int depth) {
    if (id < 0 || depth > 48) return 1;
    const AstNode *n = &g_nodes[id];
    if (n->op == OP_VAR) {
        const char *vn = g_str_pool + n->str_off;
        for (u32 i = 0; i < fn->param_count; i++) {
            if (str_eq(vn, n->str_len, fn->params[i], fn->param_lens[i])) return 1;
        }
        return 0;
    }
    if (n->op == OP_LET) return 0;
    for (u8 i = 0; i < n->nargs; i++) {
        if (!expr_uses_only_params(n->args[i], fn, depth + 1)) return 0;
    }
    return 1;
}

static int is_int_lit(i32 id, i64 *out) {
    if (id >= 0 && g_nodes[id].op == OP_INT) {
        if (out) *out = g_nodes[id].int_val;
        return 1;
    }
    return 0;
}

static int is_bool_lit(i32 id, u8 *out) {
    if (id >= 0 && g_nodes[id].op == OP_BOOL) {
        if (out) *out = g_nodes[id].bool_val;
        return 1;
    }
    return 0;
}

static i32 simplify_pure_expr(i32 id, int depth) {
    if (id < 0 || depth > 48) return id;
    const AstNode *orig = &g_nodes[id];
    u8 op = orig->op;
    u8 nargs = orig->nargs;
    i32 args[MAX_AST_ARGS];
    for (u8 i = 0; i < nargs; i++) args[i] = simplify_pure_expr(orig->args[i], depth + 1);

    if (op == OP_NEG && nargs == 1) {
        i64 av;
        if (is_int_lit(args[0], &av)) return make_int(-av);
        if (args[0] >= 0 && g_nodes[args[0]].op == OP_NEG && g_nodes[args[0]].nargs == 1) {
            return g_nodes[args[0]].args[0];
        }
        return make_unary(OP_NEG, args[0]);
    }

    if (op == OP_ADD && nargs == 2) {
        i32 a = args[0], b = args[1];
        i64 av = 0, bv = 0, a2 = 0;
        int has_a = is_int_lit(a, &av);
        int has_b = is_int_lit(b, &bv);
        if (has_a && has_b) return make_int(av + bv);
        if (has_b && bv == 0) return a;
        if (has_a && av == 0) return b;
        if (has_b && bv < 0) return simplify_pure_expr(make_bin(OP_SUB, a, make_int(-bv)), depth + 1);
        if (a >= 0 && g_nodes[a].op == OP_ADD && g_nodes[a].nargs == 2 && has_b &&
            is_int_lit(g_nodes[a].args[1], &a2)) {
            return simplify_pure_expr(make_bin(OP_ADD, g_nodes[a].args[0], make_int(a2 + bv)), depth + 1);
        }
        if (a >= 0 && g_nodes[a].op == OP_SUB && g_nodes[a].nargs == 2 && has_b &&
            is_int_lit(g_nodes[a].args[1], &a2)) {
            return simplify_pure_expr(make_bin(OP_ADD, g_nodes[a].args[0], make_int(bv - a2)), depth + 1);
        }
        return make_bin(OP_ADD, a, b);
    }

    if (op == OP_SUB && nargs == 2) {
        i32 a = args[0], b = args[1];
        i64 av = 0, bv = 0, a2 = 0;
        int has_a = is_int_lit(a, &av);
        int has_b = is_int_lit(b, &bv);
        if (has_a && has_b) return make_int(av - bv);
        if (has_b && bv == 0) return a;
        if (has_a && av == 0) return simplify_pure_expr(make_unary(OP_NEG, b), depth + 1);
        if (has_b && bv < 0) return simplify_pure_expr(make_bin(OP_ADD, a, make_int(-bv)), depth + 1);
        if (a >= 0 && g_nodes[a].op == OP_SUB && g_nodes[a].nargs == 2 && has_b &&
            is_int_lit(g_nodes[a].args[1], &a2)) {
            return simplify_pure_expr(make_bin(OP_SUB, g_nodes[a].args[0], make_int(a2 + bv)), depth + 1);
        }
        if (a >= 0 && g_nodes[a].op == OP_ADD && g_nodes[a].nargs == 2 && has_b &&
            is_int_lit(g_nodes[a].args[1], &a2)) {
            return simplify_pure_expr(make_bin(OP_ADD, g_nodes[a].args[0], make_int(a2 - bv)), depth + 1);
        }
        return make_bin(OP_SUB, a, b);
    }

    if (op == OP_MUL && nargs == 2) {
        i32 a = args[0], b = args[1];
        i64 av = 0, bv = 0;
        int has_a = is_int_lit(a, &av);
        int has_b = is_int_lit(b, &bv);
        if (has_a && has_b) return make_int(av * bv);
        if ((has_a && av == 0) || (has_b && bv == 0)) return make_int(0);
        if (has_a && av == 1) return b;
        if (has_b && bv == 1) return a;
        return make_bin(OP_MUL, a, b);
    }

    if (op == OP_NOT && nargs == 1) {
        i32 ch = args[0];
        u8 bv = 0;
        if (is_bool_lit(ch, &bv)) return make_bool(!bv);
        if (ch >= 0 && g_nodes[ch].op == OP_NOT && g_nodes[ch].nargs == 1) {
            return g_nodes[ch].args[0];
        }
        if (ch >= 0 && is_cmp_op(g_nodes[ch].op) && g_nodes[ch].nargs == 2) {
            return simplify_pure_expr(make_bin(flip_cmp_op(g_nodes[ch].op),
                                               g_nodes[ch].args[0], g_nodes[ch].args[1]), depth + 1);
        }
        return make_unary(OP_NOT, ch);
    }

    if (op == OP_AND && nargs == 2) {
        i32 a = args[0], b = args[1];
        u8 av = 0, bv = 0;
        int ha = is_bool_lit(a, &av);
        int hb = is_bool_lit(b, &bv);
        if (ha && av == 1) return b;
        if (hb && bv == 1) return a;
        if ((ha && av == 0) || (hb && bv == 0)) return make_bool(0);
        return make_bin(OP_AND, a, b);
    }

    if (op == OP_OR && nargs == 2) {
        i32 a = args[0], b = args[1];
        u8 av = 0, bv = 0;
        int ha = is_bool_lit(a, &av);
        int hb = is_bool_lit(b, &bv);
        if (ha && av == 0) return b;
        if (hb && bv == 0) return a;
        if ((ha && av == 1) || (hb && bv == 1)) return make_bool(1);
        return make_bin(OP_OR, a, b);
    }

    if (op == OP_IF && nargs == 3) {
        i32 c = args[0], t = args[1], e = args[2];
        u8 cv = 0;
        if (is_bool_lit(c, &cv)) return cv ? t : e;
        if (expr_eq_rendered(t, e)) return t;
        return make_if(c, t, e);
    }

    if (is_cmp_op(op) && nargs == 2) {
        i32 lhs = args[0], rhs = args[1];
        i64 lv = 0, rv = 0, c1 = 0, c0 = 0;
        int hl = is_int_lit(lhs, &lv);
        int hr = is_int_lit(rhs, &rv);
        if (hl && hr) {
            if (op == OP_EQ) return make_bool(lv == rv);
            if (op == OP_NE) return make_bool(lv != rv);
            if (op == OP_LT) return make_bool(lv < rv);
            if (op == OP_LE) return make_bool(lv <= rv);
            if (op == OP_GT) return make_bool(lv > rv);
            if (op == OP_GE) return make_bool(lv >= rv);
        }
        if (expr_eq_rendered(lhs, rhs)) {
            if (op == OP_EQ || op == OP_GE || op == OP_LE) return make_bool(1);
            if (op == OP_NE || op == OP_LT || op == OP_GT) return make_bool(0);
        }
        /* Linear shift: (A - B) op 0 ==> A op B */
        if (lhs >= 0 && g_nodes[lhs].op == OP_SUB && g_nodes[lhs].nargs == 2 && hr && rv == 0) {
            i32 la0 = g_nodes[lhs].args[0];
            i32 la1 = g_nodes[lhs].args[1];
            /* ((A - B) - c) op 0 ==> A op (B + c) */
            if (la0 >= 0 && g_nodes[la0].op == OP_SUB && g_nodes[la0].nargs == 2) {
                i32 new_rhs = simplify_pure_expr(make_bin(OP_ADD, g_nodes[la0].args[1], la1), depth + 1);
                return simplify_pure_expr(make_bin(op, g_nodes[la0].args[0], new_rhs), depth + 1);
            }
            return simplify_pure_expr(make_bin(op, la0, la1), depth + 1);
        }
        /* Linear shift: (A - c1) op c2 ==> A op (c2 + c1) */
        if (lhs >= 0 && g_nodes[lhs].op == OP_SUB && g_nodes[lhs].nargs == 2 && hr &&
            is_int_lit(g_nodes[lhs].args[1], &c1)) {
            return simplify_pure_expr(make_bin(op, g_nodes[lhs].args[0], make_int(rv + c1)), depth + 1);
        }
        /* Linear shift: (A + c1) op c2 ==> A op (c2 - c1), (c0 + A) op c2 ==> A op (c2 - c0) */
        if (lhs >= 0 && g_nodes[lhs].op == OP_ADD && g_nodes[lhs].nargs == 2 && hr) {
            if (is_int_lit(g_nodes[lhs].args[1], &c1)) {
                return simplify_pure_expr(make_bin(op, g_nodes[lhs].args[0], make_int(rv - c1)), depth + 1);
            }
            if (is_int_lit(g_nodes[lhs].args[0], &c0)) {
                return simplify_pure_expr(make_bin(op, g_nodes[lhs].args[1], make_int(rv - c0)), depth + 1);
            }
        }
        return make_bin(op, lhs, rhs);
    }

    if (nargs == 0) return id;
    i32 nid = node_alloc(op);
    if (nid < 0) return id;
    g_nodes[nid].nargs = nargs;
    g_nodes[nid].int_val = orig->int_val;
    g_nodes[nid].bool_val = orig->bool_val;
    g_nodes[nid].str_off = orig->str_off;
    g_nodes[nid].str_len = orig->str_len;
    for (u8 i = 0; i < nargs; i++) g_nodes[nid].args[i] = args[i];
    return nid;
}

/* ---------- Stage 3: Conjunct Split, splitConditionalWP, CallSites, TopoSort ---------- */
static void collect_split_conjuncts(i32 id, i32 *out, u32 *cnt, u32 cap, int depth) {
    if (id < 0 || depth > 48 || *cnt >= cap) return;
    if (g_nodes[id].op == OP_AND && g_nodes[id].nargs == 2) {
        collect_split_conjuncts(g_nodes[id].args[0], out, cnt, cap, depth + 1);
        collect_split_conjuncts(g_nodes[id].args[1], out, cnt, cap, depth + 1);
        return;
    }
    out[(*cnt)++] = id;
}

static void split_conditional_wp(i32 expr, int depth, i32 *out, u32 *cnt, u32 cap) {
    if (*cnt >= cap) return;
    i32 s = simplify_pure_expr(expr, 0);
    if (s < 0 || depth <= 0) {
        if (*cnt < cap) out[(*cnt)++] = s;
        return;
    }
    if (g_nodes[s].op == OP_AND && g_nodes[s].nargs == 2) {
        split_conditional_wp(g_nodes[s].args[0], depth, out, cnt, cap);
        split_conditional_wp(g_nodes[s].args[1], depth, out, cnt, cap);
        return;
    }
    if (g_nodes[s].op == OP_IF && g_nodes[s].nargs == 3) {
        i32 c = g_nodes[s].args[0];
        i32 t = g_nodes[s].args[1];
        i32 e = g_nodes[s].args[2];
        i32 neg_c = simplify_pure_expr(make_unary(OP_NOT, c), 0);
        i32 tp[16], ep[16];
        u32 tc = 0, ec = 0;
        split_conditional_wp(t, depth - 1, tp, &tc, 16);
        split_conditional_wp(e, depth - 1, ep, &ec, 16);
        for (u32 i = 0; i < tc && *cnt < cap; i++) {
            out[(*cnt)++] = simplify_pure_expr(make_bin(OP_OR, neg_c, tp[i]), 0);
        }
        for (u32 i = 0; i < ec && *cnt < cap; i++) {
            out[(*cnt)++] = simplify_pure_expr(make_bin(OP_OR, c, ep[i]), 0);
        }
        return;
    }
    if (is_cmp_op(g_nodes[s].op) && g_nodes[s].nargs == 2) {
        u8 cop = g_nodes[s].op;
        i32 lhs = g_nodes[s].args[0];
        i32 rhs = g_nodes[s].args[1];
        if (lhs >= 0 && g_nodes[lhs].op == OP_IF && g_nodes[lhs].nargs == 3) {
            i32 c = g_nodes[lhs].args[0];
            i32 t = g_nodes[lhs].args[1];
            i32 e = g_nodes[lhs].args[2];
            i32 neg_c = simplify_pure_expr(make_unary(OP_NOT, c), 0);
            i32 tp[16], ep[16];
            u32 tc = 0, ec = 0;
            split_conditional_wp(make_bin(cop, t, rhs), depth - 1, tp, &tc, 16);
            split_conditional_wp(make_bin(cop, e, rhs), depth - 1, ep, &ec, 16);
            for (u32 i = 0; i < tc && *cnt < cap; i++) {
                out[(*cnt)++] = simplify_pure_expr(make_bin(OP_OR, neg_c, tp[i]), 0);
            }
            for (u32 i = 0; i < ec && *cnt < cap; i++) {
                out[(*cnt)++] = simplify_pure_expr(make_bin(OP_OR, c, ep[i]), 0);
            }
            return;
        }
        if (rhs >= 0 && g_nodes[rhs].op == OP_IF && g_nodes[rhs].nargs == 3) {
            i32 c = g_nodes[rhs].args[0];
            i32 t = g_nodes[rhs].args[1];
            i32 e = g_nodes[rhs].args[2];
            i32 neg_c = simplify_pure_expr(make_unary(OP_NOT, c), 0);
            i32 tp[16], ep[16];
            u32 tc = 0, ec = 0;
            split_conditional_wp(make_bin(cop, lhs, t), depth - 1, tp, &tc, 16);
            split_conditional_wp(make_bin(cop, lhs, e), depth - 1, ep, &ec, 16);
            for (u32 i = 0; i < tc && *cnt < cap; i++) {
                out[(*cnt)++] = simplify_pure_expr(make_bin(OP_OR, neg_c, tp[i]), 0);
            }
            for (u32 i = 0; i < ec && *cnt < cap; i++) {
                out[(*cnt)++] = simplify_pure_expr(make_bin(OP_OR, c, ep[i]), 0);
            }
            return;
        }
    }
    if (*cnt < cap) out[(*cnt)++] = s;
}

static void collect_call_sites(i32 id, const i32 *pc, u32 pcnt, int depth) {
    if (id < 0 || depth > 48) return;
    const AstNode *n = &g_nodes[id];
    if (n->op == OP_CALL) {
        if (g_call_count < MAX_CALLSITES) {
            CallSite *cs = &g_calls[g_call_count++];
            copy_str_clamp(cs->name, MAX_NAME, g_str_pool + n->str_off, n->str_len, &cs->name_len);
            cs->nargs = n->nargs;
            for (u8 i = 0; i < n->nargs; i++) cs->args[i] = n->args[i];
            cs->path_count = pcnt < MAX_PATHCONDS ? pcnt : MAX_PATHCONDS;
            for (u32 i = 0; i < cs->path_count; i++) cs->path_conds[i] = pc[i];
        }
        for (u8 i = 0; i < n->nargs; i++) collect_call_sites(n->args[i], pc, pcnt, depth + 1);
        return;
    }
    if (n->op == OP_IF && n->nargs == 3) {
        collect_call_sites(n->args[0], pc, pcnt, depth + 1);
        i32 p2[MAX_PATHCONDS];
        for (u32 i = 0; i < pcnt && i < MAX_PATHCONDS; i++) p2[i] = pc[i];
        u32 n2 = pcnt;
        if (n2 < MAX_PATHCONDS) p2[n2++] = n->args[0];
        collect_call_sites(n->args[1], p2, n2, depth + 1);
        if (pcnt < MAX_PATHCONDS) p2[pcnt] = make_unary(OP_NOT, n->args[0]);
        collect_call_sites(n->args[2], p2, pcnt < MAX_PATHCONDS ? pcnt + 1 : pcnt, depth + 1);
        return;
    }
    if (n->op == OP_AND && n->nargs == 2) {
        collect_call_sites(n->args[0], pc, pcnt, depth + 1);
        i32 p2[MAX_PATHCONDS];
        for (u32 i = 0; i < pcnt && i < MAX_PATHCONDS; i++) p2[i] = pc[i];
        u32 n2 = pcnt;
        if (n2 < MAX_PATHCONDS) p2[n2++] = n->args[0];
        collect_call_sites(n->args[1], p2, n2, depth + 1);
        return;
    }
    if (n->op == OP_OR && n->nargs == 2) {
        collect_call_sites(n->args[0], pc, pcnt, depth + 1);
        i32 p2[MAX_PATHCONDS];
        for (u32 i = 0; i < pcnt && i < MAX_PATHCONDS; i++) p2[i] = pc[i];
        u32 n2 = pcnt;
        if (n2 < MAX_PATHCONDS) p2[n2++] = make_unary(OP_NOT, n->args[0]);
        collect_call_sites(n->args[1], p2, n2, depth + 1);
        return;
    }
    for (u8 i = 0; i < n->nargs; i++) collect_call_sites(n->args[i], pc, pcnt, depth + 1);
}

static int fn_is_targeted(const char *name, u32 nlen) {
    if (g_filter_count == 0) return 1;
    for (u32 i = 0; i < g_filter_count; i++) {
        if (str_eq(name, nlen, g_filter_fns[i], (u32)cstr_len(g_filter_fns[i]))) return 1;
    }
    return 0;
}

static void topo_visit(i32 idx) {
    if (idx < 0 || (u32)idx >= g_fn_count) return;
    if (g_topo_vis[idx] != 0) return;
    g_topo_vis[idx] = 1; /* visiting */
    CallSite local_calls[MAX_CALLSITES];
    u32 saved = g_call_count;
    g_call_count = 0;
    if (g_fns[idx].body >= 0) {
        collect_call_sites(g_fns[idx].body, (const i32 *)0, 0, 0);
    }
    u32 ncalls = g_call_count;
    for (u32 i = 0; i < ncalls; i++) local_calls[i] = g_calls[i];
    g_call_count = saved;
    for (u32 i = 0; i < ncalls; i++) {
        int ci = find_fn_idx(local_calls[i].name, local_calls[i].name_len);
        if (ci >= 0 && ci != idx && fn_is_targeted(g_fns[ci].name, g_fns[ci].name_len)) {
            topo_visit(ci);
        }
    }
    g_topo_vis[idx] = 2; /* visited */
    g_topo_order[g_topo_count++] = idx;
}

static void build_topo_order(void) {
    g_topo_count = 0;
    for (u32 i = 0; i < g_fn_count; i++) g_topo_vis[i] = 0;
    for (u32 i = 0; i < g_fn_count; i++) {
        if (fn_is_targeted(g_fns[i].name, g_fns[i].name_len)) {
            topo_visit((i32)i);
        }
    }
}

/* ---------- Stage 4: Guard Synthesis & Safe Multi-`requires` Injection ---------- */
static void add_existing_atom(i32 ast) {
    u32 len = render_expr_str(ast, g_render_tmp, sizeof(g_render_tmp));
    if (len == 0 || str_eq_lit(g_render_tmp, len, "true")) return;
    for (u32 i = 0; i < g_atom_cnt; i++) {
        if (str_eq(g_atoms[i], g_atom_lens[i], g_render_tmp, len)) return;
    }
    if (g_atom_cnt < MAX_ATOMS) {
        copy_str_clamp(g_atoms[g_atom_cnt], MAX_GUARD_STR, g_render_tmp, len, &g_atom_lens[g_atom_cnt]);
        g_atom_asts[g_atom_cnt] = ast;
        g_atom_cnt++;
    }
}

static int existing_has_str(const char *s, u32 slen) {
    for (u32 i = 0; i < g_atom_cnt; i++) {
        if (str_eq(g_atoms[i], g_atom_lens[i], s, slen)) return 1;
    }
    return 0;
}

static int parse_linear_atom(i32 id, LinearAtom *out) {
    if (id < 0) return 0;
    const AstNode *n = &g_nodes[id];
    if (!is_cmp_op(n->op) || n->nargs != 2) return 0;
    i32 l = n->args[0], r = n->args[1];
    if (l >= 0 && g_nodes[l].op == OP_VAR && r >= 0 && g_nodes[r].op == OP_INT) {
        out->kind = 0;
        copy_str_clamp(out->var, MAX_NAME, g_str_pool + g_nodes[l].str_off, g_nodes[l].str_len, &out->var_len);
        out->op = n->op;
        out->c = g_nodes[r].int_val;
        return 1;
    }
    if (r >= 0 && g_nodes[r].op == OP_VAR && l >= 0 && g_nodes[l].op == OP_INT) {
        out->kind = 0;
        copy_str_clamp(out->var, MAX_NAME, g_str_pool + g_nodes[r].str_off, g_nodes[r].str_len, &out->var_len);
        switch (n->op) {
            case OP_LT: out->op = OP_GT; break;
            case OP_LE: out->op = OP_GE; break;
            case OP_GT: out->op = OP_LT; break;
            case OP_GE: out->op = OP_LE; break;
            default:    out->op = n->op; break;
        }
        out->c = g_nodes[l].int_val;
        return 1;
    }
    return 0;
}

/* Sound implication check: does linear atom `a` imply `b`? */
static int linear_atom_implies(const LinearAtom *a, const LinearAtom *b) {
    if (a->kind != 0 || b->kind != 0) return 0;
    if (!str_eq(a->var, a->var_len, b->var, b->var_len)) return 0;
    if (a->op == b->op && a->c == b->c) return 1;
    /* Lower bounds */
    if (b->op == OP_GE) {
        if (a->op == OP_GE && a->c >= b->c) return 1;
        if (a->op == OP_GT && a->c >= b->c - 1) return 1;
        if (a->op == OP_EQ && a->c >= b->c) return 1;
    }
    if (b->op == OP_GT) {
        if (a->op == OP_GT && a->c >= b->c) return 1;
        if (a->op == OP_GE && a->c > b->c) return 1;
        if (a->op == OP_EQ && a->c > b->c) return 1;
    }
    /* Upper bounds */
    if (b->op == OP_LE) {
        if (a->op == OP_LE && a->c <= b->c) return 1;
        if (a->op == OP_LT && a->c <= b->c + 1) return 1;
        if (a->op == OP_EQ && a->c <= b->c) return 1;
    }
    if (b->op == OP_LT) {
        if (a->op == OP_LT && a->c <= b->c) return 1;
        if (a->op == OP_LE && a->c < b->c) return 1;
        if (a->op == OP_EQ && a->c < b->c) return 1;
    }
    /* Disequality */
    if (b->op == OP_NE) {
        if (a->op == OP_GT && a->c >= b->c) return 1;
        if (a->op == OP_GE && a->c > b->c) return 1;
        if (a->op == OP_LT && a->c <= b->c) return 1;
        if (a->op == OP_LE && a->c < b->c) return 1;
        if (a->op == OP_EQ && a->c != b->c) return 1;
    }
    return 0;
}

static int atom_entailed_by(i32 target_ast, const i32 *ctx, u32 ctx_cnt) {
    char tbuf[MAX_GUARD_STR];
    u32 tlen = render_expr_str(target_ast, tbuf, sizeof(tbuf));
    if (str_eq_lit(tbuf, tlen, "true")) return 1;
    LinearAtom tb;
    int has_tb = parse_linear_atom(target_ast, &tb);
    for (u32 i = 0; i < ctx_cnt; i++) {
        char cbuf[MAX_GUARD_STR];
        u32 clen = render_expr_str(ctx[i], cbuf, sizeof(cbuf));
        if (str_eq(tbuf, tlen, cbuf, clen)) return 1;
        if (has_tb) {
            LinearAtom ca;
            if (parse_linear_atom(ctx[i], &ca) && linear_atom_implies(&ca, &tb)) return 1;
        }
    }
    /* Disjunction weakening: A || B implied if A implied, B implied, or (!A implied && B implied) */
    if (target_ast >= 0 && g_nodes[target_ast].op == OP_OR && g_nodes[target_ast].nargs == 2) {
        i32 a = g_nodes[target_ast].args[0];
        i32 b = g_nodes[target_ast].args[1];
        if (atom_entailed_by(a, ctx, ctx_cnt)) return 1;
        if (atom_entailed_by(b, ctx, ctx_cnt)) return 1;
    }
    return 0;
}

static int push_guard(i32 fn_idx, i32 raw_expr, const char *origin) {
    const FnDef *fn = &g_fns[fn_idx];
    i32 expr = simplify_pure_expr(raw_expr, 0);
    /* Sound branch-discharge: if guard is `A || B` and `!A` is already in existingAtoms,
       reduce `A || B` to `B` alone. */
    if (expr >= 0 && g_nodes[expr].op == OP_OR && g_nodes[expr].nargs == 2) {
        i32 neg_a = simplify_pure_expr(make_unary(OP_NOT, g_nodes[expr].args[0]), 0);
        char nbuf[MAX_GUARD_STR];
        u32 nlen = render_expr_str(neg_a, nbuf, sizeof(nbuf));
        if (existing_has_str(nbuf, nlen) || atom_entailed_by(neg_a, g_atom_asts, g_atom_cnt)) {
            expr = simplify_pure_expr(g_nodes[expr].args[1], 0);
        }
    }
    if (!expr_uses_only_params(expr, fn, 0)) return 0;
    char rbuf[MAX_GUARD_STR];
    u32 rlen = render_expr_str(expr, rbuf, sizeof(rbuf));
    if (rlen == 0 || str_eq_lit(rbuf, rlen, "true")) return 0;
    if (existing_has_str(rbuf, rlen)) return 0;
    for (u32 i = 0; i < g_guard_count; i++) {
        if (g_guards[i].fn_idx == fn_idx &&
            str_eq(g_guards[i].guard, g_guards[i].guard_len, rbuf, rlen)) {
            return 0;
        }
    }
    if (g_guard_count >= MAX_GUARDS) return 0;
    GuardEntry *ge = &g_guards[g_guard_count++];
    ge->fn_idx = fn_idx;
    copy_str_clamp(ge->fn_name, MAX_NAME, fn->name, fn->name_len, &ge->fn_name_len);
    copy_str_clamp(ge->guard, MAX_GUARD_STR, rbuf, rlen, &ge->guard_len);
    copy_str_clamp(ge->origin, MAX_ORIG_STR, origin, (u32)cstr_len(origin), &ge->origin_len);
    ge->ast = expr;
    ge->active = 1;
    return 1;
}

static u32 synthesize_for_fn(i32 fn_idx, int mode) {
    const FnDef *fn = &g_fns[fn_idx];
    g_atom_cnt = 0;
    for (u32 i = 0; i < g_eff_req_cnt[fn_idx]; i++) {
        i32 s = simplify_pure_expr(g_eff_reqs[fn_idx][i], 0);
        i32 conj[16];
        u32 cc = 0;
        collect_split_conjuncts(s, conj, &cc, 16, 0);
        for (u32 j = 0; j < cc; j++) add_existing_atom(conj[j]);
    }
    u32 before = g_guard_count;

    if (mode == MODE_CALLEE || mode == MODE_BOTH) {
        g_call_count = 0;
        if (fn->body >= 0) collect_call_sites(fn->body, (const i32 *)0, 0, 0);
        for (u32 si = 0; si < g_call_count; si++) {
            const CallSite *cs = &g_calls[si];
            int ci = find_fn_idx(cs->name, cs->name_len);
            if (ci < 0 || g_eff_req_cnt[ci] == 0) continue;
            if (g_fns[ci].param_count != cs->nargs) continue;
            SubstMap sm;
            sm.count = g_fns[ci].param_count;
            for (u32 i = 0; i < sm.count; i++) {
                sm.names[i] = g_fns[ci].params[i];
                sm.lens[i] = g_fns[ci].param_lens[i];
                sm.vals[i] = cs->args[i];
            }
            char orig[MAX_ORIG_STR];
            u32 op = 0;
            orig[0] = '\0';
            buf_append_cstr(orig, sizeof(orig), &op, "callee:");
            buf_append_bytes(orig, sizeof(orig), &op, g_fns[ci].name, g_fns[ci].name_len);
            for (u32 ri = 0; ri < g_eff_req_cnt[ci]; ri++) {
                i32 conj[16];
                u32 cc = 0;
                collect_split_conjuncts(g_eff_reqs[ci][ri], conj, &cc, 16, 0);
                for (u32 cj = 0; cj < cc; cj++) {
                    i32 wp_raw = inline_pure_calls(subst_expr(conj[cj], &sm, 0), 6);
                    i32 parts[32];
                    u32 pc = 0;
                    split_conditional_wp(wp_raw, 4, parts, &pc, 32);
                    for (u32 pi = 0; pi < pc; pi++) {
                        i32 cand = parts[pi];
                        if (cs->path_count > 0) {
                            for (i32 k = (i32)cs->path_count - 1; k >= 0; k--) {
                                i32 neg_p = simplify_pure_expr(make_unary(OP_NOT, cs->path_conds[k]), 0);
                                cand = simplify_pure_expr(make_bin(OP_OR, neg_p, cand), 0);
                            }
                        }
                        push_guard(fn_idx, cand, orig);
                    }
                }
            }
        }
    }

    if (mode == MODE_ENSURES || mode == MODE_BOTH) {
        if (fn->body >= 0 && fn->ens_count > 0) {
            i32 inlined_body = inline_pure_calls(fn->body, 6);
            if (expr_uses_only_params(inlined_body, fn, 0)) {
                SubstMap sm;
                sm.count = 1;
                sm.names[0] = "result";
                sm.lens[0] = 6;
                sm.vals[0] = inlined_body;
                for (u32 ei = 0; ei < fn->ens_count; ei++) {
                    i32 conj[16];
                    u32 cc = 0;
                    collect_split_conjuncts(fn->ens[ei], conj, &cc, 16, 0);
                    for (u32 cj = 0; cj < cc; cj++) {
                        i32 wp_raw = subst_expr(conj[cj], &sm, 0);
                        i32 parts[32];
                        u32 pc = 0;
                        split_conditional_wp(wp_raw, 4, parts, &pc, 32);
                        for (u32 pi = 0; pi < pc; pi++) {
                            push_guard(fn_idx, parts[pi], "ensures-wp");
                        }
                    }
                }
            }
        }
    }

    u32 added = g_guard_count - before;
    for (u32 i = before; i < g_guard_count; i++) {
        if (g_eff_req_cnt[fn_idx] < MAX_CLAUSES) {
            g_eff_reqs[fn_idx][g_eff_req_cnt[fn_idx]++] = g_guards[i].ast;
        }
    }
    return added;
}

/* ---------- Stage 5: Greedy Backward Minimal Guard Pruning ---------- */
static void prune_guards_backward(void) {
    g_pruned_count = 0;
    for (i32 idx = (i32)g_guard_count - 1; idx >= 0; idx--) {
        if (!g_guards[idx].active) continue;
        i32 fi = g_guards[idx].fn_idx;
        i32 ctx[MAX_CLAUSES + MAX_GUARDS];
        u32 cc = 0;
        /* Existing function requires */
        for (u32 i = 0; i < g_fns[fi].req_count && cc < MAX_CLAUSES + MAX_GUARDS; i++) {
            i32 conj[16];
            u32 nc = 0;
            collect_split_conjuncts(simplify_pure_expr(g_fns[fi].reqs[i], 0), conj, &nc, 16, 0);
            for (u32 j = 0; j < nc && cc < MAX_CLAUSES + MAX_GUARDS; j++) ctx[cc++] = conj[j];
        }
        /* Remaining active synthesized guards for the same function */
        for (u32 i = 0; i < g_guard_count && cc < MAX_CLAUSES + MAX_GUARDS; i++) {
            if ((i32)i == idx || !g_guards[i].active || g_guards[i].fn_idx != fi) continue;
            ctx[cc++] = g_guards[i].ast;
        }
        if (atom_entailed_by(g_guards[idx].ast, ctx, cc)) {
            g_guards[idx].active = 0;
            if (g_pruned_count < MAX_GUARDS) {
                g_pruned[g_pruned_count++] = g_guards[idx];
            }
        }
    }
}

/* Inject active `requires` clauses cleanly into `src` -> `dst` (supports omitted `-> T`) */
static u32 inject_requires_into_fn(const u8 *src, u32 src_len,
                                   const char *fn_name, u32 fn_name_len,
                                   const i32 *g_idxs, u32 g_cnt,
                                   u8 *dst, u32 dst_cap) {
    if (g_cnt == 0) {
        u32 n = src_len < dst_cap ? src_len : dst_cap;
        gs_mem_copy(dst, src, n);
        return n;
    }
    Parser p;
    p.src = src;
    p.len = src_len;
    p.pos = 0;
    while (p.pos < p.len) {
        skip_ws_comments(&p);
        if (!match_kw(&p, "fn")) {
            while (p.pos < p.len && p.src[p.pos] != ';') p.pos++;
            if (p.pos < p.len) p.pos++;
            continue;
        }
        char name[MAX_NAME];
        u32 nlen = 0;
        if (!parse_ident(&p, name, MAX_NAME, &nlen)) break;
        int matched = str_eq(name, nlen, fn_name, fn_name_len);
        if (!match_sym(&p, "(")) break;
        int pd = 1;
        while (p.pos < p.len && pd > 0) {
            if (p.src[p.pos] == '(') pd++;
            else if (p.src[p.pos] == ')') pd--;
            p.pos++;
        }
        if (match_sym(&p, "->")) skip_type_expr(&p);
        u32 body_start = p.pos;
        if (!matched) {
            while (p.pos < p.len && p.src[p.pos] != ';') p.pos++;
            if (p.pos < p.len) p.pos++;
            continue;
        }
        /* Scan forward through `requires` until first `ensures` or `=` */
        u32 insert_pos = p.pos;
        int is_multiline = 0;
        char indent[32];
        u32 indent_len = 2;
        indent[0] = ' '; indent[1] = ' '; indent[2] = '\0';

        while (p.pos < p.len) {
            u32 ws_start = p.pos;
            skip_ws_comments(&p);
            u32 line_nl = ws_start;
            int found_nl = 0;
            for (u32 k = ws_start; k < p.pos; k++) {
                if (p.src[k] == '\n') {
                    is_multiline = 1;
                    found_nl = 1;
                    line_nl = k + 1;
                }
            }
            if (found_nl) {
                u32 il = 0;
                while (line_nl + il < p.pos && il < sizeof(indent) - 1 &&
                       (p.src[line_nl + il] == ' ' || p.src[line_nl + il] == '\t')) {
                    indent[il] = (char)p.src[line_nl + il];
                    il++;
                }
                indent[il] = '\0';
                indent_len = il;
            }
            if (peek_kw(&p, "ensures") || (p.pos < p.len && p.src[p.pos] == '=')) {
                insert_pos = found_nl ? (line_nl - 1) : ws_start;
                break;
            }
            if (match_kw(&p, "requires")) {
                /* Skip until next top-level requires/ensures/= */
                while (p.pos < p.len) {
                    if (peek_kw(&p, "requires") || peek_kw(&p, "ensures")) break;
                    if (p.src[p.pos] == '=' && !(p.pos + 1 < p.len && p.src[p.pos + 1] == '=') &&
                        !(p.pos > body_start && (p.src[p.pos - 1] == '!' || p.src[p.pos - 1] == '<' ||
                                                 p.src[p.pos - 1] == '>' || p.src[p.pos - 1] == '='))) {
                        break;
                    }
                    p.pos++;
                }
                continue;
            }
            insert_pos = ws_start;
            break;
        }
        (void)body_start;

        u32 out_pos = 0;
        if (insert_pos > 0) {
            u32 c1 = insert_pos < dst_cap ? insert_pos : dst_cap;
            gs_mem_copy(dst + out_pos, src, c1);
            out_pos += c1;
        }
        for (u32 i = 0; i < g_cnt; i++) {
            const GuardEntry *ge = &g_guards[g_idxs[i]];
            if (is_multiline) {
                buf_append_ch((char *)dst, dst_cap, &out_pos, '\n');
                buf_append_bytes((char *)dst, dst_cap, &out_pos, indent, indent_len);
                buf_append_cstr((char *)dst, dst_cap, &out_pos, "requires ");
            } else {
                buf_append_cstr((char *)dst, dst_cap, &out_pos, " requires ");
            }
            buf_append_bytes((char *)dst, dst_cap, &out_pos, ge->guard, ge->guard_len);
        }
        if (insert_pos < src_len) {
            u32 rem = src_len - insert_pos;
            if (out_pos + rem < dst_cap) {
                gs_mem_copy(dst + out_pos, src + insert_pos, rem);
                out_pos += rem;
            }
        }
        dst[out_pos] = '\0';
        return out_pos;
    }
    u32 n = src_len < dst_cap ? src_len : dst_cap;
    gs_mem_copy(dst, src, n);
    dst[n] = '\0';
    return n;
}

static u32 run_wp_repair(const u8 *src, u32 src_len, int req_mode, int do_prune,
                         u8 *out_src, u32 out_cap) {
    g_guard_count = 0;
    g_pruned_count = 0;
    g_mode_used = MODE_CALLEE;
    if (!parse_program(src, src_len)) return 0;

    build_topo_order();
    int modes[3];
    int nmodes = 0;
    if (req_mode == MODE_AUTO) {
        modes[0] = MODE_CALLEE;
        modes[1] = MODE_ENSURES;
        modes[2] = MODE_BOTH;
        nmodes = 3;
    } else {
        modes[0] = req_mode;
        nmodes = 1;
    }

    for (int mi = 0; mi < nmodes; mi++) {
        int m = modes[mi];
        g_guard_count = 0;
        g_pruned_count = 0;
        for (u32 i = 0; i < g_fn_count; i++) {
            g_eff_req_cnt[i] = g_fns[i].req_count;
            for (u32 j = 0; j < g_fns[i].req_count; j++) g_eff_reqs[i][j] = g_fns[i].reqs[j];
        }
        u32 total_added = 0;
        for (u32 ti = 0; ti < g_topo_count; ti++) {
            total_added += synthesize_for_fn(g_topo_order[ti], m);
        }
        if (total_added > 0) {
            g_mode_used = m;
            if (do_prune && g_guard_count > 1) {
                prune_guards_backward();
            }
            /* Reconstruct repaired source from original with only active guards */
            u32 cur_len = src_len < out_cap ? src_len : out_cap;
            gs_mem_copy(g_src_work_a, src, cur_len);
            g_src_work_a[cur_len] = '\0';
            u8 *cur = g_src_work_a;
            u8 *nxt = g_src_work_b;
            for (u32 fi = 0; fi < g_fn_count; fi++) {
                i32 gidxs[MAX_GUARDS];
                u32 gc = 0;
                for (u32 gi = 0; gi < g_guard_count; gi++) {
                    if (g_guards[gi].active && g_guards[gi].fn_idx == (i32)fi) {
                        gidxs[gc++] = (i32)gi;
                    }
                }
                if (gc > 0) {
                    u32 nlen = inject_requires_into_fn(cur, cur_len,
                                                       g_fns[fi].name, g_fns[fi].name_len,
                                                       gidxs, gc, nxt, MAX_SRC_BYTES);
                    u8 *tmp = cur;
                    cur = nxt;
                    nxt = tmp;
                    cur_len = nlen;
                }
            }
            if (cur_len >= out_cap) cur_len = out_cap - 1;
            gs_mem_copy(out_src, cur, cur_len);
            out_src[cur_len] = '\0';
            return cur_len;
        }
    }
    return 0;
}

static const char *mode_method_str(int m) {
    if (m == MODE_CALLEE) return "interprocedural-callee-precondition-wp";
    if (m == MODE_ENSURES) return "pure-postcondition-wp-guard-synthesis";
    return "interprocedural-and-postcondition-wp";
}

/* ---------- Built-in Selftest ---------- */
static int run_selftest(void) {
    int pass = 0;
    u8 out_src[MAX_SRC_BYTES + 1];

    /* 1. Multi-hop callee propagation (A -> B -> C) with omitted return type */
    const char *t1 =
        "fn leaf(x: Int) requires x > 0 = x;\n"
        "fn mid(y: Int) = leaf(y - 1);\n"
        "fn top(z: Int) = mid(z + 2);\n";
    u32 l1 = run_wp_repair((const u8 *)t1, (u32)cstr_len(t1), MODE_CALLEE, 1, out_src, sizeof(out_src));
    if (l1 > 0 && g_guard_count >= 2) pass++;

    /* 2. Pure postcondition WP (ensures) + linear shift ((x - 5) >= 0 -> x >= 5) */
    const char *t2 =
        "fn f(x: Int) -> Int ensures result >= 0 = x - 5;\n";
    u32 l2 = run_wp_repair((const u8 *)t2, (u32)cstr_len(t2), MODE_ENSURES, 1, out_src, sizeof(out_src));
    if (l2 > 0) {
        int found = 0;
        for (u32 i = 0; i < g_guard_count; i++) {
            if (g_guards[i].active && str_eq_lit(g_guards[i].guard, g_guards[i].guard_len, "x >= 5")) found = 1;
        }
        if (found) pass++;
    }

    /* 3. Piecewise conditional WP (c ? t : e) */
    const char *t3 =
        "fn abs_ok(x: Int) -> Int ensures result >= 0 = (x >= 0 ? x : -x);\n";
    u32 l3 = run_wp_repair((const u8 *)t3, (u32)cstr_len(t3), MODE_ENSURES, 1, out_src, sizeof(out_src));
    if (l3 > 0 && g_guard_count >= 1) pass++;

    /* 4. Sound branch-discharge: existing `requires x >= 0` discharges `! (x >= 0) || ...` */
    const char *t4 =
        "fn helper(n: Int) -> Int requires n >= 10 = n;\n"
        "fn caller(x: Int) -> Int requires x >= 0 = x >= 0 ? helper(x) : 0;\n";
    u32 l4 = run_wp_repair((const u8 *)t4, (u32)cstr_len(t4), MODE_CALLEE, 1, out_src, sizeof(out_src));
    if (l4 > 0) {
        int found = 0;
        for (u32 i = 0; i < g_guard_count; i++) {
            if (g_guards[i].active && str_eq_lit(g_guards[i].guard, g_guards[i].guard_len, "x >= 10")) found = 1;
        }
        if (found) pass++;
    }

    /* 5. Greedy backward pruning: `x >= 10` implies `x >= 0` */
    const char *t5 =
        "fn g1(a: Int) -> Int requires a >= 0 = a;\n"
        "fn g2(b: Int) -> Int requires b >= 10 = b;\n"
        "fn both_c(x: Int) -> Int = g1(x) + g2(x);\n";
    u32 l5 = run_wp_repair((const u8 *)t5, (u32)cstr_len(t5), MODE_CALLEE, 1, out_src, sizeof(out_src));
    if (l5 > 0 && g_pruned_count >= 1) pass++;

    /* 6. Negative fail-closed: invalid syntax rejected */
    const char *t6 = "fn broken(x: Int) = (x + ;\n";
    u32 l6 = run_wp_repair((const u8 *)t6, (u32)cstr_len(t6), MODE_AUTO, 1, out_src, sizeof(out_src));
    if (l6 == 0 && g_parse_error) pass++;

    gs_arena_reset(&g_out);
    gs_arena_append_cstr(&g_out, "WP_REPAIR_V2_SELFTEST: ");
    gs_arena_append_i64_dec(&g_out, pass);
    gs_arena_append_cstr(&g_out, "/6 PASS\n");
    gs_sys_write_all(1, g_out.base, g_out.pos);
    return pass == 6 ? 0 : 1;
}

/* ---------- Entry point ---------- */
static i64 read_file_nofollow(const char *path, u8 *buf, u64 cap) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -1;
    if (gs_sys_fstat(fd, g_stat) != 0) {
        gs_sys_close(fd);
        return -1;
    }
    u32 mode = *(const u32 *)(g_stat + STAT_MODE_OFF);
    if ((mode & S_IFMT) != S_IFREG) {
        gs_sys_close(fd);
        return -1;
    }
    u64 fsz = *(const u64 *)(g_stat + STAT_SIZE_OFF);
    if (fsz > cap) {
        gs_sys_close(fd);
        return -2;
    }
    u64 total = 0;
    while (total < cap) {
        i64 r = gs_sys_read(fd, buf + total, cap - total);
        if (r < 0) {
            gs_sys_close(fd);
            return -1;
        }
        if (r == 0) break;
        total += (u64)r;
    }
    gs_sys_close(fd);
    buf[total] = '\0';
    return (i64)total;
}

static void emit_json_kv_sep(Arena *a, const char *k, const char *v, u64 vlen, int comma) {
    if (comma) gs_arena_append_u8(a, ',');
    gs_json_emit_kv_str(a, (const u8 *)k, cstr_len(k), (const u8 *)v, vlen);
}

static void emit_json_kv_i64_sep(Arena *a, const char *k, i64 v, int comma) {
    if (comma) gs_arena_append_u8(a, ',');
    gs_json_emit_kv_i64(a, (const u8 *)k, cstr_len(k), v);
}

static i64 main_entry(i64 argc, char **argv) {
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));

    if (argc < 2) {
        const char *msg = "usage: gs_native_wp_repair_core.elf [--selftest | [--mode auto|callee|ensures|both] [--fn name] [--no-prune] [--emit-source] <file.gs>]\n";
        gs_sys_write_all(2, msg, cstr_len(msg));
        return 3;
    }

    int req_mode = MODE_AUTO;
    int do_prune = 1;
    int emit_source = 0;
    const char *path = (const char *)0;
    g_filter_count = 0;

    for (i64 i = 1; i < argc; i++) {
        const char *a = argv[i];
        u64 alen = cstr_len(a);
        if (str_eq_lit(a, (u32)alen, "--selftest")) {
            return run_selftest();
        } else if (str_eq_lit(a, (u32)alen, "--no-prune")) {
            do_prune = 0;
        } else if (str_eq_lit(a, (u32)alen, "--emit-source")) {
            emit_source = 1;
        } else if (str_eq_lit(a, (u32)alen, "--json")) {
            emit_source = 0;
        } else if (str_eq_lit(a, (u32)alen, "--mode")) {
            if (i + 1 >= argc) return 3;
            const char *m = argv[++i];
            u64 ml = cstr_len(m);
            if (str_eq_lit(m, (u32)ml, "auto")) req_mode = MODE_AUTO;
            else if (str_eq_lit(m, (u32)ml, "callee")) req_mode = MODE_CALLEE;
            else if (str_eq_lit(m, (u32)ml, "ensures")) req_mode = MODE_ENSURES;
            else if (str_eq_lit(m, (u32)ml, "both")) req_mode = MODE_BOTH;
            else return 3;
        } else if (str_eq_lit(a, (u32)alen, "--fn")) {
            if (i + 1 >= argc) return 3;
            if (g_filter_count < MAX_TARGETS) {
                const char *fn = argv[++i];
                copy_str_clamp(g_filter_fns[g_filter_count], MAX_NAME, fn, (u32)cstr_len(fn), (u32 *)0);
                g_filter_count++;
            } else {
                i++;
            }
        } else if (a[0] == '-') {
            const char *msg = "error: unknown flag\n";
            gs_sys_write_all(2, msg, cstr_len(msg));
            return 3;
        } else {
            if (path) return 3;
            path = a;
        }
    }

    if (!path) return 3;

    i64 nbytes = read_file_nofollow(path, g_src_in, MAX_SRC_BYTES);
    if (nbytes < 0) {
        const char *msg = "error: failed to open regular non-symlink file\n";
        gs_sys_write_all(2, msg, cstr_len(msg));
        return 4;
    }

    TimeSpec t0, t1;
    t0.tv_sec = 0; t0.tv_nsec = 0;
    t1.tv_sec = 0; t1.tv_nsec = 0;
    gs_sys_clock_gettime(1, &t0);

    static u8 repaired_src[MAX_SRC_BYTES + 1];
    u32 rlen = run_wp_repair(g_src_in, (u32)nbytes, req_mode, do_prune, repaired_src, sizeof(repaired_src));

    gs_sys_clock_gettime(1, &t1);
    i64 elapsed_us = (t1.tv_sec - t0.tv_sec) * 1000000L + (t1.tv_nsec - t0.tv_nsec) / 1000L;
    if (elapsed_us < 0) elapsed_us = 0;

    if (emit_source) {
        if (rlen == 0) return g_parse_error ? 2 : 1;
        gs_sys_write_all(1, repaired_src, rlen);
        return 0;
    }

    u8 digest[32];
    u8 hex[65];
    if (rlen > 0) gs_sha256(repaired_src, rlen, digest);
    else gs_sha256(g_src_in, (u64)nbytes, digest);
    gs_hex_encode(digest, 32, hex);
    hex[64] = '\0';

    gs_arena_reset(&g_out);
    gs_arena_append_u8(&g_out, '{');
    emit_json_kv_sep(&g_out, "schema", "gs-code/native-wp-repair-v2", 27, 0);
    if (rlen > 0) {
        emit_json_kv_sep(&g_out, "status", "repaired", 8, 1);
    } else if (g_parse_error) {
        emit_json_kv_sep(&g_out, "status", "parse_error", 11, 1);
    } else {
        emit_json_kv_sep(&g_out, "status", "unrepaired", 10, 1);
    }
    emit_json_kv_sep(&g_out, "strategy", "pure-wp-precondition-synthesis", 30, 1);
    if (rlen > 0) {
        const char *mstr = mode_method_str(g_mode_used);
        emit_json_kv_sep(&g_out, "method", mstr, cstr_len(mstr), 1);
    }
    emit_json_kv_sep(&g_out, "semanticHash", (const char *)hex, 64, 1);
    emit_json_kv_i64_sep(&g_out, "elapsedUs", elapsed_us, 1);
    emit_json_kv_i64_sep(&g_out, "functionsParsed", (i64)g_fn_count, 1);

    /* injectedGuards */
    gs_arena_append_cstr(&g_out, ",\"injectedGuards\":[");
    u32 first = 1;
    for (u32 i = 0; i < g_guard_count; i++) {
        if (!g_guards[i].active) continue;
        if (!first) gs_arena_append_u8(&g_out, ',');
        first = 0;
        gs_arena_append_u8(&g_out, '{');
        emit_json_kv_sep(&g_out, "function", g_guards[i].fn_name, g_guards[i].fn_name_len, 0);
        emit_json_kv_sep(&g_out, "guard", g_guards[i].guard, g_guards[i].guard_len, 1);
        emit_json_kv_sep(&g_out, "origin", g_guards[i].origin, g_guards[i].origin_len, 1);
        gs_arena_append_u8(&g_out, '}');
    }
    gs_arena_append_u8(&g_out, ']');

    /* prunedGuards */
    gs_arena_append_cstr(&g_out, ",\"prunedGuards\":[");
    for (u32 i = 0; i < g_pruned_count; i++) {
        if (i > 0) gs_arena_append_u8(&g_out, ',');
        gs_arena_append_u8(&g_out, '{');
        emit_json_kv_sep(&g_out, "function", g_pruned[i].fn_name, g_pruned[i].fn_name_len, 0);
        emit_json_kv_sep(&g_out, "guard", g_pruned[i].guard, g_pruned[i].guard_len, 1);
        emit_json_kv_sep(&g_out, "origin", g_pruned[i].origin, g_pruned[i].origin_len, 1);
        gs_arena_append_u8(&g_out, '}');
    }
    gs_arena_append_u8(&g_out, ']');

    if (rlen > 0) {
        gs_arena_append_cstr(&g_out, ",\"source\":");
        gs_json_emit_str(&g_out, repaired_src, rlen);
    }
    gs_arena_append_cstr(&g_out, "}\n");

    gs_arena_reset(&g_jscratch);
    if (gs_json_validate_strict(g_out.base, g_out.pos - 1, &g_jscratch) != 0) {
        const char *msg = "error: internal JSON validation failed\n";
        gs_sys_write_all(2, msg, cstr_len(msg));
        return 2;
    }
    gs_sys_write_all(1, g_out.base, g_out.pos);
    if (rlen > 0) return 0;
    return g_parse_error ? 2 : 1;
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call c_start_entry\n"
    "  mov %rax, %rdi\n"
    "  call gs_sys_exit_group\n"
);

i64 c_start_entry(i64 argc, char **argv) {
    return main_entry(argc, argv);
}
