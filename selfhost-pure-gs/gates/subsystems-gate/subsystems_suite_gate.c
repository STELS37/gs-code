/*
 * subsystems_suite_gate.c — Unified Zero-Libc ELF64 Acceptance Gate
 * Covers ALL 75/75 = 100% pure-GS subsystem ELFs across all 24 subsystems in:
 *   selfhost-pure-gs/subsystems/<name>/bin/<target>.elf
 *
 * Verifies every binary against its authoritative <name>/SHA256SUMS manifest
 * (single source of truth; zero duplicate hardcoded SHA-256 pin tables).
 */
typedef unsigned char  u8;
typedef unsigned short u16;
typedef unsigned int   u32;
typedef unsigned long  u64;
typedef long           i64;
typedef struct { u8 *base; u64 cap; u64 pos; } Arena;

extern i64  gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64  gs_sys_read(i64 fd, void *buf, u64 count);
extern i64  gs_sys_close(i64 fd);
extern i64  gs_sys_fstat(i64 fd, void *statbuf);
extern i64  gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));
extern void gs_arena_init(Arena *a, u8 *base, u64 cap);
extern i64  gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64  gs_cstr_len(const char *s);
extern i64  gs_arena_append_u8(Arena *a, u8 ch);
extern i64  gs_arena_append_cstr(Arena *a, const char *s);
extern i64  gs_arena_append_i64_dec(Arena *a, i64 val);
extern i64  gs_json_validate_strict(const u8 *buf, u64 len, Arena *scratch);
extern i64  gs_json_emit_kv_str(Arena *a, const u8 *k, u64 klen, const u8 *v, u64 vlen);
extern i64  gs_json_emit_kv_i64(Arena *a, const u8 *k, u64 klen, i64 val);
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD   (-100)
#define O_RDONLY   0
#define O_NOFOLLOW 0400000
#define MAX_ELF_SZ 1048576UL
#define MAX_MBUF_SZ 65536UL
#define DEFAULT_ROOT "/srv/projects/gs-code/selfhost-pure-gs/subsystems"

#include "subsystems_targets.h"

static u8 g_file_buf[MAX_ELF_SZ];
static u8 g_mbuf[MAX_MBUF_SZ];
static u8 g_out_buf[4096];
static u8 g_jscratch_buf[1024];
static char g_path_buf[512];
static Arena g_out, g_jscratch;

static int str_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a), lb = gs_cstr_len(b);
    return la == lb && (int)gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}
static int parse_u64(const char *s, u64 *out) {
    if (!s || !*s) return 0;
    u64 v = 0;
    for (u64 i = 0; s[i]; i++) {
        u8 c = (u8)s[i];
        if (c < '0' || c > '9') return 0;
        v = v * 10 + (u64)(c - '0');
    }
    *out = v;
    return 1;
}
static void write_cstr(i64 fd, const char *s) { (void)gs_sys_write_all(fd, s, gs_cstr_len(s)); }
static void write_i64_line(i64 fd, i64 v) {
    u8 buf[64]; Arena a; gs_arena_init(&a, buf, sizeof(buf));
    (void)gs_arena_append_i64_dec(&a, v); (void)gs_arena_append_u8(&a, '\n');
    (void)gs_sys_write_all(fd, a.base, a.pos);
}

static u16 rd16(const u8 *p) { return (u16)p[0] | ((u16)p[1] << 8); }
static u32 rd32(const u8 *p) { return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24); }
static u64 rd64(const u8 *p) { return (u64)rd32(p) | ((u64)rd32(p + 4) << 32); }

static int is_hex_lower(u8 c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
}

static int check_elf64_zero_libc(const u8 *buf, u64 len) {
    if (len < 64) return -10;
    if (buf[0] != 0x7f || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') return -11;
    if (buf[4] != 2 || buf[5] != 1) return -12;
    if (rd16(buf + 18) != 0x3e) return -13;
    u64 e_phoff = rd64(buf + 32);
    u64 e_shoff = rd64(buf + 40);
    u16 e_phentsize = rd16(buf + 54);
    u16 e_phnum = rd16(buf + 56);
    u16 e_shentsize = rd16(buf + 58);
    u16 e_shnum = rd16(buf + 60);
    if (e_phentsize < 56 || e_phoff + (u64)e_phentsize * e_phnum > len) return -14;
    for (u16 i = 0; i < e_phnum; i++) {
        u32 p_type = rd32(buf + e_phoff + (u64)i * e_phentsize);
        if (p_type == 3) return -15;
        if (p_type == 2) return -16;
    }
    if (e_shoff != 0 && e_shnum > 0) {
        if (e_shentsize < 64 || e_shoff + (u64)e_shentsize * e_shnum > len) return -17;
        for (u16 i = 0; i < e_shnum; i++) {
            u32 sh_type = rd32(buf + e_shoff + (u64)i * e_shentsize + 4);
            if (sh_type == 6) return -18;
        }
    }
    return 0;
}

static int verify_subsys_manifest(const char *root, const char *rel, const u8 *fbuf, u64 flen) {
    u64 rlen = gs_cstr_len(rel);
    u64 slash = 0;
    for (u64 i = 0; i < rlen; i++) {
        if (rel[i] == '/') { slash = i; break; }
    }
    if (slash == 0 || slash + 1 >= rlen) return -24;

    const char *entry = rel + slash + 1; /* e.g. "bin/aes256_block.elf" */
    u64 elen = gs_cstr_len(entry);
    u64 rootl = gs_cstr_len(root);
    if (rootl + 1 + slash + 1 + 10 + 1 > 512) return -24;

    char mpath[512];
    u64 pos = 0;
    for (u64 i = 0; i < rootl; i++) mpath[pos++] = root[i];
    if (pos > 0 && mpath[pos - 1] != '/') mpath[pos++] = '/';
    for (u64 i = 0; i < slash; i++) mpath[pos++] = rel[i];
    mpath[pos++] = '/';
    static const char k_sums[] = "SHA256SUMS";
    for (u64 i = 0; i < 10; i++) mpath[pos++] = k_sums[i];
    mpath[pos] = 0;

    i64 fd = gs_sys_openat(AT_FDCWD, mpath, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return -21;

    u8 st[144];
    if (gs_sys_fstat(fd, st) < 0) { (void)gs_sys_close(fd); return -22; }
    u32 st_mode = rd32(st + 24);
    i64 st_size = (i64)rd64(st + 48);
    if ((st_mode & 0170000U) != 0100000U) { (void)gs_sys_close(fd); return -21; }
    if (st_size <= 0 || (u64)st_size >= MAX_MBUF_SZ) { (void)gs_sys_close(fd); return -22; }

    u64 got = 0;
    while (got < (u64)st_size) {
        i64 n = gs_sys_read(fd, g_mbuf + got, (u64)st_size - got);
        if (n <= 0) break;
        got += (u64)n;
    }
    (void)gs_sys_close(fd);
    if (got != (u64)st_size) return -22;

    char exp_hex[65];
    int found = 0;
    u64 i = 0;
    while (i < got) {
        u64 nl = i;
        while (nl < got && g_mbuf[nl] != '\n') nl++;
        u64 ll = nl - i;
        if (ll > 0 && g_mbuf[i + ll - 1] == '\r') ll--;
        if (ll > 66 && g_mbuf[i + 64] == ' ' && (g_mbuf[i + 65] == ' ' || g_mbuf[i + 65] == '*')) {
            int hex_ok = 1;
            for (u64 k = 0; k < 64; k++) {
                if (!is_hex_lower(g_mbuf[i + k])) { hex_ok = 0; break; }
            }
            if (hex_ok) {
                const u8 *name = g_mbuf + i + 66;
                u64 nlen = ll - 66;
                if (nlen >= 2 && name[0] == '.' && name[1] == '/') { name += 2; nlen -= 2; }
                if (nlen == elen && gs_mem_eq(name, (const u8 *)entry, elen)) {
                    for (u64 k = 0; k < 64; k++) exp_hex[k] = (char)g_mbuf[i + k];
                    exp_hex[64] = 0;
                    found++;
                }
            }
        }
        i = nl + 1;
    }
    if (found != 1) return -23;

    u8 digest[32], got_hex[65];
    gs_sha256(fbuf, flen, digest);
    gs_hex_encode(digest, 32, got_hex);
    got_hex[64] = 0;
    return gs_mem_eq(got_hex, (const u8 *)exp_hex, 64) ? 0 : -20;
}

static int verify_one(const char *full_path, u64 exp_size, const char *exp_sha, const char *manifest_root, const char *manifest_rel) {
    i64 fd = gs_sys_openat(AT_FDCWD, full_path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return -1;
    u8 st[144];
    if (gs_sys_fstat(fd, st) < 0) { (void)gs_sys_close(fd); return -2; }
    u32 st_mode = rd32(st + 24);
    i64 st_size = (i64)rd64(st + 48);
    if ((st_mode & 0170000U) != 0100000U) { (void)gs_sys_close(fd); return -3; }
    if ((st_mode & 0111U) == 0) { (void)gs_sys_close(fd); return -4; }
    if (st_size <= 0 || (u64)st_size > MAX_ELF_SZ) { (void)gs_sys_close(fd); return -5; }
    if (exp_size != 0 && (u64)st_size != exp_size) { (void)gs_sys_close(fd); return -6; }

    u64 got = 0;
    while (got < (u64)st_size) {
        i64 n = gs_sys_read(fd, g_file_buf + got, (u64)st_size - got);
        if (n <= 0) break;
        got += (u64)n;
    }
    (void)gs_sys_close(fd);
    if (got != (u64)st_size) return -7;

    int ec = check_elf64_zero_libc(g_file_buf, got);
    if (ec != 0) return ec;

    if (exp_sha) {
        u8 digest[32], hex[65];
        gs_sha256(g_file_buf, got, digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        if (!gs_mem_eq(hex, (const u8 *)exp_sha, 64)) return -20;
    } else if (manifest_root && manifest_rel) {
        return verify_subsys_manifest(manifest_root, manifest_rel, g_file_buf, got);
    }
    return 0;
}

static int run_negative_self_tests(i64 *gp, i64 *gf) {
    if (check_elf64_zero_libc((const u8 *)"", 0) == -10) (*gp)++; else (*gf)++;
    u8 fake[64];
    for (int i = 0; i < 64; i++) fake[i] = 0;
    if (check_elf64_zero_libc(fake, 64) == -11) (*gp)++; else (*gf)++;
    fake[0] = 0x7f; fake[1] = 'E'; fake[2] = 'L'; fake[3] = 'F'; fake[4] = 1; fake[5] = 1;
    if (check_elf64_zero_libc(fake, 64) == -12) (*gp)++; else (*gf)++;
    fake[4] = 2; fake[18] = 0x03; fake[19] = 0x00;
    if (check_elf64_zero_libc(fake, 64) == -13) (*gp)++; else (*gf)++;
    u8 elf_interp[120];
    for (int i = 0; i < 120; i++) elf_interp[i] = 0;
    elf_interp[0]=0x7f; elf_interp[1]='E'; elf_interp[2]='L'; elf_interp[3]='F';
    elf_interp[4]=2; elf_interp[5]=1; elf_interp[18]=0x3e;
    elf_interp[32]=64; elf_interp[54]=56; elf_interp[56]=1; elf_interp[64]=3;
    if (check_elf64_zero_libc(elf_interp, 120) == -15) (*gp)++; else (*gf)++;
    elf_interp[64]=2;
    if (check_elf64_zero_libc(elf_interp, 120) == -16) (*gp)++; else (*gf)++;
    if (verify_one("/nonexistent/subsystems_gate_missing.elf", 0, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    u8 d[32], h[65];
    gs_sha256((const u8 *)"", 0, d);
    gs_hex_encode(d, 32, h); h[64] = 0;
    if (gs_mem_eq(h, (const u8 *)"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", 64)) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static void build_path(const char *root, const char *rel) {
    u64 rl = gs_cstr_len(root), pl = gs_cstr_len(rel);
    u64 pos = 0;
    for (u64 i = 0; i < rl && pos < 500; i++) g_path_buf[pos++] = root[i];
    if (pos > 0 && g_path_buf[pos - 1] != '/') g_path_buf[pos++] = '/';
    for (u64 i = 0; i < pl && pos < 510; i++) g_path_buf[pos++] = rel[i];
    g_path_buf[pos] = 0;
}

i64 gs_main(i64 argc, char **argv) {
    if (argc == 2 && str_eq(argv[1], "--self-test-negative")) {
        i64 gp = 0, gf = 0;
        int ok = run_negative_self_tests(&gp, &gf);
        write_cstr(1, ok ? "NEG_SELF_TEST PASS " : "NEG_SELF_TEST FAIL ");
        write_i64_line(1, gp);
        return ok ? 0 : 1;
    }
    if (argc == 4 && str_eq(argv[1], "--check-file")) {
        u64 esz = 0;
        if (!parse_u64(argv[3], &esz)) return 2;
        int rc = verify_one(argv[2], esz, 0, 0, 0);
        write_cstr(1, "CHECK_FILE_RC="); write_i64_line(1, rc);
        return (rc == 0) ? 0 : 1;
    }
    if (argc == 5 && str_eq(argv[1], "--check-file")) {
        u64 esz = 0;
        if (!parse_u64(argv[3], &esz)) return 2;
        int rc = verify_one(argv[2], esz, argv[4], 0, 0);
        write_cstr(1, "CHECK_FILE_RC="); write_i64_line(1, rc);
        return (rc == 0) ? 0 : 1;
    }

    const char *root = DEFAULT_ROOT;
    int json_mode = 0;
    for (i64 i = 1; i < argc; i++) {
        if (str_eq(argv[i], "--json")) json_mode = 1;
        else if (str_eq(argv[i], "--root") && i + 1 < argc) root = argv[++i];
        else { write_cstr(2, "ERR_ARGS\n"); return 2; }
    }

    i64 passed = 0, failed = 0;
    i64 first_err = 0;
    const char *first_fail = "";
    for (int i = 0; i < NUM_TARGETS; i++) {
        build_path(root, g_targets[i].rel);
        int rc = verify_one(g_path_buf, 0, 0, root, g_targets[i].rel);
        if (rc == 0) passed++;
        else {
            failed++;
            if (first_err == 0) { first_err = rc; first_fail = g_targets[i].rel; }
        }
    }
    i64 gp = 0, gf = 0;
    (void)run_negative_self_tests(&gp, &gf);
    int ok = (failed == 0 && gf == 0);

    if (json_mode) {
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"gate", 4, (const u8 *)"subsystems_suite_gate", 21);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"status", 6, ok ? (const u8 *)"PASS" : (const u8 *)"FAIL", 4);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"targets_passed", 14, passed);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"targets_total", 13, NUM_TARGETS);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"subsystems", 10, 24);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"guards_passed", 13, gp);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"guards_total", 12, gp + gf);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"failed", 6, failed);
        if (!ok) {
            (void)gs_arena_append_u8(&g_out, ',');
            (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"first_err", 9, first_err);
            (void)gs_arena_append_u8(&g_out, ',');
            (void)gs_json_emit_kv_str(&g_out, (const u8 *)"first_fail", 10, (const u8 *)first_fail, gs_cstr_len(first_fail));
        }
        (void)gs_arena_append_u8(&g_out, '}');
        if (gs_json_validate_strict(g_out.base, g_out.pos, &g_jscratch) != 0) {
            write_cstr(2, "ERR_JSON\n");
            return 3;
        }
        (void)gs_arena_append_u8(&g_out, '\n');
        (void)gs_sys_write_all(1, g_out.base, g_out.pos);
    } else {
        write_cstr(1, ok ? "SUBSYSTEMS_SUITE_GATE PASS targets=" : "SUBSYSTEMS_SUITE_GATE FAIL targets=");
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        (void)gs_arena_append_i64_dec(&g_out, passed);
        (void)gs_arena_append_u8(&g_out, '/');
        (void)gs_arena_append_i64_dec(&g_out, NUM_TARGETS);
        (void)gs_arena_append_cstr(&g_out, " subsystems=24 guards=");
        (void)gs_arena_append_i64_dec(&g_out, gp);
        (void)gs_arena_append_u8(&g_out, '/');
        (void)gs_arena_append_i64_dec(&g_out, gp + gf);
        (void)gs_arena_append_cstr(&g_out, " failed=");
        (void)gs_arena_append_i64_dec(&g_out, failed);
        if (!ok) {
            (void)gs_arena_append_cstr(&g_out, " first_err=");
            (void)gs_arena_append_i64_dec(&g_out, first_err);
            (void)gs_arena_append_cstr(&g_out, " first_fail=");
            (void)gs_arena_append_cstr(&g_out, first_fail);
        }
        (void)gs_arena_append_u8(&g_out, '\n');
        (void)gs_sys_write_all(1, g_out.base, g_out.pos);
    }
    return ok ? 0 : 1;
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  call gs_sys_exit_group\n"
);
