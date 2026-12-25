/*
 * gs_generate_docs.c — Standalone Zero-Libc Documentation Generator & Drift Gate
 *
 * Replaces the remaining Node.js call in scripts/generate-docs.sh:
 *   1. Parses docs/vision.json strictly (O_NOFOLLOW) and renders docs/VISION.md
 *      byte-identically to src/vision.mjs.
 *   2. Verifies docs/generated/<name>.md and gs-agent.json exist (O_NOFOLLOW), are
 *      non-empty regular files, and carry canonical generated markers.
 *   3. In --check mode, fails non-zero if on-disk docs/VISION.md drifts by even
 *      a single byte from docs/vision.json.
 *   4. In default mode, writes docs/VISION.md only if needed (no needless churn).
 *
 * Zero libc, zero Node.js, zero Python, INTERP=0 DYN_SEC=0 NEEDED=0, DET=true.
 * Links selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.o.
 */

typedef unsigned char  u8;
typedef unsigned short u16;
typedef unsigned int   u32;
typedef unsigned long  u64;
typedef long           i64;

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} Arena;

extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

extern void gs_arena_init(Arena *a, u8 *base, u64 cap);
extern i64 gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64 gs_cstr_len(const char *s);
extern i64 gs_arena_append_bytes(Arena *a, const u8 *src, u64 len);
extern i64 gs_arena_append_u8(Arena *a, u8 ch);
extern i64 gs_arena_append_cstr(Arena *a, const char *s);
extern i64 gs_arena_append_i64_dec(Arena *a, i64 val);

extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD     (-100)
#define O_RDONLY     0
#define O_WRONLY     1
#define O_CREAT      0100
#define O_TRUNC      01000
#define O_NOFOLLOW   0400000
#define O_CLOEXEC    02000000

#define S_IFMT       0170000
#define S_IFREG      0100000

static u8 g_in_buf[262144];
static u8 g_disk_buf[262144];
static u8 g_out_buf[262144];
static u8 g_str_buf[131072];
static u8 g_stat_buf[256];

static void put_s(const char *s) {
    (void)gs_sys_write_all(1, s, gs_cstr_len(s));
}

static void err_s(const char *s) {
    (void)gs_sys_write_all(2, s, gs_cstr_len(s));
}

static int cstr_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    return la == lb && gs_mem_eq((const u8 *)a, (const u8 *)b, la) == 1;
}

static int buf_has_substr(const u8 *buf, u64 len, const char *sub) {
    u64 slen = gs_cstr_len(sub);
    if (slen == 0 || slen > len) return 0;
    for (u64 i = 0; i + slen <= len; i++) {
        if (gs_mem_eq(buf + i, (const u8 *)sub, slen) == 1) return 1;
    }
    return 0;
}

static int is_reg_file(const u8 *st) {
    u32 mode = 0;
    mode |= (u32)st[24];
    mode |= ((u32)st[25]) << 8;
    mode |= ((u32)st[26]) << 16;
    mode |= ((u32)st[27]) << 24;
    return (mode & S_IFMT) == S_IFREG;
}

static i64 read_file_nofollow(const char *path, u8 *buf, u64 cap) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -1;
    if (gs_sys_fstat(fd, g_stat_buf) != 0 || !is_reg_file(g_stat_buf)) {
        (void)gs_sys_close(fd);
        return -2;
    }
    u64 total = 0;
    while (total < cap) {
        i64 n = gs_sys_read(fd, buf + total, cap - total);
        if (n < 0) { (void)gs_sys_close(fd); return -3; }
        if (n == 0) break;
        total += (u64)n;
    }
    if (total == cap) {
        u8 extra = 0;
        if (gs_sys_read(fd, &extra, 1) > 0) {
            (void)gs_sys_close(fd);
            return -4;
        }
    }
    (void)gs_sys_close(fd);
    return (i64)total;
}

static int write_file_nofollow(const char *path, const u8 *buf, u64 len) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW | O_CLOEXEC, 0644);
    if (fd < 0) return -1;
    i64 rc = gs_sys_write_all(fd, buf, len);
    (void)gs_sys_close(fd);
    return (rc == 0) ? 0 : -2;
}

static int join_path(char *out, u64 cap, const char *root, const char *rel) {
    u64 lr = gs_cstr_len(root);
    u64 ll = gs_cstr_len(rel);
    if (lr + 1 + ll + 1 > cap) return -1;
    for (u64 i = 0; i < lr; i++) out[i] = root[i];
    u64 pos = lr;
    if (pos > 0 && out[pos - 1] != '/') out[pos++] = '/';
    for (u64 i = 0; i < ll; i++) out[pos++] = rel[i];
    out[pos] = 0;
    return 0;
}

/* Minimal strict JSON cursor for docs/vision.json */
typedef struct {
    const u8 *s;
    u64 len;
    u64 pos;
} JCur;

static void j_ws(JCur *c) {
    while (c->pos < c->len) {
        u8 ch = c->s[c->pos];
        if (ch == ' ' || ch == '\t' || ch == '\n' || ch == '\r') c->pos++;
        else break;
    }
}

static int j_hex(u8 ch) {
    if (ch >= '0' && ch <= '9') return (int)(ch - '0');
    if (ch >= 'a' && ch <= 'f') return (int)(ch - 'a' + 10);
    if (ch >= 'A' && ch <= 'F') return (int)(ch - 'A' + 10);
    return -1;
}

static int j_append_utf8(Arena *a, u32 cp) {
    if (cp <= 0x7F) return gs_arena_append_u8(a, (u8)cp);
    if (cp <= 0x7FF) {
        if (gs_arena_append_u8(a, (u8)(0xC0 | (cp >> 6))) != 0) return -1;
        return gs_arena_append_u8(a, (u8)(0x80 | (cp & 0x3F)));
    }
    if (gs_arena_append_u8(a, (u8)(0xE0 | (cp >> 12))) != 0) return -1;
    if (gs_arena_append_u8(a, (u8)(0x80 | ((cp >> 6) & 0x3F))) != 0) return -1;
    return gs_arena_append_u8(a, (u8)(0x80 | (cp & 0x3F)));
}

static int j_parse_str(JCur *c, Arena *out) {
    j_ws(c);
    if (c->pos >= c->len || c->s[c->pos] != '"') return -1;
    c->pos++;
    while (c->pos < c->len) {
        u8 ch = c->s[c->pos++];
        if (ch == '"') return 0;
        if (ch == '\\') {
            if (c->pos >= c->len) return -1;
            u8 esc = c->s[c->pos++];
            if (esc == '"' || esc == '\\' || esc == '/') {
                if (gs_arena_append_u8(out, esc) != 0) return -1;
            } else if (esc == 'n') {
                if (gs_arena_append_u8(out, '\n') != 0) return -1;
            } else if (esc == 'r') {
                if (gs_arena_append_u8(out, '\r') != 0) return -1;
            } else if (esc == 't') {
                if (gs_arena_append_u8(out, '\t') != 0) return -1;
            } else if (esc == 'u') {
                if (c->pos + 4 > c->len) return -1;
                u32 cp = 0;
                for (int k = 0; k < 4; k++) {
                    int h = j_hex(c->s[c->pos++]);
                    if (h < 0) return -1;
                    cp = (cp << 4) | (u32)h;
                }
                if (j_append_utf8(out, cp) != 0) return -1;
            } else {
                return -1;
            }
        } else {
            if (gs_arena_append_u8(out, ch) != 0) return -1;
        }
    }
    return -1;
}

static int j_skip_val(JCur *c) {
    j_ws(c);
    if (c->pos >= c->len) return -1;
    u8 ch = c->s[c->pos];
    if (ch == '"') {
        Arena tmp;
        gs_arena_init(&tmp, g_str_buf, sizeof(g_str_buf));
        return j_parse_str(c, &tmp);
    }
    if (ch == '[') {
        c->pos++;
        j_ws(c);
        if (c->pos < c->len && c->s[c->pos] == ']') { c->pos++; return 0; }
        for (;;) {
            if (j_skip_val(c) != 0) return -1;
            j_ws(c);
            if (c->pos >= c->len) return -1;
            if (c->s[c->pos] == ']') { c->pos++; return 0; }
            if (c->s[c->pos] != ',') return -1;
            c->pos++;
        }
    }
    if (ch == '{') {
        c->pos++;
        j_ws(c);
        if (c->pos < c->len && c->s[c->pos] == '}') { c->pos++; return 0; }
        for (;;) {
            Arena tmp;
            gs_arena_init(&tmp, g_str_buf, sizeof(g_str_buf));
            if (j_parse_str(c, &tmp) != 0) return -1;
            j_ws(c);
            if (c->pos >= c->len || c->s[c->pos] != ':') return -1;
            c->pos++;
            if (j_skip_val(c) != 0) return -1;
            j_ws(c);
            if (c->pos >= c->len) return -1;
            if (c->s[c->pos] == '}') { c->pos++; return 0; }
            if (c->s[c->pos] != ',') return -1;
            c->pos++;
        }
    }
    while (c->pos < c->len) {
        u8 d = c->s[c->pos];
        if (d == ',' || d == '}' || d == ']' || d == ' ' || d == '\n' || d == '\r' || d == '\t') break;
        c->pos++;
    }
    return 0;
}

static int j_find_key(const u8 *json, u64 len, const char *target, JCur *out) {
    JCur c = { json, len, 0 };
    j_ws(&c);
    if (c.pos >= c.len || c.s[c.pos] != '{') return -1;
    c.pos++;
    for (;;) {
        j_ws(&c);
        if (c.pos >= c.len) return -1;
        if (c.s[c.pos] == '}') return -1;
        Arena key;
        gs_arena_init(&key, g_str_buf, sizeof(g_str_buf));
        if (j_parse_str(&c, &key) != 0) return -1;
        j_ws(&c);
        if (c.pos >= c.len || c.s[c.pos] != ':') return -1;
        c.pos++;
        u64 tlen = gs_cstr_len(target);
        if (key.pos == tlen && gs_mem_eq(key.base, (const u8 *)target, tlen) == 1) {
            j_ws(&c);
            *out = c;
            return 0;
        }
        if (j_skip_val(&c) != 0) return -1;
        j_ws(&c);
        if (c.pos >= c.len) return -1;
        if (c.s[c.pos] == '}') return -1;
        if (c.s[c.pos] != ',') return -1;
        c.pos++;
    }
}

static int append_str_field(Arena *out, const u8 *json, u64 len, const char *key) {
    JCur c;
    if (j_find_key(json, len, key, &c) != 0) return -1;
    return j_parse_str(&c, out);
}

static int append_pair_section(Arena *out, const u8 *json, u64 len, const char *key, const char *title) {
    JCur c;
    if (j_find_key(json, len, key, &c) != 0) return -1;
    j_ws(&c);
    if (c.pos >= c.len || c.s[c.pos] != '[') return -1;
    c.pos++;
    if (gs_arena_append_cstr(out, "## ") != 0) return -1;
    if (gs_arena_append_cstr(out, title) != 0) return -1;
    if (gs_arena_append_cstr(out, "\n\n") != 0) return -1;
    j_ws(&c);
    if (c.pos < c.len && c.s[c.pos] == ']') return 0;
    for (;;) {
        j_ws(&c);
        if (c.pos >= c.len || c.s[c.pos] != '[') return -1;
        c.pos++;
        if (gs_arena_append_cstr(out, "### ") != 0) return -1;
        if (j_parse_str(&c, out) != 0) return -1;
        if (gs_arena_append_cstr(out, "\n\n") != 0) return -1;
        j_ws(&c);
        if (c.pos >= c.len || c.s[c.pos] != ',') return -1;
        c.pos++;
        if (j_parse_str(&c, out) != 0) return -1;
        if (gs_arena_append_cstr(out, "\n\n") != 0) return -1;
        j_ws(&c);
        if (c.pos >= c.len || c.s[c.pos] != ']') return -1;
        c.pos++;
        j_ws(&c);
        if (c.pos >= c.len) return -1;
        if (c.s[c.pos] == ']') { c.pos++; return 0; }
        if (c.s[c.pos] != ',') return -1;
        c.pos++;
    }
}

static int append_metrics_section(Arena *out, const u8 *json, u64 len) {
    JCur c;
    if (j_find_key(json, len, "metrics", &c) != 0) return -1;
    j_ws(&c);
    if (c.pos >= c.len || c.s[c.pos] != '[') return -1;
    c.pos++;
    if (gs_arena_append_cstr(out, "## Success metrics\n\n") != 0) return -1;
    j_ws(&c);
    if (c.pos < c.len && c.s[c.pos] == ']') return gs_arena_append_u8(out, '\n');
    for (;;) {
        if (gs_arena_append_cstr(out, "- ") != 0) return -1;
        if (j_parse_str(&c, out) != 0) return -1;
        if (gs_arena_append_u8(out, '\n') != 0) return -1;
        j_ws(&c);
        if (c.pos >= c.len) return -1;
        if (c.s[c.pos] == ']') { c.pos++; return gs_arena_append_u8(out, '\n'); }
        if (c.s[c.pos] != ',') return -1;
        c.pos++;
    }
}

static int render_vision_md(const u8 *json, u64 jlen, Arena *out) {
    if (gs_arena_append_cstr(out, "# ") != 0) return -1;
    if (append_str_field(out, json, jlen, "title") != 0) return -1;
    if (gs_arena_append_cstr(out,
        "\n\n<!-- Generated from docs/vision.json by scripts/generate-docs.mjs. Edit the canonical JSON, not this file. -->\n\n## Mission\n\n") != 0) return -1;
    if (append_str_field(out, json, jlen, "mission") != 0) return -1;
    if (gs_arena_append_cstr(out, "\n\n## Compact guidance for agents\n\n") != 0) return -1;
    if (append_str_field(out, json, jlen, "agentSummary") != 0) return -1;
    if (gs_arena_append_cstr(out, "\n\n") != 0) return -1;
    if (append_pair_section(out, json, jlen, "principles", "Foundational principles") != 0) return -1;
    if (append_pair_section(out, json, jlen, "milestones", "Acceptance milestones") != 0) return -1;
    if (append_pair_section(out, json, jlen, "boundaries", "Scope and engineering discipline") != 0) return -1;
    if (append_metrics_section(out, json, jlen) != 0) return -1;
    return gs_arena_append_cstr(out,
        "## Related documents\n\n"
        "- [Development roadmap](ROADMAP.md): current priorities and implementation evidence.\n"
        "- [Architecture](ARCHITECTURE.md): mechanisms and technical boundaries.\n"
        "- [Evolution Protocol](EVOLUTION.md): reproducible research and knowledge exchange.\n"
        "- [Agent guide](../AGENTS.md): engineering entry point.\n"
        "- [Generated implementation reference](generated/index.md): current capabilities.\n");
}

static int c_main(int argc, char **argv) {
    const char *root = ".";
    int check_only = 0;

    for (int i = 1; i < argc; i++) {
        if (cstr_eq(argv[i], "--check")) {
            check_only = 1;
        } else if (cstr_eq(argv[i], "--root") && i + 1 < argc) {
            root = argv[++i];
        } else if (cstr_eq(argv[i], "--help") || cstr_eq(argv[i], "-h")) {
            put_s("usage: gs_generate_docs.elf [--root <dir>] [--check]\n");
            return 0;
        } else {
            err_s("ERR: unknown argument\n");
            return 2;
        }
    }

    char path[1024];
    if (join_path(path, sizeof(path), root, "docs/vision.json") != 0) return 1;
    i64 jlen = read_file_nofollow(path, g_in_buf, sizeof(g_in_buf));
    if (jlen <= 0) { err_s("ERR: cannot read docs/vision.json\n"); return 1; }

    Arena out;
    gs_arena_init(&out, g_out_buf, sizeof(g_out_buf));
    if (render_vision_md(g_in_buf, (u64)jlen, &out) != 0) {
        err_s("ERR: failed to render docs/VISION.md from docs/vision.json\n");
        return 1;
    }

    if (join_path(path, sizeof(path), root, "docs/VISION.md") != 0) return 1;
    i64 dlen = read_file_nofollow(path, g_disk_buf, sizeof(g_disk_buf));
    int vision_match = (dlen > 0 && (u64)dlen == out.pos && gs_mem_eq(g_disk_buf, out.base, out.pos) == 1);
    int vision_wrote = 0;

    if (!vision_match) {
        if (check_only) {
            err_s("ERR: docs/VISION.md drift detected vs docs/vision.json\n");
            return 1;
        }
        if (write_file_nofollow(path, out.base, out.pos) != 0) {
            err_s("ERR: failed to write docs/VISION.md\n");
            return 1;
        }
        vision_wrote = 1;
    }

    static const char *const GEN_FILES[] = {
        "docs/generated/index.md",
        "docs/generated/providers.md",
        "docs/generated/http-wallet.md",
        "docs/generated/python-wallet.md",
        "docs/generated/wallet.md",
        "gs-agent.json",
    };
    static const char *const GEN_MARKERS[] = {
        "<!-- Generated by GS Code.",
        "<!-- Generated by GS Code.",
        "<!-- Generated by GS Code.",
        "<!-- Generated by GS Code.",
        "<!-- Generated by GS Code.",
        "\"schema\": \"gs-code/agent-guide-v1\"",
    };

    int checked = 0;
    for (u64 i = 0; i < sizeof(GEN_FILES) / sizeof(GEN_FILES[0]); i++) {
        if (join_path(path, sizeof(path), root, GEN_FILES[i]) != 0) return 1;
        i64 flen = read_file_nofollow(path, g_disk_buf, sizeof(g_disk_buf));
        if (flen <= 0 || !buf_has_substr(g_disk_buf, (u64)flen, GEN_MARKERS[i])) {
            err_s("ERR: missing or invalid generated artifact: ");
            err_s(GEN_FILES[i]);
            err_s("\n");
            return 1;
        }
        checked++;
    }

    u8 digest[32];
    u8 hex[65];
    gs_sha256(out.base, out.pos, digest);
    gs_hex_encode(digest, 32, hex);
    hex[64] = 0;

    Arena msg;
    gs_arena_init(&msg, g_in_buf, sizeof(g_in_buf));
    (void)gs_arena_append_cstr(&msg, "{\"ok\":true,\"mode\":\"");
    (void)gs_arena_append_cstr(&msg, check_only ? "check" : "generate");
    (void)gs_arena_append_cstr(&msg, "\",\"visionBytes\":");
    (void)gs_arena_append_i64_dec(&msg, (i64)out.pos);
    (void)gs_arena_append_cstr(&msg, ",\"visionExact\":true,\"visionWrote\":");
    (void)gs_arena_append_cstr(&msg, vision_wrote ? "true" : "false");
    (void)gs_arena_append_cstr(&msg, ",\"visionSha256\":\"");
    (void)gs_arena_append_bytes(&msg, hex, 64);
    (void)gs_arena_append_cstr(&msg, "\",\"artifactsChecked\":");
    (void)gs_arena_append_i64_dec(&msg, (i64)checked);
    (void)gs_arena_append_cstr(&msg, ",\"zeroNode\":1,\"oNoFollow\":1}\n");
    (void)gs_sys_write_all(1, msg.base, msg.pos);
    return 0;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %edi\n"
    "  lea 8(%rsp), %rsi\n"
    "  andq $-16, %rsp\n"
    "  call c_main\n"
    "  mov %eax, %edi\n"
    "  call gs_sys_exit_group\n"
);

__attribute__((used))
static int (*volatile _keep_c_main)(int, char **) = c_main;
