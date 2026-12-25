/*
 * gs_verify_unicode_nfc.c — Standalone Zero-Libc Unicode 17.0.0 NFC Table Integrity Validator
 *
 * Companion zero-libc verifier for scripts/generate-unicode-nfc.mjs: validates the generated
 * UCD 17.0.0 region of src/selfhost/unicode-nfc.gs read-only (markers, pinned SHA-256 headers,
 * required dispatch functions, function count, and balanced parentheses).
 * Zero libc, zero Node.js, zero Python, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Usage:
 *   gs_verify_unicode_nfc.elf [--root <dir>]
 *   gs_verify_unicode_nfc.elf --check-elf64 <file>
 *   gs_verify_unicode_nfc.elf --sha256 <file>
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
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

extern void gs_arena_init(Arena *a, u8 *base, u64 cap);
extern void gs_mem_copy(u8 *dst, const u8 *src, u64 len);
extern i64 gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64 gs_cstr_len(const char *s);
extern i64 gs_arena_append_bytes(Arena *a, const u8 *src, u64 len);
extern i64 gs_arena_append_u8(Arena *a, u8 ch);
extern i64 gs_arena_append_cstr(Arena *a, const char *s);
extern i64 gs_arena_append_i64_dec(Arena *a, i64 val);

extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD       (-100)
#define O_RDONLY       0
#define O_CLOEXEC      0x80000
#define O_NOFOLLOW        0x20000
#define S_IFMT         0170000
#define S_IFREG        0100000
#define STAT_MODE_OFF  24
#define STAT_SIZE_OFF  48
#define MAX_FILE_BYTES (4U * 1024U * 1024U)
#define MAX_PATH       1024
#define PT_LOAD        1U
#define PT_DYNAMIC     2U
#define PT_INTERP      3U

static const char *const BEGIN_MARK = "// BEGIN GENERATED UCD 17.0 TABLES";
static const char *const END_MARK   = "// END GENERATED UCD 17.0 TABLES";
static const char *const PIN_DATA   = "// UnicodeData.txt SHA-256 2e1efc1dcb59c575eedf5ccae60f95229f706ee6d031835247d843c11d96470c";
static const char *const PIN_PROPS  = "// DerivedNormalizationProps.txt SHA-256 71fd6a206a2c0cdd41feb6b7f656aa31091db45e9cedc926985d718397f9e488";
static const char *const REQ_FNS[5] = {
    "fn nfc_ccc(",
    "fn nfc_data_decompose(",
    "fn nfc_data_compose(",
    "fn nfc_hangul_l(",
    "fn nfc_hangul_v("
};

static u8 g_file_buf[MAX_FILE_BYTES];
static u8 g_stat[144];
static char g_path_buf[MAX_PATH];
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

static i64 find_sub(const u8 *hay, u64 hlen, const char *needle) {
    u64 nlen = gs_cstr_len(needle);
    if (nlen == 0) return 0;
    if (hlen < nlen) return -1;
    u64 limit = hlen - nlen;
    for (u64 i = 0; i <= limit; i++) {
        if (hay[i] == (u8)needle[0] && gs_mem_eq(hay + i, (const u8 *)needle, nlen)) {
            return (i64)i;
        }
    }
    return -1;
}

static int join_path(char *dst, u64 cap, const char *root, const char *rel) {
    u64 rl = gs_cstr_len(root);
    u64 sl = gs_cstr_len(rel);
    while (rl > 1 && root[rl - 1] == '/') rl--;
    int need_slash = (rl > 0 && root[rl - 1] != '/');
    u64 total = rl + (u64)need_slash + sl;
    if (total + 1 > cap) return -1;
    gs_mem_copy((u8 *)dst, (const u8 *)root, rl);
    u64 pos = rl;
    if (need_slash) dst[pos++] = '/';
    gs_mem_copy((u8 *)(dst + pos), (const u8 *)rel, sl);
    dst[pos + sl] = '\0';
    return 0;
}

static i64 read_file_all(const char *path, u8 *buf, u64 max_len) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -1;
    if (gs_sys_fstat(fd, g_stat) != 0) {
        gs_sys_close(fd);
        return -1;
    }
    u32 mode = rd_u32(g_stat + STAT_MODE_OFF);
    i64 size = (i64)rd_u64(g_stat + STAT_SIZE_OFF);
    if ((mode & S_IFMT) != S_IFREG || size < 0 || (u64)size > max_len) {
        gs_sys_close(fd);
        return -1;
    }
    u64 got = 0;
    while (got < (u64)size) {
        i64 n = gs_sys_read(fd, buf + got, (u64)size - got);
        if (n <= 0) break;
        got += (u64)n;
    }
    gs_sys_close(fd);
    if (got != (u64)size) return -1;
    return (i64)got;
}

static int check_elf64_buf(const u8 *b, u64 len, i64 *out_load, i64 *out_interp, i64 *out_dyn) {
    *out_load = 0; *out_interp = 0; *out_dyn = 0;
    if (len < 64) return 0;
    if (b[0] != 0x7f || b[1] != 'E' || b[2] != 'L' || b[3] != 'F') return 0;
    if (b[4] != 2 || b[5] != 1) return 0;
    if (rd_u16(b + 18) != 62) return 0;
    u64 phoff = rd_u64(b + 32);
    u16 phentsize = rd_u16(b + 54);
    u16 phnum = rd_u16(b + 56);
    if (phentsize < 56 || phnum == 0) return 0;
    u64 tbl_bytes = (u64)phentsize * (u64)phnum;
    if (phoff > len || tbl_bytes > len - phoff) return 0;
    i64 lc = 0, ic = 0, dc = 0;
    for (u16 i = 0; i < phnum; i++) {
        u32 pt = rd_u32(b + phoff + (u64)i * (u64)phentsize);
        if (pt == PT_LOAD) lc++;
        else if (pt == PT_INTERP) ic++;
        else if (pt == PT_DYNAMIC) dc++;
    }
    *out_load = lc; *out_interp = ic; *out_dyn = dc;
    return (lc > 0 && ic == 0 && dc == 0);
}

static int cmd_check_elf64(const char *path) {
    i64 n = read_file_all(path, g_file_buf, MAX_FILE_BYTES);
    i64 lc = 0, ic = 0, dc = 0;
    int ok = (n > 0) && check_elf64_buf(g_file_buf, (u64)n, &lc, &ic, &dc);
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_append_cstr(&g_out, ok ? "{\"ok\":true,\"bytes\":" : "{\"ok\":false,\"bytes\":");
    gs_arena_append_i64_dec(&g_out, n > 0 ? n : 0);
    gs_arena_append_cstr(&g_out, ",\"pt_load\":");
    gs_arena_append_i64_dec(&g_out, lc);
    gs_arena_append_cstr(&g_out, ",\"pt_interp\":");
    gs_arena_append_i64_dec(&g_out, ic);
    gs_arena_append_cstr(&g_out, ",\"pt_dynamic\":");
    gs_arena_append_i64_dec(&g_out, dc);
    gs_arena_append_cstr(&g_out, "}\n");
    gs_sys_write_all(1, g_out.base, g_out.pos);
    return ok ? 0 : 1;
}

static int cmd_sha256(const char *path) {
    i64 n = read_file_all(path, g_file_buf, MAX_FILE_BYTES);
    if (n < 0) return 1;
    u8 digest[32], hex[64];
    gs_sha256(g_file_buf, (u64)n, digest);
    gs_hex_encode(digest, 32, hex);
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_append_bytes(&g_out, hex, 64);
    gs_arena_append_cstr(&g_out, "  ");
    gs_arena_append_cstr(&g_out, path);
    gs_arena_append_u8(&g_out, '\n');
    gs_sys_write_all(1, g_out.base, g_out.pos);
    return 0;
}

static int cmd_verify(const char *root) {
    if (join_path(g_path_buf, sizeof(g_path_buf), root, "src/selfhost/unicode-nfc.gs") != 0) return 1;
    i64 n = read_file_all(g_path_buf, g_file_buf, MAX_FILE_BYTES);
    if (n <= 0) {
        const char *m = "{\"ok\":false,\"error\":\"missing_unicode_nfc_gs\"}\n";
        gs_sys_write_all(1, m, gs_cstr_len(m));
        return 1;
    }

    i64 a = find_sub(g_file_buf, (u64)n, BEGIN_MARK);
    i64 b = (a >= 0) ? find_sub(g_file_buf + a, (u64)(n - a), END_MARK) : -1;
    int markers_ok = (a >= 0 && b > 0);

    int pins_ok = 0;
    int req_ok = 0;
    int paren_ok = 0;
    i64 fn_count = 0;
    i64 paren_depth = 0;

    if (markers_ok) {
        const u8 *reg = g_file_buf + a;
        u64 rlen = (u64)b;
        pins_ok = (find_sub(reg, rlen, PIN_DATA) >= 0) && (find_sub(reg, rlen, PIN_PROPS) >= 0);

        req_ok = 1;
        for (int i = 0; i < 5; i++) {
            if (find_sub(reg, rlen, REQ_FNS[i]) < 0) req_ok = 0;
        }

        /* Count lines starting with "fn nfc_" and verify balanced parens in generated region. */
        int at_bol = 1;
        int in_comment = 0;
        paren_ok = 1;
        for (u64 i = 0; i < rlen; i++) {
            u8 c = reg[i];
            if (at_bol && i + 7 <= rlen && gs_mem_eq(reg + i, (const u8 *)"fn nfc_", 7)) {
                fn_count++;
            }
            if (c == '\n') {
                at_bol = 1;
                in_comment = 0;
                continue;
            }
            if (at_bol && c == '/' && i + 1 < rlen && reg[i + 1] == '/') {
                in_comment = 1;
            }
            at_bol = 0;
            if (!in_comment) {
                if (c == '(') paren_depth++;
                else if (c == ')') {
                    paren_depth--;
                    if (paren_depth < 0) paren_ok = 0;
                }
            }
        }
        if (paren_depth != 0) paren_ok = 0;
    }

    int all_ok = (markers_ok && pins_ok && req_ok && paren_ok && fn_count == 84);
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_append_cstr(&g_out, all_ok ? "{\"ok\":true,\"markersOk\":" : "{\"ok\":false,\"markersOk\":");
    gs_arena_append_cstr(&g_out, markers_ok ? "true" : "false");
    gs_arena_append_cstr(&g_out, ",\"pinsOk\":");
    gs_arena_append_cstr(&g_out, pins_ok ? "true" : "false");
    gs_arena_append_cstr(&g_out, ",\"reqFnsOk\":");
    gs_arena_append_cstr(&g_out, req_ok ? "true" : "false");
    gs_arena_append_cstr(&g_out, ",\"parensOk\":");
    gs_arena_append_cstr(&g_out, paren_ok ? "true" : "false");
    gs_arena_append_cstr(&g_out, ",\"fnCount\":");
    gs_arena_append_i64_dec(&g_out, fn_count);
    gs_arena_append_cstr(&g_out, "}\n");
    gs_sys_write_all(1, g_out.base, g_out.pos);
    return all_ok ? 0 : 1;
}

static i64 gs_main(i64 argc, char **argv) {
    const char *root = ".";
    for (i64 i = 1; i < argc; i++) {
        if (str_eq(argv[i], "--check-elf64") && i + 1 < argc) {
            return cmd_check_elf64(argv[i + 1]);
        } else if (str_eq(argv[i], "--sha256") && i + 1 < argc) {
            return cmd_sha256(argv[i + 1]);
        } else if (str_eq(argv[i], "--root") && i + 1 < argc) {
            root = argv[++i];
        } else {
            const char *msg = "ERR: unknown argument\n";
            gs_sys_write_all(2, msg, gs_cstr_len(msg));
            return 2;
        }
    }
    return cmd_verify(root);
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile (
        "xor %%rbp, %%rbp\n"
        "mov (%%rsp), %%rdi\n"
        "lea 8(%%rsp), %%rsi\n"
        "and $-16, %%rsp\n"
        "call %P0\n"
        "mov %%rax, %%rdi\n"
        "call gs_sys_exit_group\n"
        :
        : "i"(gs_main)
    );
}
