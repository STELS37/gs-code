/*
 * gs_verify_hooks_and_scripts.c — Standalone Zero-Libc Hooks & Shell Gate Validator
 *
 * Replaces the pure-shell forbidden-interpreter token scanner in scripts/gs-doctor.sh.
 * Verifies all 7 core gate scripts (6 shell scripts + .githooks/pre-commit):
 *   1. Regular non-empty file with executable bit set (mode & 0111)
 *   2. Starts with POSIX sh shebang ("#!/bin/sh" or "#!/usr/bin/env sh")
 *   3. Zero forbidden interpreter tokens (awk, gawk, mawk, python, python3,
 *      node, perl, ruby) on non-comment lines
 * Zero libc, zero Node.js, zero Python, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Usage:
 *   gs_verify_hooks_and_scripts.elf [--root <repo>]
 *   gs_verify_hooks_and_scripts.elf --check-elf64 <file>
 *   gs_verify_hooks_and_scripts.elf --sha256 <file>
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
extern i64 gs_arena_append_u8(Arena *a, u8 ch);
extern i64 gs_arena_append_cstr(Arena *a, const char *s);
extern i64 gs_arena_append_i64_dec(Arena *a, i64 val);

extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD        (-100)
#define O_RDONLY        0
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
#define MAX_PATH        1024

#define NUM_SCRIPTS 7
static const char *const GATE_SCRIPTS[NUM_SCRIPTS] = {
    "scripts/verify-pure-gs-revolution.sh",
    "scripts/gs-run.sh",
    "scripts/gs-land.sh",
    "scripts/gs-self-test.sh",
    "scripts/gs-doctor.sh",
    "scripts/build-pure-gs.sh",
    ".githooks/pre-commit"
};

#define NUM_FORB_TOKS 8
static const char *const FORB_TOKS[NUM_FORB_TOKS] = {
    "awk", "gawk", "mawk", "python", "python3", "node", "perl", "ruby"
};

static u8 g_hdr[MAX_HDR_BYTES];
static u8 g_stat[144];
static u8 g_buf[MAX_FILE_BYTES];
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

static int starts_with(const u8 *buf, u64 len, const char *pre) {
    u64 lp = gs_cstr_len(pre);
    if (len < lp) return 0;
    return (int)gs_mem_eq(buf, (const u8 *)pre, lp);
}

static int is_delim(u8 c) {
    return c == ' ' || c == '\t' || c == '|' || c == ';' || c == '&' || c == '(' || c == ')';
}

static int is_forb_tok(const u8 *tok, u64 len) {
    for (int i = 0; i < NUM_FORB_TOKS; i++) {
        u64 fl = gs_cstr_len(FORB_TOKS[i]);
        if (len == fl && gs_mem_eq(tok, (const u8 *)FORB_TOKS[i], fl)) return 1;
    }
    return 0;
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

static i64 read_file_mode(const char *path, u8 *buf, u64 max_len, u32 *mode_out) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -1;
    if (gs_sys_fstat(fd, g_stat) != 0) { gs_sys_close(fd); return -1; }
    u32 mode = rd_u32(g_stat + STAT_MODE_OFF);
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (mode_out) *mode_out = mode;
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
    u32 mode = 0;
    i64 sz = read_file_mode(path, g_buf, MAX_FILE_BYTES - 1, &mode);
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

static int scan_forbidden_tokens(const u8 *buf, u64 len) {
    int hits = 0;
    u64 pos = 0;
    while (pos < len) {
        u64 start = pos;
        while (pos < len && buf[pos] != '\n') pos++;
        u64 end = pos;
        if (pos < len && buf[pos] == '\n') pos++;
        while (start < end && (buf[start] == ' ' || buf[start] == '\t')) start++;
        if (start == end || buf[start] == '#') continue;

        u64 i = start;
        while (i < end) {
            while (i < end && is_delim(buf[i])) i++;
            u64 ts = i;
            while (i < end && !is_delim(buf[i])) i++;
            if (i > ts && is_forb_tok(buf + ts, i - ts)) hits++;
        }
    }
    return hits;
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

    int checked = 0, exec_ok = 0, shebang_ok = 0, forb_hits = 0, failed = 0;
    u64 total_bytes = 0;
    char path[MAX_PATH];

    for (int i = 0; i < NUM_SCRIPTS; i++) {
        if (join_path(path, sizeof(path), root, GATE_SCRIPTS[i]) != 0) { failed++; continue; }
        u32 mode = 0;
        i64 sz = read_file_mode(path, g_buf, MAX_FILE_BYTES - 1, &mode);
        if (sz <= 0) { failed++; continue; }
        checked++;
        total_bytes += (u64)sz;

        if ((mode & 0111U) != 0) exec_ok++;
        else failed++;

        if (starts_with(g_buf, (u64)sz, "#!/bin/sh\n") ||
            starts_with(g_buf, (u64)sz, "#!/usr/bin/env sh\n")) {
            shebang_ok++;
        } else {
            failed++;
        }

        int hits = scan_forbidden_tokens(g_buf, (u64)sz);
        forb_hits += hits;
        if (hits > 0) failed++;
    }

    int ok = (failed == 0 && checked == NUM_SCRIPTS && exec_ok == NUM_SCRIPTS && shebang_ok == NUM_SCRIPTS && forb_hits == 0);
    gs_arena_append_cstr(&g_out, "{\"ok\":");
    gs_arena_append_cstr(&g_out, ok ? "true" : "false");
    gs_arena_append_cstr(&g_out, ",\"scripts\":");
    gs_arena_append_i64_dec(&g_out, checked);
    gs_arena_append_cstr(&g_out, ",\"execOk\":");
    gs_arena_append_i64_dec(&g_out, exec_ok);
    gs_arena_append_cstr(&g_out, ",\"shebangOk\":");
    gs_arena_append_i64_dec(&g_out, shebang_ok);
    gs_arena_append_cstr(&g_out, ",\"forbiddenTools\":");
    gs_arena_append_i64_dec(&g_out, forb_hits);
    gs_arena_append_cstr(&g_out, ",\"totalBytes\":");
    gs_arena_append_i64_dec(&g_out, (i64)total_bytes);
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
