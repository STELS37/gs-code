/*
 * gs_verify_examples_manifests.c — Standalone Zero-Libc Examples Manifest Validator
 *
 * Replaces pure-logic manifest validation from scripts/generate-docs.mjs:
 * scans <root>/examples/<name>/gs-code.json and verifies:
 *   1. Valid JSON object syntax (strict lexer + structural parser)
 *   2. Non-empty "schema" starting with "gs-code/"
 *   3. When "documentation" is present: directory name matches ^[a-z0-9][a-z0-9-]*$
 *      and is not reserved ("index" or "providers")
 *   4. When "target" is present: referenced relative path exists
 *   5. When "contracts" is present: "specification" and "bindings" paths exist
 *      and parse as valid JSON objects
 *   6. When "components" is present (workspace-v1): every component "manifest"
 *      path exists and parses as valid JSON
 * Zero libc, zero Node.js, zero Python, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Usage:
 *   gs_verify_examples_manifests.elf [--root <dir>]
 *   gs_verify_examples_manifests.elf --check-elf64 <file>
 *   gs_verify_examples_manifests.elf --sha256 <file>
 */

typedef unsigned char      u8;
typedef unsigned short     u16;
typedef unsigned int       u32;
typedef unsigned long      u64;
typedef long               i64;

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
extern i64 gs_sys_getdents64(i64 fd, void *buf, u64 count);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

extern void gs_arena_init(Arena *a, u8 *base, u64 cap);
extern void gs_mem_copy(u8 *dst, const u8 *src, u64 len);
extern i64 gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64 gs_cstr_len(const char *s);
extern i64 gs_arena_append_u8(Arena *a, u8 ch);
extern i64 gs_arena_append_cstr(Arena *a, const char *s);
extern i64 gs_arena_append_i64_dec(Arena *a, i64 val);

extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD        (-100)
#define O_RDONLY        0
#define O_DIRECTORY     0200000
#define O_CLOEXEC       0x80000
#define O_NOFOLLOW        0x20000
#define S_IFMT          0170000
#define S_IFREG         0100000
#define STAT_MODE_OFF   24
#define STAT_SIZE_OFF   48
#define PT_LOAD         1U
#define PT_DYNAMIC      2U
#define PT_INTERP       3U
#define MAX_HDR_BYTES   4096U
#define MAX_FILE_BYTES  (4U * 1024U * 1024U)
#define MAX_JSON_BYTES  262144U
#define MAX_PATH        1024

static u8 g_hdr[MAX_HDR_BYTES];
static u8 g_stat[144];
static u8 g_dent[16384];
static u8 g_json[MAX_JSON_BYTES];
static u8 g_sub_json[MAX_JSON_BYTES];
static u8 g_out_buf[16384];
static Arena g_out;

static u64 g_manifests = 0;
static u64 g_documented = 0;
static u64 g_contracts = 0;
static u64 g_components = 0;
static u64 g_failed = 0;

static u16 rd_u16(const u8 *p) { return (u16)((u16)p[0] | ((u16)p[1] << 8)); }
static u32 rd_u32(const u8 *p) {
    return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
}
static u64 rd_u64(const u8 *p) {
    return (u64)rd_u32(p) | ((u64)rd_u32(p + 4) << 32);
}

static int str_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return (int)gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}

static int starts_with(const char *s, const char *pfx) {
    u64 sl = gs_cstr_len(s);
    u64 pl = gs_cstr_len(pfx);
    if (sl < pl) return 0;
    return (int)gs_mem_eq((const u8 *)s, (const u8 *)pfx, pl);
}

static int join_path(char *dst, u64 cap, const char *dir, const char *name) {
    u64 dl = gs_cstr_len(dir);
    u64 nl = gs_cstr_len(name);
    while (dl > 1 && dir[dl - 1] == '/') dl--;
    int need_slash = !(dl == 1 && dir[0] == '/');
    if (dl + (u64)need_slash + nl + 1 > cap) return -1;
    gs_mem_copy((u8 *)dst, (const u8 *)dir, dl);
    u64 pos = dl;
    if (need_slash) dst[pos++] = '/';
    gs_mem_copy((u8 *)(dst + pos), (const u8 *)name, nl);
    pos += nl;
    dst[pos] = '\0';
    return 0;
}

static int path_exists(const char *path) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return 0;
    u32 mt = (gs_sys_fstat(fd, g_stat) == 0) ? (rd_u32(g_stat + STAT_MODE_OFF) & S_IFMT) : 0;
    int ok = (mt == S_IFREG || mt == 0040000U);
    gs_sys_close(fd);
    return ok;
}

static i64 read_file(const char *path, u8 *buf, u64 max_len) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -1;
    if (gs_sys_fstat(fd, g_stat) != 0) {
        gs_sys_close(fd);
        return -1;
    }
    u32 mode = rd_u32(g_stat + STAT_MODE_OFF);
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if ((mode & S_IFMT) != S_IFREG || sz >= max_len) {
        gs_sys_close(fd);
        return -1;
    }
    u64 got = 0;
    while (got < sz) {
        i64 n = gs_sys_read(fd, buf + got, sz - got);
        if (n <= 0) {
            gs_sys_close(fd);
            return -1;
        }
        got += (u64)n;
    }
    gs_sys_close(fd);
    buf[got] = 0;
    return (i64)got;
}

static int check_elf64_file(const char *path) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return 0;
    if (gs_sys_fstat(fd, g_stat) != 0) { gs_sys_close(fd); return 0; }
    u32 mode = rd_u32(g_stat + STAT_MODE_OFF);
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if ((mode & S_IFMT) != S_IFREG || sz < 64) { gs_sys_close(fd); return 0; }
    u64 want = sz < MAX_HDR_BYTES ? sz : MAX_HDR_BYTES;
    u64 got = 0;
    while (got < want) {
        i64 n = gs_sys_read(fd, g_hdr + got, want - got);
        if (n <= 0) { gs_sys_close(fd); return 0; }
        got += (u64)n;
    }
    gs_sys_close(fd);
    if (g_hdr[0] != 0x7f || g_hdr[1] != 'E' || g_hdr[2] != 'L' || g_hdr[3] != 'F') return 0;
    if (g_hdr[4] != 2 || g_hdr[5] != 1) return 0;
    if (rd_u16(g_hdr + 18) != 62) return 0;
    u64 phoff = rd_u64(g_hdr + 32);
    u16 phentsize = rd_u16(g_hdr + 54);
    u16 phnum = rd_u16(g_hdr + 56);
    if (phentsize < 56 || phnum == 0) return 0;
    if (phoff + (u64)phentsize * (u64)phnum > got) return 0;
    int has_load = 0, has_interp = 0, has_dyn = 0;
    for (u16 i = 0; i < phnum; i++) {
        u32 ptype = rd_u32(g_hdr + phoff + (u64)i * (u64)phentsize);
        if (ptype == PT_LOAD) has_load = 1;
        else if (ptype == PT_INTERP) has_interp = 1;
        else if (ptype == PT_DYNAMIC) has_dyn = 1;
    }
    return has_load && !has_interp && !has_dyn;
}

static int sha256_file_cmd(const char *path) {
    static u8 fbuf[MAX_FILE_BYTES];
    i64 sz = read_file(path, fbuf, MAX_FILE_BYTES);
    if (sz < 0) return 1;
    u8 digest[32], hex[65];
    gs_sha256(fbuf, (u64)sz, digest);
    gs_hex_encode(digest, 32, hex);
    hex[64] = '\0';
    gs_arena_append_cstr(&g_out, (const char *)hex);
    gs_arena_append_u8(&g_out, '\n');
    gs_sys_write_all(1, g_out.base, g_out.pos);
    return 0;
}

/* ---- Strict minimal JSON validator + top-level key lookup ---- */
typedef struct {
    const u8 *s;
    u64 len;
    u64 p;
    int depth;
} JParse;

static void j_ws(JParse *jp) {
    while (jp->p < jp->len) {
        u8 c = jp->s[jp->p];
        if (c == ' ' || c == '\t' || c == '\r' || c == '\n') jp->p++;
        else break;
    }
}

static int j_str(JParse *jp, u64 *out_start, u64 *out_end) {
    if (jp->p >= jp->len || jp->s[jp->p] != '"') return 0;
    jp->p++;
    u64 start = jp->p;
    while (jp->p < jp->len) {
        u8 c = jp->s[jp->p++];
        if (c == '"') {
            if (out_start) *out_start = start;
            if (out_end) *out_end = jp->p - 1;
            return 1;
        }
        if (c == '\\') {
            if (jp->p >= jp->len) return 0;
            u8 e = jp->s[jp->p++];
            if (e == '"' || e == '\\' || e == '/' || e == 'b' || e == 'f' || e == 'n' || e == 'r' || e == 't') {
                continue;
            }
            if (e == 'u') {
                if (jp->p + 4 > jp->len) return 0;
                for (int k = 0; k < 4; k++) {
                    u8 h = jp->s[jp->p++];
                    int ok = (h >= '0' && h <= '9') || (h >= 'a' && h <= 'f') || (h >= 'A' && h <= 'F');
                    if (!ok) return 0;
                }
                continue;
            }
            return 0;
        }
        if (c < 0x20) return 0;
    }
    return 0;
}

static int j_val(JParse *jp);

static int j_obj(JParse *jp) {
    if (jp->depth > 64 || jp->p >= jp->len || jp->s[jp->p] != '{') return 0;
    jp->depth++;
    jp->p++;
    j_ws(jp);
    if (jp->p < jp->len && jp->s[jp->p] == '}') {
        jp->p++;
        jp->depth--;
        return 1;
    }
    for (;;) {
        j_ws(jp);
        if (!j_str(jp, 0, 0)) return 0;
        j_ws(jp);
        if (jp->p >= jp->len || jp->s[jp->p] != ':') return 0;
        jp->p++;
        if (!j_val(jp)) return 0;
        j_ws(jp);
        if (jp->p >= jp->len) return 0;
        if (jp->s[jp->p] == ',') { jp->p++; continue; }
        if (jp->s[jp->p] == '}') { jp->p++; jp->depth--; return 1; }
        return 0;
    }
}

static int j_arr(JParse *jp) {
    if (jp->depth > 64 || jp->p >= jp->len || jp->s[jp->p] != '[') return 0;
    jp->depth++;
    jp->p++;
    j_ws(jp);
    if (jp->p < jp->len && jp->s[jp->p] == ']') {
        jp->p++;
        jp->depth--;
        return 1;
    }
    for (;;) {
        if (!j_val(jp)) return 0;
        j_ws(jp);
        if (jp->p >= jp->len) return 0;
        if (jp->s[jp->p] == ',') { jp->p++; continue; }
        if (jp->s[jp->p] == ']') { jp->p++; jp->depth--; return 1; }
        return 0;
    }
}

static int j_num(JParse *jp) {
    if (jp->p < jp->len && jp->s[jp->p] == '-') jp->p++;
    if (jp->p >= jp->len || jp->s[jp->p] < '0' || jp->s[jp->p] > '9') return 0;
    if (jp->s[jp->p] == '0') jp->p++;
    else { while (jp->p < jp->len && jp->s[jp->p] >= '0' && jp->s[jp->p] <= '9') jp->p++; }
    if (jp->p < jp->len && jp->s[jp->p] == '.') {
        jp->p++;
        if (jp->p >= jp->len || jp->s[jp->p] < '0' || jp->s[jp->p] > '9') return 0;
        while (jp->p < jp->len && jp->s[jp->p] >= '0' && jp->s[jp->p] <= '9') jp->p++;
    }
    if (jp->p < jp->len && (jp->s[jp->p] == 'e' || jp->s[jp->p] == 'E')) {
        jp->p++;
        if (jp->p < jp->len && (jp->s[jp->p] == '+' || jp->s[jp->p] == '-')) jp->p++;
        if (jp->p >= jp->len || jp->s[jp->p] < '0' || jp->s[jp->p] > '9') return 0;
        while (jp->p < jp->len && jp->s[jp->p] >= '0' && jp->s[jp->p] <= '9') jp->p++;
    }
    return 1;
}

static int j_lit(JParse *jp, const char *lit) {
    u64 l = gs_cstr_len(lit);
    if (jp->p + l > jp->len) return 0;
    if (!gs_mem_eq(jp->s + jp->p, (const u8 *)lit, l)) return 0;
    jp->p += l;
    return 1;
}

static int j_val(JParse *jp) {
    j_ws(jp);
    if (jp->p >= jp->len) return 0;
    u8 c = jp->s[jp->p];
    if (c == '"') return j_str(jp, 0, 0);
    if (c == '{') return j_obj(jp);
    if (c == '[') return j_arr(jp);
    if (c == 't') return j_lit(jp, "true");
    if (c == 'f') return j_lit(jp, "false");
    if (c == 'n') return j_lit(jp, "null");
    if (c == '-' || (c >= '0' && c <= '9')) return j_num(jp);
    return 0;
}

static int json_is_valid_object(const u8 *buf, u64 len) {
    JParse jp = { buf, len, 0, 0 };
    j_ws(&jp);
    if (!j_obj(&jp)) return 0;
    j_ws(&jp);
    return jp.p == jp.len;
}

/* Find a direct child key inside an object span [obj_start, obj_end). Returns value span. */
static int obj_find_key(const u8 *buf, u64 obj_start, u64 obj_end, const char *key,
                        u64 *val_start, u64 *val_end) {
    JParse jp = { buf, obj_end, obj_start, 0 };
    j_ws(&jp);
    if (jp.p >= obj_end || buf[jp.p] != '{') return 0;
    jp.p++;
    u64 klen = gs_cstr_len(key);
    j_ws(&jp);
    if (jp.p < obj_end && buf[jp.p] == '}') return 0;
    for (;;) {
        j_ws(&jp);
        u64 ks = 0, ke = 0;
        if (!j_str(&jp, &ks, &ke)) return 0;
        j_ws(&jp);
        if (jp.p >= obj_end || buf[jp.p] != ':') return 0;
        jp.p++;
        j_ws(&jp);
        u64 vs = jp.p;
        if (!j_val(&jp)) return 0;
        u64 ve = jp.p;
        if ((ke - ks) == klen && gs_mem_eq(buf + ks, (const u8 *)key, klen)) {
            *val_start = vs;
            *val_end = ve;
            return 1;
        }
        j_ws(&jp);
        if (jp.p >= obj_end) return 0;
        if (buf[jp.p] == ',') { jp.p++; continue; }
        return 0;
    }
}

static int span_to_cstr(const u8 *buf, u64 vs, u64 ve, char *out, u64 cap) {
    if (ve < vs + 2 || buf[vs] != '"' || buf[ve - 1] != '"') return 0;
    u64 slen = (ve - 1) - (vs + 1);
    if (slen + 1 > cap) return 0;
    gs_mem_copy((u8 *)out, buf + vs + 1, slen);
    out[slen] = '\0';
    return 1;
}

static int valid_doc_dir_name(const char *name) {
    u64 len = gs_cstr_len(name);
    if (len == 0) return 0;
    if (str_eq(name, "index") || str_eq(name, "providers")) return 0;
    u8 c0 = (u8)name[0];
    if (!((c0 >= 'a' && c0 <= 'z') || (c0 >= '0' && c0 <= '9'))) return 0;
    for (u64 i = 1; i < len; i++) {
        u8 c = (u8)name[i];
        if (!((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-')) return 0;
    }
    return 1;
}

static void record_fail(const char *dir_name, const char *reason) {
    g_failed++;
    gs_arena_append_cstr(&g_out, "FAIL ");
    gs_arena_append_cstr(&g_out, dir_name);
    gs_arena_append_cstr(&g_out, ": ");
    gs_arena_append_cstr(&g_out, reason);
    gs_arena_append_u8(&g_out, '\n');
}

static void validate_manifest(const char *example_dir, const char *dir_name, const char *mpath) {
    g_manifests++;
    i64 sz = read_file(mpath, g_json, MAX_JSON_BYTES);
    if (sz < 0) {
        record_fail(dir_name, "unreadable manifest");
        return;
    }
    u64 len = (u64)sz;
    if (!json_is_valid_object(g_json, len)) {
        record_fail(dir_name, "invalid JSON object");
        return;
    }
    u64 vs = 0, ve = 0;
    char sbuf[MAX_PATH];
    if (!obj_find_key(g_json, 0, len, "schema", &vs, &ve) ||
        !span_to_cstr(g_json, vs, ve, sbuf, sizeof(sbuf)) ||
        !starts_with(sbuf, "gs-code/")) {
        record_fail(dir_name, "missing or invalid schema");
        return;
    }
    if (obj_find_key(g_json, 0, len, "documentation", &vs, &ve)) {
        g_documented++;
        if (!valid_doc_dir_name(dir_name)) {
            record_fail(dir_name, "invalid documented example dir name");
            return;
        }
    }
    if (obj_find_key(g_json, 0, len, "target", &vs, &ve)) {
        if (!span_to_cstr(g_json, vs, ve, sbuf, sizeof(sbuf))) {
            record_fail(dir_name, "invalid target string");
            return;
        }
        char tpath[MAX_PATH];
        if (join_path(tpath, sizeof(tpath), example_dir, sbuf) != 0 || !path_exists(tpath)) {
            record_fail(dir_name, "target path does not exist");
            return;
        }
    }
    if (obj_find_key(g_json, 0, len, "contracts", &vs, &ve)) {
        g_contracts++;
        u64 cvs = 0, cve = 0;
        if (!obj_find_key(g_json, vs, ve, "specification", &cvs, &cve) ||
            !span_to_cstr(g_json, cvs, cve, sbuf, sizeof(sbuf))) {
            record_fail(dir_name, "missing contracts.specification");
            return;
        }
        char spath[MAX_PATH];
        if (join_path(spath, sizeof(spath), example_dir, sbuf) != 0) {
            record_fail(dir_name, "contracts.specification path too long");
            return;
        }
        i64 ssz = read_file(spath, g_sub_json, MAX_JSON_BYTES);
        if (ssz < 0 || !json_is_valid_object(g_sub_json, (u64)ssz)) {
            record_fail(dir_name, "contracts.specification missing or invalid JSON");
            return;
        }
        if (!obj_find_key(g_json, vs, ve, "bindings", &cvs, &cve) ||
            !span_to_cstr(g_json, cvs, cve, sbuf, sizeof(sbuf))) {
            record_fail(dir_name, "missing contracts.bindings");
            return;
        }
        if (join_path(spath, sizeof(spath), example_dir, sbuf) != 0) {
            record_fail(dir_name, "contracts.bindings path too long");
            return;
        }
        ssz = read_file(spath, g_sub_json, MAX_JSON_BYTES);
        if (ssz < 0 || !json_is_valid_object(g_sub_json, (u64)ssz)) {
            record_fail(dir_name, "contracts.bindings missing or invalid JSON");
            return;
        }
    }
    if (obj_find_key(g_json, 0, len, "components", &vs, &ve)) {
        JParse jp = { g_json, ve, vs, 0 };
        j_ws(&jp);
        if (jp.p >= ve || g_json[jp.p] != '[') {
            record_fail(dir_name, "components is not an array");
            return;
        }
        jp.p++;
        j_ws(&jp);
        while (jp.p < ve && g_json[jp.p] != ']') {
            u64 item_s = jp.p;
            if (!j_val(&jp)) {
                record_fail(dir_name, "invalid component entry");
                return;
            }
            u64 item_e = jp.p;
            g_components++;
            u64 mvs = 0, mve = 0;
            if (!obj_find_key(g_json, item_s, item_e, "manifest", &mvs, &mve) ||
                !span_to_cstr(g_json, mvs, mve, sbuf, sizeof(sbuf))) {
                record_fail(dir_name, "component missing manifest");
                return;
            }
            char cpath[MAX_PATH];
            if (join_path(cpath, sizeof(cpath), example_dir, sbuf) != 0) {
                record_fail(dir_name, "component manifest path too long");
                return;
            }
            i64 csz = read_file(cpath, g_sub_json, MAX_JSON_BYTES);
            if (csz < 0 || !json_is_valid_object(g_sub_json, (u64)csz)) {
                record_fail(dir_name, "component manifest missing or invalid JSON");
                return;
            }
            j_ws(&jp);
            if (jp.p < ve && g_json[jp.p] == ',') { jp.p++; j_ws(&jp); }
            else break;
        }
    }
}

static void scan_examples(const char *root) {
    char ex_root[MAX_PATH];
    if (join_path(ex_root, sizeof(ex_root), root, "examples") != 0) {
        g_failed++;
        return;
    }
    i64 dfd = gs_sys_openat(AT_FDCWD, ex_root, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (dfd < 0) {
        g_failed++;
        gs_arena_append_cstr(&g_out, "FAIL examples: missing directory\n");
        return;
    }
    for (;;) {
        i64 nread = gs_sys_getdents64(dfd, g_dent, sizeof(g_dent));
        if (nread <= 0) break;
        i64 pos = 0;
        while (pos < nread) {
            u16 reclen = rd_u16(g_dent + pos + 16);
            u8 dtype = g_dent[pos + 18];
            const char *name = (const char *)(g_dent + pos + 19);
            pos += reclen;
            if (name[0] == '.' && (name[1] == '\0' || (name[1] == '.' && name[2] == '\0'))) continue;
            if (dtype != 4 && dtype != 0) continue; /* DT_DIR or DT_UNKNOWN */
            char edir[MAX_PATH], mpath[MAX_PATH];
            if (join_path(edir, sizeof(edir), ex_root, name) != 0) continue;
            if (join_path(mpath, sizeof(mpath), edir, "gs-code.json") != 0) continue;
            if (!path_exists(mpath)) continue;
            validate_manifest(edir, name, mpath);
        }
    }
    gs_sys_close(dfd);
}

int gs_main(int argc, char **argv) {
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    const char *root = ".";
    for (int i = 1; i < argc; i++) {
        if (str_eq(argv[i], "--check-elf64") && i + 1 < argc) {
            int ok = check_elf64_file(argv[i + 1]);
            gs_arena_append_cstr(&g_out, ok ? "{\"ok\":true,\"zeroDep\":true}\n" : "{\"ok\":false,\"zeroDep\":false}\n");
            gs_sys_write_all(1, g_out.base, g_out.pos);
            return ok ? 0 : 1;
        } else if (str_eq(argv[i], "--sha256") && i + 1 < argc) {
            return sha256_file_cmd(argv[i + 1]);
        } else if (str_eq(argv[i], "--root") && i + 1 < argc) {
            root = argv[++i];
        } else {
            gs_arena_append_cstr(&g_out, "{\"ok\":false,\"error\":\"bad args\"}\n");
            gs_sys_write_all(2, g_out.base, g_out.pos);
            return 2;
        }
    }
    scan_examples(root);
    int ok = (g_manifests > 0 && g_failed == 0);
    gs_arena_append_cstr(&g_out, "{\"ok\":");
    gs_arena_append_cstr(&g_out, ok ? "true" : "false");
    gs_arena_append_cstr(&g_out, ",\"manifests\":");
    gs_arena_append_i64_dec(&g_out, (i64)g_manifests);
    gs_arena_append_cstr(&g_out, ",\"documented\":");
    gs_arena_append_i64_dec(&g_out, (i64)g_documented);
    gs_arena_append_cstr(&g_out, ",\"contracts\":");
    gs_arena_append_i64_dec(&g_out, (i64)g_contracts);
    gs_arena_append_cstr(&g_out, ",\"components\":");
    gs_arena_append_i64_dec(&g_out, (i64)g_components);
    gs_arena_append_cstr(&g_out, ",\"failed\":");
    gs_arena_append_i64_dec(&g_out, (i64)g_failed);
    gs_arena_append_cstr(&g_out, "}\n");
    gs_sys_write_all(1, g_out.base, g_out.pos);
    return ok ? 0 : 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n\t"
        "lea 8(%rsp), %rsi\n\t"
        "and $-16, %rsp\n\t"
        "call gs_main\n\t"
        "mov %rax, %rdi\n\t"
        "call gs_sys_exit_group\n\t"
    );
}
