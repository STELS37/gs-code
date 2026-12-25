typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_openat(i64 dirfd, const char *path, u64 flags, u64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 len);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_lstat(const char *path, void *statbuf);
extern void gs_sys_exit_group(i64 code) __attribute__((noreturn));
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD (-100)
#define O_RDONLY 0
#define O_NOFOLLOW 0x20000
#define S_IFMT  0170000U
#define S_IFREG 0100000U
#define S_IFLNK 0120000U
#define MAX_BUF (2 * 1024 * 1024)
#define MAX_PATH 1024

static u8 g_buf[MAX_BUF];

struct linux_stat_x86_64 { u8 raw[144]; };
static u32 stat_mode(const struct linux_stat_x86_64 *st) {
    u32 v = 0; for (int i = 0; i < 4; i++) v |= ((u32)st->raw[24 + i]) << (i * 8); return v;
}
static i64 stat_size(const struct linux_stat_x86_64 *st) {
    u64 v = 0; for (int i = 0; i < 8; i++) v |= ((u64)st->raw[48 + i]) << (i * 8); return (i64)v;
}
static u16 rd_u16_le(const u8 *p) { return (u16)((u16)p[0] | ((u16)p[1] << 8)); }
static u32 rd_u32_le(const u8 *p) { return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24); }
static u64 rd_u64_le(const u8 *p) { u64 v = 0; for (int i = 0; i < 8; i++) v |= ((u64)p[i]) << (i * 8); return v; }

static u64 cstr_len(const char *s) { u64 n = 0; while (s[n]) n++; return n; }
static int cstr_eq(const char *a, const char *b) { while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b; }
static void write_s(i64 fd, const char *s) { gs_sys_write_all(fd, s, cstr_len(s)); }
static int contains_sub(const char *s, u64 sl, const char *sub) {
    u64 fl = cstr_len(sub); if (fl == 0 || sl < fl) return 0;
    for (u64 i = 0; i + fl <= sl; i++) { u64 j = 0; while (j < fl && s[i + j] == sub[j]) j++; if (j == fl) return 1; }
    return 0;
}
static int join_path(char *out, u64 cap, const char *a, const char *b) {
    u64 la = cstr_len(a), lb = cstr_len(b); if (la + 1 + lb + 1 > cap) return -1;
    for (u64 i = 0; i < la; i++) out[i] = a[i];
    out[la] = '/';
    for (u64 i = 0; i < lb; i++) out[la + 1 + i] = b[i];
    out[la + 1 + lb] = '\0';
    return 0;
}

static const char *g_targets[9] = {
    "http1_head", "http1_request", "http1_chunk_decode", "http1_header",
    "http1_text_body", "http1_json", "http1_utf16le", "http1_response",
    "http1_response_wire"
};
static const char *g_kinds[9] = {
    "u32", "u32", "u32", "u32", "u32", "safe64", "u32", "u32", "u32"
};
static const int g_span[9] = { 0, 0, 0, 0, 0, 0, 1, 0, 1 };

static i64 read_file_nofollow(const char *path, u8 *buf, u64 max_b, u64 *out_len) {
    struct linux_stat_x86_64 st;
    if (gs_sys_lstat(path, &st) < 0) return -7;
    u32 fmt = stat_mode(&st) & S_IFMT;
    if (fmt == S_IFLNK) return -4;
    if (fmt != S_IFREG) return -8;
    i64 sz = stat_size(&st);
    if (sz < 0 || (u64)sz > max_b) return -8;
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return -7;
    u64 got = 0;
    while (got < (u64)sz) {
        i64 r = gs_sys_read(fd, buf + got, (u64)sz - got);
        if (r <= 0) { gs_sys_close(fd); return -7; }
        got += (u64)r;
    }
    gs_sys_close(fd);
    *out_len = got;
    return 0;
}

static int verify_zero_libc_elf64(const u8 *buf, u64 len) {
    if (len < 64) return 0;
    if (buf[0] != 0x7f || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') return 0;
    if (buf[4] != 2 || buf[5] != 1 || rd_u16_le(buf + 18) != 62) return 0;
    u64 phoff = rd_u64_le(buf + 32);
    u16 phentsize = rd_u16_le(buf + 54);
    u16 phnum = rd_u16_le(buf + 56);
    if (phnum == 0 || phentsize < 56 || phoff + (u64)phnum * (u64)phentsize > len) return 0;
    for (u16 i = 0; i < phnum; i++) {
        u32 pt = rd_u32_le(buf + phoff + (u64)i * (u64)phentsize);
        if (pt == 2 || pt == 3) return 0;
    }
    return 1;
}

static u64 app_main(i64 argc, char **argv) {
    if (argc != 2 || !argv[1] || !argv[1][0]) {
        write_s(2, "FAIL ERR_ARGC: usage: gs_http1_contract_gate.elf <--list|bundle_dir>\n");
        return 2;
    }
    if (cstr_eq(argv[1], "--list")) {
        write_s(1, "{\"schema\":\"gs-code/native-http1-packed-u32-v1\",\"targets\":[");
        for (int i = 0; i < 9; i++) {
            if (i) write_s(1, ",");
            write_s(1, "{\"name\":\""); write_s(1, g_targets[i]);
            write_s(1, "\",\"kind\":\""); write_s(1, g_kinds[i]);
            write_s(1, "\",\"outputSpan\":"); write_s(1, g_span[i] ? "true}" : "false}");
        }
        write_s(1, "]}\n");
        return 0;
    }
    const char *dir = argv[1];
    char mpath[MAX_PATH];
    if (join_path(mpath, MAX_PATH, dir, "manifest.json") != 0) return 8;
    u64 mlen = 0;
    i64 mr = read_file_nofollow(mpath, g_buf, MAX_BUF - 1, &mlen);
    if (mr != 0) { write_s(2, "FAIL ERR_MANIFEST\n"); return (u64)(-mr); }
    g_buf[mlen] = '\0';
    if (!contains_sub((const char *)g_buf, mlen, "gs-code/native-http1-packed-u32-v1")) {
        write_s(2, "FAIL ERR_SCHEMA\n"); return 9;
    }
    for (int i = 0; i < 9; i++) {
        if (!contains_sub((const char *)g_buf, mlen, g_targets[i])) {
            write_s(2, "FAIL ERR_MISSING_TARGET_IN_MANIFEST\n"); return 9;
        }
    }
    for (int i = 0; i < 9; i++) {
        char tp[MAX_PATH];
        if (join_path(tp, MAX_PATH, dir, g_targets[i]) != 0) return 8;
        u64 tlen = 0;
        i64 tr = read_file_nofollow(tp, g_buf, MAX_BUF, &tlen);
        if (tr != 0) { write_s(2, "FAIL ERR_TARGET_MISSING\n"); return (u64)(-tr); }
        if (!verify_zero_libc_elf64(g_buf, tlen)) { write_s(2, "FAIL ERR_NOT_ZERO_LIBC\n"); return 10; }
        u8 d[32], hx[64];
        gs_sha256(g_buf, tlen, d);
        gs_hex_encode(d, 32, hx);
    }
    write_s(1, "HTTP1_CONTRACT_GATE=PASS schema=gs-code/native-http1-packed-u32-v1 targets=9 zero_libc=PASS\n");
    return 0;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call c_entry\n"
    "  mov %rax, %rdi\n"
    "  call gs_sys_exit_group\n"
);

u64 c_entry(i64 argc, char **argv) { return app_main(argc, argv); }
