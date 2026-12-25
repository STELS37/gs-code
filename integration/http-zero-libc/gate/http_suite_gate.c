/*
 * http_suite_gate.c — Unified Zero-Libc ELF64 Acceptance Gate
 * Covers ALL 16/16 = 100% HTTP / GreenChat zero-libc contract & validator ELFs across:
 *   integration/http-zero-libc/ (root + gc-batch2..3 + batch4..16)
 *
 * Checks per binary:
 *   1. openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW) — rejects symlinks & missing files
 *   2. fstat — S_ISREG, exec bit (0111), exact file size match (<= 65536 B)
 *   3. ELF64 header — \x7fELF, ELFCLASS64, ELFDATA2LSB, EM_X86_64,
 *      PT_INTERP=0, PT_DYNAMIC=0, SHT_DYNAMIC=0
 *   4. FIPS 180-4 SHA-256 (gs_sha256) exact 64-hex match
 *   5. Direct fork + execve(path, argv, {NULL}) + wait4 — exit code == 0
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
extern i64  gs_sys_fork(void);
extern i64  gs_sys_execve(const char *path, char *const argv[], char *const envp[]);
extern i64  gs_sys_wait4(i64 pid, int *wstatus, int options, void *rusage);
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
#define MAX_ELF_SZ 65536UL
#define DEFAULT_ROOT "/srv/projects/gs-code/integration/http-zero-libc"
#define NUM_TARGETS 16
#define MAX_ARGS 12

typedef struct {
    const char *rel;
    u64 size;
    const char *sha256;
    const char *args[MAX_ARGS];
} Target;

static const Target g_targets[NUM_TARGETS] = {
    {"gs_greenchat_http_contracts.elf", 10408, "c1fceeeffba65ec9c5bf1fc5cdf93e9dbb56dec72f0f7682630836b44c4ce370",
        {"dispute-status", "open", 0}},
    {"gc-batch2/gs_gc_batch2_validators.elf", 9352, "c4ac5bf798e0fc286aa2bf56ef5e01a86c50eca430c304d7c3fe59f5e1660412",
        {"issuance-mode", "GCN", "fixed", 0}},
    {"gc-batch3/gs_gc_batch3_validators.elf", 9272, "2c170ec58ef2fe91f2f4885e7f4ab4334a1a0713cacda01fcb43cd3584b4aa37",
        {"privacy-default", "everybody", 0}},
    {"batch4/gs_gc_batch4_validators.elf", 8936, "d3e1d717d44645982731e624db81e56465ce518fbd336abf796100ad6814e1d8",
        {"bench-ready", "1", "1", "1", "1", "1", "1", "1", "1", "1", 0}},
    {"batch5/gs_gc_batch5_validators.elf", 13120, "23d5e21e43cd6919a2e88e6487f1a3acc60e11a8c467e40c86342899ae185b94",
        {"tz-check", "UTC", 0}},
    {"batch6/gs_gc_batch6_validators.elf", 13176, "3f8c9c0a11cfba6796d457494f265b89b392def00375d8a67435633405659278",
        {"notify-mode", "0", 0}},
    {"batch7/gs_gc_batch7_validators.elf", 9056, "72856c6a1da5d9ceb05a64af1f95cb43064812596a2c54dd09bec4c4fee44bae",
        {"og-key-id", "abc123", 0}},
    {"batch8/gs_gc_batch8_validators.elf", 9376, "555e712df0e8a7b985ad6e8f1b4561f1c0a13054e64dd356f0971dfd343c89ec",
        {"conf-ttl", "1", "1", "1", "1000", "3600", 0}},
    {"batch9/gs_gc_batch9_validators.elf", 9328, "b192e8e759730ba24f712a16826472989895b7a2748b1f332fea6d5418fd052a",
        {"bot-scope-bit", "read", 0}},
    {"batch10/gs_gc_batch10_validators.elf", 10424, "e9742b5642612b2a35cd6b87d2756eb97d110c7d05718a4c47649f9f4b12061d",
        {"dispute-status", "open", 0}},
    {"batch11/gs_gc_batch11_validators.elf", 13272, "dd42b9769d897469d97d1e4faa974e38158c0d4a7c9b224a6d400d725aea4024",
        {"netguard", "https://example.com", 0}},
    {"batch12/gs_gc_batch12_validators.elf", 13384, "39c7a9146fd602141d859d71f16db98feb292161b979172a2d16446fca52c2ee",
        {"ep-markup", "100", 0}},
    {"batch13/gs_gc_batch13_validators.elf", 13664, "a2409808d42e3cc4b04c7677276faa81b4c8a76919741ad9f9959a682252f12b",
        {"fp-class", "100", 0}},
    {"batch14/gs_gc_batch14_validators.elf", 18240, "fdbad47eb35f5c3e05a10b5706552f862d99f8194728ed4ddef56cea728ee1cc",
        {"diag-sanitize", 0}},
    {"batch15/gs_gc_batch15_validators.elf", 13848, "3964b2453f609e28de6b43fa7cd7ebd0e92dc4cad5f20021f5d37d8a3cce7b13",
        {"geo-parse-ip", "1.2.3.4", 0}},
    {"batch16/gs_gc_batch16_validators.elf", 14688, "ea570ba34e9d66ef9a952355eec9be2876c94d5f12d4ee21182826fead31fa07",
        {"http-service-health", 0}},
};

static u8 g_file_buf[MAX_ELF_SZ];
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

static int run_child_empty_env(const char *path, const char *const *extra_args) {
    i64 pid = gs_sys_fork();
    if (pid < 0) return -30;
    if (pid == 0) {
        (void)gs_sys_close(0);
        (void)gs_sys_openat(AT_FDCWD, "/dev/null", O_RDONLY, 0);
        (void)gs_sys_close(1);
        (void)gs_sys_close(2);
        char *argv[MAX_ARGS + 2];
        int k = 0;
        argv[k++] = (char *)path;
        if (extra_args) {
            for (int i = 0; i < MAX_ARGS && extra_args[i]; i++) argv[k++] = (char *)extra_args[i];
        }
        argv[k] = 0;
        char *envp[1];
        envp[0] = 0;
        (void)gs_sys_execve(path, argv, envp);
        gs_sys_exit_group(127);
    }
    int status = -1;
    i64 wr = gs_sys_wait4(pid, &status, 0, 0);
    if (wr != pid) return -31;
    if ((status & 0x7f) != 0) return -32;
    int code = (status >> 8) & 0xff;
    return (code == 0) ? 0 : -33;
}

static int verify_one(const char *full_path, u64 exp_size, const char *exp_sha, const char *const *args, int exec_check) {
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
    }
    if (exec_check) {
        int rc = run_child_empty_env(full_path, args);
        if (rc != 0) return rc;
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
    if (verify_one("/nonexistent/http_gate_missing.elf", 0, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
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
        int rc = verify_one(argv[2], esz, argv[4], 0, 1);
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
        int rc = verify_one(g_path_buf, g_targets[i].size, g_targets[i].sha256, g_targets[i].args, 1);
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
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"gate", 4, (const u8 *)"http_suite_gate", 15);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"status", 6, ok ? (const u8 *)"PASS" : (const u8 *)"FAIL", 4);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"targets_passed", 14, passed);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"targets_total", 13, NUM_TARGETS);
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
        write_cstr(1, ok ? "HTTP_SUITE_GATE PASS targets=" : "HTTP_SUITE_GATE FAIL targets=");
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        (void)gs_arena_append_i64_dec(&g_out, passed);
        (void)gs_arena_append_u8(&g_out, '/');
        (void)gs_arena_append_i64_dec(&g_out, NUM_TARGETS);
        (void)gs_arena_append_cstr(&g_out, " guards=");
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
