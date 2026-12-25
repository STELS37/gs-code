/*
 * gs_verify_apps_manifest.c — Standalone Zero-Libc Pure-GS Apps Manifest Validator
 *
 * Validates apps/pure-gs/manifest.json and per-app directory invariants:
 *   1. Strict RFC 8259 JSON parse of apps/pure-gs/manifest.json
 *   2. Non-empty schemaVersion, positive s1_s5_bytes & launcher_bytes, non-empty apps[]
 *   3. Each app entry: non-empty name & entry_fn, positive scalars & source_bytes,
 *      valid 64-hex source_sha256, non-empty apps/pure-gs/<name>/main.gs
 *   4. Zero forbidden script/backup files (*.js, *.mjs, *.cjs, *.ts, *.py, *.pyc,
 *      *.mcpbackup.*) inside each app directory
 * Zero libc, zero Node.js, zero Python, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Usage:
 *   gs_verify_apps_manifest.elf [--root <repo>]
 *   gs_verify_apps_manifest.elf --check-elf64 <file>
 *   gs_verify_apps_manifest.elf --sha256 <file>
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
#define MAX_DEPTH       32

static u8 g_hdr[MAX_HDR_BYTES];
static u8 g_stat[144];
static u8 g_json[MAX_JSON_BYTES];
static u8 g_buf[MAX_FILE_BYTES];
static u8 g_dent[16384];
static u8 g_out_buf[16384];
static Arena g_out;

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

static int ends_with(const char *s, const char *suf) {
    u64 ls = gs_cstr_len(s);
    u64 lf = gs_cstr_len(suf);
    if (ls < lf) return 0;
    return (int)gs_mem_eq((const u8 *)(s + ls - lf), (const u8 *)suf, lf);
}

static int contains_sub(const char *s, const char *sub) {
    u64 ls = gs_cstr_len(s);
    u64 lf = gs_cstr_len(sub);
    if (lf == 0 || ls < lf) return 0;
    for (u64 i = 0; i + lf <= ls; i++) {
        if (gs_mem_eq((const u8 *)(s + i), (const u8 *)sub, lf)) return 1;
    }
    return 0;
}

static int is_forbidden_name(const char *name) {
    return ends_with(name, ".js") || ends_with(name, ".mjs") ||
           ends_with(name, ".cjs") || ends_with(name, ".ts") ||
           ends_with(name, ".py") || ends_with(name, ".pyc") ||
           contains_sub(name, ".mcpbackup.");
}

static int is_hex64(const char *s) {
    if (gs_cstr_len(s) != 64) return 0;
    for (u64 i = 0; i < 64; i++) {
        char c = s[i];
        int ok = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
        if (!ok) return 0;
    }
    return 1;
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

static i64 read_file_size(const char *path) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -1;
    if (gs_sys_fstat(fd, g_stat) != 0) { gs_sys_close(fd); return -1; }
    u32 mode = rd_u32(g_stat + STAT_MODE_OFF);
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    gs_sys_close(fd);
    if ((mode & S_IFMT) != S_IFREG) return -1;
    return (i64)sz;
}

static i64 read_file(const char *path, u8 *buf, u64 max_len) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -1;
    if (gs_sys_fstat(fd, g_stat) != 0) { gs_sys_close(fd); return -1; }
    u32 mode = rd_u32(g_stat + STAT_MODE_OFF);
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if ((mode & S_IFMT) != S_IFREG || sz >= max_len) { gs_sys_close(fd); return -1; }
    u64 got = 0;
    while (got < sz) {
        i64 n = gs_sys_read(fd, buf + got, sz - got);
        if (n <= 0) { gs_sys_close(fd); return -1; }
        got += (u64)n;
    }
    gs_sys_close(fd);
    buf[got] = '\0';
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
    i64 sz = read_file(path, g_buf, MAX_FILE_BYTES - 1);
    if (sz < 0) return 1;
    u8 digest[32], hex[65];
    gs_sha256(g_buf, (u64)sz, digest);
    gs_hex_encode(digest, 32, hex);
    hex[64] = '\0';
    gs_arena_append_cstr(&g_out, (const char *)hex);
    gs_arena_append_u8(&g_out, '\n');
    gs_sys_write_all(1, g_out.base, g_out.pos);
    return 0;
}

static int scan_forbidden_dir(const char *dir) {
    i64 fd = gs_sys_openat(AT_FDCWD, dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -1;
    int forbidden = 0;
    for (;;) {
        i64 nread = gs_sys_getdents64(fd, g_dent, sizeof(g_dent));
        if (nread < 0) { gs_sys_close(fd); return -1; }
        if (nread == 0) break;
        i64 pos = 0;
        while (pos < nread) {
            u16 reclen = rd_u16(g_dent + pos + 16);
            if (reclen < 20 || pos + reclen > nread) break;
            const char *name = (const char *)(g_dent + pos + 19);
            if (!str_eq(name, ".") && !str_eq(name, "..")) {
                if (is_forbidden_name(name)) forbidden++;
            }
            pos += reclen;
        }
    }
    gs_sys_close(fd);
    return forbidden;
}

/* Strict minimal JSON parser + targeted field extraction */
typedef struct {
    const u8 *s;
    u64 len;
    u64 pos;
} JP;

static void jp_ws(JP *p) {
    while (p->pos < p->len) {
        u8 c = p->s[p->pos];
        if (c == ' ' || c == '\t' || c == '\r' || c == '\n') p->pos++;
        else break;
    }
}

static int jp_str(JP *p, char *out, u64 cap) {
    jp_ws(p);
    if (p->pos >= p->len || p->s[p->pos] != '"') return 0;
    p->pos++;
    u64 op = 0;
    while (p->pos < p->len) {
        u8 c = p->s[p->pos++];
        if (c == '"') {
            if (out && op < cap) out[op] = '\0';
            return 1;
        }
        if (c < 0x20) return 0;
        if (c == '\\') {
            if (p->pos >= p->len) return 0;
            u8 e = p->s[p->pos++];
            if (e == '"' || e == '\\' || e == '/' || e == 'b' || e == 'f' || e == 'n' || e == 'r' || e == 't') {
                if (out && op + 1 < cap) out[op++] = (char)e;
            } else if (e == 'u') {
                if (p->pos + 4 > p->len) return 0;
                for (int k = 0; k < 4; k++) {
                    u8 h = p->s[p->pos++];
                    int ok = (h >= '0' && h <= '9') || (h >= 'a' && h <= 'f') || (h >= 'A' && h <= 'F');
                    if (!ok) return 0;
                }
                if (out && op + 1 < cap) out[op++] = '?';
            } else return 0;
        } else {
            if (out && op + 1 < cap) out[op++] = (char)c;
        }
    }
    return 0;
}

static int jp_int(JP *p, i64 *out) {
    jp_ws(p);
    if (p->pos >= p->len) return 0;
    int neg = 0;
    if (p->s[p->pos] == '-') { neg = 1; p->pos++; }
    if (p->pos >= p->len || p->s[p->pos] < '0' || p->s[p->pos] > '9') return 0;
    i64 val = 0;
    if (p->s[p->pos] == '0') {
        p->pos++;
    } else {
        while (p->pos < p->len && p->s[p->pos] >= '0' && p->s[p->pos] <= '9') {
            val = val * 10 + (i64)(p->s[p->pos++] - '0');
        }
    }
    if (p->pos < p->len && (p->s[p->pos] == '.' || p->s[p->pos] == 'e' || p->s[p->pos] == 'E')) return 0;
    if (out) *out = neg ? -val : val;
    return 1;
}

static int jp_skip(JP *p, int depth) {
    if (depth > MAX_DEPTH) return 0;
    jp_ws(p);
    if (p->pos >= p->len) return 0;
    u8 c = p->s[p->pos];
    if (c == '"') return jp_str(p, (char *)0, 0);
    if (c == '{') {
        p->pos++;
        jp_ws(p);
        if (p->pos < p->len && p->s[p->pos] == '}') { p->pos++; return 1; }
        for (;;) {
            if (!jp_str(p, (char *)0, 0)) return 0;
            jp_ws(p);
            if (p->pos >= p->len || p->s[p->pos] != ':') return 0;
            p->pos++;
            if (!jp_skip(p, depth + 1)) return 0;
            jp_ws(p);
            if (p->pos >= p->len) return 0;
            if (p->s[p->pos] == ',') { p->pos++; continue; }
            if (p->s[p->pos] == '}') { p->pos++; return 1; }
            return 0;
        }
    }
    if (c == '[') {
        p->pos++;
        jp_ws(p);
        if (p->pos < p->len && p->s[p->pos] == ']') { p->pos++; return 1; }
        for (;;) {
            if (!jp_skip(p, depth + 1)) return 0;
            jp_ws(p);
            if (p->pos >= p->len) return 0;
            if (p->s[p->pos] == ',') { p->pos++; continue; }
            if (p->s[p->pos] == ']') { p->pos++; return 1; }
            return 0;
        }
    }
    if (c == '-' || (c >= '0' && c <= '9')) {
        if (c == '-') p->pos++;
        if (p->pos >= p->len || p->s[p->pos] < '0' || p->s[p->pos] > '9') return 0;
        while (p->pos < p->len && p->s[p->pos] >= '0' && p->s[p->pos] <= '9') p->pos++;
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
    if (p->pos + 4 <= p->len && gs_mem_eq(p->s + p->pos, (const u8 *)"true", 4)) { p->pos += 4; return 1; }
    if (p->pos + 5 <= p->len && gs_mem_eq(p->s + p->pos, (const u8 *)"false", 5)) { p->pos += 5; return 1; }
    if (p->pos + 4 <= p->len && gs_mem_eq(p->s + p->pos, (const u8 *)"null", 4)) { p->pos += 4; return 1; }
    return 0;
}

static int validate_app_entry(JP *p, const char *apps_dir, int *main_ok, int *forbidden_tot, u64 *total_main_bytes) {
    char name[128], entry_fn[128], sha_hex[128], key[64];
    i64 scalars = 0, src_bytes = 0;
    name[0] = '\0'; entry_fn[0] = '\0'; sha_hex[0] = '\0';

    jp_ws(p);
    if (p->pos >= p->len || p->s[p->pos] != '{') return 0;
    p->pos++;
    jp_ws(p);
    if (p->pos < p->len && p->s[p->pos] == '}') return 0;

    for (;;) {
        if (!jp_str(p, key, sizeof(key))) return 0;
        jp_ws(p);
        if (p->pos >= p->len || p->s[p->pos] != ':') return 0;
        p->pos++;
        if (str_eq(key, "name")) {
            if (!jp_str(p, name, sizeof(name))) return 0;
        } else if (str_eq(key, "entry_fn")) {
            if (!jp_str(p, entry_fn, sizeof(entry_fn))) return 0;
        } else if (str_eq(key, "source_sha256")) {
            if (!jp_str(p, sha_hex, sizeof(sha_hex))) return 0;
        } else if (str_eq(key, "scalars")) {
            if (!jp_int(p, &scalars)) return 0;
        } else if (str_eq(key, "source_bytes")) {
            if (!jp_int(p, &src_bytes)) return 0;
        } else {
            if (!jp_skip(p, 2)) return 0;
        }
        jp_ws(p);
        if (p->pos >= p->len) return 0;
        if (p->s[p->pos] == ',') { p->pos++; continue; }
        if (p->s[p->pos] == '}') { p->pos++; break; }
        return 0;
    }

    if (name[0] == '\0' || contains_sub(name, "..") || contains_sub(name, "/")) return 0;
    if (entry_fn[0] == '\0' || scalars <= 0 || src_bytes <= 0 || !is_hex64(sha_hex)) return 0;

    char adir[MAX_PATH], main_path[MAX_PATH];
    if (join_path(adir, sizeof(adir), apps_dir, name) != 0) return 0;
    if (join_path(main_path, sizeof(main_path), adir, "main.gs") != 0) return 0;

    i64 msz = read_file_size(main_path);
    if (msz <= 0) return 0;
    (*main_ok)++;
    *total_main_bytes += (u64)msz;

    int forb = scan_forbidden_dir(adir);
    if (forb < 0) return 0;
    *forbidden_tot += forb;
    return forb == 0;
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

    char apps_dir[MAX_PATH], manifest_path[MAX_PATH];
    if (join_path(apps_dir, sizeof(apps_dir), root, "apps/pure-gs") != 0 ||
        join_path(manifest_path, sizeof(manifest_path), apps_dir, "manifest.json") != 0) {
        return 1;
    }

    i64 jsz = read_file(manifest_path, g_json, MAX_JSON_BYTES);
    if (jsz <= 0) {
        gs_arena_append_cstr(&g_out, "{\"ok\":false,\"error\":\"missing manifest.json\",\"failed\":1}\n");
        gs_sys_write_all(1, g_out.base, g_out.pos);
        return 1;
    }

    JP chk = { g_json, (u64)jsz, 0 };
    if (!jp_skip(&chk, 0)) {
        gs_arena_append_cstr(&g_out, "{\"ok\":false,\"error\":\"invalid json\",\"failed\":1}\n");
        gs_sys_write_all(1, g_out.base, g_out.pos);
        return 1;
    }
    jp_ws(&chk);
    if (chk.pos != chk.len) {
        gs_arena_append_cstr(&g_out, "{\"ok\":false,\"error\":\"trailing json\",\"failed\":1}\n");
        gs_sys_write_all(1, g_out.base, g_out.pos);
        return 1;
    }

    JP p = { g_json, (u64)jsz, 0 };
    char schema[128], key[64];
    schema[0] = '\0';
    i64 s1s5 = 0, launcher = 0;
    int apps = 0, main_ok = 0, forbidden = 0, failed = 0;
    u64 total_main_bytes = 0;

    jp_ws(&p);
    if (p.pos >= p.len || p.s[p.pos] != '{') failed++;
    else {
        p.pos++;
        jp_ws(&p);
        if (p.pos < p.len && p.s[p.pos] == '}') failed++;
        else {
            for (;;) {
                if (!jp_str(&p, key, sizeof(key))) { failed++; break; }
                jp_ws(&p);
                if (p.pos >= p.len || p.s[p.pos] != ':') { failed++; break; }
                p.pos++;
                if (str_eq(key, "schemaVersion")) {
                    if (!jp_str(&p, schema, sizeof(schema))) { failed++; break; }
                } else if (str_eq(key, "s1_s5_bytes")) {
                    if (!jp_int(&p, &s1s5)) { failed++; break; }
                } else if (str_eq(key, "launcher_bytes")) {
                    if (!jp_int(&p, &launcher)) { failed++; break; }
                } else if (str_eq(key, "apps")) {
                    jp_ws(&p);
                    if (p.pos >= p.len || p.s[p.pos] != '[') { failed++; break; }
                    p.pos++;
                    jp_ws(&p);
                    if (p.pos < p.len && p.s[p.pos] == ']') { p.pos++; failed++; }
                    else {
                        for (;;) {
                            apps++;
                            if (!validate_app_entry(&p, apps_dir, &main_ok, &forbidden, &total_main_bytes)) failed++;
                            jp_ws(&p);
                            if (p.pos >= p.len) { failed++; break; }
                            if (p.s[p.pos] == ',') { p.pos++; continue; }
                            if (p.s[p.pos] == ']') { p.pos++; break; }
                            failed++; break;
                        }
                    }
                } else {
                    if (!jp_skip(&p, 1)) { failed++; break; }
                }
                jp_ws(&p);
                if (p.pos >= p.len) { failed++; break; }
                if (p.s[p.pos] == ',') { p.pos++; continue; }
                if (p.s[p.pos] == '}') { p.pos++; break; }
                failed++; break;
            }
        }
    }

    if (schema[0] == '\0' || s1s5 <= 0 || launcher <= 0 || apps == 0) failed++;
    int ok = (failed == 0 && apps > 0 && main_ok == apps && forbidden == 0);

    gs_arena_append_cstr(&g_out, "{\"ok\":");
    gs_arena_append_cstr(&g_out, ok ? "true" : "false");
    gs_arena_append_cstr(&g_out, ",\"schema\":\"");
    gs_arena_append_cstr(&g_out, schema);
    gs_arena_append_cstr(&g_out, "\",\"apps\":");
    gs_arena_append_i64_dec(&g_out, apps);
    gs_arena_append_cstr(&g_out, ",\"mainGsOk\":");
    gs_arena_append_i64_dec(&g_out, main_ok);
    gs_arena_append_cstr(&g_out, ",\"forbidden\":");
    gs_arena_append_i64_dec(&g_out, forbidden);
    gs_arena_append_cstr(&g_out, ",\"totalMainBytes\":");
    gs_arena_append_i64_dec(&g_out, (i64)total_main_bytes);
    gs_arena_append_cstr(&g_out, ",\"failed\":");
    gs_arena_append_i64_dec(&g_out, failed);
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
