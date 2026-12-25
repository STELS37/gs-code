/*
 * gs_master_suites_gate.c — Master Zero-Libc ELF64 Meta-Acceptance Gate
 * Orchestrates ALL 13/13 top-level unified zero-libc suite gates across gs-code:
 *   1. greenchat_suite_gate.elf             (20/20)
 *   2. http_suite_gate.elf                  (16/16)
 *   3. native_checkers_suite_gate.elf       (7/7, 28 sha entries)
 *   4. native_extra_suite_gate.elf          (33/33)
 *   5. native_subsystems_suite_gate.elf     (22/22, 57 examples)
 *   6. om_policy_verifiers_suite_gate.elf   (57/57)
 *   7. src_adapters_suite_gate.elf          (10/10)
 *   8. vscode_suite_gate.elf                (4/4)
 *   9. bundles_110_suite_gate.elf           (110/110, 884 files, 332 ELFs)
 *  10. subsystems_suite_gate.elf            (75/75, 24 subsystems)
 *  11. core_tests_suite_gate.elf            (29/29)
 *  12. om_integration_suite_gate.elf        (13/13)
 *  13. myvpn_integration_suite_gate.elf     (5/5)
 *
 * Checks per suite gate binary:
 *   1. openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW) — rejects symlinks & missing files
 *   2. fstat — S_ISREG, exec bit (0111), exact file size match (<= 65536 B)
 *   3. ELF64 header — \x7fELF, ELFCLASS64, ELFDATA2LSB, EM_X86_64,
 *      PT_INTERP=0, PT_DYNAMIC=0, SHT_DYNAMIC=0
 *   4. FIPS 180-4 SHA-256 (gs_sha256) exact 64-hex match
 *   5. Direct fork + optional chdir(cwd) + execve(path, argv, {NULL}) + wait4 — exit code == 0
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

static i64 sys_chdir(const char *path) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(80L), "D"(path) : "rcx", "r11", "memory");
    return ret;
}

#define AT_FDCWD   (-100)
#define O_RDONLY   0
#define O_NOFOLLOW 0400000
#define MAX_ELF_SZ 65536UL
#define DEFAULT_ROOT "/srv/projects/gs-code"
#define NUM_GATES 13
#define MAX_ARGS 4

typedef struct {
    const char *name;
    const char *rel;
    u64 size;
    const char *sha256;
    const char *cwd_rel;
    const char *args[MAX_ARGS]; /* special token "$ROOT" resolved via arg_rel */
    const char *arg_rel;
} GateSpec;

static const GateSpec g_gates[NUM_GATES] = {
    {"greenchat", "integration/greenchat-zero-libc/gate/greenchat_suite_gate.elf",
        15216, "e1df0d35d9ff3eec8b2e2152af2faa243dac1abd73c852e7483fb6b8b0caab52",
        0, {"--verify", "--root", "$ARG", 0}, "integration/greenchat-zero-libc"},
    {"http", "integration/http-zero-libc/gate/http_suite_gate.elf",
        17920, "98b8c2e077a0913b08c423801a16b46d343200476a7fa06d349cdbff24388d36",
        0, {0}, 0},
    {"native_checkers", "integration/native-checkers-zero-libc/native_checkers_suite_gate.elf",
        13512, "37bd09262a62f4b063f658e8fb834837130046d3f50e00b1bb6d769ed9e72b75",
        "integration/native-checkers-zero-libc", {0}, 0},
    {"native_extra", "integration/native-extra-zero-libc/gate/native_extra_suite_gate.elf",
        22968, "7bdee791704bea8f292774c4ed9e45c8f2e9530fc5c29199e5def0f6d0d7cc80",
        0, {"--verify-all", "$ARG", 0}, "integration/native-extra-zero-libc"},
    {"native_subsystems", "integration/native-subsystems-zero-libc/gate/native_subsystems_suite_gate.elf",
        12648, "78ac17df1b0a33a8e34d01d5c5224024bfe4005d05e504c174a65708c7fcfad2",
        0, {"--verify", "$ARG", 0}, "integration/native-subsystems-zero-libc"},
    {"om_policy_verifiers", "integration/office-managers-zero-libc/gate/om_policy_verifiers_suite_gate.elf",
        21464, "1537151f848a62f312d6dbbe2d1522de3bdf53498d38dda8b8649f6f83238f1b",
        0, {0}, 0},
    {"src_adapters", "integration/src-adapters-stdlib-zero-libc/gate/src_adapters_suite_gate.elf",
        11016, "874612742934cf1190509746cb96d0ae62e8a7880cfc345f197b2a472088f975",
        0, {"--verify-all", "$ARG", 0}, "integration/src-adapters-stdlib-zero-libc"},
    {"vscode", "integration/vscode-zero-libc/gate/vscode_suite_gate.elf",
        14720, "e028cec5f4dfdb09f43d2a3526404568db07ed53e881f4f714b15642bba14542",
        0, {0}, 0},
    {"bundles_110", "selfhost-pure-gs/gates/bundles-110/bundles_110_suite_gate.elf",
        14016, "50cf0211626ffc1dd3794d23a42cbf1a6954e4a3e4f04dd34414fcba482fc3d1",
        0, {"--verify", "$ARG", 0}, "selfhost-pure-gs"},
    {"subsystems", "selfhost-pure-gs/gates/subsystems-gate/subsystems_suite_gate.elf",
        23296, "86241977cd27f5ac344388f5e369da056a1de608adc47b2637a707c2d9d0fb05",
        0, {0}, 0},
    {"core_tests", "test/zero-libc-core-suites/gate/core_tests_suite_gate.elf",
        18440, "fcd04e48b44f676e0288d31daa5afdff702f0e899d57a6521607dab00fd9c8e2",
        0, {"--verify-all", "$ARG", 0}, "test/zero-libc-core-suites"},
    {"om_integration", "integration/office-managers/gate/om_integration_suite_gate.elf",
        15856, "8833306c9b5376ae5bb8cd10510e8e9f79e897757ffff1a49c99e18442c5503c",
        0, {"--root", "$ARG", 0}, "integration/office-managers"},
    {"myvpn_integration", "integration/myvpn/gate/myvpn_integration_suite_gate.elf",
        14768, "ef0f507b9661c33129887540183152f315e175519604ca913b50eead040536be",
        0, {"--root", "$ARG", 0}, "integration/myvpn"},
};

static u8 g_file_buf[MAX_ELF_SZ];
static u8 g_out_buf[4096];
static u8 g_jscratch_buf[1024];
static char g_path_buf[512];
static char g_cwd_buf[512];
static char g_arg_buf[512];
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

static void build_path(char *dst, const char *root, const char *rel) {
    u64 rl = gs_cstr_len(root), pl = gs_cstr_len(rel);
    u64 pos = 0;
    for (u64 i = 0; i < rl && pos < 500; i++) dst[pos++] = root[i];
    if (pos > 0 && dst[pos - 1] != '/') dst[pos++] = '/';
    for (u64 i = 0; i < pl && pos < 510; i++) dst[pos++] = rel[i];
    dst[pos] = 0;
}

static int run_child_empty_env(const char *path, const char *cwd, const char *const *extra_args, const char *resolved_arg) {
    i64 pid = gs_sys_fork();
    if (pid < 0) return -30;
    if (pid == 0) {
        if (cwd && sys_chdir(cwd) != 0) gs_sys_exit_group(126);
        (void)gs_sys_close(0);
        (void)gs_sys_openat(AT_FDCWD, "/dev/null", O_RDONLY, 0);
        (void)gs_sys_close(1);
        (void)gs_sys_openat(AT_FDCWD, "/dev/null", 1, 0);
        (void)gs_sys_close(2);
        (void)gs_sys_openat(AT_FDCWD, "/dev/null", 1, 0);
        char *argv[MAX_ARGS + 2];
        int k = 0;
        argv[k++] = (char *)path;
        if (extra_args) {
            for (int i = 0; i < MAX_ARGS && extra_args[i]; i++) {
                if (str_eq(extra_args[i], "$ARG") && resolved_arg) argv[k++] = (char *)resolved_arg;
                else argv[k++] = (char *)extra_args[i];
            }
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

static int verify_one(const char *full_path, u64 exp_size, const char *exp_sha,
                      const char *cwd, const char *const *args, const char *resolved_arg, int exec_check) {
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
        int rc = run_child_empty_env(full_path, cwd, args, resolved_arg);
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
    if (verify_one("/nonexistent/master_gate_missing.elf", 0, 0, 0, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    u8 d[32], h[65];
    gs_sha256((const u8 *)"", 0, d);
    gs_hex_encode(d, 32, h); h[64] = 0;
    if (gs_mem_eq(h, (const u8 *)"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", 64)) (*gp)++; else (*gf)++;
    return (*gf == 0);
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
        int rc = verify_one(argv[2], esz, 0, 0, 0, 0, 0);
        write_cstr(1, "CHECK_FILE_RC="); write_i64_line(1, rc);
        return (rc == 0) ? 0 : 1;
    }
    if (argc == 5 && str_eq(argv[1], "--check-file")) {
        u64 esz = 0;
        if (!parse_u64(argv[3], &esz)) return 2;
        int rc = verify_one(argv[2], esz, argv[4], 0, 0, 0, 0);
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
    for (int i = 0; i < NUM_GATES; i++) {
        build_path(g_path_buf, root, g_gates[i].rel);
        const char *cwd = 0;
        if (g_gates[i].cwd_rel) {
            build_path(g_cwd_buf, root, g_gates[i].cwd_rel);
            cwd = g_cwd_buf;
        }
        const char *resolved_arg = 0;
        if (g_gates[i].arg_rel) {
            build_path(g_arg_buf, root, g_gates[i].arg_rel);
            resolved_arg = g_arg_buf;
        }
        int rc = verify_one(g_path_buf, g_gates[i].size, g_gates[i].sha256, cwd, g_gates[i].args, resolved_arg, 1);
        if (rc == 0) passed++;
        else {
            failed++;
            if (first_err == 0) { first_err = rc; first_fail = g_gates[i].name; }
        }
    }
    i64 gp = 0, gf = 0;
    (void)run_negative_self_tests(&gp, &gf);
    int ok = (failed == 0 && gf == 0);

    if (json_mode) {
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"gate", 4, (const u8 *)"gs_master_suites_gate", 21);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"status", 6, ok ? (const u8 *)"PASS" : (const u8 *)"FAIL", 4);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"gates_passed", 12, passed);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"gates_total", 11, NUM_GATES);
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
        write_cstr(1, ok ? "GS_MASTER_SUITES_GATE PASS gates=" : "GS_MASTER_SUITES_GATE FAIL gates=");
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        (void)gs_arena_append_i64_dec(&g_out, passed);
        (void)gs_arena_append_u8(&g_out, '/');
        (void)gs_arena_append_i64_dec(&g_out, NUM_GATES);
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
