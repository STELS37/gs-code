/*
 * gs_driver_p3.c — Standalone Zero-Libc Multi-Stage Pure-GS Compiler Driver
 *
 * Linked directly with gs_rt_{fs,proc,arena,json,crypto}.o via:
 *   ld -static --no-dynamic-linker -s -nostdlib -e _start
 * Zero libc, zero Python, zero Node, zero shell forks, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Usage:
 *   gs_driver_p3.elf --verify-stack [--json]
 *   gs_driver_p3.elf --fixed-point [--json]
 *   gs_driver_p3.elf --det-compile <src.gs> <out.elf> [launcher flags...]
 *   gs_driver_p3.elf --sha256 <file>
 *   gs_driver_p3.elf --check-elf64 <file>
 *   gs_driver_p3.elf --help
 */

typedef unsigned char      u8;
typedef unsigned short     u16;
typedef unsigned int       u32;
typedef unsigned long      u64;
typedef long               i64;
typedef int                i32;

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
extern i64 gs_sys_openat_ro_nofollow(i64 dirfd, const char *path);
extern i64 gs_sys_openat_safe_create(i64 dirfd, const char *path, i64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_read_all(i64 fd, void *buf, u64 count);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);
extern i64 gs_sys_lstat(const char *path, void *statbuf);
extern i64 gs_sys_rename(const char *oldpath, const char *newpath);
extern i64 gs_sys_unlink(const char *path);
extern i64 gs_sys_mkdir(const char *path, i64 mode);
extern i64 gs_sys_getdents64(i64 fd, void *dirp, u64 count);

/* Runtime imports: gs_rt_proc.s */
extern i64 gs_sys_fork(void);
extern i64 gs_sys_pipe2(i32 fds[2], i64 flags);
extern i64 gs_sys_dup2(i64 oldfd, i64 newfd);
extern i64 gs_sys_execve(const char *path, char *const argv[], char *const envp[]);
extern i64 gs_sys_wait4(i64 pid, i32 *wstatus, i64 options, void *rusage);
extern i64 gs_sys_getpid(void);
extern i64 gs_sys_clock_gettime(i64 clk_id, TimeSpec *tp);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

static i64 sys_rmdir(const char *path) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(84), "D"(path) : "rcx", "r11", "memory");
    return ret;
}

static i64 sys_readlink(const char *path, char *buf, u64 bufsz) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(89), "D"(path), "S"(buf), "d"(bufsz) : "rcx", "r11", "memory");
    return ret;
}

static i64 sys_access(const char *path, i64 mode) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(21), "D"(path), "S"(mode) : "rcx", "r11", "memory");
    return ret;
}

/* Runtime imports: gs_rt_arena.s */
extern void gs_arena_init(Arena *a, u8 *base, u64 cap);
extern void gs_mem_copy(u8 *dst, const u8 *src, u64 len);
extern i64 gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64 gs_cstr_len(const char *s);
extern i64 gs_arena_append_bytes(Arena *a, const u8 *src, u64 len);
extern i64 gs_arena_append_u8(Arena *a, u8 ch);
extern i64 gs_arena_append_cstr(Arena *a, const char *s);
extern i64 gs_arena_append_i64_dec(Arena *a, i64 val);

/* Runtime imports: gs_rt_json.s */
extern i64 gs_json_validate_strict(const u8 *buf, u64 len, Arena *scratch);
extern i64 gs_json_emit_kv_str(Arena *a, const u8 *k, u64 klen, const u8 *v, u64 vlen);
extern i64 gs_json_emit_kv_i64(Arena *a, const u8 *k, u64 klen, i64 val);

/* Runtime imports: gs_rt_crypto.s */
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD        (-100)
#define O_RDONLY        0
#define O_CLOEXEC       0x80000
#define CLOCK_MONOTONIC 1
#define MAX_FILE_BYTES  (4U * 1024U * 1024U)
#define STAT_SIZE_OFF   48

static u8 g_file_buf[MAX_FILE_BYTES];
static u8 g_file_buf2[MAX_FILE_BYTES];
static u8 g_stat[144];
static u8 g_out_buf[16384];
static u8 g_jscratch_buf[2048];
static Arena g_out;
static Arena g_jscratch;

static const char DEFAULT_LAUNCHER_PATH[] = "selfhost-pure-gs/bin/gs_launcher_p2.elf";
static const char DEFAULT_GEN_DIR[]       = "selfhost-pure-gs/gen";
static const char CACHE_DIR[]             = ".gs-cache";
static const char FP_TMP_DIR[]            = ".gs-cache/.driver_p3_fp";
static const char ENV_PATH[]              = "PATH=";
static char g_launcher_path[512];
static char g_gen_dir[512];
static char g_env_gen[544];
static char g_exe_root_dir[512];
#define LAUNCHER_PATH g_launcher_path
#define GEN_DIR       g_gen_dir
#define ENV_GEN       g_env_gen

typedef struct {
    const char *name;
    const char *src;
    const char *bin;
    const char *scalars;
    const char *geo;
} StageSpec;

static const StageSpec STAGES[5] = {
    { "S1", "src/selfhost/source-inventory-builder.gs",
            "native-source-inventory-builder-linux.elf",  "2", "1048576,524288,0" },
    { "S2", "src/selfhost/source-inventory-resolver.gs",
            "native-source-inventory-resolver-linux.elf", "8", "1048576,524288,0" },
    { "S3", "src/selfhost/record-projector.gs",
            "native-record-projector-linux.elf",          "0", "1048576,760000,0" },
    { "S4", "src/selfhost/record-emitter.gs",
            "native-record-emitter-linux.elf",            "0", "2097152,1048576,0" },
    { "S5", "src/selfhost/record-elf-linker.gs",
            "native-record-elf-linker-linux.elf",         "0", "2097152,1835016,0" },
};

static int str_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return (int)gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}

static void join_path(char *dst, u64 cap, const char *a, const char *b) {
    u64 pos = 0;
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la + 1 + lb + 1 > cap) { dst[0] = 0; return; }
    gs_mem_copy((u8 *)dst, (const u8 *)a, la);
    pos = la;
    dst[pos++] = '/';
    gs_mem_copy((u8 *)(dst + pos), (const u8 *)b, lb);
    pos += lb;
    dst[pos] = 0;
}

static void append_suffix(char *dst, u64 cap, const char *a, const char *suf) {
    u64 la = gs_cstr_len(a);
    u64 ls = gs_cstr_len(suf);
    if (la + ls + 1 > cap) { dst[0] = 0; return; }
    gs_mem_copy((u8 *)dst, (const u8 *)a, la);
    gs_mem_copy((u8 *)(dst + la), (const u8 *)suf, ls);
    dst[la + ls] = 0;
}

static i64 now_ms(void) {
    TimeSpec ts;
    ts.tv_sec = 0;
    ts.tv_nsec = 0;
    if (gs_sys_clock_gettime(CLOCK_MONOTONIC, &ts) < 0) return 0;
    return ts.tv_sec * 1000 + ts.tv_nsec / 1000000;
}

static u16 rd_u16(const u8 *p) {
    return (u16)((u16)p[0] | ((u16)p[1] << 8));
}

static u32 rd_u32(const u8 *p) {
    return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
}

static u64 rd_u64(const u8 *p) {
    return (u64)rd_u32(p) | ((u64)rd_u32(p + 4) << 32);
}

/* Returns 1 iff valid static zero-libc x86-64 ELF64 (INTERP=0, DYN_SEC=0). */
static int verify_elf64_zero_libc(const u8 *buf, u64 len) {
    if (len < 64) return 0;
    if (buf[0] != 0x7f || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') return 0;
    if (buf[4] != 2 || buf[5] != 1) return 0;       /* ELFCLASS64, ELFDATA2LSB */
    u16 e_type = rd_u16(buf + 16);
    u16 e_machine = rd_u16(buf + 18);
    if (e_type != 2 && e_type != 3) return 0;       /* ET_EXEC or ET_DYN */
    if (e_machine != 62) return 0;                  /* EM_X86_64 */
    u64 e_phoff = rd_u64(buf + 32);
    u16 e_phentsize = rd_u16(buf + 54);
    u16 e_phnum = rd_u16(buf + 56);
    if (e_phnum == 0 || e_phentsize < 56) return 0;
    if (e_phoff + (u64)e_phnum * (u64)e_phentsize > len) return 0;
    int has_load = 0;
    for (u16 i = 0; i < e_phnum; i++) {
        const u8 *ph = buf + e_phoff + (u64)i * (u64)e_phentsize;
        u32 p_type = rd_u32(ph);
        if (p_type == 1) has_load = 1;              /* PT_LOAD */
        if (p_type == 2 || p_type == 3) return 0;   /* PT_DYNAMIC or PT_INTERP */
    }
    return has_load;
}

static const char *errno_name(i64 rc) {
    if (rc == -2) return "SIZE_LIMIT_OR_ENOENT";
    switch (-rc) {
        case 1:  return "EPERM";
        case 2:  return "ENOENT";
        case 5:  return "EIO";
        case 13: return "EACCES";
        case 17: return "EEXIST";
        case 20: return "ENOTDIR";
        case 21: return "EISDIR";
        case 22: return "EINVAL";
        case 27: return "EFBIG";
        case 40: return "ELOOP";
        default: return "IO_ERROR";
    }
}

static void report_io_err(const char *op, const char *path, i64 rc) {
    u8 ebuf[1024];
    Arena ea;
    gs_arena_init(&ea, ebuf, sizeof(ebuf));
    gs_arena_append_cstr(&ea, "ERR[");
    gs_arena_append_cstr(&ea, op);
    gs_arena_append_cstr(&ea, "]: ");
    gs_arena_append_cstr(&ea, path);
    gs_arena_append_cstr(&ea, ": ");
    if (rc == -2002) {
        gs_arena_append_cstr(&ea, "SIZE_LIMIT");
    } else if (rc == -2003) {
        gs_arena_append_cstr(&ea, "SHORT_READ");
    } else if (rc == -2) {
        gs_arena_append_cstr(&ea, "ENOENT");
    } else {
        gs_arena_append_cstr(&ea, errno_name(rc));
    }
    gs_arena_append_cstr(&ea, " (code=");
    gs_arena_append_i64_dec(&ea, rc);
    gs_arena_append_cstr(&ea, ")\n");
    gs_sys_write_all(2, ea.base, ea.pos);
}

static i64 read_file_and_hash(const char *path, u8 *buf, u64 buf_cap, u64 *out_len, u8 digest[32], char hex[65]) {
    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, path);
    if (fd < 0) return fd;
    i64 sr = gs_sys_fstat(fd, g_stat);
    if (sr < 0) { gs_sys_close(fd); return sr; }
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (sz > buf_cap) { gs_sys_close(fd); return -2002; }
    i64 got = gs_sys_read_all(fd, buf, sz);
    gs_sys_close(fd);
    if (got < 0) return got;
    if ((u64)got != sz) return -2003;
    *out_len = sz;
    gs_sha256(buf, sz, digest);
    gs_hex_encode(digest, 32, (u8 *)hex);
    hex[64] = 0;
    return 0;
}

static void json_kv_i64(const char *k, i64 v, int comma) {
    if (comma) gs_arena_append_u8(&g_out, ',');
    gs_json_emit_kv_i64(&g_out, (const u8 *)k, gs_cstr_len(k), v);
}

static void json_kv_str(const char *k, const char *v, int comma) {
    if (comma) gs_arena_append_u8(&g_out, ',');
    gs_json_emit_kv_str(&g_out, (const u8 *)k, gs_cstr_len(k), (const u8 *)v, gs_cstr_len(v));
}

static void flush_stdout(int validate_json, i64 rc) {
    if (validate_json) {
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        if (gs_json_validate_strict(g_out.base, g_out.pos, &g_jscratch) != 0) {
            static const char err[] = "ERR: invalid JSON output\n";
            gs_sys_write_all(2, err, sizeof(err) - 1);
            gs_sys_exit_group(2);
        }
    }
    gs_arena_append_u8(&g_out, '\n');
    gs_sys_write_all(1, g_out.base, g_out.pos);
    gs_sys_exit_group(rc);
}

static void cmd_verify_stack(int json_mode) {
    u8 tc_concat[64 * 6];
    u64 tc_pos = 0;
    u64 sz = 0;
    u8 dig[32];
    char hex[65];
    char pbuf[256];

    i64 lrc = read_file_and_hash(LAUNCHER_PATH, g_file_buf, MAX_FILE_BYTES, &sz, dig, hex);
    if (lrc < 0) {
        report_io_err("verify-stack", LAUNCHER_PATH, lrc);
        gs_sys_exit_group(1);
    }
    int lnch_ok = verify_elf64_zero_libc(g_file_buf, sz);
    u64 lnch_sz = sz;
    gs_mem_copy(tc_concat + tc_pos, (const u8 *)hex, 64);
    tc_pos += 64;

    u64 total_s1_s5 = 0;
    int stages_ok = 0;
    int stages_elf_ok = 0;
    for (int i = 0; i < 5; i++) {
        join_path(pbuf, sizeof(pbuf), GEN_DIR, STAGES[i].bin);
        if (read_file_and_hash(pbuf, g_file_buf, MAX_FILE_BYTES, &sz, dig, hex) < 0) continue;
        stages_ok++;
        total_s1_s5 += sz;
        if (verify_elf64_zero_libc(g_file_buf, sz)) stages_elf_ok++;
        gs_mem_copy(tc_concat + tc_pos, (const u8 *)hex, 64);
        tc_pos += 64;
    }

    u8 tc_dig[32];
    char tc_hex[65];
    gs_sha256(tc_concat, tc_pos, tc_dig);
    gs_hex_encode(tc_dig, 32, (u8 *)tc_hex);
    tc_hex[64] = 0;

    int ok = (lnch_ok && stages_ok == 5 && stages_elf_ok == 5);
    if (json_mode) {
        gs_arena_append_u8(&g_out, '{');
        json_kv_str("mode", "verify-stack", 0);
        json_kv_str("status", ok ? "PASS" : "FAIL", 1);
        json_kv_i64("launcher_bytes", (i64)lnch_sz, 1);
        json_kv_i64("launcher_zero_libc", lnch_ok, 1);
        json_kv_i64("stages_present", stages_ok, 1);
        json_kv_i64("stages_zero_libc", stages_elf_ok, 1);
        json_kv_i64("s1_s5_bytes", (i64)total_s1_s5, 1);
        json_kv_str("tc_fp", tc_hex, 1);
        gs_arena_append_u8(&g_out, '}');
        flush_stdout(1, ok ? 0 : 1);
    } else {
        gs_arena_append_cstr(&g_out, ok ? "GS_DRIVER_P3_STACK=PASS" : "GS_DRIVER_P3_STACK=FAIL");
        gs_arena_append_cstr(&g_out, " launcher=");
        gs_arena_append_i64_dec(&g_out, (i64)lnch_sz);
        gs_arena_append_cstr(&g_out, "B s1_s5_total=");
        gs_arena_append_i64_dec(&g_out, (i64)total_s1_s5);
        gs_arena_append_cstr(&g_out, "B tc=");
        gs_arena_append_bytes(&g_out, (const u8 *)tc_hex, 12);
        flush_stdout(0, ok ? 0 : 1);
    }
}

static i64 spawn_launcher(char *const argv[]) {
    char *envp[3];
    envp[0] = (char *)ENV_PATH;
    envp[1] = (char *)ENV_GEN;
    envp[2] = 0;
    i64 pid = gs_sys_fork();
    if (pid == 0) {
        gs_sys_execve(LAUNCHER_PATH, argv, envp);
        gs_sys_exit_group(127);
    }
    return pid;
}

static i64 spawn_launcher_quiet(char *const argv[]) {
    char *envp[3];
    envp[0] = (char *)ENV_PATH;
    envp[1] = (char *)ENV_GEN;
    envp[2] = 0;
    i64 pid = gs_sys_fork();
    if (pid == 0) {
        i64 dn = gs_sys_openat(AT_FDCWD, "/dev/null", 0x20001 /* O_WRONLY | O_NOFOLLOW */, 0);
        if (dn >= 0) {
            gs_sys_dup2((i32)dn, 2);
            if (dn > 2) gs_sys_close((i32)dn);
        }
        gs_sys_execve(LAUNCHER_PATH, argv, envp);
        gs_sys_exit_group(127);
    }
    return pid;
}

static int wait_exit_ok(i64 pid) {
    if (pid <= 0) return 0;
    i32 st = 0;
    if (gs_sys_wait4(pid, &st, 0, 0) < 0) return 0;
    return (st == 0);
}

static const char *bundle_stage_source(const char *src,
                                       const char *const *deps, int dep_cnt,
                                       int resolve_imports, const char *gen_dir,
                                       char **envp, char *bundle_path, u64 bundle_cap,
                                       int *has_temp_out, int bundle_tag);

static void cmd_fixed_point(int json_mode, char **envp) {
    i64 t0 = now_ms();
    i64 mk1 = gs_sys_mkdir(CACHE_DIR, 0700);
    if (mk1 < 0 && mk1 != -17) {
        gs_sys_write_all(2, "FAIL: mkdir CACHE_DIR\n", 22);
        gs_sys_exit_group(1);
    }
    i64 mk2 = gs_sys_mkdir(FP_TMP_DIR, 0700);
    if (mk2 < 0 && mk2 != -17) {
        gs_sys_write_all(2, "FAIL: mkdir FP_TMP_DIR\n", 23);
        gs_sys_exit_group(1);
    }

    char out_paths[5][256];
    char bpaths[5][512];
    int btemps[5] = {0, 0, 0, 0, 0};
    i64 pids[5];
    for (int i = 0; i < 5; i++) {
        join_path(out_paths[i], sizeof(out_paths[i]), FP_TMP_DIR, STAGES[i].bin);
        gs_sys_unlink(out_paths[i]);
        const char *compile_src = bundle_stage_source(STAGES[i].src, 0, 0, 1,
                                                      GEN_DIR, envp, bpaths[i],
                                                      sizeof(bpaths[i]), &btemps[i], i);
        char *argv[15];
        argv[0]  = (char *)LAUNCHER_PATH;
        argv[1]  = (char *)compile_src;
        argv[2]  = out_paths[i];
        argv[3]  = (char *)"--ordinal";
        argv[4]  = (char *)"-1";
        argv[5]  = (char *)"--regions";
        argv[6]  = (char *)"2";
        argv[7]  = (char *)"--scalars";
        argv[8]  = (char *)STAGES[i].scalars;
        argv[9]  = (char *)"--geo";
        argv[10] = (char *)STAGES[i].geo;
        argv[11] = (char *)"--region-result";
        argv[12] = (char *)"--zero-owned";
        argv[13] = 0;
        pids[i] = spawn_launcher(argv);
    }

    int matches = 0;
    int elf_ok = 0;
    u64 total_bytes = 0;
    char ref_path[256];
    u64 s1 = 0, s2 = 0;
    u8 d1[32], d2[32];
    char h1[65], h2[65];

    for (int i = 0; i < 5; i++) {
        int rc_ok = wait_exit_ok(pids[i]);
        if (btemps[i]) gs_sys_unlink(bpaths[i]);
        join_path(ref_path, sizeof(ref_path), GEN_DIR, STAGES[i].bin);
        if (rc_ok &&
            read_file_and_hash(out_paths[i], g_file_buf, MAX_FILE_BYTES, &s1, d1, h1) == 0 &&
            read_file_and_hash(ref_path,     g_file_buf2, MAX_FILE_BYTES, &s2, d2, h2) == 0) {
            total_bytes += s1;
            if (verify_elf64_zero_libc(g_file_buf, s1)) elf_ok++;
            if (s1 == s2 && gs_mem_eq(d1, d2, 32)) {
                matches++;
            } else {
                u8 ebuf[256];
                Arena ea;
                gs_arena_init(&ea, ebuf, sizeof(ebuf));
                gs_arena_append_cstr(&ea, "ERR[fixed-point]: ");
                gs_arena_append_cstr(&ea, STAGES[i].name);
                gs_arena_append_cstr(&ea, " mismatch (built=");
                gs_arena_append_i64_dec(&ea, (i64)s1);
                gs_arena_append_cstr(&ea, "B ref=");
                gs_arena_append_i64_dec(&ea, (i64)s2);
                gs_arena_append_cstr(&ea, "B)\n");
                gs_sys_write_all(2, ea.base, ea.pos);
            }
        } else {
            report_io_err("fixed-point", STAGES[i].name, rc_ok ? -5 : -1);
        }
        gs_sys_unlink(out_paths[i]);
    }
    i64 elapsed = now_ms() - t0;
    int ok = (matches == 5 && elf_ok == 5);

    if (json_mode) {
        gs_arena_append_u8(&g_out, '{');
        json_kv_str("mode", "fixed-point", 0);
        json_kv_str("status", ok ? "PASS" : "FAIL", 1);
        json_kv_i64("fp_matches", matches, 1);
        json_kv_i64("fp_total", 5, 1);
        json_kv_i64("zero_libc_count", elf_ok, 1);
        json_kv_i64("s1_s5_bytes", (i64)total_bytes, 1);
        json_kv_i64("elapsed_ms", elapsed, 1);
        gs_arena_append_u8(&g_out, '}');
        flush_stdout(1, ok ? 0 : 1);
    } else {
        gs_arena_append_cstr(&g_out, ok ? "SELFHOST_FIXED_POINT=5/5_PASS" : "SELFHOST_FIXED_POINT=FAIL");
        gs_arena_append_cstr(&g_out, " matches=");
        gs_arena_append_i64_dec(&g_out, matches);
        gs_arena_append_cstr(&g_out, "/5 zero_libc=");
        gs_arena_append_i64_dec(&g_out, elf_ok);
        gs_arena_append_cstr(&g_out, "/5 total_s1_s5=");
        gs_arena_append_i64_dec(&g_out, (i64)total_bytes);
        gs_arena_append_cstr(&g_out, "B elapsed_ms=");
        gs_arena_append_i64_dec(&g_out, elapsed);
        flush_stdout(0, ok ? 0 : 1);
    }
}

static const char *env_find(char **envp, const char *key);
static int file_exists_nofollow(const char *path);
static int g_diag_json = 0;
static void emit_gs_err(const char *code, const char *file, u64 line, u64 col, const char *hint);
static void report_det_compile_err(const char *src, const char *gen_dir, char *const av[], int has_temp);

static int is_ident_ch(u8 c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
           (c >= '0' && c <= '9') || c == '_';
}

static int ef_span_eq(const u8 *buf, u64 pos, u64 len, const char *lit);
static i32 ef_intrinsic_req(const u8 *buf, u64 pos, u64 len);
static int gs_kw_skip(const u8 *s, u64 len) {
    static const char *const kws[] = { "if", "else", "match", "while", "for", "return", "let", "in", "fn", "true", "false", "effect", 0 };
    for (int i = 0; kws[i]; i++) {
        const char *k = kws[i];
        u64 kl = 0; while (k[kl]) kl++;
        if (kl == len && gs_mem_eq(s, (const u8 *)k, kl)) return 1;
    }
    return 0;
}

/* Single authoritative intrinsic check shared by S1 scanner and effect lattice. */
static int gs_pure_builtin_skip(const u8 *s, u64 len) {
    static const char *const bs[] = {
        "sys_exit", "sys_exit_group", "sys_mmap_rw",
        "buf_byte", "buf_set_byte", "buf_u64", "buf_set_u64", "buf_copy", "buf_len",
        "wr64", "rd64", "wr32", "rd32", "wr16", "rd16", "wr8", "rd8",
        "cli_argc", "cli_argv_byte", "cli_argv_ptr", "iterate",
        0
    };
    for (int i = 0; bs[i]; i++) {
        const char *b = bs[i];
        u64 bl = 0; while (b[bl]) bl++;
        if (bl == len && gs_mem_eq(s, (const u8 *)b, bl)) return 1;
    }
    return 0;
}

static int gs_known_intrinsic(const u8 *buf, u64 pos, u64 len) {
    return ef_intrinsic_req(buf, pos, len) != 0 || gs_pure_builtin_skip(buf + pos, len);
}

static char gs_diag_hint[256];

static int gs_pfx_match(const u8 *s, u64 len, const char *pfx) {
    u64 pl = gs_cstr_len(pfx);
    if (len < pl) return 0;
    return gs_mem_eq(s, (const u8 *)pfx, pl);
}

static const char *gs_std_hint_for_sym(const u8 *s, u64 len) {
    static const struct { const char *pfx; const char *mod; } tbl[] = {
        { "std_sha256_", "std/sha256" }, { "sha256_", "std/sha256" },
        { "std_hmac_",   "std/hmac"   }, { "hmac_",   "std/hmac"   },
        { "std_json_",   "std/json"   }, { "json_",   "std/json"   },
        { "std_arena_",  "std/arena"  }, { "arena_",  "std/arena"  },
        { "std_fs_",     "std/fs"     }, { "fs_",     "std/fs"     },
        { "std_exec_",   "std/exec"   }, { "exec_",   "std/exec"   },
        { "std_url_",    "std/url"    }, { "url_",    "std/url"    },
        { "std_tls13_",  "std/tls13"  }, { "tls13_",  "std/tls13"  },
        { "std_http_",   "std/http"   }, { "http_",   "std/http"   },
        { "std_dns_",    "std/dns"    }, { "dns_",    "std/dns"    },
        { "std_x509_",   "std/x509"   }, { "x509_",   "std/x509"   },
        { "std_base64_", "std/base64" }, { "std_b64_", "std/base64" }, { "base64_", "std/base64" },
        { "std_crc32_",  "std/crc32"  }, { "crc32_",  "std/crc32"  },
        { "std_fnv_",    "std/fnv1a"  }, { "fnv1a_",  "std/fnv1a"  },
        { "std_hex_",    "std/hex"    },
        { "std_utf8_",   "std/utf8"   },
        { "std_csv_",    "std/csv"    },
        { "std_args_",   "std/args"   },
        { "std_test_",   "std/test"   },
        { "swarm_",      "std/swarm_epoch" },
        { "symstore_",   "std/symstore" },
        { 0, 0 }
    };
    for (int i = 0; tbl[i].pfx; i++) {
        if (gs_pfx_match(s, len, tbl[i].pfx)) return tbl[i].mod;
    }
    return 0;
}

static int gs_count_paren_arity(const u8 *buf, u64 len, u64 open_pos) {
    if (open_pos >= len || buf[open_pos] != '(') return -1;
    int depth = 1;
    int commas = 0;
    int has_tok = 0;
    int in_str = 0;
    for (u64 k = open_pos + 1; k < len; k++) {
        u8 c = buf[k];
        if (in_str) {
            if (c == '\\' && k + 1 < len) { k++; continue; }
            if (c == '"') in_str = 0;
            continue;
        }
        if (c == '"') { in_str = 1; if (depth == 1) has_tok = 1; continue; }
        if (c == '/' && k + 1 < len && buf[k + 1] == '/') {
            while (k < len && buf[k] != '\n') k++;
            continue;
        }
        if (c == '(' || c == '[' || c == '{') {
            if (depth == 1) has_tok = 1;
            depth++;
            continue;
        }
        if (c == ')' || c == ']' || c == '}') {
            depth--;
            if (depth == 0) return has_tok ? (commas + 1) : 0;
            continue;
        }
        if (depth == 1) {
            if (c == ',') commas++;
            else if (c != ' ' && c != '\t' && c != '\r' && c != '\n') has_tok = 1;
        }
    }
    return -1;
}

static u64 gs_diag_append(char *dst, u64 pos, u64 cap, const char *s) {
    while (*s && pos + 1 < cap) dst[pos++] = *s++;
    dst[pos] = 0;
    return pos;
}

static u64 gs_diag_append_n(char *dst, u64 pos, u64 cap, const u8 *s, u64 n) {
    for (u64 i = 0; i < n && pos + 1 < cap; i++) dst[pos++] = (char)s[i];
    dst[pos] = 0;
    return pos;
}

static u64 gs_diag_append_u64(char *dst, u64 pos, u64 cap, u64 v) {
    char tmp[24];
    int n = 0;
    if (v == 0) tmp[n++] = '0';
    else { while (v > 0) { tmp[n++] = (char)('0' + (v % 10)); v /= 10; } }
    while (n > 0 && pos + 1 < cap) dst[pos++] = tmp[--n];
    dst[pos] = 0;
    return pos;
}

static int scan_first_semantic_s1_issue(const u8 *buf, u64 len, u64 *out_line, u64 *out_col, const char **out_code, const char **out_hint) {
    u64 line = 1, col = 1;
    int in_str = 0, in_line = 0;
    for (u64 i = 0; i < len; i++) {
        u8 c = buf[i];
        u8 n = (i + 1 < len) ? buf[i + 1] : 0;
        if (c == '\n') { in_line = 0; line++; col = 1; continue; }
        if (in_line) { col++; continue; }
        if (in_str) { if (c == '\\' && i + 1 < len) { i++; col += 2; continue; } if (c == '"') in_str = 0; col++; continue; }
        if (c == '/' && n == '/') { in_line = 1; i++; col += 2; continue; }
        if (c == '"') { in_str = 1; col++; continue; }
        if (c == '_' && i + 9 <= len && gs_mem_eq(buf + i, (const u8 *)"__syscall", 9)) {
            *out_line = line; *out_col = col;
            *out_code = "E_EFFECT_VIOLATION";
            *out_hint = "effect_violation_check_effect_header";
            return 1;
        }
        col++;
    }
    line = 1; col = 1; in_str = 0; in_line = 0;
    u64 cur_fn_st = 0, cur_fn_len = 0;
    for (u64 i = 0; i < len; i++) {
        u8 c = buf[i];
        u8 n = (i + 1 < len) ? buf[i + 1] : 0;
        if (c == '\n') { in_line = 0; line++; col = 1; continue; }
        if (in_line) { col++; continue; }
        if (in_str) { if (c == '\\' && i + 1 < len) { i++; col += 2; continue; } if (c == '"') in_str = 0; col++; continue; }
        if (c == '/' && n == '/') { in_line = 1; i++; col += 2; continue; }
        if (c == '"') { in_str = 1; col++; continue; }
        if (is_ident_ch(c) && (i == 0 || !is_ident_ch(buf[i - 1]))) {
            u64 st = i, scol = col;
            while (i < len && is_ident_ch(buf[i])) { i++; col++; }
            u64 idlen = i - st;
            u64 j = i;
            while (j < len && (buf[j] == ' ' || buf[j] == '\t')) j++;
            if (j < len && buf[j] == '(' && idlen > 0 && !gs_kw_skip(buf + st, idlen) && !gs_known_intrinsic(buf, st, idlen)) {
                u64 bk = st;
                while (bk > 0 && (buf[bk - 1] == ' ' || buf[bk - 1] == '\t')) bk--;
                int is_decl = (bk < st && bk >= 2 && buf[bk - 1] == 'n' && buf[bk - 2] == 'f' && (bk == 2 || !is_ident_ch(buf[bk - 3])));
                if (is_decl) {
                    cur_fn_st = st;
                    cur_fn_len = idlen;
                } else {
                    int is_self_rec = (cur_fn_len == idlen && gs_mem_eq(buf + st, buf + cur_fn_st, idlen));
                    if (is_self_rec) {
                        /* Only flag if there is no intervening non-space `=` before this call? Check header vs body: */
                        u64 hd = cur_fn_st + cur_fn_len;
                        int saw_eq = 0;
                        while (hd < st) {
                            if (buf[hd] == '=' && !(hd + 1 < st && buf[hd + 1] == '=') && !(hd > 0 && (buf[hd - 1] == '!' || buf[hd - 1] == '<' || buf[hd - 1] == '>'))) { saw_eq = 1; break; }
                            hd++;
                        }
                        if (!saw_eq) is_self_rec = 0;
                    }
                    if (is_self_rec) {
                        u64 p = 0;
                        p = gs_diag_append(gs_diag_hint, p, sizeof(gs_diag_hint), "direct_recursion:");
                        p = gs_diag_append_n(gs_diag_hint, p, sizeof(gs_diag_hint), buf + st, idlen);
                        p = gs_diag_append(gs_diag_hint, p, sizeof(gs_diag_hint), ";use_iterator=loop_or_fold");
                        *out_line = line; *out_col = scol;
                        *out_code = "E_RECURSION";
                        *out_hint = gs_diag_hint;
                        return 1;
                    }
                    int defined = 0;
                    int decl_arity = -1;
                    int any_match = 0;
                    int call_arity = gs_count_paren_arity(buf, len, j);
                    for (u64 k = 0; k + 3 + idlen <= len; k++) {
                        if (buf[k] == 'f' && buf[k + 1] == 'n' && buf[k + 2] == ' ' &&
                            (k == 0 || !is_ident_ch(buf[k - 1])) &&
                            gs_mem_eq(buf + k + 3, buf + st, idlen)) {
                            u64 e = k + 3 + idlen;
                            if (e < len && !is_ident_ch(buf[e])) {
                                defined = 1;
                                while (e < len && (buf[e] == ' ' || buf[e] == '\t')) e++;
                                if (e < len && buf[e] == '(') {
                                    int da = gs_count_paren_arity(buf, len, e);
                                    if (da >= 0) {
                                        if (decl_arity < 0) decl_arity = da;
                                        if (da == call_arity) any_match = 1;
                                    }
                                } else {
                                    any_match = 1;
                                }
                            }
                        }
                    }
                    if (!defined) {
                        u64 p = 0;
                        p = gs_diag_append(gs_diag_hint, p, sizeof(gs_diag_hint), "undefined_symbol:");
                        p = gs_diag_append_n(gs_diag_hint, p, sizeof(gs_diag_hint), buf + st, idlen);
                        const char *smod = gs_std_hint_for_sym(buf + st, idlen);
                        if (smod) {
                            p = gs_diag_append(gs_diag_hint, p, sizeof(gs_diag_hint), ";try_import=");
                            p = gs_diag_append(gs_diag_hint, p, sizeof(gs_diag_hint), smod);
                        }
                        *out_line = line; *out_col = scol;
                        *out_code = "E_UNDEFINED_SYMBOL";
                        *out_hint = gs_diag_hint;
                        return 1;
                    }
                    if (call_arity >= 0 && decl_arity >= 0 && !any_match) {
                        u64 p = 0;
                        p = gs_diag_append(gs_diag_hint, p, sizeof(gs_diag_hint), "arity_mismatch:");
                        p = gs_diag_append_n(gs_diag_hint, p, sizeof(gs_diag_hint), buf + st, idlen);
                        p = gs_diag_append(gs_diag_hint, p, sizeof(gs_diag_hint), ":got=");
                        p = gs_diag_append_u64(gs_diag_hint, p, sizeof(gs_diag_hint), (u64)call_arity);
                        p = gs_diag_append(gs_diag_hint, p, sizeof(gs_diag_hint), ":expected=");
                        p = gs_diag_append_u64(gs_diag_hint, p, sizeof(gs_diag_hint), (u64)decl_arity);
                        *out_line = line; *out_col = scol;
                        *out_code = "E_ARITY";
                        *out_hint = gs_diag_hint;
                        return 1;
                    }
                }
            }
            if (i > st) { i--; col--; }
            continue;
        }
        col++;
    }
    return 0;
}

static int          g_saw_std_kit = 0;

static i64 read_file_raw(const char *path, u8 *buf, u64 cap, u64 *out_len);
static int gs_src_has_pure_main(const u8 *buf, u64 len);
static int gs_src_has_zero_arg_main(const u8 *buf, u64 len);
static int gs_src_has_cli_trigger(const u8 *buf, u64 len);

static const char *rec_apply_to_bundle(const char *src, const char *compile_src, char *bundle_path, u64 bundle_cap, int *has_temp);
static const char *ef_apply_to_det_bundle(const char *src, const char *compile_src,
                                          char *bundle_path, u64 bundle_cap,
                                          int *has_temp, i32 *out_ef_mask,
                                          int *out_has_fs, int *out_saw_getdents64,
                                          int cli_entry);

static void cmd_det_compile(int argc, char **argv, char **envp) {
    if (argc < 4) {
        if (g_diag_json) { emit_gs_err("E_USAGE", "--det-compile", 1, 1, "usage_det_compile_src_out_flags"); gs_sys_exit_group(2); }
        static const char u[] = "Usage: gs --det-compile <src.gs> <out.elf> [flags...]\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        gs_sys_exit_group(2);
    }
    const char *src = argv[2];
    const char *out = argv[3];
    const char *deps[256];
    int dep_cnt = 0;
    int resolve_imports = 1;
    const char *gen_dir = env_find(envp, "GS_SELFHOST_GEN_DIR");
    if (!gen_dir || !gen_dir[0]) gen_dir = GEN_DIR;
    for (int i = 4; i < argc; i++) {
        if (str_eq(argv[i], "--no-imports")) { resolve_imports = 0; }
        else if (str_eq(argv[i], "--gen-dir") && i + 1 < argc) { gen_dir = argv[++i]; }
        else if (str_eq(argv[i], "--legacy-gen")) { gen_dir = "src/generated"; }
        else if (str_eq(argv[i], "--json") || str_eq(argv[i], "--diag-json")) { g_diag_json = 1; }
        else if (str_eq(argv[i], "--dep") && i + 1 < argc) {
            if (dep_cnt >= 256) {
                emit_gs_err("E_DEP_LIMIT", argv[i + 1], 1, 1, "max_256_explicit_deps");
                gs_sys_exit_group(1);
            }
            deps[dep_cnt++] = argv[++i];
        }
    }
    if (!file_exists_nofollow(src)) {
        emit_gs_err("E_MISSING_FILE", src, 1, 1, "check_source_file_path");
        gs_sys_exit_group(1);
    }
    for (int i = 0; i < dep_cnt; i++) {
        if (!file_exists_nofollow(deps[i])) {
            emit_gs_err("E_MISSING_DEP", deps[i], 1, 1, "verify_dep_path_or_gs_build");
            gs_sys_exit_group(1);
        }
    }
    char bundle_path[512];
    int has_temp = 0;
    const char *compile_src = bundle_stage_source(src, deps, dep_cnt, resolve_imports,
                                                  gen_dir, envp, bundle_path,
                                                  sizeof(bundle_path), &has_temp, -1);
    int det_cli_entry = 0;
    int det_pre_exp_cli = 0, det_pre_exp_regions = 0, det_pre_exp_geo = 0, det_pre_exp_res = 0;
    for (int i = 4; i < argc; i++) {
        if (str_eq(argv[i], "--cli")) { det_cli_entry = 1; det_pre_exp_cli = 1; }
        else if (str_eq(argv[i], "--no-cli")) { det_cli_entry = 0; det_pre_exp_cli = 1; }
        else if (str_eq(argv[i], "--regions")) det_pre_exp_regions = 1;
        else if (str_eq(argv[i], "--geo")) det_pre_exp_geo = 1;
        else if (str_eq(argv[i], "--scalar-result") || str_eq(argv[i], "--region-result")) det_pre_exp_res = 1;
    }
    int det_auto_cli = 0;
    if (!g_saw_std_kit && !det_pre_exp_cli && !det_pre_exp_regions && !det_pre_exp_geo && !det_pre_exp_res) {
        u64 _pre_slen = 0;
        if (read_file_raw(compile_src, g_file_buf, sizeof(g_file_buf), &_pre_slen) == 0 &&
            (gs_src_has_zero_arg_main(g_file_buf, _pre_slen) ||
             gs_src_has_cli_trigger(g_file_buf, _pre_slen))) {
            det_auto_cli = 1;
            det_cli_entry = 1;
        }
    }
    i32 det_ef_mask = 0;
    int det_has_fs = 0;
    int det_saw_getdents64 = 0;
    compile_src = rec_apply_to_bundle(src, compile_src, bundle_path, sizeof(bundle_path), &has_temp);
    compile_src = ef_apply_to_det_bundle(src, compile_src, bundle_path,
                                         sizeof(bundle_path), &has_temp,
                                         &det_ef_mask, &det_has_fs, &det_saw_getdents64,
                                         det_cli_entry);
    int det_sys_fs_dir = 0;
    int det_has_effect_mask_arg = 0;
    for (int i = 4; i < argc; i++) {
        if (str_eq(argv[i], "--sys-fs-dir")) det_sys_fs_dir = 1;
        else if (str_eq(argv[i], "--effect-mask") && i + 1 < argc) { det_has_effect_mask_arg = 1; i++; }
    }
    int det_auto_sys_fs_dir = (!det_sys_fs_dir && det_saw_getdents64 && det_has_fs) ? 1 : 0;
    if (det_auto_sys_fs_dir) det_sys_fs_dir = 1;
    if (det_sys_fs_dir && !det_has_fs && !det_has_effect_mask_arg) {
        if (has_temp) gs_sys_unlink(bundle_path);
        emit_gs_err("E_EFFECT_MISSING", src, 1, 1, "--sys-fs-dir_requires_effect_fs_ro_or_fs_rw_rc_-205");
        gs_sys_exit_group(51);
    }
    char det_ef_mask_str[16];
    {
        Arena ma;
        gs_arena_init(&ma, (u8 *)det_ef_mask_str, sizeof(det_ef_mask_str) - 1);
        gs_arena_append_i64_dec(&ma, (i64)det_ef_mask);
        det_ef_mask_str[ma.pos] = 0;
    }
    char r1[512], r2[512];
    append_suffix(r1, sizeof(r1), out, ".det_r1");
    append_suffix(r2, sizeof(r2), out, ".det_r2");
    if (r1[0] == 0 || r2[0] == 0) {
        if (has_temp) gs_sys_unlink(bundle_path);
        report_io_err("det-compile", out, -22);
        gs_sys_exit_group(2);
    }
    gs_sys_unlink(r1);
    gs_sys_unlink(r2);

    if (!LAUNCHER_PATH[0] || sys_access(LAUNCHER_PATH, 1) != 0) {
        emit_gs_err("E_MISSING_STAGE", LAUNCHER_PATH[0] ? LAUNCHER_PATH : "gs_launcher_p2.elf", 1, 1, "run_from_repo_or_set_GS_LAUNCHER_PATH");
        if (has_temp) gs_sys_unlink(bundle_path);
        gs_sys_exit_group(1);
    }
    char *av1[32], *av2[32];
    int n = 0;
    av1[n] = (char *)LAUNCHER_PATH; av2[n] = (char *)LAUNCHER_PATH; n++;
    av1[n] = (char *)compile_src;   av2[n] = (char *)compile_src;   n++;
    av1[n] = r1;                    av2[n] = r2;                    n++;
    int det_exp_cli = 0, det_exp_regions = 0, det_exp_scalars = 0, det_exp_iso = 0, det_exp_res = 0;
    for (int i = 4; i < argc && n < 25; i++) {
        if (str_eq(argv[i], "--no-imports") || str_eq(argv[i], "--legacy-gen") || str_eq(argv[i], "--json") || str_eq(argv[i], "--diag-json")) continue;
        if ((str_eq(argv[i], "--gen-dir") || str_eq(argv[i], "--dep")) && i + 1 < argc) { i++; continue; }
        if (str_eq(argv[i], "--cli")) det_exp_cli = 1;
        else if (str_eq(argv[i], "--no-cli")) { det_exp_cli = 1; continue; }
        else if (str_eq(argv[i], "--regions")) det_exp_regions = 1;
        else if (str_eq(argv[i], "--scalars")) det_exp_scalars = 1;
        else if (str_eq(argv[i], "--isolate")) { det_exp_iso = 1; continue; }
        else if (str_eq(argv[i], "--no-isolate")) det_exp_iso = 1;
        else if (str_eq(argv[i], "--scalar-result") || str_eq(argv[i], "--region-result")) det_exp_res = 1;
        av1[n] = argv[i]; av2[n] = argv[i]; n++;
    }
    u64 _det_slen = 0;
    if (!g_saw_std_kit && !det_auto_cli && !det_exp_cli && !det_exp_regions &&
        read_file_raw(compile_src, g_file_buf, sizeof(g_file_buf), &_det_slen) == 0 &&
        !gs_src_has_cli_trigger(g_file_buf, _det_slen) &&
        gs_src_has_pure_main(g_file_buf, _det_slen)) {
        static const char dnote[] =
            "note: pure fn main() compiled in frame-ABI mode (--no-cli); "
            "pass --cli --regions 0 --scalars 0 (or import \"std/kit\") for standalone execution\n";
        gs_sys_write_all(2, dnote, sizeof(dnote) - 1);
    }
    if (det_auto_cli) {
        if (!det_exp_cli && n < 31) { av1[n] = (char *)"--cli"; av2[n] = (char *)"--cli"; n++; }
        if (!det_exp_regions && n < 30) { av1[n] = (char *)"--regions"; av2[n] = (char *)"--regions"; n++; av1[n] = (char *)"0"; av2[n] = (char *)"0"; n++; }
        if (!det_exp_scalars && n < 30) { av1[n] = (char *)"--scalars"; av2[n] = (char *)"--scalars"; n++; av1[n] = (char *)"0"; av2[n] = (char *)"0"; n++; }
    }
    if (g_saw_std_kit) {
        if (!det_exp_cli && n < 31) { av1[n] = (char *)"--cli"; av2[n] = (char *)"--cli"; n++; }
        if (!det_exp_regions && n < 30) { av1[n] = (char *)"--regions"; av2[n] = (char *)"--regions"; n++; av1[n] = (char *)"0"; av2[n] = (char *)"0"; n++; }
        if (!det_exp_iso && n < 31) { av1[n] = (char *)"--no-isolate"; av2[n] = (char *)"--no-isolate"; n++; }
        if (!det_exp_res && n < 31) { av1[n] = (char *)"--scalar-result"; av2[n] = (char *)"--scalar-result"; n++; }
    }
    if (det_auto_sys_fs_dir && n < 31) { av1[n] = (char *)"--sys-fs-dir"; av2[n] = (char *)"--sys-fs-dir"; n++; }
    if (det_ef_mask != 0 && !det_has_effect_mask_arg && n + 1 < 31) {
        av1[n] = (char *)"--effect-mask"; av2[n] = (char *)"--effect-mask"; n++;
        av1[n] = det_ef_mask_str;         av2[n] = det_ef_mask_str;         n++;
    }
    av1[n] = 0; av2[n] = 0;

    i64 t0 = now_ms();
    i64 p1 = spawn_launcher_quiet(av1);
    i64 p2 = spawn_launcher_quiet(av2);
    int ok1 = wait_exit_ok(p1);
    int ok2 = wait_exit_ok(p2);
    i64 elapsed = now_ms() - t0;
    if (!ok1 || !ok2) report_det_compile_err(src, gen_dir, av1, has_temp);
    if (has_temp) gs_sys_unlink(bundle_path);

    u64 s1 = 0, s2 = 0;
    u8 d1[32], d2[32];
    char h1[65], h2[65];
    int det = 0, zlibc = 0;
    if (ok1 && ok2 &&
        read_file_and_hash(r1, g_file_buf, MAX_FILE_BYTES, &s1, d1, h1) == 0 &&
        read_file_and_hash(r2, g_file_buf2, MAX_FILE_BYTES, &s2, d2, h2) == 0) {
        det = (s1 == s2 && gs_mem_eq(d1, d2, 32)) ? 1 : 0;
        zlibc = verify_elf64_zero_libc(g_file_buf, s1);
    }
    gs_sys_unlink(r2);
    int ok = (det && zlibc);
    if (ok) {
        if (gs_sys_rename(r1, out) < 0) ok = 0;
    } else {
        gs_sys_unlink(r1);
    }

    gs_arena_append_u8(&g_out, '{');
    json_kv_str("mode", "det-compile", 0);
    json_kv_str("status", ok ? "PASS" : "FAIL", 1);
    json_kv_i64("bytes", (i64)s1, 1);
    json_kv_i64("det", det, 1);
    json_kv_i64("zero_libc", zlibc, 1);
    json_kv_i64("elapsed_ms", elapsed, 1);
    json_kv_str("sha256", ok ? h1 : "", 1);
    gs_arena_append_u8(&g_out, '}');
    flush_stdout(1, ok ? 0 : 1);
}

static void cmd_sha256(const char *path) {
    u64 sz = 0;
    u8 dig[32];
    char hex[65];
    i64 rc = read_file_and_hash(path, g_file_buf, MAX_FILE_BYTES, &sz, dig, hex);
    if (rc < 0) {
        report_io_err("sha256", path, rc);
        gs_sys_exit_group(1);
    }
    gs_arena_append_bytes(&g_out, (const u8 *)hex, 64);
    gs_arena_append_cstr(&g_out, "  ");
    gs_arena_append_cstr(&g_out, path);
    flush_stdout(0, 0);
}

static void cmd_check_elf64(const char *path) {
    u64 sz = 0;
    u8 dig[32];
    char hex[65];
    i64 rc = read_file_and_hash(path, g_file_buf, MAX_FILE_BYTES, &sz, dig, hex);
    if (rc < 0) {
        report_io_err("check-elf64", path, rc);
        gs_sys_exit_group(1);
    }
    int ok = verify_elf64_zero_libc(g_file_buf, sz);
    gs_arena_append_cstr(&g_out, ok ? "ELF64_ZERO_LIBC=PASS bytes=" : "ELF64_ZERO_LIBC=FAIL bytes=");
    gs_arena_append_i64_dec(&g_out, (i64)sz);
    gs_arena_append_cstr(&g_out, " sha256=");
    gs_arena_append_bytes(&g_out, (const u8 *)hex, 16);
    flush_stdout(0, ok ? 0 : 1);
}

static const char *env_find(char **envp, const char *key) {
    if (!envp || !key) return 0;
    u64 klen = gs_cstr_len(key);
    for (int i = 0; envp[i]; i++) {
        const char *e = envp[i];
        u64 elen = gs_cstr_len(e);
        if (elen > klen && e[klen] == '=' && gs_mem_eq((const u8 *)e, (const u8 *)key, klen)) {
            return e + klen + 1;
        }
    }
    return 0;
}

static int env_is_one(char **envp, const char *key) {
    const char *v = env_find(envp, key);
    return (v && v[0] == '1' && v[1] == 0);
}

static i64 copy_file_nofollow(const char *src, const char *dst, i64 mode) {
    i64 in_fd = gs_sys_openat_ro_nofollow(AT_FDCWD, src);
    if (in_fd < 0) return in_fd;
    i64 sr = gs_sys_fstat(in_fd, g_stat);
    if (sr < 0) { gs_sys_close(in_fd); return sr; }
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (sz > MAX_FILE_BYTES) { gs_sys_close(in_fd); return -2002; }
    i64 got = gs_sys_read_all(in_fd, g_file_buf, sz);
    gs_sys_close(in_fd);
    if (got < 0) return got;
    if ((u64)got != sz) return -2003;
    gs_sys_unlink(dst);
    i64 out_fd = gs_sys_openat_safe_create(AT_FDCWD, dst, mode);
    if (out_fd < 0) return out_fd;
    i64 wr = gs_sys_write_all(out_fd, g_file_buf, sz);
    gs_sys_close(out_fd);
    return (wr < 0) ? wr : 0;
}

static int file_exists_nofollow(const char *path) {
    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, path);
    if (fd < 0) return 0;
    gs_sys_close(fd);
    return 1;
}

static void print_last_n_lines(const u8 *buf, u64 len, int n_lines) {
    if (len == 0) return;
    u64 end = len;
    while (end > 0 && (buf[end - 1] == '\n' || buf[end - 1] == '\r')) end--;
    if (end == 0) return;
    u64 pos = end;
    int seen = 0;
    while (pos > 0) {
        if (buf[pos - 1] == '\n') {
            seen++;
            if (seen >= n_lines) break;
        }
        pos--;
    }
    gs_sys_write_all(1, buf + pos, end - pos);
    gs_sys_write_all(1, "\n", 1);
}

static int run_exec_passthrough(const char *path, char *const argv[]) {
    char *empty_env[2];
    empty_env[0] = (char *)ENV_PATH;
    empty_env[1] = 0;
    i64 pid = gs_sys_fork();
    if (pid == 0) {
        gs_sys_execve(path, argv, empty_env);
        gs_sys_exit_group(127);
    }
    return wait_exit_ok(pid);
}

static int run_gate_tail(const char *path, char *const argv[], const char *fail_label) {
    i32 pfds[2] = { -1, -1 };
    if (gs_sys_pipe2(pfds, O_CLOEXEC) < 0) return 0;
    char *empty_env[2];
    empty_env[0] = (char *)ENV_PATH;
    empty_env[1] = 0;
    i64 pid = gs_sys_fork();
    if (pid == 0) {
        gs_sys_close(pfds[0]);
        gs_sys_dup2(pfds[1], 1);
        gs_sys_close(pfds[1]);
        gs_sys_execve(path, argv, empty_env);
        gs_sys_exit_group(127);
    }
    gs_sys_close(pfds[1]);
    u64 total = 0;
    while (total < MAX_FILE_BYTES) {
        i64 n = gs_sys_read(pfds[0], g_file_buf + total, MAX_FILE_BYTES - total);
        if (n <= 0) break;
        total += (u64)n;
    }
    gs_sys_close(pfds[0]);
    int ok = wait_exit_ok(pid);
    if (ok) {
        print_last_n_lines(g_file_buf, total, 1);
        return 1;
    }
    if (total > 0) {
        u64 end = total;
        while (end > 0 && (g_file_buf[end - 1] == '\n' || g_file_buf[end - 1] == '\r')) end--;
        u64 pos = end;
        int seen = 0;
        while (pos > 0) {
            if (g_file_buf[pos - 1] == '\n') {
                seen++;
                if (seen >= 5) break;
            }
            pos--;
        }
        gs_sys_write_all(2, g_file_buf + pos, end - pos);
        gs_sys_write_all(2, "\n", 1);
    }
    gs_sys_write_all(2, fail_label, gs_cstr_len(fail_label));
    gs_sys_write_all(2, "=FAIL\n", 6);
    return 0;
}

static void json_append_esc(Arena *a, const char *s) {
    for (u64 i = 0; s[i]; i++) {
        u8 c = (u8)s[i];
        if (c == '"' || c == '\\') { gs_arena_append_u8(a, '\\'); gs_arena_append_u8(a, c); }
        else if (c == '\n') { gs_arena_append_cstr(a, "\\n"); }
        else if (c == '\r') { gs_arena_append_cstr(a, "\\r"); }
        else if (c == '\t') { gs_arena_append_cstr(a, "\\t"); }
        else if (c >= 0x20) { gs_arena_append_u8(a, c); }
    }
}

static void json_fail_exit(const char *code, const char *detail, int rc) {
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_append_cstr(&g_out, "{\"status\":\"FAIL\",\"code\":\"");
    json_append_esc(&g_out, code);
    gs_arena_append_cstr(&g_out, "\",\"detail\":\"");
    json_append_esc(&g_out, detail);
    gs_arena_append_cstr(&g_out, "\"}\n");
    gs_sys_write_all(1, g_out.base, g_out.pos);
    gs_sys_exit_group(rc);
}

static int sc_verify_bootstrap_bundle(const char *root, u64 *out_total, int *out_elf_ok);
static int sc_verify_runtime_sums(const char *root, int *out_ok, int *out_fail);

static void cmd_doctor_ex(const char *root, char **envp, int json_mode, int verify_runtime) {
    char p_doc[256], p_mcg[256], p_umg[256], p_ivc[256], p_tcg[256], p_nfa[256], p_sec[256], p_dpg[256];
    join_path(p_doc, sizeof(p_doc), root, "integration/zero-node-doctor-gs/gs_zero_node_doctor.elf");
    join_path(p_mcg, sizeof(p_mcg), root, "integration/test-mjs-core-gate/gs_test_mjs_core_gate.elf");
    join_path(p_umg, sizeof(p_umg), root, "integration/unified-master-gate/gs_unified_master_gate.elf");
    join_path(p_ivc, sizeof(p_ivc), root, "integration/verify-py-closure/gs_integration_verify_core.elf");
    join_path(p_tcg, sizeof(p_tcg), root, "integration/test-corpus-gate/gs_test_corpus_gate.elf");
    join_path(p_nfa, sizeof(p_nfa), root, "integration/nofollow-audit/gs_nofollow_audit.elf");
    join_path(p_sec, sizeof(p_sec), root, "integration/security-audit-gate/gs_zero_libc_sec_gate.elf");
    join_path(p_dpg, sizeof(p_dpg), root, "integration/docs-parity-gate/gs_docs_parity_gate.elf");

    int skip_umg = env_is_one(envp, "GS_SKIP_UNIFIED_GATE");
    int skip_ivc = env_is_one(envp, "GS_SKIP_VERIFY_CORE");
    int skip_tcg = env_is_one(envp, "GS_SKIP_TEST_CORPUS_GATE");
    int skip_nfa = env_is_one(envp, "GS_SKIP_NOFOLLOW_AUDIT");
    int skip_sec = env_is_one(envp, "GS_SKIP_ZERO_LIBC_SEC_GATE");
    int skip_dpg = env_is_one(envp, "GS_SKIP_DOCS_PARITY_GATE");
    int skip_mcg = env_is_one(envp, "GS_SKIP_TEST_MJS_CORE_GATE");

    if (!file_exists_nofollow(p_doc)) {
        char p_seed[256], p_st[512], hex[65]; u8 dig[32]; u64 sz = 0;
        join_path(p_seed, sizeof(p_seed), root, "bootstrap/gs-seed.x86_64.elf");
        int seed_ok = (read_file_and_hash(p_seed, g_file_buf, MAX_FILE_BYTES, &sz, dig, hex) == 0 && verify_elf64_zero_libc(g_file_buf, sz));
        int lnch_ok = (LAUNCHER_PATH[0] && sys_access(LAUNCHER_PATH, 1) == 0);
        int st_ok = 0;
        for (int i = 0; i < 5; i++) {
            u64 ssz = 0; u8 sd[32]; char sh[65];
            join_path(p_st, sizeof(p_st), GEN_DIR, STAGES[i].bin);
            if (read_file_and_hash(p_st, g_file_buf, MAX_FILE_BYTES, &ssz, sd, sh) == 0 && verify_elf64_zero_libc(g_file_buf, ssz)) st_ok++;
        }
        u64 sc_total = 0; int sc_elf_ok = 0;
        int sc_ok = sc_verify_bootstrap_bundle(root, &sc_total, &sc_elf_ok);
        if (sc_total > 1048576ULL) sc_ok = 0;
        int rt_ok = 0, rt_fail = 0, rt_bad = 0;
        if (verify_runtime) {
            if (!sc_verify_runtime_sums(root, &rt_ok, &rt_fail)) rt_bad = 1;
        }
        int doc_pass = (seed_ok && lnch_ok && st_ok == 5 && sc_ok && !rt_bad);
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        if (json_mode) {
            gs_arena_append_cstr(&g_out, "{\"status\":\"");
            gs_arena_append_cstr(&g_out, doc_pass ? "PASS" : "FAIL");
            gs_arena_append_cstr(&g_out, "\",\"mode\":\"self-contained\",\"seed_ok\":");
            gs_arena_append_cstr(&g_out, seed_ok ? "true" : "false");
            gs_arena_append_cstr(&g_out, ",\"seed_bytes\":"); gs_arena_append_i64_dec(&g_out, (i64)sz);
            gs_arena_append_cstr(&g_out, ",\"seed_sha256\":\"");
            if (seed_ok) gs_arena_append_cstr(&g_out, hex);
            gs_arena_append_cstr(&g_out, "\",\"launcher\":\""); json_append_esc(&g_out, LAUNCHER_PATH);
            gs_arena_append_cstr(&g_out, "\",\"launcher_ok\":");
            gs_arena_append_cstr(&g_out, lnch_ok ? "true" : "false");
            gs_arena_append_cstr(&g_out, ",\"gen_dir\":\""); json_append_esc(&g_out, GEN_DIR);
            gs_arena_append_cstr(&g_out, "\",\"stages_ok\":"); gs_arena_append_i64_dec(&g_out, st_ok);
            gs_arena_append_cstr(&g_out, ",\"stages_expected\":5,\"supply_chain\":\"");
            gs_arena_append_cstr(&g_out, sc_ok ? "PASS" : "FAIL");
            gs_arena_append_cstr(&g_out, "\",\"elf_ok\":"); gs_arena_append_i64_dec(&g_out, sc_elf_ok);
            gs_arena_append_cstr(&g_out, ",\"elf_expected\":7,\"total_bytes\":"); gs_arena_append_i64_dec(&g_out, (i64)sc_total);
            gs_arena_append_cstr(&g_out, ",\"cap_bytes\":1048576,\"headroom_bytes\":");
            gs_arena_append_i64_dec(&g_out, (i64)1048576 - (i64)sc_total);
            if (verify_runtime) {
                gs_arena_append_cstr(&g_out, ",\"runtime_ok\":"); gs_arena_append_i64_dec(&g_out, rt_ok);
                gs_arena_append_cstr(&g_out, ",\"runtime_fail\":"); gs_arena_append_i64_dec(&g_out, rt_fail);
            }
            if (!doc_pass) {
                if (rt_bad && seed_ok && lnch_ok && st_ok == 5 && sc_ok)
                    gs_arena_append_cstr(&g_out, ",\"code\":\"DOCTOR_RUNTIME_SUMS_FAIL\",\"detail\":\"runtime SHA256SUMS verification failed\"");
                else
                    gs_arena_append_cstr(&g_out, ",\"code\":\"DOCTOR_FAIL\",\"detail\":\"bootstrap verification or size cap failed\"");
            }
            gs_arena_append_cstr(&g_out, ",\"zero_libc\":true}\n");
        } else {
            gs_arena_append_cstr(&g_out, doc_pass ? "GS_DOCTOR=PASS" : "GS_DOCTOR=FAIL");
            gs_arena_append_cstr(&g_out, " mode=self-contained seed_ok="); gs_arena_append_i64_dec(&g_out, seed_ok);
            gs_arena_append_cstr(&g_out, " seed_bytes="); gs_arena_append_i64_dec(&g_out, (i64)sz);
            if (seed_ok) { gs_arena_append_cstr(&g_out, " seed_sha256="); gs_arena_append_cstr(&g_out, hex); }
            gs_arena_append_cstr(&g_out, " launcher="); gs_arena_append_cstr(&g_out, LAUNCHER_PATH);
            gs_arena_append_cstr(&g_out, " launcher_ok="); gs_arena_append_i64_dec(&g_out, lnch_ok);
            gs_arena_append_cstr(&g_out, " gen_dir="); gs_arena_append_cstr(&g_out, GEN_DIR);
            gs_arena_append_cstr(&g_out, " stages_ok="); gs_arena_append_i64_dec(&g_out, st_ok);
            gs_arena_append_cstr(&g_out, "/5 supply_chain="); gs_arena_append_cstr(&g_out, sc_ok ? "PASS" : "FAIL");
            gs_arena_append_cstr(&g_out, " elf_ok="); gs_arena_append_i64_dec(&g_out, sc_elf_ok);
            gs_arena_append_cstr(&g_out, "/7 total_bytes="); gs_arena_append_i64_dec(&g_out, (i64)sc_total);
            gs_arena_append_cstr(&g_out, " zero_libc=1\n");
        }
        gs_sys_write_all(1, g_out.base, g_out.pos);
        gs_sys_exit_group(doc_pass ? 0 : 1);
    }

    if (!skip_umg && !skip_ivc && !skip_tcg) {
        char *av_doc[3] = { p_doc, (char *)root, 0 };
        if (!run_exec_passthrough(p_doc, av_doc)) gs_sys_exit_group(1);
        if (!skip_mcg && file_exists_nofollow(p_mcg)) {
            char *av_mcg[4] = { p_mcg, (char *)"verify-all", (char *)root, 0 };
            if (!run_gate_tail(p_mcg, av_mcg, "GS_TEST_MJS_CORE_GATE")) gs_sys_exit_group(1);
        }
        gs_sys_exit_group(0);
    }

    char *av_doc[4] = { p_doc, (char *)"--counts-only", (char *)root, 0 };
    if (!run_exec_passthrough(p_doc, av_doc)) gs_sys_exit_group(1);

    if (!skip_umg && file_exists_nofollow(p_umg)) {
        char *av[3] = { p_umg, (char *)root, 0 };
        if (!run_gate_tail(p_umg, av, "GS_UNIFIED_MASTER_GATE")) gs_sys_exit_group(1);
    }
    if (!skip_ivc && file_exists_nofollow(p_ivc)) {
        char *av[4] = { p_ivc, (char *)"verify-all", (char *)root, 0 };
        if (!run_gate_tail(p_ivc, av, "GS_INTEGRATION_VERIFY_ALL")) gs_sys_exit_group(1);
    }
    if (!skip_tcg && file_exists_nofollow(p_tcg)) {
        char *av[4] = { p_tcg, (char *)"verify-all", (char *)root, 0 };
        if (!run_gate_tail(p_tcg, av, "GS_TEST_CORPUS_GATE")) gs_sys_exit_group(1);
    }
    if (!skip_nfa && file_exists_nofollow(p_nfa)) {
        char *av[3] = { p_nfa, (char *)root, 0 };
        if (!run_gate_tail(p_nfa, av, "GS_NOFOLLOW_AUDIT")) gs_sys_exit_group(1);
    }
    if (!skip_sec && file_exists_nofollow(p_sec)) {
        char *av[3] = { p_sec, (char *)root, 0 };
        if (!run_gate_tail(p_sec, av, "GS_ZERO_LIBC_SEC_GATE")) gs_sys_exit_group(1);
    }
    if (!skip_dpg && file_exists_nofollow(p_dpg)) {
        char *av[3] = { p_dpg, (char *)root, 0 };
        if (!run_gate_tail(p_dpg, av, "GS_DOCS_PARITY_GATE")) gs_sys_exit_group(1);
    }
    if (!skip_mcg && file_exists_nofollow(p_mcg)) {
        char *av[4] = { p_mcg, (char *)"verify-all", (char *)root, 0 };
        if (!run_gate_tail(p_mcg, av, "GS_TEST_MJS_CORE_GATE")) gs_sys_exit_group(1);
    }
    gs_sys_exit_group(0);
}

static i64 spawn_launcher_env(const char *gen_dir, char *const argv[]) {
    char env_gen_buf[300];
    static const char pfx[] = "GS_SELFHOST_GEN_DIR=";
    u64 pl = gs_cstr_len(pfx);
    u64 gl = gs_cstr_len(gen_dir);
    if (pl + gl + 1 > sizeof(env_gen_buf)) return -1;
    gs_mem_copy((u8 *)env_gen_buf, (const u8 *)pfx, pl);
    gs_mem_copy((u8 *)(env_gen_buf + pl), (const u8 *)gen_dir, gl);
    env_gen_buf[pl + gl] = 0;

    char *envp[3];
    envp[0] = (char *)ENV_PATH;
    envp[1] = env_gen_buf;
    envp[2] = 0;
    i64 pid = gs_sys_fork();
    if (pid == 0) {
        gs_sys_execve(LAUNCHER_PATH, argv, envp);
        gs_sys_exit_group(127);
    }
    return pid;
}

static int build_gen_parallel(const char *in_gen_dir, const char *out_gen_dir, const char *label, char **envp) {
    i64 mk = gs_sys_mkdir(out_gen_dir, 0700);
    if (mk < 0 && mk != -17) return 0;

    char src_atlas[256], dst_atlas[256];
    join_path(src_atlas, sizeof(src_atlas), in_gen_dir, "native-record-instruction-atlas.s32");
    join_path(dst_atlas, sizeof(dst_atlas), out_gen_dir, "native-record-instruction-atlas.s32");
    if (copy_file_nofollow(src_atlas, dst_atlas, 0600) < 0) {
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_append_cstr(&g_out, "GS_ERR|E_BOOTSTRAP_MISSING_STAGE|");
        gs_arena_append_cstr(&g_out, src_atlas);
        gs_arena_append_cstr(&g_out, "|missing_native-record-instruction-atlas.s32\n");
        gs_sys_write_all(2, g_out.base, g_out.pos);
        return 0;
    }
    for (int i = 0; i < 5; i++) {
        char p_chk[256];
        join_path(p_chk, sizeof(p_chk), in_gen_dir, STAGES[i].bin);
        if (sys_access(p_chk, 1) != 0) {
            gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
            gs_arena_append_cstr(&g_out, "GS_ERR|E_BOOTSTRAP_MISSING_STAGE|");
            gs_arena_append_cstr(&g_out, p_chk);
            gs_arena_append_cstr(&g_out, "|expected_S1_to_S5_in_bootstrap_dir\n");
            gs_sys_write_all(2, g_out.base, g_out.pos);
            return 0;
        }
    }

    char out_paths[5][256];
    char bpaths[5][512];
    int btemps[5] = {0, 0, 0, 0, 0};
    i64 pids[5];
    for (int i = 0; i < 5; i++) {
        join_path(out_paths[i], sizeof(out_paths[i]), out_gen_dir, STAGES[i].bin);
        gs_sys_unlink(out_paths[i]);
        const char *compile_src = bundle_stage_source(STAGES[i].src, 0, 0, 1,
                                                      in_gen_dir, envp, bpaths[i],
                                                      sizeof(bpaths[i]), &btemps[i], i);
        char *argv[14];
        argv[0]  = (char *)LAUNCHER_PATH;
        argv[1]  = (char *)compile_src;
        argv[2]  = out_paths[i];
        argv[3]  = (char *)"--ordinal";
        argv[4]  = (char *)"-1";
        argv[5]  = (char *)"--regions";
        argv[6]  = (char *)"2";
        argv[7]  = (char *)"--scalars";
        argv[8]  = (char *)STAGES[i].scalars;
        argv[9]  = (char *)"--geo";
        argv[10] = (char *)STAGES[i].geo;
        argv[11] = (char *)"--region-result";
        argv[12] = (char *)"--zero-owned";
        argv[13] = 0;
        pids[i] = spawn_launcher_env(in_gen_dir, argv);
    }
    int ok = 1;
    for (int i = 0; i < 5; i++) {
        if (!wait_exit_ok(pids[i])) {
            ok = 0;
            gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
            gs_arena_append_cstr(&g_out, "GS_ERR|E_BOOTSTRAP_STAGE_FAIL|");
            gs_arena_append_cstr(&g_out, label);
            gs_arena_append_u8(&g_out, ':');
            gs_arena_append_cstr(&g_out, STAGES[i].bin);
            gs_arena_append_cstr(&g_out, "|stage_build_failed\n");
            gs_sys_write_all(2, g_out.base, g_out.pos);
        }
        if (btemps[i]) gs_sys_unlink(bpaths[i]);
    }
    if (ok) {
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_append_u8(&g_out, '[');
        gs_arena_append_cstr(&g_out, label);
        gs_arena_append_cstr(&g_out, "] built 5/5 native ELFs\n");
        gs_sys_write_all(1, g_out.base, g_out.pos);
    }
    return ok;
}

static void cleanup_gen_dir(const char *dir) {
    char pbuf[256];
    for (int i = 0; i < 5; i++) {
        join_path(pbuf, sizeof(pbuf), dir, STAGES[i].bin);
        gs_sys_unlink(pbuf);
    }
    join_path(pbuf, sizeof(pbuf), dir, "native-record-instruction-atlas.s32");
    gs_sys_unlink(pbuf);
    sys_rmdir(dir);
}

static void cmd_bootstrap(const char *seed_dir, char **envp) {
    u8 work_b[128];
    Arena wa;
    gs_arena_init(&wa, work_b, sizeof(work_b));
    gs_arena_append_cstr(&wa, "/tmp/gs-zero-dep-bootstrap-");
    gs_arena_append_i64_dec(&wa, gs_sys_getpid());
    gs_arena_append_u8(&wa, 0);
    const char *work = (const char *)work_b;

    char gen1[256], gen2[256];
    join_path(gen1, sizeof(gen1), work, "gen1");
    join_path(gen2, sizeof(gen2), work, "gen2");

    i64 mk = gs_sys_mkdir(work, 0700);
    if (mk < 0 && mk != -17) {
        report_io_err("bootstrap", work, mk);
        gs_sys_exit_group(1);
    }

    int ok = build_gen_parallel(seed_dir, gen1, "gen1", envp);
    if (ok) ok = build_gen_parallel(gen1, gen2, "gen2", envp);

    if (ok) {
        char p1[256], p2[256];
        u64 s1 = 0, s2 = 0;
        u8 d1[32], d2[32];
        char h1[65], h2[65];
        for (int i = 0; i < 5; i++) {
            join_path(p1, sizeof(p1), gen1, STAGES[i].bin);
            join_path(p2, sizeof(p2), gen2, STAGES[i].bin);
            if (read_file_and_hash(p1, g_file_buf, MAX_FILE_BYTES, &s1, d1, h1) < 0 ||
                read_file_and_hash(p2, g_file_buf2, MAX_FILE_BYTES, &s2, d2, h2) < 0 ||
                s1 != s2 || !gs_mem_eq(d1, d2, 32) ||
                !verify_elf64_zero_libc(g_file_buf2, s2)) {
                gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
                gs_arena_append_cstr(&g_out, "FIXED-POINT MISMATCH for ");
                gs_arena_append_cstr(&g_out, STAGES[i].bin);
                gs_arena_append_u8(&g_out, '\n');
                gs_sys_write_all(2, g_out.base, g_out.pos);
                ok = 0;
                break;
            }
            gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
            gs_arena_append_cstr(&g_out, "FIXED_POINT_OK ");
            gs_arena_append_cstr(&g_out, STAGES[i].bin);
            gs_arena_append_u8(&g_out, ' ');
            gs_arena_append_i64_dec(&g_out, (i64)s2);
            gs_arena_append_cstr(&g_out, "B sha256=");
            gs_arena_append_bytes(&g_out, (const u8 *)h2, 64);
            gs_arena_append_u8(&g_out, '\n');
            gs_sys_write_all(1, g_out.base, g_out.pos);
        }
    }

    cleanup_gen_dir(gen2);
    cleanup_gen_dir(gen1);
    sys_rmdir(work);

    if (!ok) gs_sys_exit_group(1);
    static const char done[] = "ZERO_DEPENDENCY_SELFHOST_BOOTSTRAP_OK 5/5\n";
    gs_sys_write_all(1, done, sizeof(done) - 1);
    gs_sys_exit_group(0);
}

/* ==========================================================================
 * Direct `import std/<mod>` & local `import "./path.gs"` resolver + bundler
 * and structured `GS_ERR|<code>|<file:line:col>|<hint>` diagnostics.
 * Zero-libc, zero-shell, freestanding static buffers only.
 * ========================================================================== */

#define IMP_MAX_STD    1024
#define IMP_MAX_MODS   512
#define IMP_MAX_PATH   512
#define IMP_MAX_SPEC   256
#define IMP_MAX_DEPTH  32
#define IMP_BUNDLE_CAP (2U * 1024U * 1024U)
#define IMP_MAN_CAP    (64U * 1024U)

typedef struct {
    char id[64];
    char path[160];
    char deps[256];
} StdEntry;

typedef struct {
    char path[IMP_MAX_PATH];
    u8   state; /* 0=unvisited, 1=visiting, 2=done */
} ModNode;

typedef struct {
    u64 start_line;
    u64 end_line;
    u64 orig_offset;
    char file[IMP_MAX_PATH];
} LineMapEntry;

static StdEntry     g_std_tab[IMP_MAX_STD];
static int          g_std_cnt = 0;
static int          g_std_loaded = 0;
static char         g_root_dir[IMP_MAX_PATH];

static ModNode      g_mod_tab[IMP_MAX_MODS];
static int          g_mod_cnt = 0;
static int          g_order[IMP_MAX_MODS];
static int          g_order_cnt = 0;
static int          g_entry_had_imports = 0;

static u8           g_man_buf[IMP_MAN_CAP];
static u8           g_bundle_buf[IMP_BUNDLE_CAP];
static u64          g_bundle_len = 0;
static LineMapEntry g_lmap[IMP_MAX_MODS];
static int          g_lmap_cnt = 0;
static u8           g_stage_err[4096];
static u64          g_stage_err_len = 0;

static void cstr_copy(char *dst, u64 cap, const char *src) {
    if (cap == 0) return;
    u64 i = 0;
    while (src[i] && i + 1 < cap) {
        dst[i] = src[i];
        i++;
    }
    dst[i] = 0;
}

static int cstr_starts_with(const char *s, const char *pfx) {
    u64 i = 0;
    while (pfx[i]) {
        if (s[i] != pfx[i]) return 0;
        i++;
    }
    return 1;
}

static int cstr_ends_with(const char *s, const char *suf) {
    u64 ls = gs_cstr_len(s);
    u64 lf = gs_cstr_len(suf);
    if (lf > ls) return 0;
    return (int)gs_mem_eq((const u8 *)(s + ls - lf), (const u8 *)suf, lf);
}

static void cstr_dirname(char *dst, u64 cap, const char *path) {
    u64 len = gs_cstr_len(path);
    if (len == 0) { cstr_copy(dst, cap, "."); return; }
    i64 last = -1;
    for (u64 i = 0; i < len; i++) {
        if (path[i] == '/') last = (i64)i;
    }
    if (last < 0) { cstr_copy(dst, cap, "."); return; }
    if (last == 0) { cstr_copy(dst, cap, "/"); return; }
    u64 n = (u64)last;
    if (n + 1 > cap) n = cap - 1;
    gs_mem_copy((u8 *)dst, (const u8 *)path, n);
    dst[n] = 0;
}

static void cstr_norm_path(char *dst, u64 cap, const char *in) {
    int is_abs = (in[0] == '/');
    char parts[32][128];
    int top = 0;
    u64 i = 0;
    while (in[i]) {
        while (in[i] == '/') i++;
        if (!in[i]) break;
        u64 s = i;
        while (in[i] && in[i] != '/') i++;
        u64 seg_len = i - s;
        if (seg_len == 1 && in[s] == '.') continue;
        if (seg_len == 2 && in[s] == '.' && in[s + 1] == '.') {
            if (top > 0 && !(parts[top - 1][0] == '.' && parts[top - 1][1] == '.' && parts[top - 1][2] == 0)) {
                top--;
                continue;
            }
            if (is_abs) continue;
        }
        if (top < 32 && seg_len < 128) {
            gs_mem_copy((u8 *)parts[top], (const u8 *)(in + s), seg_len);
            parts[top][seg_len] = 0;
            top++;
        }
    }
    u64 pos = 0;
    if (is_abs) {
        if (pos + 1 < cap) dst[pos++] = '/';
    }
    for (int k = 0; k < top; k++) {
        if (k > 0 && pos + 1 < cap) dst[pos++] = '/';
        u64 pl = gs_cstr_len(parts[k]);
        if (pos + pl + 1 > cap) break;
        gs_mem_copy((u8 *)(dst + pos), (const u8 *)parts[k], pl);
        pos += pl;
    }
    if (pos == 0 && cap >= 2) {
        dst[pos++] = is_abs ? '/' : '.';
    }
    if (cap > 0) dst[pos] = 0;
}

static void cstr_join_norm(char *dst, u64 cap, const char *base_dir, const char *rel) {
    char raw[IMP_MAX_PATH * 2];
    if (rel[0] == '/') {
        cstr_norm_path(dst, cap, rel);
        return;
    }
    u64 bl = gs_cstr_len(base_dir);
    u64 rl = gs_cstr_len(rel);
    if (bl + 1 + rl + 1 > sizeof(raw)) {
        cstr_copy(dst, cap, rel);
        return;
    }
    gs_mem_copy((u8 *)raw, (const u8 *)base_dir, bl);
    raw[bl] = '/';
    gs_mem_copy((u8 *)(raw + bl + 1), (const u8 *)rel, rl);
    raw[bl + 1 + rl] = 0;
    cstr_norm_path(dst, cap, raw);
}


static void diag_append_json_str(Arena *ea, const char *s) {
    gs_arena_append_u8(ea, '"');
    if (s) json_append_esc(ea, s);
    gs_arena_append_u8(ea, '"');
}

static void diag_enrich_fields(const char *code, const char *hint,
                               const char **expected, const char **actual,
                               const char **counterexample,
                               const char **fix0, const char **fix1) {
    *expected = "valid_gs_module";
    *actual = hint ? hint : "unknown_error";
    *counterexample = "";
    *fix0 = "review_source_at_reported_line_col";
    *fix1 = "run_gs_driver_normalize";

    if (str_eq(code, "E_MISSING_STAGE")) {
        *expected = "executable_compiler_stage_binary";
        *actual = "missing_or_non_executable_stage";
        *counterexample = "";
        *fix0 = "run_from_repo_root_or_keep_stages_next_to_driver";
        *fix1 = "set_GS_LAUNCHER_PATH_and_GS_SELFHOST_GEN_DIR";
    } else if (str_eq(code, "E_S1_PARSE")) {
        if (hint && str_eq(hint, "missing_semicolon")) {
            *expected = "semicolon_before_next_fn";
            *actual = "missing_semicolon";
            *counterexample = "fn a() -> int = 1\nfn b() -> int = 2;";
            *fix0 = "append_semicolon_at_end_of_fn_body";
            *fix1 = "run_normalize_to_canonicalize_layout";
        } else if (hint && str_eq(hint, "bad_fn_signature")) {
            *expected = "fn name(params) -> ret = body;";
            *actual = "malformed_fn_header";
            *counterexample = "fn broken(x:int) x + 1;";
            *fix0 = "add_return_arrow_and_equals_in_fn_header";
            *fix1 = "verify_parameter_type_annotations";
        } else if (hint && str_eq(hint, "unclosed_paren")) {
            *expected = "matching_closing_paren";
            *actual = "unclosed_paren";
            *counterexample = "(x + 1;";
            *fix0 = "insert_missing_closing_paren";
            *fix1 = "check_nested_expression_balance";
        } else if (hint && str_eq(hint, "unclosed_brace")) {
            *expected = "matching_closing_brace";
            *actual = "unclosed_brace";
            *fix0 = "insert_missing_closing_brace";
        } else if (hint && str_eq(hint, "unterminated_string_literal")) {
            *expected = "closing_double_quote";
            *actual = "unterminated_string";
            *fix0 = "close_string_literal_before_newline";
        } else if (hint && str_eq(hint, "unstripped_effect_annotation")) {
            *expected = "valid_effect_capability_lowered";
            *actual = "raw_effect_annotation";
            *fix0 = "compile_via_gs_driver_p3_effect_pass";
            *fix1 = "run_normalize_to_canonicalize_effects";
        } else if (hint && str_eq(hint, "unknown_or_empty_effect_annotation")) {
            *expected = "known_effect_capability_name";
            *actual = "unknown_or_empty_effect_annotation";
            *fix0 = "replace_with_valid_effect_name_or_remove";
            *fix1 = "check_ef_name_to_bit_supported_capabilities";
        } else {
            *expected = "valid_s1_syntax";
        }
    } else if (str_eq(code, "E_S2_RESOLVE")) {
        *expected = "resolved_symbol_and_matching_arity";
        *actual = hint ? hint : "unresolved_symbol_or_type_mismatch";
        *counterexample = "fn main() -> int = undefined_fn(1);";
        *fix0 = "declare_or_import_missing_symbol";
        *fix1 = "verify_argument_count_and_types";
    } else if (str_eq(code, "E_S3_PROJECT") || str_eq(code, "E_BUNDLE_OVERFLOW") || str_eq(code, "E_DEP_LIMIT")) {
        *expected = "ast_span_and_bundle_within_bounds";
        *actual = hint ? hint : "bounds_or_capacity_exceeded";
        *fix0 = "split_module_under_60kb_limit";
        *fix1 = "reduce_transitive_import_fanout";
    } else if (str_eq(code, "E_EFFECT_VIOLATION") || str_eq(code, "E_EFFECT_UNKNOWN") || str_eq(code, "E_EFFECT_MISSING")) {
        *expected = "declared_effect_set_covering_all_callees";
        *actual = hint ? hint : "missing_or_unknown_effect";
        *counterexample = "fn f(fd:int) -> int = sys_write(fd, 0, 1);";
        *fix0 = "add_effect_annotation_matching_required_capability";
        *fix1 = "run_normalize_to_sort_and_dedup_effects";
    } else if (str_eq(code, "E_S4_EMIT") || str_eq(code, "E_S5_LINK")) {
        *expected = "valid_elf64_abi_and_entrypoint";
        *actual = hint ? hint : "abi_or_link_constraint_violation";
        *fix0 = "verify_main_signature_and_cli_flag";
        *fix1 = "check_zero_libc_segment_layout";
    } else if (str_eq(code, "E_UNDEFINED_SYMBOL")) {
        *expected = "declared_fn_or_imported_stdlib_symbol";
        *actual = hint ? hint : "undefined_symbol";
        *counterexample = "fn main(x: int) -> int = missing_fn(x);";
        *fix0 = "define_missing_function_or_add_import";
        *fix1 = "pass_matching_std_module_via_--dep";
    } else if (str_eq(code, "E_ARITY")) {
        *expected = "call_arity_matching_fn_declaration";
        *actual = hint ? hint : "arity_mismatch";
        *counterexample = "fn add2(a: int, b: int) -> int = a + b; fn main(x: int) -> int = add2(x);";
        *fix0 = "pass_exact_argument_count_expected_by_fn";
        *fix1 = "verify_fn_signature_parameters";
    } else if (str_eq(code, "E_RECURSION_UNBOUNDED")) {
        *expected = "bounded_recursion_with_base_case_branch";
        *actual = hint ? hint : "unbounded_recursion_no_base_case";
        *counterexample = "fn inf(n: int) -> int = inf(n + 1);";
        *fix0 = "add_terminating_base_case_conditional_branch";
        *fix1 = "replace_unbounded_recursion_with_bounded_iterate";
    } else if (str_eq(code, "E_RECURSION")) {
        *expected = "iterative_loop_or_builtin_iterator";
        *actual = hint ? hint : "direct_recursion_forbidden";
        *counterexample = "fn fact(n: int) -> int = fact(n - 1);";
        *fix0 = "replace_direct_recursion_with_builtin_iterator_or_loop";
        *fix1 = "pass_explicit_accumulator_state_iteratively";
    } else if (str_eq(code, "E_ENTRYPOINT")) {
        *expected = "fn main(x: int) -> int = body; (0 to 2 args)";
        *actual = hint ? hint : "invalid_entrypoint_signature";
        *counterexample = "fn main(a: int, b: int, c: int) -> int = a + b + c;";
        *fix0 = "use_canonical_main_signature_0_to_2_args";
        *fix1 = "verify_cli_or_scalar_entrypoint_contract";
    } else if (str_eq(code, "E_MISSING_FILE") || str_eq(code, "E_IO_READ") || str_eq(code, "E_IO_WRITE")) {
        *expected = "accessible_file_path";
        *actual = hint ? hint : "io_error";
        *fix0 = "verify_path_exists_and_permissions";
    }
}

static void emit_gs_err(const char *code, const char *file, u64 line, u64 col, const char *hint) {
    u8 ebuf[2048];
    Arena ea;
    gs_arena_init(&ea, ebuf, sizeof(ebuf));
    if (g_diag_json) {
        const char *expected = 0, *actual = 0, *cex = 0, *fix0 = 0, *fix1 = 0;
        diag_enrich_fields(code, hint, &expected, &actual, &cex, &fix0, &fix1);
        gs_arena_append_cstr(&ea, "{\"code\":");
        diag_append_json_str(&ea, code);
        gs_arena_append_cstr(&ea, ",\"file\":");
        diag_append_json_str(&ea, file ? file : "?");
        gs_arena_append_cstr(&ea, ",\"line\":");
        gs_arena_append_i64_dec(&ea, (i64)(line > 0 ? line : 1));
        gs_arena_append_cstr(&ea, ",\"col\":");
        gs_arena_append_i64_dec(&ea, (i64)(col > 0 ? col : 1));
        gs_arena_append_cstr(&ea, ",\"expected\":");
        diag_append_json_str(&ea, expected);
        gs_arena_append_cstr(&ea, ",\"actual\":");
        diag_append_json_str(&ea, actual);
        gs_arena_append_cstr(&ea, ",\"counterexample\":");
        diag_append_json_str(&ea, cex);
        gs_arena_append_cstr(&ea, ",\"fixes\":[");
        diag_append_json_str(&ea, fix0);
        if (fix1 && fix1[0]) {
            gs_arena_append_u8(&ea, ',');
            diag_append_json_str(&ea, fix1);
        }
        gs_arena_append_cstr(&ea, "]}\n");
    } else {
        gs_arena_append_cstr(&ea, "GS_ERR|");
        gs_arena_append_cstr(&ea, code);
        gs_arena_append_u8(&ea, '|');
        gs_arena_append_cstr(&ea, file ? file : "?");
        gs_arena_append_u8(&ea, ':');
        gs_arena_append_i64_dec(&ea, (i64)(line > 0 ? line : 1));
        gs_arena_append_u8(&ea, ':');
        gs_arena_append_i64_dec(&ea, (i64)(col > 0 ? col : 1));
        gs_arena_append_u8(&ea, '|');
        gs_arena_append_cstr(&ea, hint);
        gs_arena_append_u8(&ea, '\n');
    }
    gs_sys_write_all(2, ea.base, ea.pos);
}

static int norm_str_cmp(const char *a, u64 al, const char *b, u64 bl) {
    u64 m = al < bl ? al : bl;
    for (u64 i = 0; i < m; i++) {
        if ((u8)a[i] != (u8)b[i]) return ((u8)a[i] < (u8)b[i]) ? -1 : 1;
    }
    return (al < bl) ? -1 : ((al > bl) ? 1 : 0);
}

static u64 norm_canon_effect_line(const char *in, u64 len, char *out, u64 cap, int *canon_cnt) {
    /* Canonicalize `effect(b, a, a)` -> `effect(a,b)` */
    if (len < 8 || norm_str_cmp(in, 7, "effect(", 7) != 0) return 0;
    u64 close_pos = len;
    for (u64 i = 7; i < len; i++) {
        if (in[i] == ')') { close_pos = i; break; }
    }
    if (close_pos >= len) return 0;
    char toks[16][32];
    u64 tlen[16];
    int ntok = 0;
    u64 p = 7;
    while (p < close_pos && ntok < 16) {
        while (p < close_pos && (in[p] == ' ' || in[p] == '\t' || in[p] == ',')) p++;
        u64 s = p;
        while (p < close_pos && in[p] != ',' && in[p] != ' ' && in[p] != '\t') p++;
        u64 tl = p - s;
        if (tl > 0 && tl < 32) {
            int dup = 0;
            for (int k = 0; k < ntok; k++) {
                if (tlen[k] == tl && norm_str_cmp(toks[k], tlen[k], in + s, tl) == 0) { dup = 1; break; }
            }
            if (!dup) {
                for (u64 k = 0; k < tl; k++) toks[ntok][k] = in[s + k];
                toks[ntok][tl] = 0;
                tlen[ntok] = tl;
                ntok++;
            }
        }
    }
    /* Insertion sort tokens */
    for (int i = 1; i < ntok; i++) {
        char tmp[32]; u64 tl = tlen[i];
        for (u64 k = 0; k <= tl; k++) tmp[k] = toks[i][k];
        int j = i - 1;
        while (j >= 0 && norm_str_cmp(toks[j], tlen[j], tmp, tl) > 0) {
            for (u64 k = 0; k <= tlen[j]; k++) toks[j + 1][k] = toks[j][k];
            tlen[j + 1] = tlen[j];
            j--;
        }
        for (u64 k = 0; k <= tl; k++) toks[j + 1][k] = tmp[k];
        tlen[j + 1] = tl;
    }
    u64 o = 0;
    const char *pfx = "effect(";
    for (u64 k = 0; k < 7 && o < cap; k++) out[o++] = pfx[k];
    for (int i = 0; i < ntok; i++) {
        if (i > 0 && o < cap) out[o++] = ',';
        for (u64 k = 0; k < tlen[i] && o < cap; k++) out[o++] = toks[i][k];
    }
    if (o < cap) out[o++] = ')';
    for (u64 k = close_pos + 1; k < len && o < cap; k++) out[o++] = in[k];
    if (o != len || norm_str_cmp(in, len, out, o) != 0) (*canon_cnt)++;
    return o;
}

static i64 read_file_raw(const char *path, u8 *buf, u64 cap, u64 *out_len);
static int run_normalize_cmd(int argc, char **argv) {
    const char *src = 0, *out_path = 0;
    int in_place = 0;
    for (int i = 2; i < argc; i++) {
        if (str_eq(argv[i], "--json")) g_diag_json = 1;
        else if (str_eq(argv[i], "--in-place")) in_place = 1;
        else if (!src) src = argv[i];
        else if (!out_path) out_path = argv[i];
    }
    if (!src) {
        emit_gs_err("E_MISSING_FILE", "?", 1, 1, "usage_normalize_src_out_or_in_place");
        return 2;
    }
    u64 slen = 0;
    if (read_file_raw(src, g_file_buf, sizeof(g_file_buf), &slen) < 0) {
        emit_gs_err("E_MISSING_FILE", src, 1, 1, "check_source_file_path");
        return 1;
    }
    /* Split lines in place over g_file_buf -> emit normalized into g_bundle_buf */
    u64 op = 0;
    int imports_sorted = 0, effects_canon = 0, blank_run = 0;
    /* Collect leading import lines first (up to 128) */
    const char *imp_ptr[128]; u64 imp_len[128]; int nimp = 0;
    u64 pos = 0;
    while (pos < slen && nimp < 128) {
        u64 ls = pos;
        while (pos < slen && g_file_buf[pos] != '\n') pos++;
        u64 le = pos;
        while (le > ls && (g_file_buf[le - 1] == ' ' || g_file_buf[le - 1] == '\t' || g_file_buf[le - 1] == '\r')) le--;
        if (pos < slen && g_file_buf[pos] == '\n') pos++;
        u64 ll = le - ls;
        if (ll >= 7 && norm_str_cmp((const char *)(g_file_buf + ls), 7, "import ", 7) == 0) {
            imp_ptr[nimp] = (const char *)(g_file_buf + ls);
            imp_len[nimp] = ll;
            nimp++;
        } else {
            pos = ls;
            break;
        }
    }
    if (nimp > 1) {
        for (int i = 1; i < nimp; i++) {
            const char *kp = imp_ptr[i]; u64 kl = imp_len[i];
            int j = i - 1;
            while (j >= 0 && norm_str_cmp(imp_ptr[j], imp_len[j], kp, kl) > 0) {
                imp_ptr[j + 1] = imp_ptr[j];
                imp_len[j + 1] = imp_len[j];
                j--;
                imports_sorted = 1;
            }
            imp_ptr[j + 1] = kp; imp_len[j + 1] = kl;
        }
    }
    for (int i = 0; i < nimp; i++) {
        if (i > 0 && imp_len[i] == imp_len[i - 1] && norm_str_cmp(imp_ptr[i], imp_len[i], imp_ptr[i - 1], imp_len[i - 1]) == 0) {
            imports_sorted = 1;
            continue;
        }
        if (op + imp_len[i] + 1 < IMP_BUNDLE_CAP) {
            gs_mem_copy(g_bundle_buf + op, (const u8 *)imp_ptr[i], imp_len[i]);
            op += imp_len[i];
            g_bundle_buf[op++] = '\n';
        }
    }
    /* Remaining lines: CRLF->LF, trim trailing ws, collapse blank runs, canonicalize effect(...) */
    char ebuf[1024];
    while (pos < slen) {
        u64 ls = pos;
        while (pos < slen && g_file_buf[pos] != '\n') pos++;
        u64 le = pos;
        while (le > ls && (g_file_buf[le - 1] == ' ' || g_file_buf[le - 1] == '\t' || g_file_buf[le - 1] == '\r')) le--;
        if (pos < slen && g_file_buf[pos] == '\n') pos++;
        u64 ll = le - ls;
        if (ll == 0) {
            if (blank_run >= 1) continue;
            blank_run++;
            if (op + 1 < IMP_BUNDLE_CAP) g_bundle_buf[op++] = '\n';
            continue;
        }
        blank_run = 0;
        u64 el = norm_canon_effect_line((const char *)(g_file_buf + ls), ll, ebuf, sizeof(ebuf), &effects_canon);
        if (el > 0) {
            if (op + el + 1 < IMP_BUNDLE_CAP) {
                gs_mem_copy(g_bundle_buf + op, (const u8 *)ebuf, el);
                op += el;
                g_bundle_buf[op++] = '\n';
            }
        } else {
            if (op + ll + 1 < IMP_BUNDLE_CAP) {
                gs_mem_copy(g_bundle_buf + op, g_file_buf + ls, ll);
                op += ll;
                g_bundle_buf[op++] = '\n';
            }
        }
    }
    int changed = (op != slen || norm_str_cmp((const char *)g_file_buf, slen, (const char *)g_bundle_buf, op) != 0) ? 1 : 0;
    const char *dst = in_place ? src : out_path;
    if (dst) {
        i64 fd = gs_sys_openat(AT_FDCWD, dst, (1 | 64 | 512), 0644);
        if (fd < 0) {
            emit_gs_err("E_IO_WRITE", dst, 1, 1, "check_output_directory_and_permissions");
            return 1;
        }
        gs_sys_write_all(fd, g_bundle_buf, op);
        gs_sys_close(fd);
    }
    if (g_diag_json) {
        u8 jb[512]; Arena ja; gs_arena_init(&ja, jb, sizeof(jb));
        gs_arena_append_cstr(&ja, "{\"ok\":true,\"cmd\":\"normalize\",\"changed\":");
        gs_arena_append_cstr(&ja, changed ? "true" : "false");
        gs_arena_append_cstr(&ja, ",\"bytes_in\":");
        gs_arena_append_i64_dec(&ja, (i64)slen);
        gs_arena_append_cstr(&ja, ",\"bytes_out\":");
        gs_arena_append_i64_dec(&ja, (i64)op);
        gs_arena_append_cstr(&ja, ",\"imports_sorted\":");
        gs_arena_append_i64_dec(&ja, (i64)imports_sorted);
        gs_arena_append_cstr(&ja, ",\"effects_canon\":");
        gs_arena_append_i64_dec(&ja, (i64)effects_canon);
        gs_arena_append_cstr(&ja, "}\n");
        gs_sys_write_all(1, ja.base, ja.pos);
    } else if (!dst) {
        gs_sys_write_all(1, g_bundle_buf, op);
    }
    return 0;
}

static void map_bundle_line(u64 bline, const char **out_file, u64 *out_line, const char *fallback_src) {
    for (int i = 0; i < g_lmap_cnt; i++) {
        if (bline >= g_lmap[i].start_line && bline <= g_lmap[i].end_line) {
            *out_file = g_lmap[i].file;
            *out_line = (bline - g_lmap[i].start_line) + g_lmap[i].orig_offset + 1;
            return;
        }
    }
    *out_file = fallback_src;
    *out_line = bline > 0 ? bline : 1;
}

static i64 read_file_raw(const char *path, u8 *buf, u64 cap, u64 *out_len) {
    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, path);
    if (fd < 0) return fd;
    i64 sr = gs_sys_fstat(fd, g_stat);
    if (sr < 0) { gs_sys_close(fd); return sr; }
    u64 sz = rd_u64(g_stat + STAT_SIZE_OFF);
    if (sz > cap) { gs_sys_close(fd); return -2002; }
    i64 got = gs_sys_read_all(fd, buf, sz);
    gs_sys_close(fd);
    if (got < 0) return got;
    if ((u64)got != sz) return -2003;
    *out_len = sz;
    return 0;
}

static void derive_root_dir(const char *gen_dir) {
    cstr_copy(g_root_dir, sizeof(g_root_dir), ".");
    if (!gen_dir || !gen_dir[0]) return;
    if (cstr_ends_with(gen_dir, "/selfhost-pure-gs/gen")) {
        u64 n = gs_cstr_len(gen_dir) - gs_cstr_len("/selfhost-pure-gs/gen");
        if (n == 0) cstr_copy(g_root_dir, sizeof(g_root_dir), ".");
        else if (n < sizeof(g_root_dir)) {
            gs_mem_copy((u8 *)g_root_dir, (const u8 *)gen_dir, n);
            g_root_dir[n] = 0;
        }
    } else if (cstr_ends_with(gen_dir, "/src/generated")) {
        u64 n = gs_cstr_len(gen_dir) - gs_cstr_len("/src/generated");
        if (n == 0) cstr_copy(g_root_dir, sizeof(g_root_dir), ".");
        else if (n < sizeof(g_root_dir)) {
            gs_mem_copy((u8 *)g_root_dir, (const u8 *)gen_dir, n);
            g_root_dir[n] = 0;
        }
    }
}

static int load_std_manifest(const char *gen_dir, char **envp) {
    if (g_std_loaded) return (g_std_cnt > 0);
    g_std_loaded = 1;
    derive_root_dir(gen_dir);

    char man_path[IMP_MAX_PATH];
    u64 mlen = 0;
    i64 rc = -2;
    const char *env_man = env_find(envp, "GS_STD_MANIFEST");
    if (env_man && env_man[0]) {
        rc = read_file_raw(env_man, g_man_buf, IMP_MAN_CAP - 1, &mlen);
        if (rc == 0) {
            cstr_dirname(g_root_dir, sizeof(g_root_dir), env_man);
            if (cstr_ends_with(g_root_dir, "/std")) {
                u64 n = gs_cstr_len(g_root_dir) - 4;
                if (n == 0) cstr_copy(g_root_dir, sizeof(g_root_dir), ".");
                else g_root_dir[n] = 0;
            }
        }
    }
    if (rc != 0) {
        cstr_join_norm(man_path, sizeof(man_path), g_root_dir, "std/manifest.tsv");
        rc = read_file_raw(man_path, g_man_buf, IMP_MAN_CAP - 1, &mlen);
    }
    if (rc != 0) {
        rc = read_file_raw("std/manifest.tsv", g_man_buf, IMP_MAN_CAP - 1, &mlen);
        if (rc == 0) cstr_copy(g_root_dir, sizeof(g_root_dir), ".");
    }
    if (rc != 0) return 0;
    g_man_buf[mlen] = 0;

    u64 i = 0;
    while (i < mlen && g_std_cnt < IMP_MAX_STD) {
        u64 ls = i;
        while (i < mlen && g_man_buf[i] != '\n') i++;
        u64 le = i;
        if (i < mlen && g_man_buf[i] == '\n') i++;
        while (le > ls && (g_man_buf[le - 1] == '\r' || g_man_buf[le - 1] == ' ' || g_man_buf[le - 1] == '\t')) le--;
        while (ls < le && (g_man_buf[ls] == ' ' || g_man_buf[ls] == '\t')) ls++;
        if (ls >= le || g_man_buf[ls] == '#') continue;

        /* Split up to 5 tab-separated fields */
        u64 fs[6], fe[6];
        int fn = 0;
        u64 p = ls;
        while (p <= le && fn < 6) {
            fs[fn] = p;
            while (p < le && g_man_buf[p] != '\t') p++;
            fe[fn] = p;
            fn++;
            if (p < le && g_man_buf[p] == '\t') p++;
            else break;
        }
        if (fn >= 2) {
            StdEntry *e = &g_std_tab[g_std_cnt++];
            u64 l0 = fe[0] - fs[0];
            if (l0 >= sizeof(e->id)) l0 = sizeof(e->id) - 1;
            gs_mem_copy((u8 *)e->id, g_man_buf + fs[0], l0);
            e->id[l0] = 0;

            u64 l1 = fe[1] - fs[1];
            if (l1 >= sizeof(e->path)) l1 = sizeof(e->path) - 1;
            gs_mem_copy((u8 *)e->path, g_man_buf + fs[1], l1);
            e->path[l1] = 0;

            if (fn >= 5) {
                u64 l4 = fe[4] - fs[4];
                if (l4 >= sizeof(e->deps)) l4 = sizeof(e->deps) - 1;
                gs_mem_copy((u8 *)e->deps, g_man_buf + fs[4], l4);
                e->deps[l4] = 0;
            } else {
                e->deps[0] = '-';
                e->deps[1] = 0;
            }
        }
    }
    return 1;
}

static int find_std_entry(const char *mod_id) {
    for (int i = 0; i < g_std_cnt; i++) {
        if (str_eq(g_std_tab[i].id, mod_id)) return i;
    }
    return -1;
}

static int find_or_add_mod(const char *path) {
    for (int i = 0; i < g_mod_cnt; i++) {
        if (str_eq(g_mod_tab[i].path, path)) return i;
    }
    if (g_mod_cnt >= IMP_MAX_MODS) return -1;
    int idx = g_mod_cnt++;
    cstr_copy(g_mod_tab[idx].path, sizeof(g_mod_tab[idx].path), path);
    g_mod_tab[idx].state = 0;
    return idx;
}

/* Parses an `import ...` line (no comment stripping mutation). Returns 1 if matched. */
static int parse_import_line(const u8 *line, u64 len, char *spec_out, u64 spec_cap, u64 *col_out) {
    u64 i = 0;
    while (i < len && (line[i] == ' ' || line[i] == '\t')) i++;
    if (i + 7 > len) return 0;
    if (!(line[i] == 'i' && line[i+1] == 'm' && line[i+2] == 'p' &&
          line[i+3] == 'o' && line[i+4] == 'r' && line[i+5] == 't' &&
          (line[i+6] == ' ' || line[i+6] == '\t'))) return 0;
    if (col_out) *col_out = i + 1;
    i += 6;
    while (i < len && (line[i] == ' ' || line[i] == '\t')) i++;

    /* Strip trailing // comment */
    u64 end = len;
    for (u64 k = i; k + 1 < end; k++) {
        if (line[k] == '/' && line[k+1] == '/') {
            end = k;
            break;
        }
    }
    while (end > i && (line[end-1] == ' ' || line[end-1] == '\t' || line[end-1] == '\r')) end--;
    if (end > i && line[end-1] == ';') {
        end--;
        while (end > i && (line[end-1] == ' ' || line[end-1] == '\t')) end--;
    }
    if (end >= i + 2 &&
        ((line[i] == '"' && line[end-1] == '"') || (line[i] == '\'' && line[end-1] == '\''))) {
        i++;
        end--;
    }
    u64 slen = (end > i) ? (end - i) : 0;
    if (slen == 0) return 0;
    if (slen >= spec_cap) slen = spec_cap - 1;
    gs_mem_copy((u8 *)spec_out, line + i, slen);
    spec_out[slen] = 0;
    return 1;
}

static i64 gs_sys_getcwd_imp(char *buf, u64 size) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(79), "D"(buf), "S"(size) : "rcx", "r11", "memory");
    return ret;
}

static void cstr_canon_mod_path(char *dst, u64 cap, const char *in) {
    char tmp[IMP_MAX_PATH];
    cstr_norm_path(tmp, sizeof(tmp), in);
    if (tmp[0] == '/' && (!g_root_dir[0] || (g_root_dir[0] == '.' && g_root_dir[1] == 0))) {
        char cwd[IMP_MAX_PATH];
        if (gs_sys_getcwd_imp(cwd, sizeof(cwd)) > 0) {
            u64 cl = gs_cstr_len(cwd);
            if (cl > 0 && cwd[cl - 1] == '/') cl--;
            if (cl > 0) {
                int match = 1;
                for (u64 i = 0; i < cl; i++) {
                    if (tmp[i] != cwd[i]) { match = 0; break; }
                }
                if (match && tmp[cl] == '/' && tmp[cl + 1] != 0) {
                    cstr_copy(dst, cap, tmp + cl + 1);
                    return;
                }
            }
        }
    }
    cstr_copy(dst, cap, tmp);
}

static int resolve_visit(const char *raw_path, const char *std_id,
                         const char *from_file, u64 from_line, u64 from_col,
                         int is_entry, int depth, const char *gen_dir, char **envp) {
    if (depth > IMP_MAX_DEPTH) {
        emit_gs_err("E_IMPORT_DEPTH", from_file, from_line, from_col, "reduce_import_nesting_depth");
        return -1;
    }
    char path[IMP_MAX_PATH];
    cstr_canon_mod_path(path, sizeof(path), raw_path);
    int idx = find_or_add_mod(path);
    if (idx < 0) {
        emit_gs_err("E_IMPORT_LIMIT", from_file, from_line, from_col, "too_many_imported_modules");
        return -1;
    }
    if (g_mod_tab[idx].state == 2) return 0;
    if (g_mod_tab[idx].state == 1) {
        emit_gs_err("E_IMPORT_CYCLE", from_file, from_line, from_col, "break_circular_import");
        return -1;
    }
    if (!file_exists_nofollow(path)) {
        emit_gs_err(is_entry ? "E_MISSING_FILE" : "E_IMPORT_MISSING",
                    from_file, from_line, from_col,
                    is_entry ? "check_source_file_path" : "verify_import_path");
        return -1;
    }
    g_mod_tab[idx].state = 1;

    /* 1. Manifest-declared dependencies for std/<mod> module */
    if (std_id && std_id[0]) {
        if (!load_std_manifest(gen_dir, envp)) {
            emit_gs_err("E_MISSING_FILE", "std/manifest.tsv", 1, 1, "check_std_manifest_tsv");
            return -1;
        }
        int se = find_std_entry(std_id);
        if (se < 0) {
            emit_gs_err("E_IMPORT_UNKNOWN", from_file, from_line, from_col, "check_std_manifest_tsv");
            return -1;
        }
        const char *dm = g_std_tab[se].deps;
        u64 dpos = 0;
        while (dm[dpos]) {
            while (dm[dpos] == ' ' || dm[dpos] == '\t' || dm[dpos] == ',') dpos++;
            if (!dm[dpos]) break;
            u64 ds = dpos;
            while (dm[dpos] && dm[dpos] != ',') dpos++;
            u64 de = dpos;
            while (de > ds && (dm[de-1] == ' ' || dm[de-1] == '\t')) de--;
            if (de == ds + 1 && dm[ds] == '-') continue;
            char dname[64];
            u64 dl = de - ds;
            if (dl >= sizeof(dname)) dl = sizeof(dname) - 1;
            gs_mem_copy((u8 *)dname, (const u8 *)(dm + ds), dl);
            dname[dl] = 0;
            int dse = find_std_entry(dname);
            if (dse < 0) {
                emit_gs_err("E_IMPORT_UNKNOWN", path, 1, 1, "check_manifest_deps_column");
                return -1;
            }
            char dpath[IMP_MAX_PATH];
            cstr_join_norm(dpath, sizeof(dpath), g_root_dir, g_std_tab[dse].path);
            if (resolve_visit(dpath, dname, path, 1, 1, 0, depth + 1, gen_dir, envp) != 0) return -1;
        }
    }

    /* 2. Source-level import directives (copied to local buffer so recursion is safe) */
    u64 flen = 0;
    if (read_file_raw(path, g_file_buf, MAX_FILE_BYTES, &flen) < 0) {
        emit_gs_err("E_IO_READ", path, 1, 1, "check_file_permissions_or_size");
        return -1;
    }

    char specs[24][IMP_MAX_SPEC];
    u64  slines[24];
    u64  scols[24];
    int  scnt = 0;
    u64  lno = 0;
    u64  pos = 0;
    while (pos < flen) {
        lno++;
        u64 ls = pos;
        while (pos < flen && g_file_buf[pos] != '\n') pos++;
        u64 le = pos;
        if (pos < flen && g_file_buf[pos] == '\n') pos++;
        if (scnt < 24) {
            u64 col = 1;
            if (parse_import_line(g_file_buf + ls, le - ls, specs[scnt], IMP_MAX_SPEC, &col)) {
                slines[scnt] = lno;
                scols[scnt] = col;
                scnt++;
            }
        }
    }
    if (is_entry && scnt > 0) g_entry_had_imports = 1;

    char dir[IMP_MAX_PATH];
    cstr_dirname(dir, sizeof(dir), path);
    for (int k = 0; k < scnt; k++) {
        const char *spec = specs[k];
        char tpath[IMP_MAX_PATH];
        const char *tstd = "";
        if (cstr_starts_with(spec, "std/")) {
            if (str_eq(spec, "std/kit")) {
                static const char *const k_kit_deps[8] = {
                    "std/arena.gs",
                    "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs",
                    "std/fs_io.gs",
                    "std/exec.gs",
                    "std/hash_io.gs",
                    "std/json_io.gs",
                    "std/args.gs",
                    "std/test.gs"
                };
                g_saw_std_kit = 1;
                if (!load_std_manifest(gen_dir, envp)) {
                    emit_gs_err("E_MISSING_FILE", "std/manifest.tsv", 1, 1, "check_std_manifest_tsv");
                    return -1;
                }
                for (int m = 0; m < 8; m++) {
                    char ktpath[IMP_MAX_PATH];
                    cstr_join_norm(ktpath, sizeof(ktpath), g_root_dir, k_kit_deps[m]);
                    if (resolve_visit(ktpath, "", path, slines[k], scols[k], 0, depth + 1, gen_dir, envp) != 0) return -1;
                }
                continue;
            }
            if (!load_std_manifest(gen_dir, envp)) {
                emit_gs_err("E_MISSING_FILE", "std/manifest.tsv", 1, 1, "check_std_manifest_tsv");
                return -1;
            }
            int se = find_std_entry(spec);
            if (se < 0) {
                emit_gs_err("E_IMPORT_UNKNOWN", path, slines[k], scols[k], "check_std_manifest_tsv");
                return -1;
            }
            cstr_join_norm(tpath, sizeof(tpath), g_root_dir, g_std_tab[se].path);
            tstd = spec;
        } else {
            cstr_join_norm(tpath, sizeof(tpath), dir, spec);
        }
        if (resolve_visit(tpath, tstd, path, slines[k], scols[k], 0, depth + 1, gen_dir, envp) != 0) return -1;
    }

    g_mod_tab[idx].state = 2;
    if (g_order_cnt < IMP_MAX_MODS) g_order[g_order_cnt++] = idx;
    return 0;
}

/* Pillar 5 unified lowering/strip helpers */
static int p5_starts_with(const u8 *s, u64 len, const char *prefix) {
    u64 i = 0;
    while (i < len && (s[i] == ' ' || s[i] == '\t')) i++;
    u64 k = 0;
    while (prefix[k]) {
        if (i + k >= len || s[i + k] != (u8)prefix[k]) return 0;
        k++;
    }
    return 1;
}

static int p5_is_block_start(const u8 *s, u64 len) {
    return p5_starts_with(s, len, "topology ") ||
           p5_starts_with(s, len, "machine ") ||
           p5_starts_with(s, len, "law ");
}

static void p5_update_brace_depth(const u8 *s, u64 len, int *depth, int *seen_open) {
    int in_str = 0;
    for (u64 i = 0; i < len; i++) {
        u8 c = s[i];
        u8 n = (i + 1 < len) ? s[i + 1] : 0;
        if (in_str) {
            if (c == '\\' && i + 1 < len) { i++; continue; }
            if (c == '"') in_str = 0;
            continue;
        }
        if (c == '/' && n == '/') break;
        if (c == '"') { in_str = 1; continue; }
        if (c == '{') { (*depth)++; *seen_open = 1; }
        else if (c == '}') { (*depth)--; }
    }
}

static int append_file_stripped(const char *path, int strip_imports, u64 *bundle_line_io) {
    u64 flen = 0;
    if (read_file_raw(path, g_file_buf, MAX_FILE_BYTES, &flen) < 0) {
        emit_gs_err("E_IO_READ", path, 1, 1, "check_file_permissions_or_size");
        return -1;
    }
    u64 start_line = *bundle_line_io + 1;
    u64 pos = 0;
    u64 lines_added = 0;
    char tmp_spec[IMP_MAX_SPEC];
    int p5_skip_brace = 0, p5_depth = 0, p5_seen_open = 0;
    while (pos < flen) {
        u64 ls = pos;
        while (pos < flen && g_file_buf[pos] != '\n') pos++;
        u64 le = pos;
        int has_nl = (pos < flen && g_file_buf[pos] == '\n');
        if (has_nl) pos++;
        u64 ll = le - ls;

        if (strip_imports && p5_skip_brace) {
            p5_update_brace_depth(g_file_buf + ls, ll, &p5_depth, &p5_seen_open);
            if (p5_seen_open && p5_depth <= 0) {
                p5_skip_brace = 0;
                p5_depth = 0;
                p5_seen_open = 0;
            }
            if (g_bundle_len + 1 >= IMP_BUNDLE_CAP) return -1;
            g_bundle_buf[g_bundle_len++] = '\n';
        } else if (strip_imports && parse_import_line(g_file_buf + ls, ll, tmp_spec, sizeof(tmp_spec), 0)) {
            /* Preserve line numbers by emitting an empty line */
            if (g_bundle_len + 1 >= IMP_BUNDLE_CAP) return -1;
            g_bundle_buf[g_bundle_len++] = '\n';
        } else if (strip_imports && p5_is_block_start(g_file_buf + ls, ll)) {
            p5_skip_brace = 1;
            p5_depth = 0;
            p5_seen_open = 0;
            p5_update_brace_depth(g_file_buf + ls, ll, &p5_depth, &p5_seen_open);
            if (p5_seen_open && p5_depth <= 0) {
                p5_skip_brace = 0;
                p5_depth = 0;
                p5_seen_open = 0;
            }
            if (g_bundle_len + 1 >= IMP_BUNDLE_CAP) return -1;
            g_bundle_buf[g_bundle_len++] = '\n';
        } else if (strip_imports && p5_starts_with(g_file_buf + ls, ll, "node(")) {
            if (g_bundle_len + 1 >= IMP_BUNDLE_CAP) return -1;
            g_bundle_buf[g_bundle_len++] = '\n';
        } else if (strip_imports && p5_starts_with(g_file_buf + ls, ll, "ensures ")) {
            int has_eq = 0;
            for (u64 k = ll; k > 0; k--) {
                u8 ch = g_file_buf[ls + k - 1];
                if (ch == ' ' || ch == '\t' || ch == '\r') continue;
                if (ch == '=') has_eq = 1;
                break;
            }
            if (has_eq) {
                if (g_bundle_len + 2 >= IMP_BUNDLE_CAP) return -1;
                g_bundle_buf[g_bundle_len++] = '=';
                g_bundle_buf[g_bundle_len++] = '\n';
            } else {
                if (g_bundle_len + 1 >= IMP_BUNDLE_CAP) return -1;
                g_bundle_buf[g_bundle_len++] = '\n';
            }
        } else {
            if (g_bundle_len + ll + 1 >= IMP_BUNDLE_CAP) return -1;
            if (ll > 0) {
                gs_mem_copy(g_bundle_buf + g_bundle_len, g_file_buf + ls, ll);
                g_bundle_len += ll;
            }
            g_bundle_buf[g_bundle_len++] = '\n';
        }
        lines_added++;
    }
    if (g_lmap_cnt < IMP_MAX_MODS) {
        g_lmap[g_lmap_cnt].start_line = start_line;
        g_lmap[g_lmap_cnt].end_line = start_line + (lines_added > 0 ? lines_added - 1 : 0);
        g_lmap[g_lmap_cnt].orig_offset = 0;
        cstr_copy(g_lmap[g_lmap_cnt].file, sizeof(g_lmap[g_lmap_cnt].file), path);
        g_lmap_cnt++;
    }
    *bundle_line_io += lines_added;
    return 0;
}

static int g_ef_saw_getdents64;
static i32 ef_name_to_bit(const u8 *buf, u64 pos, u64 len);

/* Fast zero-libc lexical/delimiter balance scanner for accurate S1 line:col spans. */
static int scan_first_syntax_issue(const u8 *buf, u64 len,
                                   u64 *out_line, u64 *out_col,
                                   const char **out_hint) {
    char stk_ch[256];
    u64  stk_ln[256];
    u64  stk_co[256];
    int  top = 0;
    u64  line = 1, col = 1;
    int  in_str = 0, in_blk = 0, in_line = 0, at_line_start = 1;
    u64  str_ln = 1, str_co = 1;
    u64  blk_ln = 1, blk_co = 1;
    int  seen_fn_open = 0;
    u64  last_stmt_ln = 1, last_stmt_co = 1;
    int  last_nonws = 0;

    for (u64 i = 0; i < len; i++) {
        u8 c = buf[i];
        u8 n = (i + 1 < len) ? buf[i + 1] : 0;

        if (c == '\n') {
            if (in_str) {
                *out_line = str_ln;
                *out_col = str_co;
                *out_hint = "unterminated_string_literal";
                return 1;
            }
            in_line = 0;
            line++;
            col = 1;
            at_line_start = 1;
            continue;
        }
        if (in_line) { col++; continue; }
        if (in_blk) {
            if (c == '*' && n == '/') {
                in_blk = 0;
                i++;
                col += 2;
                continue;
            }
            col++;
            continue;
        }
        if (in_str) {
            if (c == '\\' && i + 1 < len) { i++; col += 2; continue; }
            if (c == '"') in_str = 0;
            col++;
            continue;
        }
        if (c == '/' && n == '/') { in_line = 1; i++; col += 2; continue; }
        if (c == '/' && n == '*') { in_blk = 1; blk_ln = line; blk_co = col; i++; col += 2; continue; }
        if (c == '"') { in_str = 1; str_ln = line; str_co = col; col++; at_line_start = 0; continue; }

        if (at_line_start && c != ' ' && c != '\t') {
            at_line_start = 0;
            if (c == 'i' && i + 7 <= len &&
                buf[i+1] == 'm' && buf[i+2] == 'p' && buf[i+3] == 'o' &&
                buf[i+4] == 'r' && buf[i+5] == 't' && (buf[i+6] == ' ' || buf[i+6] == '\t')) {
                *out_line = line;
                *out_col = col;
                *out_hint = "unresolved_import_remove_no_imports_flag";
                return 1;
            }
            if (c == 'e' && i + 7 <= len &&
                buf[i+1] == 'f' && buf[i+2] == 'f' && buf[i+3] == 'e' &&
                buf[i+4] == 'c' && buf[i+5] == 't' && buf[i+6] == '(') {
                u64 j = i + 7;
                int ok_eff = 1, saw_eff = 0, closed = 0;
                u64 eff_ln = line, eff_co = col + 7;
                while (j < len) {
                    u8 ec = buf[j];
                    if (ec == ')') { closed = 1; j++; eff_co++; break; }
                    if (ec == '\n') { eff_ln++; eff_co = 1; j++; continue; }
                    if (ec == ' ' || ec == '\t' || ec == '\r' || ec == ',') { eff_co++; j++; continue; }
                    if ((ec >= 'a' && ec <= 'z') || (ec >= 'A' && ec <= 'Z') ||
                        (ec >= '0' && ec <= '9') || ec == '_') {
                        u64 es = j;
                        while (j < len && ((buf[j] >= 'a' && buf[j] <= 'z') ||
                               (buf[j] >= 'A' && buf[j] <= 'Z') ||
                               (buf[j] >= '0' && buf[j] <= '9') || buf[j] == '_')) j++;
                        u64 elen = j - es;
                        int saved_gd = g_ef_saw_getdents64;
                        i32 ebit = ef_name_to_bit(buf, es, elen);
                        g_ef_saw_getdents64 = saved_gd;
                        if (ebit < 0) { ok_eff = 0; break; }
                        saw_eff = 1;
                        eff_co += elen;
                        continue;
                    }
                    ok_eff = 0;
                    break;
                }
                if (closed && ok_eff && saw_eff) {
                    i = j - 1;
                    line = eff_ln;
                    col = eff_co;
                    at_line_start = 1;
                    continue;
                }
                *out_line = line;
                *out_col = col;
                *out_hint = closed ? ((!ok_eff || !saw_eff) ? "unknown_or_empty_effect_annotation" : "unstripped_effect_annotation") : "unclosed_paren";
                return 1;
            }
            if (c == 'f' && i + 3 <= len && buf[i+1] == 'n' && (buf[i+2] == ' ' || buf[i+2] == '\t')) {
                if (seen_fn_open && last_nonws != ';') {
                    *out_line = last_stmt_ln;
                    *out_col = last_stmt_co;
                    *out_hint = "missing_semicolon";
                    return 1;
                }
                u64 j = i + 2;
                int has_arrow = 0, has_eq = 0;
                while (j < len && buf[j] != '\n') {
                    if (buf[j] == '-' && j + 1 < len && buf[j+1] == '>') has_arrow = 1;
                    if (buf[j] == '=') has_eq = 1;
                    j++;
                }
                if (!has_arrow || !has_eq) {
                    *out_line = line;
                    *out_col = col;
                    *out_hint = "bad_fn_signature";
                    return 1;
                }
                seen_fn_open = 1;
            }
        }
        if (c == 'l' && i + 5 <= len &&
            buf[i+1] == 'e' && buf[i+2] == 't' && (buf[i+3] == ' ' || buf[i+3] == '\t')) {
            u64 j = i + 3;
            while (j < len && (buf[j] == ' ' || buf[j] == '\t')) j++;
            if (j < len && buf[j] == '_' && (j + 1 >= len || buf[j+1] == ' ' || buf[j+1] == '\t' || buf[j+1] == '=' || buf[j+1] == ':')) {
                *out_line = line;
                *out_col = col + (j - i);
                *out_hint = "leading_underscore_ident";
                return 1;
            }
        }
        if (c != ' ' && c != '\t' && c != '\r') {
            last_nonws = (int)c;
            last_stmt_ln = line;
            last_stmt_co = col;
        }

        if (c == '{' || c == '(' || c == '[') {
            if (top < 256) {
                stk_ch[top] = (char)c;
                stk_ln[top] = line;
                stk_co[top] = col;
                top++;
            }
        } else if (c == '}' || c == ')' || c == ']') {
            char need = (c == '}') ? '{' : (c == ')' ? '(' : '[');
            if (top == 0 || stk_ch[top - 1] != need) {
                *out_line = line;
                *out_col = col;
                *out_hint = (c == '}') ? "unexpected_closing_brace"
                          : (c == ')' ? "unexpected_closing_paren" : "unexpected_closing_bracket");
                return 1;
            }
            top--;
        }
        col++;
    }
    if (in_blk) {
        *out_line = blk_ln; *out_col = blk_co;
        *out_hint = "unterminated_block_comment";
        return 1;
    }
    if (in_str) {
        *out_line = str_ln; *out_col = str_co;
        *out_hint = "unterminated_string_literal";
        return 1;
    }
    if (top > 0) {
        char ch = stk_ch[top - 1];
        *out_line = stk_ln[top - 1];
        *out_col = stk_co[top - 1];
        *out_hint = (ch == '{') ? "unclosed_brace"
                  : (ch == '(' ? "unclosed_paren" : "unclosed_bracket");
        return 1;
    }
    *out_line = 1;
    *out_col = 1;
    *out_hint = "check_syntax_or_function_signature";
    return 0;
}

static int cstr_contains_s1(const char *hay, const char *needle) {
    if (!hay || !needle || !needle[0]) return 0;
    for (u64 i = 0; hay[i]; i++) {
        u64 k = 0;
        while (needle[k] && hay[i + k] == needle[k]) k++;
        if (!needle[k]) return 1;
    }
    return 0;
}

static void report_launcher_err(const char *src_path, const u8 *src_buf, u64 src_len, int is_bundled) {
    /* Null-terminate stage stderr tail */
    if (g_stage_err_len >= sizeof(g_stage_err)) g_stage_err_len = sizeof(g_stage_err) - 1;
    g_stage_err[g_stage_err_len] = 0;

    const char *code = "E_COMPILE";
    const char *hint = "check_syntax_or_compiler_flags";
    int is_s1 = 0;
    if (cstr_contains_s1((const char *)g_stage_err, "ERR S1") || g_stage_err_len == 0) {
        code = "E_S1_PARSE"; hint = "check_syntax_or_function_signature"; is_s1 = 1;
    } else if (cstr_starts_with((const char *)g_stage_err, "ERR S2")) {
        code = "E_S2_RESOLVE"; hint = "check_undefined_symbols_or_geo_args"; is_s1 = 2;
    } else if (cstr_starts_with((const char *)g_stage_err, "ERR S3")) {
        code = "E_S3_PROJECT"; hint = "check_ast_span_or_ir_capacity";
    } else if (cstr_starts_with((const char *)g_stage_err, "ERR S4")) {
        code = "E_S4_EMIT"; hint = "check_emitter_constraints_or_opcode";
    } else if (cstr_starts_with((const char *)g_stage_err, "ERR S5")) {
        code = "E_S5_LINK"; hint = "check_elf_layout_or_entry_flags";
    } else if (cstr_starts_with((const char *)g_stage_err, "ERR open out")) {
        code = "E_IO_WRITE"; hint = "check_output_directory_and_permissions";
    }

    const char *rep_file = src_path;
    u64 rep_line = 1, rep_col = 1, ln = 1;
    int found_loc = 0;
    if (is_s1 && src_buf && src_len > 0) {
        u64 co = 1;
        const char *sh = hint;
        if (is_s1 == 1 && scan_first_syntax_issue(src_buf, src_len, &ln, &co, &sh)) {
            found_loc = 1;
        } else {
            const char *sc = code;
            if (scan_first_semantic_s1_issue(src_buf, src_len, &ln, &co, &sc, &sh)) {
                code = sc;
                found_loc = 1;
            }
        }
        hint = sh;
        if (is_bundled) {
            if (found_loc) {
                map_bundle_line(ln, &rep_file, &rep_line, src_path);
            } else {
                rep_file = src_path;
                rep_line = 1;
            }
        } else {
            rep_line = ln;
        }
        rep_col = co;
    }
    emit_gs_err(code, rep_file, rep_line, rep_col, hint);
    if (!g_diag_json && is_s1 && src_buf && src_len > 0 && (!is_bundled || found_loc)) {
        u64 cur_ln = 1, lstart = 0;
        for (u64 k = 0; k < src_len && cur_ln < ln; k++) {
            if (src_buf[k] == '\n') { cur_ln++; lstart = k + 1; }
        }
        if (cur_ln == ln && lstart < src_len) {
            u64 lend = lstart;
            while (lend < src_len && src_buf[lend] != '\n' && src_buf[lend] != '\r') lend++;
            while (lstart < lend && (src_buf[lstart] == ' ' || src_buf[lstart] == '\t')) lstart++;
            if (lend > lstart) {
                char sbuf[160];
                u64 sp = 0;
                sp = gs_diag_append(sbuf, sp, sizeof(sbuf), "  ");
                sp = gs_diag_append_u64(sbuf, sp, sizeof(sbuf), rep_line);
                sp = gs_diag_append(sbuf, sp, sizeof(sbuf), " | ");
                u64 copy_n = lend - lstart;
                if (copy_n > 110) copy_n = 110;
                sp = gs_diag_append_n(sbuf, sp, sizeof(sbuf), src_buf + lstart, copy_n);
                sp = gs_diag_append(sbuf, sp, sizeof(sbuf), "\n");
                gs_sys_write_all(2, sbuf, sp);
            }
        }
    }
}

static int run_launcher_capture_err(char *const av[], char *const ep[]);
static void report_det_compile_err(const char *src, const char *gen_dir, char *const av[], int has_temp) {
    char env_gen_buf[640];
    static const char pfx[] = "GS_SELFHOST_GEN_DIR=";
    u64 pl = sizeof(pfx) - 1, gl = gs_cstr_len(gen_dir);
    if (pl + gl + 1 >= sizeof(env_gen_buf)) return;
    gs_mem_copy((u8 *)env_gen_buf, (const u8 *)pfx, pl);
    gs_mem_copy((u8 *)(env_gen_buf + pl), (const u8 *)gen_dir, gl);
    env_gen_buf[pl + gl] = 0;
    char *ep[3] = { (char *)ENV_PATH, env_gen_buf, 0 };
    (void)run_launcher_capture_err(av, ep);
    if (has_temp) {
        report_launcher_err(src, g_bundle_buf, g_bundle_len, 1);
    } else {
        u64 flen = 0;
        if (read_file_raw(src, g_file_buf, MAX_FILE_BYTES, &flen) == 0) {
            report_launcher_err(src, g_file_buf, flen, 0);
        } else {
            report_launcher_err(src, 0, 0, 0);
        }
    }
}

static int run_launcher_capture_err(char *const av[], char *const ep[]) {
    i32 pfds[2] = { -1, -1 };
    if (gs_sys_pipe2(pfds, O_CLOEXEC) < 0) return -1;
    i64 pid = gs_sys_fork();
    if (pid == 0) {
        gs_sys_close(pfds[0]);
        gs_sys_dup2(pfds[1], 1);
        gs_sys_dup2(pfds[1], 2);
        gs_sys_close(pfds[1]);
        gs_sys_execve(LAUNCHER_PATH, av, ep);
        gs_sys_exit_group(127);
    }
    gs_sys_close(pfds[1]);
    g_stage_err_len = 0;
    while (g_stage_err_len + 1 < sizeof(g_stage_err)) {
        i64 n = gs_sys_read(pfds[0], g_stage_err + g_stage_err_len, sizeof(g_stage_err) - 1 - g_stage_err_len);
        if (n <= 0) break;
        g_stage_err_len += (u64)n;
    }
    gs_sys_close(pfds[0]);
    if (pid <= 0) return 1;
    i32 st = 0;
    if (gs_sys_wait4(pid, &st, 0, 0) < 0) return 1;
    return (st == 0) ? 0 : 1;
}

static void cmd_list_deps(int argc, char **argv, char **envp) {
    if (argc < 3) {
        static const char u[] = "Usage: gs --list-deps <src.gs>\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        gs_sys_exit_group(2);
    }
    const char *src = argv[2];
    const char *gen_dir = env_find(envp, "GS_SELFHOST_GEN_DIR");
    if (!gen_dir || !gen_dir[0]) gen_dir = GEN_DIR;
    g_mod_cnt = 0;
    g_order_cnt = 0;
    g_entry_had_imports = 0;
    g_saw_std_kit = 0;
    if (resolve_visit(src, "", src, 1, 1, 1, 0, gen_dir, envp) != 0) {
        gs_sys_exit_group(1);
    }
    char entry_norm[IMP_MAX_PATH];
    cstr_canon_mod_path(entry_norm, sizeof(entry_norm), src);
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    for (int i = 0; i < g_order_cnt; i++) {
        const char *p = g_mod_tab[g_order[i]].path;
        if (str_eq(p, entry_norm)) continue;
        gs_arena_append_cstr(&g_out, p);
        gs_arena_append_u8(&g_out, '\n');
    }
    if (g_out.pos > 0) gs_sys_write_all(1, g_out.base, g_out.pos);
    gs_sys_exit_group(0);
}


/* ==========================================================================
 * Zero-cost compile-time `record` / `view` / bitfield lowering over Region ABI
 * Lowers named fields (`hdr.op`, `kv[i].val`) and packed bitfields directly
 * to fixed-offset `ints_get`/`ints_set` + native bitwise shifts/masks before
 * S1–S5 compilation (+0 B extra metadata in ELF64, fail-closed diagnostics).
 * ========================================================================== */

#define RV_MAX_RECS   64
#define RV_MAX_FIELDS 64
#define RV_MAX_VIEWS  64
#define RV_NAME_MAX   48

typedef struct {
    char name[RV_NAME_MAX];
    u64  word_off;
    u8   is_bf;     /* 0 = whole word field, 1 = packed bitfield */
    u8   bf_off;    /* 0..63 */
    u8   bf_width;  /* 1..64 */
} RvField;

typedef struct {
    char    name[RV_NAME_MAX];
    u64     stride;
    int     stride_explicit;
    u64     max_word;
    int     has_word;
    u64     word_seen[8]; /* bitset for word offsets 0..511 */
    u64     bf_masks[RV_MAX_FIELDS]; /* union mask per word slot indexed by wf_idx */
    u64     wf_off[RV_MAX_FIELDS];
    int     wf_cnt;
    RvField fields[RV_MAX_FIELDS];
    int     field_cnt;
} RvRecord;

typedef struct {
    char name[RV_NAME_MAX];
    char region[RV_NAME_MAX];
    int  rec_idx;
    int  is_array;
    u64  base_off;
} RvView;

static RvRecord g_rv_recs[RV_MAX_RECS];
static int      g_rv_rec_cnt = 0;
static RvView   g_rv_views[RV_MAX_VIEWS];
static int      g_rv_view_cnt = 0;
static u8       g_rv_out_buf[IMP_BUNDLE_CAP];
static u64      g_rv_tmp_seq = 0;

static int rv_is_alpha(u8 c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_';
}
static int rv_is_digit(u8 c) {
    return (c >= '0' && c <= '9');
}
static int rv_is_ident_ch(u8 c) {
    return rv_is_alpha(c) || rv_is_digit(c);
}
static int rv_is_ws(u8 c) {
    return c == ' ' || c == '\t' || c == '\r' || c == '\n';
}

static int rv_slice_eq_cstr(const u8 *s, u64 slen, const char *lit) {
    u64 i = 0;
    while (lit[i] && i < slen) {
        if (s[i] != (u8)lit[i]) return 0;
        i++;
    }
    return lit[i] == 0 && i == slen;
}

static void rv_zero(u8 *p, u64 n) { for (u64 i = 0; i < n; i++) p[i] = 0; }
static void rv_copy_name(char dst[RV_NAME_MAX], const u8 *s, u64 n) {
    if (n >= RV_NAME_MAX) n = RV_NAME_MAX - 1;
    gs_mem_copy((u8 *)dst, s, n);
    dst[n] = 0;
}

static void rv_err(const char *code, const char *src_path, int is_bundled, u64 line, u64 col, const char *hint) {
    const char *rep_file = src_path;
    u64 rep_line = line;
    if (is_bundled) map_bundle_line(line, &rep_file, &rep_line, src_path);
    emit_gs_err(code, rep_file, rep_line, col, hint);
}

static void rv_skip_ws_comments(const u8 *buf, u64 len, u64 *pos, u64 *line, u64 *col) {
    while (*pos < len) {
        u8 c = buf[*pos];
        if (c == '\n') {
            (*pos)++; (*line)++; *col = 1;
        } else if (c == ' ' || c == '\t' || c == '\r') {
            (*pos)++; (*col)++;
        } else if (c == '/' && *pos + 1 < len && buf[*pos + 1] == '/') {
            *pos += 2; *col += 2;
            while (*pos < len && buf[*pos] != '\n') { (*pos)++; (*col)++; }
        } else if (c == '/' && *pos + 1 < len && buf[*pos + 1] == '*') {
            *pos += 2; *col += 2;
            while (*pos + 1 < len && !(buf[*pos] == '*' && buf[*pos + 1] == '/')) {
                if (buf[*pos] == '\n') { (*pos)++; (*line)++; *col = 1; }
                else { (*pos)++; (*col)++; }
            }
            if (*pos + 1 < len) { *pos += 2; *col += 2; }
        } else {
            break;
        }
    }
}

static int rv_read_ident(const u8 *buf, u64 len, u64 *pos, u64 *line, u64 *col, const u8 **out_p, u64 *out_l) {
    rv_skip_ws_comments(buf, len, pos, line, col);
    if (*pos >= len || !rv_is_alpha(buf[*pos])) return -1;
    u64 st = *pos;
    while (*pos < len && rv_is_ident_ch(buf[*pos])) { (*pos)++; (*col)++; }
    *out_p = buf + st;
    *out_l = *pos - st;
    return 0;
}

static int rv_read_u64(const u8 *buf, u64 len, u64 *pos, u64 *line, u64 *col, u64 *out_v, int *out_neg) {
    rv_skip_ws_comments(buf, len, pos, line, col);
    *out_neg = 0;
    if (*pos < len && buf[*pos] == '-') {
        *out_neg = 1;
        (*pos)++; (*col)++;
    }
    if (*pos >= len || !rv_is_digit(buf[*pos])) return -1;
    u64 v = 0;
    while (*pos < len && rv_is_digit(buf[*pos])) {
        u64 d = (u64)(buf[*pos] - '0');
        if (v > (0xffffffffffffffffULL - d) / 10ULL) return -1;
        v = v * 10ULL + d;
        (*pos)++; (*col)++;
    }
    *out_v = v;
    return 0;
}

static int rv_find_rec(const char *name) {
    for (int i = 0; i < g_rv_rec_cnt; i++) {
        if (str_eq(g_rv_recs[i].name, name)) return i;
    }
    return -1;
}

static int rv_find_view(const char *name) {
    for (int i = 0; i < g_rv_view_cnt; i++) {
        if (str_eq(g_rv_views[i].name, name)) return i;
    }
    return -1;
}

static int rv_find_field(const RvRecord *rec, const char *name) {
    for (int i = 0; i < rec->field_cnt; i++) {
        if (str_eq(rec->fields[i].name, name)) return i;
    }
    return -1;
}

static int rv_has_keyword(const u8 *buf, u64 len) {
    u64 i = 0;
    while (i < len) {
        u8 c = buf[i];
        if (c == '/' && i + 1 < len && buf[i + 1] == '/') {
            i += 2;
            while (i < len && buf[i] != '\n') i++;
            continue;
        }
        if (c == '/' && i + 1 < len && buf[i + 1] == '*') {
            i += 2;
            while (i + 1 < len && !(buf[i] == '*' && buf[i + 1] == '/')) i++;
            if (i + 1 < len) i += 2;
            continue;
        }
        if (c == '"') {
            i++;
            while (i < len && buf[i] != '"') {
                if (buf[i] == '\\' && i + 1 < len) i += 2;
                else i++;
            }
            if (i < len) i++;
            continue;
        }
        if (rv_is_alpha(c)) {
            u64 st = i;
            while (i < len && rv_is_ident_ch(buf[i])) i++;
            u64 l = i - st;
            if ((l == 6 && rv_slice_eq_cstr(buf + st, l, "record")) ||
                (l == 4 && rv_slice_eq_cstr(buf + st, l, "view"))) {
                return 1;
            }
            continue;
        }
        i++;
    }
    return 0;
}

static int rv_emit_u64(Arena *out, u64 v) {
    u8 tmp[24];
    int n = 0;
    if (v == 0) return (gs_arena_append_u8(out, '0') == 0) ? 0 : -1;
    while (v > 0) {
        tmp[n++] = (u8)('0' + (v % 10ULL));
        v /= 10ULL;
    }
    while (n > 0) {
        if (gs_arena_append_u8(out, tmp[--n]) != 0) return -1;
    }
    return 0;
}

static int rv_emit_cstr(Arena *out, const char *s) {
    return (gs_arena_append_cstr(out, s) == 0) ? 0 : -1;
}

static int rv_emit_bytes(Arena *out, const u8 *s, u64 n) {
    if (out->pos + n > out->cap) return -1;
    gs_mem_copy(out->base + out->pos, s, n);
    out->pos += n;
    return 0;
}

static int rv_emit_newlines(Arena *out, u64 cnt) {
    for (u64 i = 0; i < cnt; i++) {
        if (gs_arena_append_u8(out, '\n') != 0) return -1;
    }
    return 0;
}

static int rv_parse_record_decl(const u8 *buf, u64 len, u64 *pos, u64 *line, u64 *col,
                                const char *src_path, int is_bundled) {
    if (g_rv_rec_cnt >= RV_MAX_RECS) {
        rv_err("E_RECORD_SYNTAX", src_path, is_bundled, *line, *col, "max_64_records_exceeded");
        return -1;
    }
    const u8 *np = 0; u64 nl = 0;
    if (rv_read_ident(buf, len, pos, line, col, &np, &nl) != 0) {
        rv_err("E_RECORD_SYNTAX", src_path, is_bundled, *line, *col, "expected_record_name");
        return -1;
    }
    if (nl >= RV_NAME_MAX) {
        rv_err("E_RECORD_SYNTAX", src_path, is_bundled, *line, *col, "record_name_too_long");
        return -1;
    }
    RvRecord *rec = &g_rv_recs[g_rv_rec_cnt];
    rv_zero((u8 *)rec, sizeof(*rec));
    rv_copy_name(rec->name, np, nl);
    if (rv_find_rec(rec->name) >= 0) {
        rv_err("E_RECORD_DUP_NAME", src_path, is_bundled, *line, *col, "duplicate_record_name");
        return -1;
    }

    rv_skip_ws_comments(buf, len, pos, line, col);
    /* Optional `stride <N>` */
    if (*pos < len && rv_is_alpha(buf[*pos])) {
        const u8 *kp = 0; u64 kl = 0;
        u64 sln = *line, sco = *col;
        rv_read_ident(buf, len, pos, line, col, &kp, &kl);
        if (!rv_slice_eq_cstr(kp, kl, "stride")) {
            rv_err("E_RECORD_SYNTAX", src_path, is_bundled, sln, sco, "expected_stride_or_lbrace");
            return -1;
        }
        u64 sv = 0; int neg = 0;
        if (rv_read_u64(buf, len, pos, line, col, &sv, &neg) != 0 || neg || sv == 0) {
            rv_err("E_RECORD_ALIGN", src_path, is_bundled, *line, *col, "stride_must_be_positive_int");
            return -1;
        }
        rec->stride = sv;
        rec->stride_explicit = 1;
    }

    rv_skip_ws_comments(buf, len, pos, line, col);
    if (*pos >= len || buf[*pos] != '{') {
        rv_err("E_RECORD_SYNTAX", src_path, is_bundled, *line, *col, "expected_lbrace_in_record");
        return -1;
    }
    (*pos)++; (*col)++;

    for (;;) {
        rv_skip_ws_comments(buf, len, pos, line, col);
        if (*pos >= len) {
            rv_err("E_RECORD_SYNTAX", src_path, is_bundled, *line, *col, "unclosed_record_brace");
            return -1;
        }
        if (buf[*pos] == ',' || buf[*pos] == ';') {
            (*pos)++; (*col)++;
            continue;
        }
        if (buf[*pos] == '}') {
            (*pos)++; (*col)++;
            break;
        }
        const u8 *fp = 0; u64 fl = 0;
        u64 fln = *line, fco = *col;
        if (rv_read_ident(buf, len, pos, line, col, &fp, &fl) != 0 || fl >= RV_NAME_MAX) {
            rv_err("E_RECORD_SYNTAX", src_path, is_bundled, fln, fco, "expected_field_name");
            return -1;
        }
        char fname[RV_NAME_MAX];
        rv_copy_name(fname, fp, fl);
        if (rv_find_field(rec, fname) >= 0) {
            rv_err("E_RECORD_DUP_FIELD", src_path, is_bundled, fln, fco, "duplicate_field_name");
            return -1;
        }
        rv_skip_ws_comments(buf, len, pos, line, col);
        if (*pos >= len || buf[*pos] != ':') {
            rv_err("E_RECORD_SYNTAX", src_path, is_bundled, *line, *col, "expected_colon_after_field");
            return -1;
        }
        (*pos)++; (*col)++;
        u64 woff = 0; int wneg = 0;
        u64 oln = *line, oco = *col;
        if (rv_read_u64(buf, len, pos, line, col, &woff, &wneg) != 0 || wneg) {
            rv_err("E_RECORD_ALIGN", src_path, is_bundled, oln, oco, "word_offset_must_be_nonneg_int");
            return -1;
        }
        if (woff < 512) {
            if ((rec->word_seen[woff >> 6] & (1ULL << (woff & 63ULL))) != 0ULL) {
                rv_err("E_RECORD_ALIGN", src_path, is_bundled, oln, oco, "duplicate_word_offset");
                return -1;
            }
            rec->word_seen[woff >> 6] |= (1ULL << (woff & 63ULL));
        }
        if (!rec->has_word || woff > rec->max_word) {
            rec->has_word = 1;
            rec->max_word = woff;
        }
        if (rec->field_cnt >= RV_MAX_FIELDS) {
            rv_err("E_RECORD_SYNTAX", src_path, is_bundled, fln, fco, "max_64_fields_exceeded");
            return -1;
        }
        RvField *fld = &rec->fields[rec->field_cnt++];
        rv_copy_name(fld->name, (const u8 *)fname, gs_cstr_len(fname));
        fld->word_off = woff;
        fld->is_bf = 0;
        fld->bf_off = 0;
        fld->bf_width = 64;

        rv_skip_ws_comments(buf, len, pos, line, col);
        if (*pos < len && buf[*pos] == '{') {
            (*pos)++; (*col)++;
            u64 bf_union = 0ULL;
            for (;;) {
                rv_skip_ws_comments(buf, len, pos, line, col);
                if (*pos >= len) {
                    rv_err("E_RECORD_SYNTAX", src_path, is_bundled, *line, *col, "unclosed_bitfield_brace");
                    return -1;
                }
                if (buf[*pos] == ',' || buf[*pos] == ';') {
                    (*pos)++; (*col)++;
                    continue;
                }
                if (buf[*pos] == '}') {
                    (*pos)++; (*col)++;
                    break;
                }
                const u8 *bp = 0; u64 bl = 0;
                u64 bln = *line, bco = *col;
                if (rv_read_ident(buf, len, pos, line, col, &bp, &bl) != 0 || bl >= RV_NAME_MAX) {
                    rv_err("E_RECORD_SYNTAX", src_path, is_bundled, bln, bco, "expected_bitfield_name");
                    return -1;
                }
                char bname[RV_NAME_MAX];
                rv_copy_name(bname, bp, bl);
                if (rv_find_field(rec, bname) >= 0) {
                    rv_err("E_RECORD_DUP_FIELD", src_path, is_bundled, bln, bco, "duplicate_bitfield_name");
                    return -1;
                }
                rv_skip_ws_comments(buf, len, pos, line, col);
                if (*pos >= len || buf[*pos] != ':') {
                    rv_err("E_RECORD_SYNTAX", src_path, is_bundled, *line, *col, "expected_colon_after_bitfield");
                    return -1;
                }
                (*pos)++; (*col)++;
                u64 boff = 0, bw = 0; int bneg = 0;
                u64 rln = *line, rco = *col;
                if (rv_read_u64(buf, len, pos, line, col, &boff, &bneg) != 0 || bneg || boff >= 64ULL) {
                    rv_err("E_RECORD_BITFIELD_RANGE", src_path, is_bundled, rln, rco, "bit_offset_must_be_0_to_63");
                    return -1;
                }
                rv_skip_ws_comments(buf, len, pos, line, col);
                if (*pos >= len || buf[*pos] != ':') {
                    rv_err("E_RECORD_SYNTAX", src_path, is_bundled, *line, *col, "expected_colon_before_bit_width");
                    return -1;
                }
                (*pos)++; (*col)++;
                if (rv_read_u64(buf, len, pos, line, col, &bw, &bneg) != 0 || bneg || bw == 0ULL || bw > 64ULL || (boff + bw) > 64ULL) {
                    rv_err("E_RECORD_BITFIELD_RANGE", src_path, is_bundled, rln, rco, "bit_width_out_of_range");
                    return -1;
                }
                u64 mask = (bw == 64ULL) ? 0xffffffffffffffffULL : (((1ULL << bw) - 1ULL) << boff);
                if ((bf_union & mask) != 0ULL) {
                    rv_err("E_RECORD_BITFIELD_OVERLAP", src_path, is_bundled, bln, bco, "overlapping_bitfield_bits");
                    return -1;
                }
                bf_union |= mask;
                if (rec->field_cnt >= RV_MAX_FIELDS) {
                    rv_err("E_RECORD_SYNTAX", src_path, is_bundled, bln, bco, "max_64_fields_exceeded");
                    return -1;
                }
                RvField *bf = &rec->fields[rec->field_cnt++];
                rv_copy_name(bf->name, (const u8 *)bname, gs_cstr_len(bname));
                bf->word_off = woff;
                bf->is_bf = 1;
                bf->bf_off = (u8)boff;
                bf->bf_width = (u8)bw;
            }
        }
    }

    if (!rec->has_word) {
        rv_err("E_RECORD_SYNTAX", src_path, is_bundled, *line, *col, "empty_record_body");
        return -1;
    }
    u64 min_stride = rec->max_word + 1ULL;
    if (rec->stride_explicit) {
        if (rec->stride < min_stride) {
            rv_err("E_RECORD_ALIGN", src_path, is_bundled, *line, *col, "stride_smaller_than_record_layout");
            return -1;
        }
    } else {
        rec->stride = min_stride;
    }
    rv_skip_ws_comments(buf, len, pos, line, col);
    if (*pos < len && buf[*pos] == ';') { (*pos)++; (*col)++; }
    g_rv_rec_cnt++;
    return 0;
}

static int rv_parse_view_decl(const u8 *buf, u64 len, u64 *pos, u64 *line, u64 *col,
                              const char *src_path, int is_bundled) {
    if (g_rv_view_cnt >= RV_MAX_VIEWS) {
        rv_err("E_RECORD_SYNTAX", src_path, is_bundled, *line, *col, "max_64_views_exceeded");
        return -1;
    }
    const u8 *vp = 0; u64 vl = 0;
    u64 vln = *line, vco = *col;
    if (rv_read_ident(buf, len, pos, line, col, &vp, &vl) != 0 || vl >= RV_NAME_MAX) {
        rv_err("E_RECORD_SYNTAX", src_path, is_bundled, vln, vco, "expected_view_name");
        return -1;
    }
    RvView *vw = &g_rv_views[g_rv_view_cnt];
    rv_zero((u8 *)vw, sizeof(*vw));
    rv_copy_name(vw->name, vp, vl);
    if (rv_find_view(vw->name) >= 0) {
        rv_err("E_RECORD_DUP_VIEW", src_path, is_bundled, vln, vco, "duplicate_view_name");
        return -1;
    }
    rv_skip_ws_comments(buf, len, pos, line, col);
    if (*pos >= len || buf[*pos] != ':') {
        rv_err("E_RECORD_SYNTAX", src_path, is_bundled, *line, *col, "expected_colon_after_view_name");
        return -1;
    }
    (*pos)++; (*col)++;
    const u8 *tp = 0; u64 tl = 0;
    u64 tln = *line, tco = *col;
    if (rv_read_ident(buf, len, pos, line, col, &tp, &tl) != 0 || tl >= RV_NAME_MAX) {
        rv_err("E_RECORD_SYNTAX", src_path, is_bundled, tln, tco, "expected_record_type_in_view");
        return -1;
    }
    char tname[RV_NAME_MAX];
    rv_copy_name(tname, tp, tl);
    int ridx = rv_find_rec(tname);
    if (ridx < 0) {
        rv_err("E_RECORD_UNKNOWN_TYPE", src_path, is_bundled, tln, tco, "undefined_record_type");
        return -1;
    }
    vw->rec_idx = ridx;
    rv_skip_ws_comments(buf, len, pos, line, col);
    if (*pos < len && buf[*pos] == '[') {
        (*pos)++; (*col)++;
        rv_skip_ws_comments(buf, len, pos, line, col);
        if (*pos >= len || buf[*pos] != ']') {
            rv_err("E_RECORD_SYNTAX", src_path, is_bundled, *line, *col, "expected_rbracket_in_array_view");
            return -1;
        }
        (*pos)++; (*col)++;
        vw->is_array = 1;
    }
    rv_skip_ws_comments(buf, len, pos, line, col);
    if (*pos >= len || buf[*pos] != '=') {
        rv_err("E_RECORD_SYNTAX", src_path, is_bundled, *line, *col, "expected_eq_in_view");
        return -1;
    }
    (*pos)++; (*col)++;
    const u8 *rp = 0; u64 rl = 0;
    u64 rln = *line, rco = *col;
    if (rv_read_ident(buf, len, pos, line, col, &rp, &rl) != 0 || rl >= RV_NAME_MAX) {
        rv_err("E_RECORD_SYNTAX", src_path, is_bundled, rln, rco, "expected_region_ident_in_view");
        return -1;
    }
    rv_copy_name(vw->region, rp, rl);
    rv_skip_ws_comments(buf, len, pos, line, col);
    if (*pos < len && buf[*pos] == '@') {
        (*pos)++; (*col)++;
        u64 bv = 0; int bneg = 0;
        u64 bln = *line, bco = *col;
        if (rv_read_u64(buf, len, pos, line, col, &bv, &bneg) != 0 || bneg) {
            rv_err("E_RECORD_ALIGN", src_path, is_bundled, bln, bco, "view_base_offset_must_be_nonneg_int");
            return -1;
        }
        vw->base_off = bv;
    }
    rv_skip_ws_comments(buf, len, pos, line, col);
    if (*pos >= len || buf[*pos] != ';') {
        rv_err("E_RECORD_SYNTAX", src_path, is_bundled, *line, *col, "expected_semicolon_after_view");
        return -1;
    }
    (*pos)++; (*col)++;
    g_rv_view_cnt++;
    return 0;
}

static int rv_emit_index_expr(Arena *out, const RvView *vw, const RvField *fld,
                              const u8 *idx_buf, u64 idx_len) {
    u64 total_off = vw->base_off + fld->word_off;
    if (!vw->is_array) {
        return rv_emit_u64(out, total_off);
    }
    /* Trim whitespace from idx_buf */
    while (idx_len > 0 && rv_is_ws(idx_buf[0])) { idx_buf++; idx_len--; }
    while (idx_len > 0 && rv_is_ws(idx_buf[idx_len - 1])) { idx_len--; }
    /* Constant-fold pure decimal index */
    int all_dig = (idx_len > 0);
    for (u64 k = 0; k < idx_len; k++) {
        if (!rv_is_digit(idx_buf[k])) { all_dig = 0; break; }
    }
    u64 stride = g_rv_recs[vw->rec_idx].stride;
    if (all_dig) {
        u64 iv = 0;
        for (u64 k = 0; k < idx_len; k++) iv = iv * 10ULL + (u64)(idx_buf[k] - '0');
        return rv_emit_u64(out, iv * stride + total_off);
    }
    int simple_id = (idx_len > 0 && rv_is_alpha(idx_buf[0]));
    for (u64 k = 1; simple_id && k < idx_len; k++) {
        if (!rv_is_ident_ch(idx_buf[k])) simple_id = 0;
    }
    if (!simple_id) { if (gs_arena_append_u8(out, '(') != 0) return -1; }
    if (rv_emit_bytes(out, idx_buf, idx_len) != 0) return -1;
    if (!simple_id) { if (gs_arena_append_u8(out, ')') != 0) return -1; }
    if (stride != 1ULL) {
        if (gs_arena_append_u8(out, '*') != 0) return -1;
        if (rv_emit_u64(out, stride) != 0) return -1;
    }
    if (total_off != 0ULL) {
        if (gs_arena_append_u8(out, '+') != 0) return -1;
        if (rv_emit_u64(out, total_off) != 0) return -1;
    }
    return 0;
}

static int rv_emit_ints_get(Arena *out, const RvView *vw, const RvField *fld,
                            const u8 *idx_buf, u64 idx_len) {
    if (rv_emit_cstr(out, "ints_get(") != 0) return -1;
    if (rv_emit_cstr(out, vw->region) != 0) return -1;
    if (rv_emit_cstr(out, ", ") != 0) return -1;
    if (rv_emit_index_expr(out, vw, fld, idx_buf, idx_len) != 0) return -1;
    if (rv_emit_cstr(out, ", 0)") != 0) return -1;
    return 0;
}

static int rv_is_decl_context(const u8 *buf, u64 len, u64 ist, u64 after_pos) {
    u64 p = ist;
    while (p > 0 && buf[p - 1] != '\n') {
        p--;
        if (buf[p] != ' ' && buf[p] != '\t' && buf[p] != '\r') return 0;
    }
    u64 q = after_pos;
    while (q < len && (buf[q] == ' ' || buf[q] == '\t' || buf[q] == '\r')) q++;
    if (q < len && (buf[q] == '=' || buf[q] == ',' || buf[q] == ')' || buf[q] == ']' || buf[q] == ';' || buf[q] == '.')) return 0;
    return 1;
}

static int rv_lower_expr_range(const u8 *buf, u64 len, u64 *pos, u64 *line, u64 *col,
                               Arena *out, int stop_on_rhs, const char *src_path, int is_bundled);

static int rv_lower_view_access(const u8 *buf, u64 len, u64 *pos, u64 *line, u64 *col,
                                int vidx, Arena *out, const char *src_path, int is_bundled) {
    const RvView *vw = &g_rv_views[vidx];
    const RvRecord *rec = &g_rv_recs[vw->rec_idx];
    u64 save_p = *pos, save_ln = *line, save_co = *col;
    rv_skip_ws_comments(buf, len, pos, line, col);

    u8 idx_local[1024];
    Arena ia;
    gs_arena_init(&ia, idx_local, sizeof(idx_local));

    if (*pos < len && buf[*pos] == '[') {
        if (!vw->is_array) {
            rv_err("E_RECORD_INDEX_KIND", src_path, is_bundled, *line, *col, "non_array_view_cannot_be_indexed");
            return -1;
        }
        (*pos)++; (*col)++;
        int bdepth = 1;
        while (*pos < len && bdepth > 0) {
            if (buf[*pos] == '[') { bdepth++; if (gs_arena_append_u8(&ia, '[') != 0) return -1; (*pos)++; (*col)++; continue; }
            if (buf[*pos] == ']') {
                bdepth--;
                if (bdepth == 0) { (*pos)++; (*col)++; break; }
                if (gs_arena_append_u8(&ia, ']') != 0) return -1;
                (*pos)++; (*col)++;
                continue;
            }
            if (buf[*pos] == '\n') { if (gs_arena_append_u8(&ia, '\n') != 0) return -1; (*pos)++; (*line)++; *col = 1; continue; }
            if (rv_is_alpha(buf[*pos])) {
                u64 ist = *pos, iln = *line, ico = *col;
                while (*pos < len && rv_is_ident_ch(buf[*pos])) { (*pos)++; (*col)++; }
                u64 ilen = *pos - ist;
                if (ilen < RV_NAME_MAX) {
                    char idn[RV_NAME_MAX];
                    rv_copy_name(idn, buf + ist, ilen);
                    int iv2 = rv_find_view(idn);
                    if (iv2 >= 0) {
                        u64 sp = *pos;
                        u64 sln = *line, sco = *col;
                        rv_skip_ws_comments(buf, len, &sp, &sln, &sco);
                        if (sp < len && (buf[sp] == '.' || buf[sp] == '[')) {
                            if (rv_lower_view_access(buf, len, pos, line, col, iv2, &ia, src_path, is_bundled) != 0) return -1;
                            continue;
                        }
                    }
                }
                (void)iln; (void)ico;
                if (rv_emit_bytes(&ia, buf + ist, ilen) != 0) return -1;
                continue;
            }
            if (gs_arena_append_u8(&ia, buf[*pos]) != 0) return -1;
            (*pos)++; (*col)++;
        }
        rv_skip_ws_comments(buf, len, pos, line, col);
        if (*pos >= len || buf[*pos] != '.') {
            rv_err("E_RECORD_SYNTAX", src_path, is_bundled, *line, *col, "expected_dot_field_after_index");
            return -1;
        }
        (*pos)++; (*col)++;
    } else if (*pos < len && buf[*pos] == '.') {
        if (vw->is_array) {
            rv_err("E_RECORD_INDEX_KIND", src_path, is_bundled, *line, *col, "array_view_requires_index");
            return -1;
        }
        (*pos)++; (*col)++;
    } else {
        *pos = save_p; *line = save_ln; *col = save_co;
        return rv_emit_cstr(out, vw->name);
    }

    const u8 *fp = 0; u64 fl = 0;
    u64 fln = *line, fco = *col;
    if (rv_read_ident(buf, len, pos, line, col, &fp, &fl) != 0 || fl >= RV_NAME_MAX) {
        rv_err("E_RECORD_SYNTAX", src_path, is_bundled, fln, fco, "expected_field_name_after_dot");
        return -1;
    }
    char fname[RV_NAME_MAX];
    rv_copy_name(fname, fp, fl);
    int fidx = rv_find_field(rec, fname);
    if (fidx < 0) {
        rv_err("E_RECORD_UNKNOWN_FIELD", src_path, is_bundled, fln, fco, "unknown_field_on_record_view");
        return -1;
    }
    const RvField *fld = &rec->fields[fidx];

    /* Check if followed by assignment `=` (not `==`) */
    u64 ap = *pos, aln = *line, aco = *col;
    rv_skip_ws_comments(buf, len, &ap, &aln, &aco);
    int is_write = 0;
    if (ap < len && buf[ap] == '=' && !(ap + 1 < len && (buf[ap + 1] == '=' || buf[ap + 1] == '>'))) {
        is_write = 1;
        *pos = ap + 1;
        *line = aln;
        *col = aco + 1;
    }

    if (!is_write) {
        if (!fld->is_bf || (fld->bf_off == 0 && fld->bf_width == 64)) {
            return rv_emit_ints_get(out, vw, fld, ia.base, ia.pos);
        }
        u64 mask = (1ULL << fld->bf_width) - 1ULL;
        if (fld->bf_off == 0) {
            if (rv_emit_cstr(out, "(") != 0) return -1;
            if (rv_emit_ints_get(out, vw, fld, ia.base, ia.pos) != 0) return -1;
            if (rv_emit_cstr(out, " & ") != 0) return -1;
            if (rv_emit_u64(out, mask) != 0) return -1;
            return rv_emit_cstr(out, ")");
        }
        if ((u64)fld->bf_off + (u64)fld->bf_width == 64ULL) {
            if (rv_emit_cstr(out, "(") != 0) return -1;
            if (rv_emit_ints_get(out, vw, fld, ia.base, ia.pos) != 0) return -1;
            if (rv_emit_cstr(out, " >> ") != 0) return -1;
            if (rv_emit_u64(out, (u64)fld->bf_off) != 0) return -1;
            return rv_emit_cstr(out, ")");
        }
        if (rv_emit_cstr(out, "((") != 0) return -1;
        if (rv_emit_ints_get(out, vw, fld, ia.base, ia.pos) != 0) return -1;
        if (rv_emit_cstr(out, " >> ") != 0) return -1;
        if (rv_emit_u64(out, (u64)fld->bf_off) != 0) return -1;
        if (rv_emit_cstr(out, ") & ") != 0) return -1;
        if (rv_emit_u64(out, mask) != 0) return -1;
        return rv_emit_cstr(out, ")");
    }

    /* Parse RHS expression for write */
    u8 rhs_buf[2048];
    Arena ra;
    gs_arena_init(&ra, rhs_buf, sizeof(rhs_buf));
    if (rv_lower_expr_range(buf, len, pos, line, col, &ra, 1, src_path, is_bundled) != 0) return -1;
    /* Trim trailing whitespace from rhs */
    while (ra.pos > 0 && rv_is_ws(ra.base[ra.pos - 1])) ra.pos--;

    if (!fld->is_bf || (fld->bf_off == 0 && fld->bf_width == 64)) {
        if (rv_emit_cstr(out, "ints_set(") != 0) return -1;
        if (rv_emit_cstr(out, vw->region) != 0) return -1;
        if (rv_emit_cstr(out, ", ") != 0) return -1;
        if (rv_emit_index_expr(out, vw, fld, ia.base, ia.pos) != 0) return -1;
        if (rv_emit_cstr(out, ", ") != 0) return -1;
        if (rv_emit_bytes(out, ra.base, ra.pos) != 0) return -1;
        return rv_emit_cstr(out, ")");
    }
    u64 mask = (1ULL << fld->bf_width) - 1ULL;
    u64 smask = mask << fld->bf_off;
    u64 tid = g_rv_tmp_seq++;
    if (rv_emit_cstr(out, "(let _gsbf") != 0) return -1;
    if (rv_emit_u64(out, tid) != 0) return -1;
    if (rv_emit_cstr(out, " = ") != 0) return -1;
    if (rv_emit_ints_get(out, vw, fld, ia.base, ia.pos) != 0) return -1;
    if (rv_emit_cstr(out, " in ints_set(") != 0) return -1;
    if (rv_emit_cstr(out, vw->region) != 0) return -1;
    if (rv_emit_cstr(out, ", ") != 0) return -1;
    if (rv_emit_index_expr(out, vw, fld, ia.base, ia.pos) != 0) return -1;
    if (rv_emit_cstr(out, ", (_gsbf") != 0) return -1;
    if (rv_emit_u64(out, tid) != 0) return -1;
    if (rv_emit_cstr(out, " ^ (_gsbf") != 0) return -1;
    if (rv_emit_u64(out, tid) != 0) return -1;
    if (rv_emit_cstr(out, " & ") != 0) return -1;
    if (rv_emit_u64(out, smask) != 0) return -1;
    if (rv_emit_cstr(out, ")) | (((") != 0) return -1;
    if (rv_emit_bytes(out, ra.base, ra.pos) != 0) return -1;
    if (rv_emit_cstr(out, ") & ") != 0) return -1;
    if (rv_emit_u64(out, mask) != 0) return -1;
    if (fld->bf_off > 0) {
        if (rv_emit_cstr(out, ") << ") != 0) return -1;
        if (rv_emit_u64(out, (u64)fld->bf_off) != 0) return -1;
        return rv_emit_cstr(out, ")))");
    }
    return rv_emit_cstr(out, ")))");
}

static int rv_lower_expr_range(const u8 *buf, u64 len, u64 *pos, u64 *line, u64 *col,
                               Arena *out, int stop_on_rhs, const char *src_path, int is_bundled) {
    int pdepth = 0;
    while (*pos < len) {
        u8 c = buf[*pos];
        if (c == '/' && *pos + 1 < len && buf[*pos + 1] == '/') {
            while (*pos < len && buf[*pos] != '\n') {
                if (gs_arena_append_u8(out, buf[*pos]) != 0) return -1;
                (*pos)++; (*col)++;
            }
            continue;
        }
        if (c == '/' && *pos + 1 < len && buf[*pos + 1] == '*') {
            if (rv_emit_cstr(out, "/*") != 0) return -1;
            *pos += 2; *col += 2;
            while (*pos + 1 < len && !(buf[*pos] == '*' && buf[*pos + 1] == '/')) {
                if (buf[*pos] == '\n') { (*line)++; *col = 1; } else { (*col)++; }
                if (gs_arena_append_u8(out, buf[*pos]) != 0) return -1;
                (*pos)++;
            }
            if (*pos + 1 < len) {
                if (rv_emit_cstr(out, "*/") != 0) return -1;
                *pos += 2; *col += 2;
            }
            continue;
        }
        if (c == '"') {
            if (gs_arena_append_u8(out, c) != 0) return -1;
            (*pos)++; (*col)++;
            while (*pos < len) {
                u8 sc = buf[*pos];
                if (gs_arena_append_u8(out, sc) != 0) return -1;
                if (sc == '\n') { (*line)++; *col = 1; } else { (*col)++; }
                (*pos)++;
                if (sc == '\\' && *pos < len) {
                    if (gs_arena_append_u8(out, buf[*pos]) != 0) return -1;
                    (*pos)++; (*col)++;
                    continue;
                }
                if (sc == '"') break;
            }
            continue;
        }
        if (stop_on_rhs && pdepth == 0 && (c == ',' || c == ';' || c == ')' || c == ']' || c == '}')) {
            return 0;
        }
        if (c == '(' || c == '[') pdepth++;
        else if ((c == ')' || c == ']') && pdepth > 0) pdepth--;

        if (c == '\n') {
            if (gs_arena_append_u8(out, '\n') != 0) return -1;
            (*pos)++; (*line)++; *col = 1;
            continue;
        }
        if (rv_is_alpha(c)) {
            u64 ist = *pos, iln = *line, ico = *col;
            while (*pos < len && rv_is_ident_ch(buf[*pos])) { (*pos)++; (*col)++; }
            u64 ilen = *pos - ist;
            if (!stop_on_rhs && pdepth == 0 && ilen == 6 && rv_slice_eq_cstr(buf + ist, ilen, "record") && rv_is_decl_context(buf, len, ist, *pos)) {
                u64 dln0 = iln;
                if (rv_parse_record_decl(buf, len, pos, line, col, src_path, is_bundled) != 0) return -1;
                if (rv_emit_newlines(out, *line - dln0) != 0) return -1;
                continue;
            }
            if (!stop_on_rhs && pdepth == 0 && ilen == 4 && rv_slice_eq_cstr(buf + ist, ilen, "view") && rv_is_decl_context(buf, len, ist, *pos)) {
                u64 dln0 = iln;
                if (rv_parse_view_decl(buf, len, pos, line, col, src_path, is_bundled) != 0) return -1;
                if (rv_emit_newlines(out, *line - dln0) != 0) return -1;
                continue;
            }
            if (stop_on_rhs && pdepth == 0 && ilen == 2 && rv_slice_eq_cstr(buf + ist, ilen, "in")) {
                *pos = ist; *line = iln; *col = ico;
                return 0;
            }
            if (ilen < RV_NAME_MAX) {
                char idn[RV_NAME_MAX];
                rv_copy_name(idn, buf + ist, ilen);
                int vidx = rv_find_view(idn);
                if (vidx >= 0) {
                    u64 sp = *pos, sln = *line, sco = *col;
                    rv_skip_ws_comments(buf, len, &sp, &sln, &sco);
                    if (sp < len && (buf[sp] == '.' || buf[sp] == '[')) {
                        if (rv_lower_view_access(buf, len, pos, line, col, vidx, out, src_path, is_bundled) != 0) return -1;
                        continue;
                    }
                }
            }
            if (rv_emit_bytes(out, buf + ist, ilen) != 0) return -1;
            continue;
        }
        if (gs_arena_append_u8(out, c) != 0) return -1;
        (*pos)++; (*col)++;
    }
    return 0;
}

/* Returns: 0 = unchanged (no record/view), 1 = lowered into g_rv_out_buf (*out_len set), -1 = fail-closed error already emitted */
static int rv_lower_source(const u8 *buf, u64 len, u64 *out_len, const char *src_path, int is_bundled) {
    if (!rv_has_keyword(buf, len)) return 0;
    g_rv_rec_cnt = 0;
    g_rv_view_cnt = 0;
    g_rv_tmp_seq = 0;
    Arena out;
    gs_arena_init(&out, g_rv_out_buf, sizeof(g_rv_out_buf));
    u64 pos = 0, line = 1, col = 1;
    if (rv_lower_expr_range(buf, len, &pos, &line, &col, &out, 0, src_path, is_bundled) != 0) {
        return -1;
    }
    *out_len = out.pos;
    return 1;
}

/* ============================================================================
 * Bounded Iterative Recursion Lowering (Plan Point 3.4)
 * Lowers direct tail recursion (1-2 int params) and linear non-tail recursion
 * (1 int param with associative +, *, |, ^) into deterministic zero-syscall
 * bounded `iterate(..., 4096, ...)` state machines in g_rv_out_buf.
 * Provably unbounded direct recursion (no base-case branch) fails closed with
 * E_RECURSION_UNBOUNDED. Non-recursive files return 0 with zero overhead.
 * ============================================================================ */
#define GS_REC_MAX_ITERS 4096

static int rec_is_space(u8 c) { return c == ' ' || c == '\t' || c == '\r' || c == '\n'; }

static u64 rec_skip_ws(const u8 *b, u64 len, u64 i) {
    while (i < len && rec_is_space(b[i])) i++;
    return i;
}

static u64 rec_trim_end(const u8 *b, u64 st, u64 en) {
    while (en > st && rec_is_space(b[en - 1])) en--;
    return en;
}

static int rec_match_kw(const u8 *b, u64 len, u64 i, const char *kw, u64 kwl) {
    if (i + kwl > len) return 0;
    if (!gs_mem_eq(b + i, (const u8 *)kw, kwl)) return 0;
    if (i > 0 && is_ident_ch(b[i - 1])) return 0;
    if (i + kwl < len && is_ident_ch(b[i + kwl])) return 0;
    return 1;
}

static int rec_count_calls(const u8 *b, u64 st, u64 en, const u8 *name, u64 nlen) {
    int cnt = 0, in_str = 0, in_line = 0, in_blk = 0;
    for (u64 i = st; i < en; i++) {
        u8 c = b[i];
        u8 n = (i + 1 < en) ? b[i + 1] : 0;
        if (in_line) { if (c == '\n') in_line = 0; continue; }
        if (in_blk) { if (c == '*' && n == '/') { in_blk = 0; i++; } continue; }
        if (in_str) { if (c == '\\' && i + 1 < en) { i++; continue; } if (c == '"') in_str = 0; continue; }
        if (c == '/' && n == '/') { in_line = 1; i++; continue; }
        if (c == '/' && n == '*') { in_blk = 1; i++; continue; }
        if (c == '"') { in_str = 1; continue; }
        if (is_ident_ch(c) && (i == st || !is_ident_ch(b[i - 1]))) {
            u64 id_st = i;
            while (i < en && is_ident_ch(b[i])) i++;
            u64 id_len = i - id_st;
            if (id_len == nlen && gs_mem_eq(b + id_st, name, nlen)) {
                u64 j = i;
                while (j < en && (b[j] == ' ' || b[j] == '\t')) j++;
                if (j < en && b[j] == '(') cnt++;
            }
            if (i > id_st) i--;
        }
    }
    return cnt;
}

static int rec_has_branch_kw(const u8 *b, u64 st, u64 en) {
    int in_str = 0, in_line = 0, in_blk = 0;
    for (u64 i = st; i < en; i++) {
        u8 c = b[i];
        u8 n = (i + 1 < en) ? b[i + 1] : 0;
        if (in_line) { if (c == '\n') in_line = 0; continue; }
        if (in_blk) { if (c == '*' && n == '/') { in_blk = 0; i++; } continue; }
        if (in_str) { if (c == '\\' && i + 1 < en) { i++; continue; } if (c == '"') in_str = 0; continue; }
        if (c == '/' && n == '/') { in_line = 1; i++; continue; }
        if (c == '/' && n == '*') { in_blk = 1; i++; continue; }
        if (c == '"') { in_str = 1; continue; }
        if (c == '?') return 1;
        if (rec_match_kw(b, en, i, "match", 5) || rec_match_kw(b, en, i, "if", 2)) return 1;
    }
    return 0;
}

static u64 rec_find_matching_delim(const u8 *b, u64 en, u64 open_pos, u8 open_c, u8 close_c) {
    int depth = 1, in_str = 0, in_line = 0, in_blk = 0;
    for (u64 i = open_pos + 1; i < en; i++) {
        u8 c = b[i];
        u8 n = (i + 1 < en) ? b[i + 1] : 0;
        if (in_line) { if (c == '\n') in_line = 0; continue; }
        if (in_blk) { if (c == '*' && n == '/') { in_blk = 0; i++; } continue; }
        if (in_str) { if (c == '\\' && i + 1 < en) { i++; continue; } if (c == '"') in_str = 0; continue; }
        if (c == '/' && n == '/') { in_line = 1; i++; continue; }
        if (c == '/' && n == '*') { in_blk = 1; i++; continue; }
        if (c == '"') { in_str = 1; continue; }
        if (c == open_c) depth++;
        else if (c == close_c) { depth--; if (depth == 0) return i; }
    }
    return en;
}

static void rec_strip_parens(const u8 *b, u64 *st, u64 *en) {
    for (;;) {
        *st = rec_skip_ws(b, *en, *st);
        *en = rec_trim_end(b, *st, *en);
        if (*st + 1 < *en && b[*st] == '(' && b[*en - 1] == ')') {
            u64 close = rec_find_matching_delim(b, *en, *st, '(', ')');
            if (close == *en - 1) { (*st)++; (*en)--; continue; }
        }
        break;
    }
}

static int rec_split_ternary(const u8 *b, u64 st, u64 en, u64 *qpos, u64 *cpos) {
    int dp = 0, in_str = 0, in_line = 0, in_blk = 0, tdepth = 0;
    u64 q = en;
    for (u64 i = st; i < en; i++) {
        u8 c = b[i];
        u8 n = (i + 1 < en) ? b[i + 1] : 0;
        if (in_line) { if (c == '\n') in_line = 0; continue; }
        if (in_blk) { if (c == '*' && n == '/') { in_blk = 0; i++; } continue; }
        if (in_str) { if (c == '\\' && i + 1 < en) { i++; continue; } if (c == '"') in_str = 0; continue; }
        if (c == '/' && n == '/') { in_line = 1; i++; continue; }
        if (c == '/' && n == '*') { in_blk = 1; i++; continue; }
        if (c == '"') { in_str = 1; continue; }
        if (c == '(' || c == '[' || c == '{') { dp++; continue; }
        if (c == ')' || c == ']' || c == '}') { if (dp > 0) dp--; continue; }
        if (dp == 0) {
            if (c == '?') {
                if (q == en) q = i;
                else tdepth++;
            } else if (c == ':' && q != en) {
                if (tdepth == 0) { *qpos = q; *cpos = i; return 1; }
                tdepth--;
            }
        }
    }
    return 0;
}

static int rec_parse_exact_call(const u8 *b, u64 st, u64 en, const u8 *name, u64 nlen,
                                u64 *a0_st, u64 *a0_en, u64 *a1_st, u64 *a1_en, int *nargs) {
    rec_strip_parens(b, &st, &en);
    if (st + nlen >= en) return 0;
    if (!gs_mem_eq(b + st, name, nlen)) return 0;
    u64 j = rec_skip_ws(b, en, st + nlen);
    if (j >= en || b[j] != '(') return 0;
    u64 close = rec_find_matching_delim(b, en, j, '(', ')');
    if (close != en - 1) return 0;
    u64 ast = j + 1, aen = close;
    int dp = 0, in_str = 0, in_line = 0, in_blk = 0;
    u64 comma = aen;
    for (u64 i = ast; i < aen; i++) {
        u8 c = b[i];
        u8 n = (i + 1 < aen) ? b[i + 1] : 0;
        if (in_line) { if (c == '\n') in_line = 0; continue; }
        if (in_blk) { if (c == '*' && n == '/') { in_blk = 0; i++; } continue; }
        if (in_str) { if (c == '\\' && i + 1 < aen) { i++; continue; } if (c == '"') in_str = 0; continue; }
        if (c == '/' && n == '/') { in_line = 1; i++; continue; }
        if (c == '/' && n == '*') { in_blk = 1; i++; continue; }
        if (c == '"') { in_str = 1; continue; }
        if (c == '(' || c == '[' || c == '{') dp++;
        else if (c == ')' || c == ']' || c == '}') { if (dp > 0) dp--; }
        else if (c == ',' && dp == 0) {
            if (comma != aen) return 0; /* >2 args unsupported */
            comma = i;
        }
    }
    if (comma == aen) {
        *a0_st = rec_skip_ws(b, aen, ast);
        *a0_en = rec_trim_end(b, *a0_st, aen);
        if (*a0_st >= *a0_en) return 0;
        *nargs = 1;
        return 1;
    }
    *a0_st = rec_skip_ws(b, comma, ast);
    *a0_en = rec_trim_end(b, *a0_st, comma);
    *a1_st = rec_skip_ws(b, aen, comma + 1);
    *a1_en = rec_trim_end(b, *a1_st, aen);
    if (*a0_st >= *a0_en || *a1_st >= *a1_en) return 0;
    *nargs = 2;
    return 1;
}

static int rec_parse_linear_nontail(const u8 *b, u64 st, u64 en, const u8 *name, u64 nlen,
                                    u8 *out_op, u64 *fac_st, u64 *fac_en, u64 *arg_st, u64 *arg_en) {
    rec_strip_parens(b, &st, &en);
    int dp = 0, in_str = 0, in_line = 0, in_blk = 0;
    u64 op_pos = en;
    u8 op_ch = 0;
    for (u64 i = st; i < en; i++) {
        u8 c = b[i];
        u8 n = (i + 1 < en) ? b[i + 1] : 0;
        if (in_line) { if (c == '\n') in_line = 0; continue; }
        if (in_blk) { if (c == '*' && n == '/') { in_blk = 0; i++; } continue; }
        if (in_str) { if (c == '\\' && i + 1 < en) { i++; continue; } if (c == '"') in_str = 0; continue; }
        if (c == '/' && n == '/') { in_line = 1; i++; continue; }
        if (c == '/' && n == '*') { in_blk = 1; i++; continue; }
        if (c == '"') { in_str = 1; continue; }
        if (c == '(' || c == '[' || c == '{') dp++;
        else if (c == ')' || c == ']' || c == '}') { if (dp > 0) dp--; }
        else if (dp == 0 && (c == '+' || c == '*' || c == '|' || c == '^')) {
            if (c == '|' && n == '|') { i++; continue; }
            if (op_pos == en) { op_pos = i; op_ch = c; }
            else return 0; /* ambiguous multiple top-level ops */
        }
    }
    if (op_pos == en) return 0;
    u64 l_st = rec_skip_ws(b, op_pos, st), l_en = rec_trim_end(b, l_st, op_pos);
    u64 r_st = rec_skip_ws(b, en, op_pos + 1), r_en = rec_trim_end(b, r_st, en);
    if (l_st >= l_en || r_st >= r_en) return 0;
    u64 a0s = 0, a0e = 0, a1s = 0, a1e = 0;
    int nargs = 0;
    if (rec_parse_exact_call(b, r_st, r_en, name, nlen, &a0s, &a0e, &a1s, &a1e, &nargs) && nargs == 1 &&
        rec_count_calls(b, l_st, l_en, name, nlen) == 0) {
        *out_op = op_ch; *fac_st = l_st; *fac_en = l_en; *arg_st = a0s; *arg_en = a0e;
        return 1;
    }
    if (rec_parse_exact_call(b, l_st, l_en, name, nlen, &a0s, &a0e, &a1s, &a1e, &nargs) && nargs == 1 &&
        rec_count_calls(b, r_st, r_en, name, nlen) == 0) {
        *out_op = op_ch; *fac_st = r_st; *fac_en = r_en; *arg_st = a0s; *arg_en = a0e;
        return 1;
    }
    return 0;
}

static int rec_parse_params(const u8 *b, u64 st, u64 en,
                            u64 *p0s, u64 *p0e, u64 *p1s, u64 *p1e, int *nparams) {
    st = rec_skip_ws(b, en, st);
    en = rec_trim_end(b, st, en);
    if (st >= en) return 0;
    u64 comma = en;
    for (u64 i = st; i < en; i++) {
        if (b[i] == ',') { if (comma != en) return 0; comma = i; }
    }
    int cnt = (comma == en) ? 1 : 2;
    for (int k = 0; k < cnt; k++) {
        u64 ps = (k == 0) ? st : (comma + 1);
        u64 pe = (k == 0 && cnt == 2) ? comma : en;
        ps = rec_skip_ws(b, pe, ps);
        pe = rec_trim_end(b, ps, pe);
        u64 colon = pe;
        for (u64 i = ps; i < pe; i++) if (b[i] == ':') { colon = i; break; }
        if (colon == pe) return 0;
        u64 ns = rec_skip_ws(b, colon, ps), ne = rec_trim_end(b, ns, colon);
        u64 ts = rec_skip_ws(b, pe, colon + 1), te = rec_trim_end(b, ts, pe);
        if (ns >= ne || te - ts != 3 || !gs_mem_eq(b + ts, (const u8 *)"int", 3)) return 0;
        if (k == 0) { *p0s = ns; *p0e = ne; }
        else { *p1s = ns; *p1e = ne; }
    }
    *nparams = cnt;
    return 1;
}

/* Returns: 0 = unchanged, 1 = lowered into g_rv_out_buf (*out_len set), -1 = error emitted */
static int rec_lower_source(const u8 *buf, u64 len, u64 *out_len, const char *src_path, int is_bundled) {
    (void)is_bundled;
    /* Fast pre-scan: check if any top-level fn body calls itself */
    int any_self_rec = 0, need_pack = 0;
    {
        int dp = 0, in_str = 0, in_line = 0, in_blk = 0;
        for (u64 i = 0; i < len; i++) {
            u8 c = buf[i];
            u8 n = (i + 1 < len) ? buf[i + 1] : 0;
            if (in_line) { if (c == '\n') in_line = 0; continue; }
            if (in_blk) { if (c == '*' && n == '/') { in_blk = 0; i++; } continue; }
            if (in_str) { if (c == '\\' && i + 1 < len) { i++; continue; } if (c == '"') in_str = 0; continue; }
            if (c == '/' && n == '/') { in_line = 1; i++; continue; }
            if (c == '/' && n == '*') { in_blk = 1; i++; continue; }
            if (c == '"') { in_str = 1; continue; }
            if (c == '(' || c == '[' || c == '{') { dp++; continue; }
            if (c == ')' || c == ']' || c == '}') { if (dp > 0) dp--; continue; }
            if (dp == 0 && rec_match_kw(buf, len, i, "fn", 2)) {
                u64 j = rec_skip_ws(buf, len, i + 2);
                u64 nst = j;
                while (j < len && is_ident_ch(buf[j])) j++;
                u64 nlen = j - nst;
                if (nlen == 0) continue;
                u64 op = rec_skip_ws(buf, len, j);
                if (op >= len || buf[op] != '(') continue;
                u64 cp = rec_find_matching_delim(buf, len, op, '(', ')');
                if (cp >= len) continue;
                u64 arr = rec_skip_ws(buf, len, cp + 1);
                if (arr + 2 > len || buf[arr] != '-' || buf[arr + 1] != '>') continue;
                u64 eq = arr + 2;
                while (eq < len && buf[eq] != '=' && buf[eq] != ';') eq++;
                if (eq >= len || buf[eq] != '=') continue;
                u64 semi = eq + 1;
                int bdp = 0, bs = 0, bl = 0, bb = 0;
                for (; semi < len; semi++) {
                    u8 bc = buf[semi], bn = (semi + 1 < len) ? buf[semi + 1] : 0;
                    if (bl) { if (bc == '\n') bl = 0; continue; }
                    if (bb) { if (bc == '*' && bn == '/') { bb = 0; semi++; } continue; }
                    if (bs) { if (bc == '\\' && semi + 1 < len) { semi++; continue; } if (bc == '"') bs = 0; continue; }
                    if (bc == '/' && bn == '/') { bl = 1; semi++; continue; }
                    if (bc == '/' && bn == '*') { bb = 1; semi++; continue; }
                    if (bc == '"') { bs = 1; continue; }
                    if (bc == '(' || bc == '[' || bc == '{') bdp++;
                    else if (bc == ')' || bc == ']' || bc == '}') { if (bdp > 0) bdp--; }
                    else if (bc == ';' && bdp == 0) break;
                }
                if (semi < len && rec_count_calls(buf, eq + 1, semi, buf + nst, nlen) > 0) {
                    any_self_rec = 1;
                    break;
                }
                i = semi;
            }
        }
    }
    if (!any_self_rec) return 0;

    static const char pack_helpers[] =
        "fn __r_p0(s: int) -> int = ((s & 4294967295) ^ 2147483648) - 2147483648;\n"
        "fn __r_p1(s: int) -> int = s >> 32;\n"
        "fn __r_pk(a: int, b: int) -> int = (a & 4294967295) | (b << 32);\n";

    /* Two-pass: pass 0 checks if pack helpers are needed & rejects unbounded recursion */
    int lowered_any = 0;
    u64 line = 1, col = 1;
    int dp = 0, in_str = 0, in_line = 0, in_blk = 0;
    for (u64 i = 0; i < len; i++) {
        u8 c = buf[i];
        u8 n = (i + 1 < len) ? buf[i + 1] : 0;
        if (c == '\n') { in_line = 0; line++; col = 1; continue; }
        if (in_line) { col++; continue; }
        if (in_blk) { if (c == '*' && n == '/') { in_blk = 0; i++; col += 2; continue; } col++; continue; }
        if (in_str) { if (c == '\\' && i + 1 < len) { if (n == '\n') { line++; col = 1; } else col += 2; i++; continue; } if (c == '"') in_str = 0; col++; continue; }
        if (c == '/' && n == '/') { in_line = 1; i++; col += 2; continue; }
        if (c == '/' && n == '*') { in_blk = 1; i++; col += 2; continue; }
        if (c == '"') { in_str = 1; col++; continue; }
        if (c == '(' || c == '[' || c == '{') { dp++; col++; continue; }
        if (c == ')' || c == ']' || c == '}') { if (dp > 0) dp--; col++; continue; }
        if (dp == 0 && rec_match_kw(buf, len, i, "fn", 2)) {
            u64 fn_line = line, fn_col = col;
            u64 j = rec_skip_ws(buf, len, i + 2);
            u64 nst = j;
            while (j < len && is_ident_ch(buf[j])) j++;
            u64 nlen = j - nst;
            u64 op = rec_skip_ws(buf, len, j);
            u64 cp = (nlen > 0 && op < len && buf[op] == '(') ? rec_find_matching_delim(buf, len, op, '(', ')') : len;
            u64 arr = (cp < len) ? rec_skip_ws(buf, len, cp + 1) : len;
            if (arr + 2 <= len && buf[arr] == '-' && buf[arr + 1] == '>') {
                u64 rst = rec_skip_ws(buf, len, arr + 2);
                u64 eq = rst;
                while (eq < len && buf[eq] != '=' && buf[eq] != ';') eq++;
                if (eq < len && buf[eq] == '=') {
                    u64 ren = rec_trim_end(buf, rst, eq);
                    u64 semi = eq + 1;
                    int bdp = 0, bs = 0, bl = 0, bb = 0;
                    for (; semi < len; semi++) {
                        u8 bc = buf[semi], bn = (semi + 1 < len) ? buf[semi + 1] : 0;
                        if (bl) { if (bc == '\n') bl = 0; continue; }
                        if (bb) { if (bc == '*' && bn == '/') { bb = 0; semi++; } continue; }
                        if (bs) { if (bc == '\\' && semi + 1 < len) { semi++; continue; } if (bc == '"') bs = 0; continue; }
                        if (bc == '/' && bn == '/') { bl = 1; semi++; continue; }
                        if (bc == '/' && bn == '*') { bb = 1; semi++; continue; }
                        if (bc == '"') { bs = 1; continue; }
                        if (bc == '(' || bc == '[' || bc == '{') bdp++;
                        else if (bc == ')' || bc == ']' || bc == '}') { if (bdp > 0) bdp--; }
                        else if (bc == ';' && bdp == 0) break;
                    }
                    if (semi < len && rec_count_calls(buf, eq + 1, semi, buf + nst, nlen) > 0) {
                        if (!rec_has_branch_kw(buf, eq + 1, semi)) {
                            u64 p = 0;
                            p = gs_diag_append(gs_diag_hint, p, sizeof(gs_diag_hint), "unbounded_recursion_no_base_case:");
                            p = gs_diag_append_n(gs_diag_hint, p, sizeof(gs_diag_hint), buf + nst, nlen);
                            emit_gs_err("E_RECURSION_UNBOUNDED", src_path, fn_line, fn_col, gs_diag_hint);
                            return -1;
                        }
                        u64 p0s = 0, p0e = 0, p1s = 0, p1e = 0;
                        int nparams = 0;
                        if (ren - rst == 3 && gs_mem_eq(buf + rst, (const u8 *)"int", 3) &&
                            rec_parse_params(buf, op + 1, cp, &p0s, &p0e, &p1s, &p1e, &nparams)) {
                            u64 qpos = 0, cpos = 0;
                            u64 bst = rec_skip_ws(buf, semi, eq + 1), ben = rec_trim_end(buf, bst, semi);
                            if (rec_split_ternary(buf, bst, ben, &qpos, &cpos)) {
                                int ct = rec_count_calls(buf, qpos + 1, cpos, buf + nst, nlen);
                                int ce = rec_count_calls(buf, cpos + 1, ben, buf + nst, nlen);
                                int cc = rec_count_calls(buf, bst, qpos, buf + nst, nlen);
                                if (cc == 0 && ((ct == 0 && ce == 1) || (ct == 1 && ce == 0))) {
                                    u64 rs = (ce == 1) ? (cpos + 1) : (qpos + 1);
                                    u64 re = (ce == 1) ? ben : cpos;
                                    u64 a0s = 0, a0e = 0, a1s = 0, a1e = 0;
                                    int nargs = 0;
                                    if (rec_parse_exact_call(buf, rs, re, buf + nst, nlen, &a0s, &a0e, &a1s, &a1e, &nargs) && nargs == nparams) {
                                        if (nparams == 2) need_pack = 1;
                                        lowered_any = 1;
                                    } else if (nparams == 1) {
                                        u8 opch = 0;
                                        u64 fs = 0, fe = 0, as = 0, ae = 0;
                                        if (rec_parse_linear_nontail(buf, rs, re, buf + nst, nlen, &opch, &fs, &fe, &as, &ae)) {
                                            need_pack = 1;
                                            lowered_any = 1;
                                        }
                                    }
                                }
                            }
                        }
                    }
                    for (u64 k = i; k <= semi && k < len; k++) {
                        if (buf[k] == '\n') { line++; col = 1; } else col++;
                    }
                    i = semi;
                    continue;
                }
            }
        }
        col++;
    }
    if (!lowered_any) return 0;

    Arena out;
    gs_arena_init(&out, g_rv_out_buf, sizeof(g_rv_out_buf));
    if (need_pack && !rec_match_kw(buf, len, 0, "__r_p0", 6)) {
        if (gs_arena_append_cstr(&out, pack_helpers) != 0) return 0;
    }

    u64 copy_from = 0;
    dp = 0; in_str = 0; in_line = 0; in_blk = 0;
    for (u64 i = 0; i < len; i++) {
        u8 c = buf[i];
        u8 n = (i + 1 < len) ? buf[i + 1] : 0;
        if (in_line) { if (c == '\n') in_line = 0; continue; }
        if (in_blk) { if (c == '*' && n == '/') { in_blk = 0; i++; } continue; }
        if (in_str) { if (c == '\\' && i + 1 < len) { i++; continue; } if (c == '"') in_str = 0; continue; }
        if (c == '/' && n == '/') { in_line = 1; i++; continue; }
        if (c == '/' && n == '*') { in_blk = 1; i++; continue; }
        if (c == '"') { in_str = 1; continue; }
        if (c == '(' || c == '[' || c == '{') { dp++; continue; }
        if (c == ')' || c == ']' || c == '}') { if (dp > 0) dp--; continue; }
        if (dp == 0 && rec_match_kw(buf, len, i, "fn", 2)) {
            u64 fn_st = i;
            u64 j = rec_skip_ws(buf, len, i + 2);
            u64 nst = j;
            while (j < len && is_ident_ch(buf[j])) j++;
            u64 nlen = j - nst;
            u64 op = rec_skip_ws(buf, len, j);
            u64 cp = (nlen > 0 && op < len && buf[op] == '(') ? rec_find_matching_delim(buf, len, op, '(', ')') : len;
            u64 arr = (cp < len) ? rec_skip_ws(buf, len, cp + 1) : len;
            if (arr + 2 <= len && buf[arr] == '-' && buf[arr + 1] == '>') {
                u64 rst = rec_skip_ws(buf, len, arr + 2);
                u64 eq = rst;
                while (eq < len && buf[eq] != '=' && buf[eq] != ';') eq++;
                if (eq < len && buf[eq] == '=') {
                    u64 ren = rec_trim_end(buf, rst, eq);
                    u64 semi = eq + 1;
                    int bdp = 0, bs = 0, bl = 0, bb = 0;
                    for (; semi < len; semi++) {
                        u8 bc = buf[semi], bn = (semi + 1 < len) ? buf[semi + 1] : 0;
                        if (bl) { if (bc == '\n') bl = 0; continue; }
                        if (bb) { if (bc == '*' && bn == '/') { bb = 0; semi++; } continue; }
                        if (bs) { if (bc == '\\' && semi + 1 < len) { semi++; continue; } if (bc == '"') bs = 0; continue; }
                        if (bc == '/' && bn == '/') { bl = 1; semi++; continue; }
                        if (bc == '/' && bn == '*') { bb = 1; semi++; continue; }
                        if (bc == '"') { bs = 1; continue; }
                        if (bc == '(' || bc == '[' || bc == '{') bdp++;
                        else if (bc == ')' || bc == ']' || bc == '}') { if (bdp > 0) bdp--; }
                        else if (bc == ';' && bdp == 0) break;
                    }
                    u64 p0s = 0, p0e = 0, p1s = 0, p1e = 0;
                    int nparams = 0;
                    if (semi < len && ren - rst == 3 && gs_mem_eq(buf + rst, (const u8 *)"int", 3) &&
                        rec_count_calls(buf, eq + 1, semi, buf + nst, nlen) > 0 &&
                        rec_parse_params(buf, op + 1, cp, &p0s, &p0e, &p1s, &p1e, &nparams)) {
                        u64 qpos = 0, cpos = 0;
                        u64 bst = rec_skip_ws(buf, semi, eq + 1), ben = rec_trim_end(buf, bst, semi);
                        if (rec_split_ternary(buf, bst, ben, &qpos, &cpos)) {
                            int ct = rec_count_calls(buf, qpos + 1, cpos, buf + nst, nlen);
                            int ce = rec_count_calls(buf, cpos + 1, ben, buf + nst, nlen);
                            int cc = rec_count_calls(buf, bst, qpos, buf + nst, nlen);
                            if (cc == 0 && ((ct == 0 && ce == 1) || (ct == 1 && ce == 0))) {
                                int inv = (ct == 1);
                                u64 cs = bst, ce_end = rec_trim_end(buf, bst, qpos);
                                u64 bs_e = inv ? (cpos + 1) : (qpos + 1);
                                u64 be_e = inv ? ben : cpos;
                                u64 rs_e = inv ? (qpos + 1) : (cpos + 1);
                                u64 re_e = inv ? cpos : ben;
                                bs_e = rec_skip_ws(buf, be_e, bs_e); be_e = rec_trim_end(buf, bs_e, be_e);
                                u64 a0s = 0, a0e = 0, a1s = 0, a1e = 0;
                                int nargs = 0;
                                u8 opch = 0;
                                u64 fs = 0, fe = 0, as = 0, ae = 0;
                                int is_tail = (rec_parse_exact_call(buf, rs_e, re_e, buf + nst, nlen, &a0s, &a0e, &a1s, &a1e, &nargs) && nargs == nparams);
                                int is_lin = (!is_tail && nparams == 1 && rec_parse_linear_nontail(buf, rs_e, re_e, buf + nst, nlen, &opch, &fs, &fe, &as, &ae));
                                if (is_tail || is_lin) {
                                    if (fn_st > copy_from && rv_emit_bytes(&out, buf + copy_from, fn_st - copy_from) != 0) return 0;
                                    if (is_tail && nparams == 1) {
                                        gs_arena_append_cstr(&out, "fn __rec_step_");
                                        rv_emit_bytes(&out, buf + nst, nlen);
                                        gs_arena_append_cstr(&out, "(");
                                        rv_emit_bytes(&out, buf + p0s, p0e - p0s);
                                        gs_arena_append_cstr(&out, ": int, __i: int) -> int = ");
                                        if (inv) gs_arena_append_cstr(&out, "!");
                                        gs_arena_append_cstr(&out, "(");
                                        rv_emit_bytes(&out, buf + cs, ce_end - cs);
                                        gs_arena_append_cstr(&out, ") ? ");
                                        rv_emit_bytes(&out, buf + p0s, p0e - p0s);
                                        gs_arena_append_cstr(&out, " : (");
                                        rv_emit_bytes(&out, buf + a0s, a0e - a0s);
                                        gs_arena_append_cstr(&out, ");\nfn ");
                                        rv_emit_bytes(&out, buf + nst, nlen);
                                        gs_arena_append_cstr(&out, "(");
                                        rv_emit_bytes(&out, buf + p0s, p0e - p0s);
                                        gs_arena_append_cstr(&out, ": int) -> int = let __end = iterate(__rec_step_");
                                        rv_emit_bytes(&out, buf + nst, nlen);
                                        gs_arena_append_cstr(&out, ", 4096, ");
                                        rv_emit_bytes(&out, buf + p0s, p0e - p0s);
                                        gs_arena_append_cstr(&out, ") in let ");
                                        rv_emit_bytes(&out, buf + p0s, p0e - p0s);
                                        gs_arena_append_cstr(&out, " = __end in ");
                                        if (inv) gs_arena_append_cstr(&out, "!");
                                        gs_arena_append_cstr(&out, "(");
                                        rv_emit_bytes(&out, buf + cs, ce_end - cs);
                                        gs_arena_append_cstr(&out, ") ? (");
                                        rv_emit_bytes(&out, buf + bs_e, be_e - bs_e);
                                        gs_arena_append_cstr(&out, ") : 0;");
                                    } else if (is_tail && nparams == 2) {
                                        gs_arena_append_cstr(&out, "fn __rec_step_");
                                        rv_emit_bytes(&out, buf + nst, nlen);
                                        gs_arena_append_cstr(&out, "(__s: int, __i: int) -> int = let ");
                                        rv_emit_bytes(&out, buf + p0s, p0e - p0s);
                                        gs_arena_append_cstr(&out, " = __r_p0(__s), ");
                                        rv_emit_bytes(&out, buf + p1s, p1e - p1s);
                                        gs_arena_append_cstr(&out, " = __r_p1(__s) in ");
                                        if (inv) gs_arena_append_cstr(&out, "!");
                                        gs_arena_append_cstr(&out, "(");
                                        rv_emit_bytes(&out, buf + cs, ce_end - cs);
                                        gs_arena_append_cstr(&out, ") ? __s : __r_pk(");
                                        rv_emit_bytes(&out, buf + a0s, a0e - a0s);
                                        gs_arena_append_cstr(&out, ", ");
                                        rv_emit_bytes(&out, buf + a1s, a1e - a1s);
                                        gs_arena_append_cstr(&out, ");\nfn ");
                                        rv_emit_bytes(&out, buf + nst, nlen);
                                        gs_arena_append_cstr(&out, "(");
                                        rv_emit_bytes(&out, buf + p0s, p0e - p0s);
                                        gs_arena_append_cstr(&out, ": int, ");
                                        rv_emit_bytes(&out, buf + p1s, p1e - p1s);
                                        gs_arena_append_cstr(&out, ": int) -> int = let __end = iterate(__rec_step_");
                                        rv_emit_bytes(&out, buf + nst, nlen);
                                        gs_arena_append_cstr(&out, ", 4096, __r_pk(");
                                        rv_emit_bytes(&out, buf + p0s, p0e - p0s);
                                        gs_arena_append_cstr(&out, ", ");
                                        rv_emit_bytes(&out, buf + p1s, p1e - p1s);
                                        gs_arena_append_cstr(&out, ")) in let ");
                                        rv_emit_bytes(&out, buf + p0s, p0e - p0s);
                                        gs_arena_append_cstr(&out, " = __r_p0(__end), ");
                                        rv_emit_bytes(&out, buf + p1s, p1e - p1s);
                                        gs_arena_append_cstr(&out, " = __r_p1(__end) in ");
                                        if (inv) gs_arena_append_cstr(&out, "!");
                                        gs_arena_append_cstr(&out, "(");
                                        rv_emit_bytes(&out, buf + cs, ce_end - cs);
                                        gs_arena_append_cstr(&out, ") ? (");
                                        rv_emit_bytes(&out, buf + bs_e, be_e - bs_e);
                                        gs_arena_append_cstr(&out, ") : 0;");
                                    } else {
                                        const char *id_str = (opch == '*') ? "1" : "0";
                                        gs_arena_append_cstr(&out, "fn __rec_step_");
                                        rv_emit_bytes(&out, buf + nst, nlen);
                                        gs_arena_append_cstr(&out, "(__s: int, __i: int) -> int = let ");
                                        rv_emit_bytes(&out, buf + p0s, p0e - p0s);
                                        gs_arena_append_cstr(&out, " = __r_p0(__s), __acc = __r_p1(__s) in ");
                                        if (inv) gs_arena_append_cstr(&out, "!");
                                        gs_arena_append_cstr(&out, "(");
                                        rv_emit_bytes(&out, buf + cs, ce_end - cs);
                                        gs_arena_append_cstr(&out, ") ? __s : __r_pk(");
                                        rv_emit_bytes(&out, buf + as, ae - as);
                                        gs_arena_append_cstr(&out, ", __acc ");
                                        gs_arena_append_u8(&out, opch);
                                        gs_arena_append_cstr(&out, " (");
                                        rv_emit_bytes(&out, buf + fs, fe - fs);
                                        gs_arena_append_cstr(&out, "));\nfn ");
                                        rv_emit_bytes(&out, buf + nst, nlen);
                                        gs_arena_append_cstr(&out, "(");
                                        rv_emit_bytes(&out, buf + p0s, p0e - p0s);
                                        gs_arena_append_cstr(&out, ": int) -> int = let __end = iterate(__rec_step_");
                                        rv_emit_bytes(&out, buf + nst, nlen);
                                        gs_arena_append_cstr(&out, ", 4096, __r_pk(");
                                        rv_emit_bytes(&out, buf + p0s, p0e - p0s);
                                        gs_arena_append_cstr(&out, ", ");
                                        gs_arena_append_cstr(&out, id_str);
                                        gs_arena_append_cstr(&out, ")) in let ");
                                        rv_emit_bytes(&out, buf + p0s, p0e - p0s);
                                        gs_arena_append_cstr(&out, " = __r_p0(__end), __acc = __r_p1(__end) in ");
                                        if (inv) gs_arena_append_cstr(&out, "!");
                                        gs_arena_append_cstr(&out, "(");
                                        rv_emit_bytes(&out, buf + cs, ce_end - cs);
                                        gs_arena_append_cstr(&out, ") ? (__acc ");
                                        gs_arena_append_u8(&out, opch);
                                        gs_arena_append_cstr(&out, " (");
                                        rv_emit_bytes(&out, buf + bs_e, be_e - bs_e);
                                        gs_arena_append_cstr(&out, ")) : 0;");
                                    }
                                    copy_from = semi + 1;
                                }
                            }
                        }
                    }
                    i = semi;
                    continue;
                }
            }
        }
    }
    if (copy_from < len && rv_emit_bytes(&out, buf + copy_from, len - copy_from) != 0) return 0;
    *out_len = out.pos;
    return 1;
}

static const char *rec_apply_to_bundle(const char *src, const char *compile_src,
                                       char *bundle_path, u64 bundle_cap, int *has_temp) {
    const u8 *rec_in = 0;
    u64 rec_in_len = 0;
    if (*has_temp) {
        rec_in = g_bundle_buf;
        rec_in_len = g_bundle_len;
    } else if (read_file_raw(src, g_bundle_buf, IMP_BUNDLE_CAP, &rec_in_len) == 0) {
        rec_in = g_bundle_buf;
        g_bundle_len = rec_in_len;
    }
    if (!rec_in || rec_in_len == 0) return compile_src;
    u64 rec_out_len = 0;
    int rec_rc = rec_lower_source(rec_in, rec_in_len, &rec_out_len, src, *has_temp);
    if (rec_rc < 0) {
        if (*has_temp) gs_sys_unlink(bundle_path);
        gs_sys_exit_group(1);
    }
    if (rec_rc == 1) {
        if (!*has_temp) {
            i64 pid = gs_sys_getpid();
            Arena pa;
            gs_arena_init(&pa, (u8 *)bundle_path, bundle_cap - 1);
            i64 mk = gs_sys_mkdir(CACHE_DIR, 0700);
            if (mk == 0 || mk == -17) gs_arena_append_cstr(&pa, ".gs-cache/.driver_rec_");
            else gs_arena_append_cstr(&pa, "/tmp/.gs_driver_rec_");
            gs_arena_append_i64_dec(&pa, pid);
            gs_arena_append_cstr(&pa, ".gs");
            bundle_path[pa.pos] = 0;
        }
        gs_sys_unlink(bundle_path);
        i64 bfd = gs_sys_openat_safe_create(AT_FDCWD, bundle_path, 0600);
        if (bfd < 0) {
            emit_gs_err("E_IO_WRITE", bundle_path, 1, 1, "check_cache_dir_permissions");
            gs_sys_exit_group(1);
        }
        i64 wr = gs_sys_write_all(bfd, g_rv_out_buf, rec_out_len);
        gs_sys_close(bfd);
        if (wr < 0) {
            gs_sys_unlink(bundle_path);
            emit_gs_err("E_IO_WRITE", bundle_path, 1, 1, "check_disk_space");
            gs_sys_exit_group(1);
        }
        gs_mem_copy(g_bundle_buf, g_rv_out_buf, rec_out_len);
        g_bundle_len = rec_out_len;
        *has_temp = 1;
        return bundle_path;
    }
    return compile_src;
}


/* ============================================================================
 * Typed effect(...) syscall intrinsics & fail-closed call-graph verifier
 * Matches S5 record-elf-linker.gs flags bits 3..7:
 *   bit 3 (8)   : time    (clock_gettime)
 *   bit 4 (16)  : fs_ro   (openat O_NOFOLLOW|O_RDONLY, read, close)
 *   bit 5 (32)  : fs_rw   (openat O_NOFOLLOW, read, write, close)
 *   bit 6 (64)  : net_tcp (socket AF_INET/AF_INET6, epoll_wait, read, write, close)
 *   bit 7 (128) : mem     (mmap anon RW, munmap)
 * ============================================================================ */
#define EF_TIME     8
#define EF_FS_RO    16
#define EF_FS_RW    32
#define EF_NET_TCP  64
#define EF_MEM      128
#define EF_PROC     256
#define EF_NET_UDP  512
#define EF_MAX_FNS  512

typedef struct {
    const char *name;
    u64 nlen;
    u32 line;
    i32 decl_mask;
    u64 body_start;
    u64 body_end;
} EfFn;

static EfFn g_ef_fns[EF_MAX_FNS];
static int  g_ef_fn_cnt = 0;
static int  g_ef_saw_getdents64 = 0;

static int ef_is_ident_ch(u8 c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
           (c >= '0' && c <= '9') || c == '_';
}

static int ef_span_eq(const u8 *buf, u64 pos, u64 len, const char *lit) {
    u64 ll = gs_cstr_len(lit);
    if (len != ll) return 0;
    for (u64 i = 0; i < ll; i++) {
        if (buf[pos + i] != (u8)lit[i]) return 0;
    }
    return 1;
}

static i32 ef_name_to_bit(const u8 *buf, u64 pos, u64 len) {
    static const char k_nb_packed[] =
        "\x03" "getdents64\0"
        "\x02" "time\0"
        "\x02" "clock\0"
        "\x02" "clock_gettime\0"
        "\x02" "nanosleep\0"
        "\x02" "clock_nanosleep\0"
        "\x02" "getrandom\0"
        "\x03" "fs_ro\0"
        "\x03" "fs_read\0"
        "\x03" "stdin\0"
        "\x03" "read\0"
        "\x03" "close\0"
        "\x03" "fstat\0"
        "\x03" "lstat\0"
        "\x03" "newfstatat\0"
        "\x03" "lseek\0"
        "\x03" "flock\0"
        "\x03" "readlink\0"
        "\x03" "readlinkat\0"
        "\x03" "getcwd\0"
        "\x03" "fcntl\0"
        "\x03" "statx\0"
        "\x03" "openat2\0"
        "\x03" "pread64\0"
        "\x03" "fstatfs\0"
        "\x03" "stat\0"
        "\x03" "access\0"
        "\x05" "fs_rw\0"
        "\x05" "fs_write\0"
        "\x05" "openat\0"
        "\x05" "write\0"
        "\x05" "pwrite64\0"
        "\x05" "stdout\0"
        "\x05" "fsync\0"
        "\x05" "fdatasync\0"
        "\x05" "mkdir\0"
        "\x05" "unlink\0"
        "\x05" "rename\0"
        "\x05" "chmod\0"
        "\x05" "fchmod\0"
        "\x05" "fchmodat\0"
        "\x05" "chown\0"
        "\x05" "fchown\0"
        "\x05" "utimensat\0"
        "\x05" "ftruncate\0"
        "\x05" "symlink\0"
        "\x05" "mkdirat\0"
        "\x05" "unlinkat\0"
        "\x05" "renameat2\0"
        "\x05" "memfd_create\0"
        "\x05" "rmdir\0"
        "\x05" "truncate\0"
        "\x05" "lchown\0"
        "\x05" "fallocate\0"
        "\x05" "umask\0"
        "\x05" "symlinkat\0"
        "\x05" "syncfs\0"
        "\x05" "statfs\0"
        "\x05" "ioctl\0"
        "\x41" "net_udp\0"
        "\x09" "net_tcp\0"
        "\x09" "net_unix\0"
        "\x09" "socket\0"
        "\x09" "connect\0"
        "\x09" "bind\0"
        "\x09" "listen\0"
        "\x09" "accept4\0"
        "\x09" "setsockopt\0"
        "\x09" "getsockname\0"
        "\x09" "getsockopt\0"
        "\x09" "poll\0"
        "\x09" "accept\0"
        "\x09" "epoll_ctl\0"
        "\x09" "epoll_create1\0"
        "\x09" "epoll_wait\0"
        "\x09" "sendto\0"
        "\x09" "recvfrom\0"
        "\x11" "mem\0"
        "\x11" "mmap\0"
        "\x11" "munmap\0"
        "\x11" "brk\0"
        "\x21" "proc\0"
        "\x21" "pipe\0"
        "\x21" "pipe2\0"
        "\x21" "fork\0"
        "\x21" "vfork\0"
        "\x21" "clone\0"
        "\x21" "execve\0"
        "\x21" "wait4\0"
        "\x21" "waitid\0"
        "\x21" "kill\0"
        "\x21" "getpid\0"
        "\x21" "getuid\0"
        "\x21" "geteuid\0"
        "\x21" "dup2\0"
        "\x21" "chdir\0"
        "\x21" "rt_sigaction\0"
        "\x01" "pure\0"
        "\x01" "exit\0"
        "\x01" "exit_group\0"
        "\0";
    for (const char *p = k_nb_packed; *p; ) {
        i32 bit = ((i32)(u8)*p++ - 1) << 3;
        if (ef_span_eq(buf, pos, len, p)) {
            if (ef_span_eq(buf, pos, len, "getdents64")) g_ef_saw_getdents64 = 1;
            return bit;
        }
        while (*p) p++;
        p++;
    }
    return -1;
}

static const char *ef_bit_name(i32 mask) {
    if (mask & EF_TIME)    return "time";
    if (mask & EF_FS_RO)   return "fs_ro";
    if (mask & EF_FS_RW)   return "fs_rw";
    if (mask & EF_NET_TCP) return "net_tcp";
    if (mask & EF_MEM)     return "mem";
    if (mask & EF_PROC)    return "proc";
    if (mask & EF_NET_UDP) return "net_udp";
    return "unknown";
}

/* Returns allowed mask (any single bit satisfies the intrinsic), or 0 if not an intrinsic. */
static i32 ef_intrinsic_req(const u8 *buf, u64 pos, u64 len) {
    if (len <= 4 || !ef_span_eq(buf, pos, 4, "sys_")) return 0;
    static const char k_ef_packed[] =
        "\x0a" "clock_gettime\0"
        "\x02" "nanosleep\0"
        "\x02" "clock_nanosleep\0"
        "\x02" "getrandom\0"
        "\x07" "openat_ro\0"
        "\x07" "openat2\0"
        "\x0f" "fcntl\0"
        "\x07" "statx\0"
        "\x07" "fstatfs\0"
        "\x07" "statfs\0"
        "\x07" "pread64\0"
        "\x05" "pwrite64\0"
        "\x21" "pipe\0"
        "\x07" "getdents64\0"
        "\x07" "openat\0"
        "\x05" "openat_rw\0"
        "\x05" "fsync\0"
        "\x05" "fdatasync\0"
        "\x07" "stat\0"
        "\x07" "lstat\0"
        "\x07" "fstat\0"
        "\x07" "access\0"
        "\x05" "mkdir\0"
        "\x05" "rmdir\0"
        "\x05" "unlink\0"
        "\x05" "rename\0"
        "\x05" "chmod\0"
        "\x05" "fchmod\0"
        "\x05" "fchmodat\0"
        "\x05" "chown\0"
        "\x05" "fchown\0"
        "\x05" "lchown\0"
        "\x05" "fallocate\0"
        "\x05" "umask\0"
        "\x05" "symlinkat\0"
        "\x05" "syncfs\0"
        "\x05" "ioctl\0"
        "\x49" "socket\0"
        "\x09" "connect\0"
        "\x09" "bind\0"
        "\x09" "listen\0"
        "\x05" "utimensat\0"
        "\x05" "ftruncate\0"
        "\x05" "truncate\0"
        "\x05" "memfd_create\0"
        "\x11" "munmap\0"
        "\x11" "mmap_fd\0"
        "\x05" "symlink\0"
        "\x07" "readlink\0"
        "\x07" "readlinkat\0"
        "\x07" "getcwd\0"
        "\x07" "newfstatat\0"
        "\x05" "mkdirat\0"
        "\x05" "unlinkat\0"
        "\x05" "renameat2\0"
        "\x07" "lseek\0"
        "\x07" "flock\0"
        "\x0f" "read\0"
        "\x0d" "write\0"
        "\x4f" "close\0"
        "\x09" "accept4\0"
        "\x09" "setsockopt\0"
        "\x09" "getsockname\0"
        "\x09" "getsockopt\0"
        "\x29" "poll\0"
        "\x09" "accept\0"
        "\x49" "sendto\0"
        "\x49" "recvfrom\0"
        "\x09" "epoll_create1\0"
        "\x09" "epoll_ctl\0"
        "\x09" "epoll_wait\0"
        "\x11" "mmap\0"
        "\x11" "brk\0"
        "\x21" "pipe2\0"
        "\x21" "fork\0"
        "\x21" "vfork\0"
        "\x21" "clone\0"
        "\x21" "execve\0"
        "\x21" "wait4\0"
        "\x21" "waitid\0"
        "\x21" "kill\0"
        "\x21" "getpid\0"
        "\x21" "getuid\0"
        "\x21" "geteuid\0"
        "\x21" "dup2\0"
        "\x21" "chdir\0"
        "\x21" "rt_sigaction\0"
        "\0";
    const u8 *s = buf + pos + 4; u64 sl = len - 4;
    for (const char *p = k_ef_packed; *p; ) {
        i32 msk = ((i32)(u8)*p++ - 1) << 3;
        if (ef_span_eq(s, 0, sl, p)) {
            if (ef_span_eq(s, 0, sl, "getdents64")) g_ef_saw_getdents64 = 1;
            return msk;
        }
        while (*p) p++;
        p++;
    }
    return 0;
}

static int ef_find_fn(const u8 *buf, u64 pos, u64 len) {
    for (int i = 0; i < g_ef_fn_cnt; i++) {
        if (g_ef_fns[i].nlen == len && gs_mem_eq((const u8 *)g_ef_fns[i].name, buf + pos, len)) {
            return i;
        }
    }
    return -1;
}

/* Phase 2.2g: Landlock ABI=6 runtime toggle (bit 12, zero overhead when disabled) */
#define GS_LANDLOCK_BIT 12
#define GS_LANDLOCK_FLAG 4096
#define GS_LANDLOCK_PROLOGUE_BYTES 95

struct gs_landlock_path_beneath_attr {
    u64 allowed_access;
    i32 parent_fd;
} __attribute__((packed));

static i64 gs_raw_sc5(i64 nr, i64 a1, i64 a2, i64 a3, i64 a4, i64 a5) {
    i64 ret;
    register i64 r10 __asm__("r10") = a4;
    register i64 r8 __asm__("r8") = a5;
    __asm__ volatile("syscall"
                     : "=a"(ret)
                     : "a"(nr), "D"(a1), "S"(a2), "d"(a3), "r"(r10), "r"(r8)
                     : "rcx", "r11", "memory");
    return ret;
}

static int gs_env_is_one(char **envp, const char *key) {
    const char *v = env_find(envp, key);
    return (v && v[0] == '1' && v[1] == 0) ? 1 : 0;
}

static i64 gs_landlock_probe_abi(void) {
    /* SYS_landlock_create_ruleset = 444, LANDLOCK_CREATE_RULESET_VERSION = 1 */
    return gs_raw_sc5(444, 0, 0, 1, 0, 0);
}

#define GS_LANDLOCK_MAX_RO 16

static i64 gs_landlock_stat_kind(i64 fd) {
    /* Linux x86-64 struct stat is 144 bytes; st_mode (u32) is at offset 24 */
    u8 stbuf[160];
    i64 rc = gs_raw_sc5(5, fd, (i64)stbuf, 0, 0, 0);
    if (rc < 0) return rc;
    u32 ftype = (*(u32 *)(stbuf + 24)) & 0170000U;
    if (ftype == 0120000U) return -40; /* -ELOOP: reject symlink in Landlock allowlist */
    return (ftype == 0040000U) ? 1 : 0;
}

static i64 gs_landlock_add_path(i64 ruleset_fd, const char *path, u64 rights_file, u64 rights_dir) {
    if (!path || !path[0]) return -22;
    /* SYS_openat=257, AT_FDCWD=-100, O_PATH|O_CLOEXEC|O_NOFOLLOW=0x2a0000 */
    i64 pfd = gs_raw_sc5(257, -100, (i64)path, 0x2a0000, 0, 0);
    if (pfd < 0) return pfd;
    i64 kind = gs_landlock_stat_kind(pfd);
    if (kind < 0) {
        (void)gs_raw_sc5(3, pfd, 0, 0, 0, 0);
        return kind;
    }
    struct gs_landlock_path_beneath_attr pb;
    pb.allowed_access = (kind == 1) ? rights_dir : rights_file;
    pb.parent_fd = (i32)pfd;
    /* SYS_landlock_add_rule=445, LANDLOCK_RULE_PATH_BENEATH=1 */
    i64 ar = gs_raw_sc5(445, ruleset_fd, 1, (i64)&pb, 0, 0);
    (void)gs_raw_sc5(3, pfd, 0, 0, 0, 0);
    return ar;
}

static i64 gs_landlock_restrict_for_exec(const char *exec_path, const char **ro_paths, int ro_cnt) {
    /* prctl(PR_SET_NO_NEW_PRIVS=38, 1, 0, 0, 0) */
    i64 pr = gs_raw_sc5(157, 38, 1, 0, 0, 0);
    if (pr < 0) return pr;
    /* handled_access_fs = 0xffff (all FS rights ABI 1..6) */
    u64 attr[2];
    attr[0] = 0xffffULL;
    attr[1] = 0ULL;
    i64 fd = gs_raw_sc5(444, (i64)attr, 8, 0, 0, 0);
    if (fd < 0) return fd;
    /* Allow EXEC|READ_FILE (0x5) strictly on target exec_path so execve succeeds */
    if (exec_path && exec_path[0]) {
        i64 er = gs_landlock_add_path(fd, exec_path, 0x5ULL, 0xdULL);
        if (er < 0) {
            (void)gs_raw_sc5(3, fd, 0, 0, 0, 0);
            return er;
        }
    }
    /* Optional --landlock-ro allowlist: READ_FILE (0x4) for file, EXEC|READ_FILE|READ_DIR (0xd) for dir */
    for (int i = 0; i < ro_cnt; i++) {
        i64 ar = gs_landlock_add_path(fd, ro_paths[i], 0x4ULL, 0xdULL);
        if (ar < 0) {
            (void)gs_raw_sc5(3, fd, 0, 0, 0, 0);
            return ar;
        }
    }
    i64 rr = gs_raw_sc5(446, fd, 0, 0, 0, 0);
    (void)gs_raw_sc5(3, fd, 0, 0, 0, 0);
    return rr;
}

static void gs_emit_landlock_status(int fd, i64 abi, const char *mode, const char *status) {
    char buf[256];
    Arena a;
    gs_arena_init(&a, (u8 *)buf, sizeof(buf) - 1);
    gs_arena_append_cstr(&a, "LANDLOCK_ABI=");
    gs_arena_append_i64_dec(&a, abi);
    gs_arena_append_cstr(&a, " LANDLOCK_BIT=12 LANDLOCK_FLAG=4096 LANDLOCK_PROLOGUE_BYTES=95 LANDLOCK_MODE=");
    gs_arena_append_cstr(&a, mode);
    gs_arena_append_cstr(&a, " LANDLOCK_STATUS=");
    gs_arena_append_cstr(&a, status);
    gs_arena_append_u8(&a, '\n');
    gs_sys_write_all(fd, a.base, a.pos);
}

static void cmd_sandbox_landlock(int argc, char **argv, char **envp) {
    int i = 2;
    int probe_only = 0;
    int exec_idx = -1;
    const char *ro_paths[GS_LANDLOCK_MAX_RO];
    int ro_cnt = 0;
    while (i < argc) {
        if (str_eq(argv[i], "--probe")) {
            probe_only = 1;
            i++;
        } else if (str_eq(argv[i], "--landlock-ro")) {
            if (i + 1 >= argc || ro_cnt >= GS_LANDLOCK_MAX_RO) {
                static const char e[] = "error: --landlock-ro requires <path> (max 16)\n";
                gs_sys_write_all(2, e, sizeof(e) - 1);
                gs_sys_exit_group(2);
            }
            ro_paths[ro_cnt++] = argv[i + 1];
            i += 2;
        } else if (str_eq(argv[i], "--exec")) {
            if (i + 1 >= argc) {
                static const char e[] = "error: --sandbox-landlock --exec requires <bin> [args...]\n";
                gs_sys_write_all(2, e, sizeof(e) - 1);
                gs_sys_exit_group(2);
            }
            exec_idx = i + 1;
            break;
        } else if (str_eq(argv[i], "--help") || str_eq(argv[i], "-h")) {
            static const char u[] = "Usage: gs-seed --sandbox-landlock [--probe] [--landlock-ro <path>]... [--exec <bin> [args...]]\n";
            gs_sys_write_all(1, u, sizeof(u) - 1);
            gs_sys_exit_group(0);
        } else {
            static const char e[] = "error: unknown --sandbox-landlock option\n";
            gs_sys_write_all(2, e, sizeof(e) - 1);
            gs_sys_exit_group(2);
        }
    }
    i64 abi = gs_landlock_probe_abi();
    if (probe_only || exec_idx < 0) {
        if (abi >= 1) {
            gs_emit_landlock_status(1, abi, "PROBE", "PASS");
            gs_sys_exit_group(0);
        }
        gs_emit_landlock_status(2, abi, "PROBE", "UNSUPPORTED");
        gs_sys_exit_group(1);
    }
    if (abi < 1) {
        gs_emit_landlock_status(2, abi, "ENFORCED", "UNSUPPORTED");
        gs_sys_exit_group(1);
    }
    i64 rr = gs_landlock_restrict_for_exec(argv[exec_idx], ro_paths, ro_cnt);
    if (rr < 0) {
        gs_emit_landlock_status(2, abi, "ENFORCED", "FAIL");
        gs_sys_exit_group(1);
    }
    (void)gs_raw_sc5(59, (i64)argv[exec_idx], (i64)&argv[exec_idx], (i64)envp, 0, 0);
    static const char ef[] = "error: execve failed under Landlock sandbox\n";
    gs_sys_write_all(2, ef, sizeof(ef) - 1);
    gs_sys_exit_group(127);
}

static int ef_bpf_insns_for_mask(i32 mask) {
    int t  = (mask & EF_TIME)    ? 1 : 0;
    int ro = (mask & EF_FS_RO)   ? 1 : 0;
    int rw = (mask & EF_FS_RW)   ? 1 : 0;
    int nt = (mask & EF_NET_TCP) ? 1 : 0;
    int mm = (mask & EF_MEM)     ? 1 : 0;
    int pr = (mask & EF_PROC)    ? 1 : 0;
    int nu = (mask & EF_NET_UDP) ? 1 : 0;
    int any_rd = (ro || rw || nt) ? 1 : 0;
    int any_wr = (rw || nt) ? 1 : 0;
    int any_fs = (ro || rw) ? 1 : 0;
    /* EF_NET_UDP (512): minimal socket(AF_INET|AF_INET6, SOCK_DGRAM, 0), sendto, recvfrom, close (+24 insns) */
    return 57 + 2 * any_rd - 3 * any_wr + 15 * t + 40 * any_fs + 54 * rw + 42 * nt + 4 * mm + 64 * pr + 24 * nu;
}

static void ef_emit_bpf_info(i32 mask) {
    char buf[256];
    Arena a;
    gs_arena_init(&a, (u8 *)buf, sizeof(buf) - 1);
    int insns = ef_bpf_insns_for_mask(mask);
    gs_arena_append_cstr(&a, "EFFECT_MASK=");
    gs_arena_append_i64_dec(&a, (i64)mask);
    gs_arena_append_cstr(&a, " BPF_INSNS=");
    gs_arena_append_i64_dec(&a, (i64)insns);
    gs_arena_append_cstr(&a, " BPF_BYTES=");
    gs_arena_append_i64_dec(&a, (i64)(insns * 8));
    gs_arena_append_cstr(&a, " EFFECTS=");
    int any = 0;
    if (mask & EF_TIME)    { if (any) gs_arena_append_u8(&a, ','); gs_arena_append_cstr(&a, "time"); any = 1; }
    if (mask & EF_FS_RO)   { if (any) gs_arena_append_u8(&a, ','); gs_arena_append_cstr(&a, "fs_ro"); any = 1; }
    if (mask & EF_FS_RW)   { if (any) gs_arena_append_u8(&a, ','); gs_arena_append_cstr(&a, "fs_rw"); any = 1; }
    if (mask & EF_NET_TCP) { if (any) gs_arena_append_u8(&a, ','); gs_arena_append_cstr(&a, "net_tcp"); any = 1; }
    if (mask & EF_MEM)     { if (any) gs_arena_append_u8(&a, ','); gs_arena_append_cstr(&a, "mem"); any = 1; }
    if (mask & EF_PROC)    { if (any) gs_arena_append_u8(&a, ','); gs_arena_append_cstr(&a, "proc"); any = 1; }
    if (mask & EF_NET_UDP) { if (any) gs_arena_append_u8(&a, ','); gs_arena_append_cstr(&a, "net_udp"); any = 1; }
    if (!any) gs_arena_append_cstr(&a, "none");
    gs_arena_append_u8(&a, '\n');
    gs_sys_write_all(1, a.base, a.pos);
}

/* Scans source for `effect(...)` declarations and `sys_*` intrinsics.
 * Returns:
 *  -1 on fail-closed E_EFFECT_VIOLATION / E_EFFECT_UNKNOWN (already printed)
 *   0 if no `effect(...)` annotations found (and no violations)
 *   1 if `effect(...)` annotations were stripped into g_rv_out_buf (*out_len set)
 */
static void ef_append_canonical_header(Arena *ha, i32 header_mask) {
    gs_arena_append_cstr(ha, "effect(");
    int wrote = 0;
    int has_rw = (header_mask & EF_FS_RW) != 0;
    int has_ro = (header_mask & EF_FS_RO) != 0;
    int has_tcp = (header_mask & EF_NET_TCP) != 0;
    int has_udp = (header_mask & EF_NET_UDP) != 0;
    if (header_mask & EF_TIME) { if (wrote) gs_arena_append_cstr(ha, ", "); gs_arena_append_cstr(ha, "clock_gettime"); wrote = 1; }
    if (has_ro || has_rw)      { if (wrote) gs_arena_append_cstr(ha, ", "); gs_arena_append_cstr(ha, "openat"); wrote = 1; }
    if (has_ro || has_rw || has_tcp) { if (wrote) gs_arena_append_cstr(ha, ", "); gs_arena_append_cstr(ha, "read"); wrote = 1; }
    if (has_rw || has_tcp)     { if (wrote) gs_arena_append_cstr(ha, ", "); gs_arena_append_cstr(ha, "write"); wrote = 1; }
    if (has_tcp)               { if (wrote) gs_arena_append_cstr(ha, ", "); gs_arena_append_cstr(ha, "socket, sendto, recvfrom, setsockopt, bind, listen, accept4, connect, epoll_create1, epoll_ctl, epoll_wait, poll"); wrote = 1; }
    if (has_udp)               { if (wrote) gs_arena_append_cstr(ha, ", "); gs_arena_append_cstr(ha, "net_udp"); wrote = 1; }
    if (has_ro || has_rw || has_tcp || has_udp) { if (wrote) gs_arena_append_cstr(ha, ", "); gs_arena_append_cstr(ha, "close"); wrote = 1; }
    if (header_mask & EF_MEM)  { if (wrote) gs_arena_append_cstr(ha, ", "); gs_arena_append_cstr(ha, "mmap"); wrote = 1; }
    if (header_mask & EF_PROC) { if (wrote) gs_arena_append_cstr(ha, ", "); gs_arena_append_cstr(ha, "pipe2, vfork, execve, wait4"); wrote = 1; }
    if (wrote) gs_arena_append_cstr(ha, ", ");
    gs_arena_append_cstr(ha, "exit_group)");
}

static int ef_check_and_lower_source(const u8 *in, u64 in_len, u64 *out_len,
                                     const char *src_path, int is_bundled, i32 *out_mask) {
    g_ef_fn_cnt = 0;
    *out_mask = 0;
    *out_len = 0;

    u64 opos = 0;
    int stripped_any = 0;
    int saw_leading_header = 0;
    i32 pending_mask = 0;
    u32 line = 1;
    u64 i = 0;

    while (i < in_len) {
        /* Copy comments verbatim */
        if (in[i] == '/' && i + 1 < in_len && in[i + 1] == '/') {
            while (i < in_len && in[i] != '\n') {
                if (opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = in[i];
                i++;
            }
            continue;
        }
        /* Copy strings verbatim */
        if (in[i] == '"') {
            if (opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = in[i++];
            while (i < in_len) {
                if (in[i] == '\n') line++;
                if (in[i] == '\\' && i + 1 < in_len) {
                    if (opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = in[i++];
                    if (opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = in[i++];
                    continue;
                }
                u8 c = in[i++];
                if (opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = c;
                if (c == '"') break;
            }
            continue;
        }
        if (in[i] == '\n') line++;

        /* Detect leading `effect(...)` before `fn` (same line or preceding line) */
        if (i + 6 < in_len && ef_span_eq(in, i, 6, "effect") &&
            (i == 0 || !ef_is_ident_ch(in[i - 1]))) {
            u64 j = i + 6;
            while (j < in_len && (in[j] == ' ' || in[j] == '\t')) j++;
            if (j < in_len && in[j] == '(') {
                u32 header_newlines = 0;
                i32 header_mask = 0;
                j++;
                while (j < in_len && in[j] != ')') {
                    while (j < in_len && (in[j] == ' ' || in[j] == '\t' || in[j] == ',' || in[j] == '\r' || in[j] == '\n')) {
                        if (in[j] == '\n') { line++; header_newlines++; }
                        j++;
                    }
                    if (j >= in_len || in[j] == ')') break;
                    u64 es = j;
                    while (j < in_len && ef_is_ident_ch(in[j])) j++;
                    u64 elen = j - es;
                    i32 bit = ef_name_to_bit(in, es, elen);
                    if (bit < 0) {
                        rv_err("E_EFFECT_UNKNOWN", src_path, is_bundled, line, 1, "unknown_effect");
                        return -1;
                    }
                    header_mask |= bit;
                }
                if (j < in_len && in[j] == ')') j++;
                while (j < in_len && (in[j] == ' ' || in[j] == '\t' || in[j] == '\r')) j++;
                if (j < in_len && in[j] == '\n') { line++; header_newlines++; j++; }
                pending_mask = header_mask;
                {
                    Arena ha;
                    char hdr[320];
                    gs_arena_init(&ha, (u8 *)hdr, sizeof(hdr) - 1);
                    ef_append_canonical_header(&ha, header_mask);
                    for (u64 k = 0; k < ha.pos && opos < IMP_BUNDLE_CAP; k++) g_rv_out_buf[opos++] = (u8)hdr[k];
                    for (u32 nl = 0; nl < header_newlines && opos < IMP_BUNDLE_CAP; nl++) g_rv_out_buf[opos++] = '\n';
                    if (header_newlines == 0 && opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = ' ';
                }
                i = j;
                stripped_any = 1;
                saw_leading_header = 1;
                continue;
            }
        }
        /* Detect top-level `fn <name>(...) [effect(...)] -> ...` */
        if (in[i] == 'f' && i + 2 < in_len && in[i + 1] == 'n' &&
            (in[i + 2] == ' ' || in[i + 2] == '\t') &&
            (i == 0 || !ef_is_ident_ch(in[i - 1]))) {
            u32 fn_line = line;
            if (opos + 2 <= IMP_BUNDLE_CAP) { g_rv_out_buf[opos++] = 'f'; g_rv_out_buf[opos++] = 'n'; }
            i += 2;
            while (i < in_len && (in[i] == ' ' || in[i] == '\t')) {
                if (opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = in[i];
                i++;
            }
            u64 ns = i;
            while (i < in_len && ef_is_ident_ch(in[i])) {
                if (opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = in[i];
                i++;
            }
            u64 ne = i;
            /* Skip balanced (...) params */
            while (i < in_len && in[i] != '(' && in[i] != '\n' && in[i] != ';') {
                if (opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = in[i];
                i++;
            }
            if (i < in_len && in[i] == '(') {
                int pd = 0;
                while (i < in_len) {
                    u8 c = in[i++];
                    if (c == '\n') line++;
                    if (opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = c;
                    if (c == '(') pd++;
                    else if (c == ')') { pd--; if (pd == 0) break; }
                }
            }
            /* Skip whitespace before optional `effect(...)` */
            u64 ws_start = i;
            while (i < in_len && (in[i] == ' ' || in[i] == '\t')) i++;
            i32 decl_mask = pending_mask; /* preserve file-level leading effect(...) across helper fns */
            if (i + 6 < in_len && ef_span_eq(in, i, 6, "effect")) {
                u64 j = i + 6;
                while (j < in_len && (in[j] == ' ' || in[j] == '\t')) j++;
                if (j < in_len && in[j] == '(') {
                    j++;
                    while (j < in_len && in[j] != ')') {
                        while (j < in_len && (in[j] == ' ' || in[j] == '\t' || in[j] == ',' || in[j] == '\r' || in[j] == '\n')) {
                            if (in[j] == '\n') line++;
                            j++;
                        }
                        if (j >= in_len || in[j] == ')') break;
                        u64 es = j;
                        while (j < in_len && ef_is_ident_ch(in[j])) j++;
                        u64 ee = j;
                        i32 bit = ef_name_to_bit(in, es, ee - es);
                        if (bit < 0) {
                            char hint[96];
                            Arena ha;
                            gs_arena_init(&ha, (u8 *)hint, sizeof(hint) - 1);
                            gs_arena_append_cstr(&ha, "unknown_effect_");
                            for (u64 k = es; k < ee && ha.pos + 1 < sizeof(hint); k++) gs_arena_append_u8(&ha, in[k]);
                            hint[ha.pos] = 0;
                            rv_err("E_EFFECT_UNKNOWN", src_path, is_bundled, fn_line, 1, hint);
                            return -1;
                        }
                        decl_mask |= bit;
                    }
                    if (j < in_len && in[j] == ')') j++;
                    i = j;
                    stripped_any = 1;
                    /* Emit a single space so `)->` stays valid */
                    if (opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = ' ';
                } else {
                    for (u64 k = ws_start; k < i; k++) if (opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = in[k];
                }
            } else {
                for (u64 k = ws_start; k < i; k++) if (opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = in[k];
            }

            /* Advance to `=` and then `;` to capture body span */
            u64 bstart = i;
            while (i < in_len && in[i] != '=' && in[i] != ';') {
                if (in[i] == '\n') line++;
                if (opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = in[i];
                i++;
            }
            if (i < in_len && in[i] == '=') {
                if (opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = in[i++];
                bstart = i;
                int str_in = 0;
                while (i < in_len) {
                    u8 c = in[i];
                    if (c == '\n') line++;
                    if (!str_in && c == '/' && i + 1 < in_len && in[i + 1] == '/') {
                        while (i < in_len && in[i] != '\n') {
                            if (opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = in[i++];
                        }
                        continue;
                    }
                    if (c == '"' && (i == 0 || in[i - 1] != '\\')) str_in = !str_in;
                    if (opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = in[i++];
                    if (!str_in && c == ';') break;
                }
            }
            u64 bend = i;
            if (ne > ns && g_ef_fn_cnt < EF_MAX_FNS) {
                for (int di = 0; di < g_ef_fn_cnt; di++) {
                    if (g_ef_fns[di].nlen == ne - ns && gs_mem_eq((const u8 *)g_ef_fns[di].name, in + ns, ne - ns)) {
                        char hint[96];
                        Arena ha;
                        gs_arena_init(&ha, (u8 *)hint, sizeof(hint) - 1);
                        gs_arena_append_cstr(&ha, "duplicate_fn:");
                        for (u64 k = ns; k < ne && ha.pos + 1 < sizeof(hint); k++) gs_arena_append_u8(&ha, in[k]);
                        hint[ha.pos] = 0;
                        rv_err("E_DUP_SYMBOL", src_path, is_bundled, fn_line, 1, hint);
                        return -1;
                    }
                }
                g_ef_fns[g_ef_fn_cnt].name = (const char *)(in + ns);
                g_ef_fns[g_ef_fn_cnt].nlen = ne - ns;
                g_ef_fns[g_ef_fn_cnt].line = fn_line;
                g_ef_fns[g_ef_fn_cnt].decl_mask = decl_mask;
                g_ef_fns[g_ef_fn_cnt].body_start = bstart;
                g_ef_fns[g_ef_fn_cnt].body_end = bend;
                g_ef_fn_cnt++;
            }
            continue;
        }

        if (opos < IMP_BUNDLE_CAP) g_rv_out_buf[opos++] = in[i];
        i++;
    }

    /* Fail-closed call-graph & intrinsic effect verification */
    i32 total_mask = 0;
    for (int f = 0; f < g_ef_fn_cnt; f++) {
        i32 dm = g_ef_fns[f].decl_mask;
        total_mask |= dm;
        u64 p = g_ef_fns[f].body_start;
        u64 end = g_ef_fns[f].body_end;
        u32 cur_line = g_ef_fns[f].line;
        while (p < end) {
            if (in[p] == '\n') { cur_line++; p++; continue; }
            if (in[p] == '/' && p + 1 < end && in[p + 1] == '/') {
                while (p < end && in[p] != '\n') p++;
                continue;
            }
            if (in[p] == '"') {
                p++;
                while (p < end && in[p] != '"') {
                    if (in[p] == '\\' && p + 1 < end) p++;
                    if (in[p] == '\n') cur_line++;
                    p++;
                }
                if (p < end) p++;
                continue;
            }
            if ((in[p] >= 'a' && in[p] <= 'z') || (in[p] >= 'A' && in[p] <= 'Z') || in[p] == '_') {
                u64 id_s = p;
                while (p < end && ef_is_ident_ch(in[p])) p++;
                u64 id_e = p;
                u64 q = p;
                while (q < end && (in[q] == ' ' || in[q] == '\t')) q++;
                if (q < end && in[q] == '(') {
                    i32 req_any = ef_intrinsic_req(in, id_s, id_e - id_s);
                    if (req_any != 0) {
                        if ((dm & req_any) == 0) {
                            char hint[128];
                            Arena ha;
                            gs_arena_init(&ha, (u8 *)hint, sizeof(hint) - 1);
                            gs_arena_append_cstr(&ha, "fn_");
                            for (u64 k = 0; k < g_ef_fns[f].nlen && ha.pos + 24 < sizeof(hint); k++)
                                gs_arena_append_u8(&ha, (u8)g_ef_fns[f].name[k]);
                            gs_arena_append_cstr(&ha, "_missing_");
                            gs_arena_append_cstr(&ha, ef_bit_name(req_any));
                            hint[ha.pos] = 0;
                            rv_err("E_EFFECT_VIOLATION", src_path, is_bundled, cur_line, 1, hint);
                            return -1;
                        }
                    } else {
                        int ci = ef_find_fn(in, id_s, id_e - id_s);
                        if (ci >= 0 && ci != f) {
                            i32 missing = g_ef_fns[ci].decl_mask & ~dm;
                            if (missing != 0) {
                                char hint[128];
                                Arena ha;
                                gs_arena_init(&ha, (u8 *)hint, sizeof(hint) - 1);
                                gs_arena_append_cstr(&ha, "fn_");
                                for (u64 k = 0; k < g_ef_fns[f].nlen && ha.pos + 40 < sizeof(hint); k++)
                                    gs_arena_append_u8(&ha, (u8)g_ef_fns[f].name[k]);
                                gs_arena_append_cstr(&ha, "_calls_");
                                for (u64 k = 0; k < g_ef_fns[ci].nlen && ha.pos + 24 < sizeof(hint); k++)
                                    gs_arena_append_u8(&ha, (u8)g_ef_fns[ci].name[k]);
                                gs_arena_append_cstr(&ha, "_missing_");
                                gs_arena_append_cstr(&ha, ef_bit_name(missing));
                                hint[ha.pos] = 0;
                                rv_err("E_EFFECT_VIOLATION", src_path, is_bundled, cur_line, 1, hint);
                                return -1;
                            }
                        }
                    }
                }
                continue;
            }
            p++;
        }
    }

    *out_mask = total_mask;
    if (stripped_any) {
        if (!saw_leading_header) {
            Arena ha;
            char hdr[320];
            gs_arena_init(&ha, (u8 *)hdr, sizeof(hdr) - 1);
            ef_append_canonical_header(&ha, total_mask);
            gs_arena_append_u8(&ha, '\n');
            if (opos + ha.pos <= IMP_BUNDLE_CAP) {
                for (u64 k = opos; k > 0; k--) g_rv_out_buf[k + ha.pos - 1] = g_rv_out_buf[k - 1];
                for (u64 k = 0; k < ha.pos; k++) g_rv_out_buf[k] = (u8)hdr[k];
                opos += ha.pos;
            }
        }
        *out_len = opos;
        return 1;
    }
    return 0;
}

static i64 g_bundle_pre_fn_cnt = 0;

static i64 count_top_fn_decls(const u8 *buf, u64 len) {
    i64 cnt = 0;
    u64 pos = 0;
    while (pos < len) {
        u64 ls = pos;
        while (pos < len && buf[pos] != '\n') pos++;
        u64 le = pos;
        if (pos < len) pos++;
        while (ls < le && (buf[ls] == ' ' || buf[ls] == '\t')) ls++;
        if (le - ls >= 3 && buf[ls] == 'f' && buf[ls + 1] == 'n' &&
            (buf[ls + 2] == ' ' || buf[ls + 2] == '\t')) {
            cnt++;
        }
    }
    return cnt;
}

static i64 parse_i64_dec(const char *s, int *ok_out) {
    *ok_out = 0;
    if (!s || !s[0]) return 0;
    int neg = 0;
    u64 i = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    if (!s[i]) return 0;
    i64 v = 0;
    while (s[i]) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10 + (s[i] - '0');
        i++;
    }
    *ok_out = 1;
    return neg ? -v : v;
}

static const char *bundle_stage_source(const char *src,
                                       const char *const *deps, int dep_cnt,
                                       int resolve_imports, const char *gen_dir,
                                       char **envp, char *bundle_path, u64 bundle_cap,
                                       int *has_temp_out, int bundle_tag) {
    /* Resolve direct `import std/<mod>` and local `import "./path.gs"` across deps and entry */
    g_mod_cnt = 0;
    g_order_cnt = 0;
    g_entry_had_imports = 0;
    g_saw_std_kit = 0;
    g_bundle_len = 0;
    g_lmap_cnt = 0;
    g_bundle_pre_fn_cnt = 0;
    int need_bundle = (dep_cnt > 0);
    if (resolve_imports) {
        for (int i = 0; i < dep_cnt; i++) {
            if (resolve_visit(deps[i], "", deps[i], 1, 1, 0, 0, gen_dir, envp) != 0) {
                gs_sys_exit_group(1);
            }
        }
        if (resolve_visit(src, "", src, 1, 1, 1, 0, gen_dir, envp) != 0) {
            gs_sys_exit_group(1);
        }
        if (g_order_cnt > 1 || g_entry_had_imports) need_bundle = 1;
    }

    const char *compile_src = src;
    int has_temp = 0;
    if (need_bundle) {
        u64 bline = 0;
        if (resolve_imports && g_order_cnt > 0) {
            char src_norm[IMP_MAX_PATH];
            cstr_canon_mod_path(src_norm, sizeof(src_norm), src);
            for (int i = 0; i < g_order_cnt; i++) {
                const char *mp = g_mod_tab[g_order[i]].path;
                u64 prev_len = g_bundle_len;
                if (append_file_stripped(mp, 1, &bline) != 0) {
                    emit_gs_err("E_BUNDLE_OVERFLOW", mp, 1, 1, "reduce_bundle_size");
                    gs_sys_exit_group(1);
                }
                if (str_eq(mp, src_norm) || str_eq(mp, src)) {
                    g_bundle_pre_fn_cnt = count_top_fn_decls(g_bundle_buf, prev_len);
                }
            }
        } else {
            for (int i = 0; i < dep_cnt; i++) {
                if (append_file_stripped(deps[i], resolve_imports, &bline) != 0) {
                    emit_gs_err("E_BUNDLE_OVERFLOW", deps[i], 1, 1, "reduce_bundle_size");
                    gs_sys_exit_group(1);
                }
            }
            g_bundle_pre_fn_cnt = count_top_fn_decls(g_bundle_buf, g_bundle_len);
            if (append_file_stripped(src, 0, &bline) != 0) {
                emit_gs_err("E_BUNDLE_OVERFLOW", src, 1, 1, "reduce_bundle_size");
                gs_sys_exit_group(1);
            }
        }

        i64 pid = gs_sys_getpid();
        Arena pa;
        gs_arena_init(&pa, (u8 *)bundle_path, bundle_cap - 1);
        i64 mk = gs_sys_mkdir(CACHE_DIR, 0700);
        if (mk == 0 || mk == -17) {
            gs_arena_append_cstr(&pa, ".gs-cache/.driver_bundle_");
        } else {
            gs_arena_append_cstr(&pa, "/tmp/.gs_driver_bundle_");
        }
        gs_arena_append_i64_dec(&pa, pid);
        if (bundle_tag >= 0) {
            gs_arena_append_u8(&pa, '_');
            gs_arena_append_i64_dec(&pa, (i64)bundle_tag);
        }
        gs_arena_append_cstr(&pa, ".gs");
        bundle_path[pa.pos] = 0;

        gs_sys_unlink(bundle_path);
        i64 bfd = gs_sys_openat_safe_create(AT_FDCWD, bundle_path, 0600);
        if (bfd < 0) {
            emit_gs_err("E_IO_WRITE", bundle_path, 1, 1, "check_cache_dir_permissions");
            gs_sys_exit_group(1);
        }
        i64 wr = gs_sys_write_all(bfd, g_bundle_buf, g_bundle_len);
        gs_sys_close(bfd);
        if (wr < 0) {
            gs_sys_unlink(bundle_path);
            emit_gs_err("E_IO_WRITE", bundle_path, 1, 1, "check_disk_space");
            gs_sys_exit_group(1);
        }
        compile_src = bundle_path;
        has_temp = 1;
    }
    *has_temp_out = has_temp;
    return compile_src;
}


static int gs_span_list_has_ident(const u8 *buf, u64 s, u64 e, const char *lit) {
    u64 i = s;
    while (i < e) {
        while (i < e && !ef_is_ident_ch(buf[i])) i++;
        u64 ts = i;
        while (i < e && ef_is_ident_ch(buf[i])) i++;
        if (i > ts && ef_span_eq(buf, ts, i - ts, lit)) return 1;
    }
    return 0;
}

static int gs_src_has_pure_main(const u8 *buf, u64 len) {
    if (!buf || len == 0) return 0;
    u64 i = 0;
    while (i < len) {
        if (buf[i] == '/' && i + 1 < len && buf[i + 1] == '/') {
            while (i < len && buf[i] != '\n') i++;
            continue;
        }
        if (buf[i] == '/' && i + 1 < len && buf[i + 1] == '*') {
            i += 2;
            while (i + 1 < len && !(buf[i] == '*' && buf[i + 1] == '/')) i++;
            i = (i + 1 < len) ? i + 2 : len;
            continue;
        }
        if (ef_is_ident_ch(buf[i])) {
            u64 ws = i;
            while (i < len && ef_is_ident_ch(buf[i])) i++;
            if (ef_span_eq(buf, ws, i - ws, "fn")) {
                u64 j = i;
                while (j < len && (buf[j] == ' ' || buf[j] == '\t')) j++;
                u64 ns = j;
                while (j < len && ef_is_ident_ch(buf[j])) j++;
                if (j > ns && ef_span_eq(buf, ns, j - ns, "main")) {
                    while (j < len && (buf[j] == ' ' || buf[j] == '\t')) j++;
                    if (j < len && buf[j] == '(') return 1;
                }
            }
            continue;
        }
        i++;
    }
    return 0;
}

static int gs_src_has_zero_arg_main(const u8 *buf, u64 len) {
    if (!buf || len == 0) return 0;
    u64 i = 0;
    while (i < len) {
        if (buf[i] == '/' && i + 1 < len && buf[i + 1] == '/') {
            while (i < len && buf[i] != '\n') i++;
            continue;
        }
        if (buf[i] == '/' && i + 1 < len && buf[i + 1] == '*') {
            i += 2;
            while (i + 1 < len && !(buf[i] == '*' && buf[i + 1] == '/')) i++;
            i = (i + 1 < len) ? i + 2 : len;
            continue;
        }
        if (ef_is_ident_ch(buf[i])) {
            u64 ws = i;
            while (i < len && ef_is_ident_ch(buf[i])) i++;
            if (ef_span_eq(buf, ws, i - ws, "fn")) {
                u64 j = i;
                while (j < len && (buf[j] == ' ' || buf[j] == '\t' || buf[j] == '\r' || buf[j] == '\n')) j++;
                u64 ns = j;
                while (j < len && ef_is_ident_ch(buf[j])) j++;
                if (j > ns && ef_span_eq(buf, ns, j - ns, "main")) {
                    while (j < len && (buf[j] == ' ' || buf[j] == '\t' || buf[j] == '\r' || buf[j] == '\n')) j++;
                    if (j < len && buf[j] == '(') {
                        j++;
                        while (j < len && (buf[j] == ' ' || buf[j] == '\t' || buf[j] == '\r' || buf[j] == '\n')) j++;
                        if (j < len && buf[j] == ')') return 1;
                    }
                }
            }
            continue;
        }
        i++;
    }
    return 0;
}

static int gs_src_has_cli_trigger(const u8 *buf, u64 len) {
    if (!buf || len == 0) return 0;
    u64 i = 0;
    while (i < len) {
        if (buf[i] == '/' && i + 1 < len && buf[i + 1] == '/') {
            while (i < len && buf[i] != '\n') i++;
            continue;
        }
        if (buf[i] == '/' && i + 1 < len && buf[i + 1] == '*') {
            i += 2;
            while (i + 1 < len && !(buf[i] == '*' && buf[i + 1] == '/')) i++;
            i = (i + 1 < len) ? i + 2 : len;
            continue;
        }
        if (ef_is_ident_ch(buf[i])) {
            u64 ws = i;
            while (i < len && ef_is_ident_ch(buf[i])) i++;
            u64 wlen = i - ws;
            if (ef_span_eq(buf, ws, wlen, "effect")) {
                u64 j = i;
                while (j < len && (buf[j] == ' ' || buf[j] == '\t')) j++;
                if (j < len && buf[j] == '(') {
                    u64 ps = j + 1, pe = ps;
                    while (pe < len && buf[pe] != ')' && buf[pe] != '\n') pe++;
                    if (pe < len && buf[pe] == ')') {
                        if (gs_span_list_has_ident(buf, ps, pe, "proc") ||
                            gs_span_list_has_ident(buf, ps, pe, "fs_ro") ||
                            gs_span_list_has_ident(buf, ps, pe, "fs_rw")) {
                            return 1;
                        }
                    }
                    i = (pe < len) ? pe + 1 : len;
                    continue;
                }
            } else if (ef_span_eq(buf, ws, wlen, "fn")) {
                u64 j = i;
                while (j < len && (buf[j] == ' ' || buf[j] == '\t')) j++;
                u64 ns = j;
                while (j < len && ef_is_ident_ch(buf[j])) j++;
                if (j > ns && ef_span_eq(buf, ns, j - ns, "main")) {
                    while (j < len && (buf[j] == ' ' || buf[j] == '\t')) j++;
                    if (j < len && buf[j] == '(') {
                        u64 ps = j + 1, pe = ps;
                        while (pe < len && buf[pe] != ')' && buf[pe] != '\n') pe++;
                        if (pe < len && buf[pe] == ')') {
                            if (gs_span_list_has_ident(buf, ps, pe, "argc") &&
                                gs_span_list_has_ident(buf, ps, pe, "argv")) {
                                return 1;
                            }
                        }
                        i = (pe < len) ? pe + 1 : len;
                        continue;
                    }
                }
            }
            continue;
        }
        i++;
    }
    return 0;
}

static const char *ef_apply_to_det_bundle(const char *src, const char *compile_src,
                                          char *bundle_path, u64 bundle_cap,
                                          int *has_temp, i32 *out_ef_mask,
                                          int *out_has_fs, int *out_saw_getdents64,
                                          int cli_entry) {
    const u8 *ef_in = 0;
    u64 ef_in_len = 0;
    if (*has_temp) {
        ef_in = g_bundle_buf;
        ef_in_len = g_bundle_len;
    } else if (read_file_raw(src, g_bundle_buf, IMP_BUNDLE_CAP, &ef_in_len) == 0) {
        ef_in = g_bundle_buf;
        g_bundle_len = ef_in_len;
    }
    if (!ef_in || ef_in_len == 0) return compile_src;
    u64 ef_out_len = 0;
    i32 ef_mask = 0;
    g_ef_saw_getdents64 = 0;
    int ef_rc = ef_check_and_lower_source(ef_in, ef_in_len, &ef_out_len, src, *has_temp, &ef_mask);
    if (ef_rc < 0) {
        if (*has_temp) gs_sys_unlink(bundle_path);
        gs_sys_exit_group(1);
    }
    if (ef_rc == 0 && cli_entry) {
        static const char pure_hdr[] = "effect(exit_group)\n";
        u64 hlen = sizeof(pure_hdr) - 1;
        if (ef_in_len + hlen <= IMP_BUNDLE_CAP) {
            gs_mem_copy(g_rv_out_buf, pure_hdr, hlen);
            gs_mem_copy(g_rv_out_buf + hlen, ef_in, ef_in_len);
            ef_out_len = hlen + ef_in_len;
            ef_rc = 1;
        }
    }
    if (out_ef_mask) *out_ef_mask = ef_mask;
    if (out_has_fs) *out_has_fs = (ef_mask & (EF_FS_RO | EF_FS_RW)) ? 1 : 0;
    if (out_saw_getdents64) *out_saw_getdents64 = g_ef_saw_getdents64;
    if (ef_rc == 1) {
        if (!*has_temp) {
            i64 pid = gs_sys_getpid();
            Arena pa;
            gs_arena_init(&pa, (u8 *)bundle_path, bundle_cap - 1);
            i64 mk = gs_sys_mkdir(CACHE_DIR, 0700);
            if (mk == 0 || mk == -17) {
                gs_arena_append_cstr(&pa, ".gs-cache/.driver_ef_");
            } else {
                gs_arena_append_cstr(&pa, "/tmp/.gs_driver_ef_");
            }
            gs_arena_append_i64_dec(&pa, pid);
            gs_arena_append_cstr(&pa, ".gs");
            bundle_path[pa.pos] = 0;
        }
        gs_sys_unlink(bundle_path);
        i64 bfd = gs_sys_openat_safe_create(AT_FDCWD, bundle_path, 0600);
        if (bfd < 0) {
            emit_gs_err("E_IO_WRITE", bundle_path, 1, 1, "check_cache_dir_permissions");
            gs_sys_exit_group(1);
        }
        i64 wr = gs_sys_write_all(bfd, g_rv_out_buf, ef_out_len);
        gs_sys_close(bfd);
        if (wr < 0) {
            gs_sys_unlink(bundle_path);
            emit_gs_err("E_IO_WRITE", bundle_path, 1, 1, "check_disk_space");
            gs_sys_exit_group(1);
        }
        gs_mem_copy(g_bundle_buf, g_rv_out_buf, ef_out_len);
        g_bundle_len = ef_out_len;
        *has_temp = 1;
        return bundle_path;
    }
    return compile_src;
}

static void cmd_compile(int argc, char **argv, char **envp) {
    if (argc < 4) {
        if (g_diag_json) { emit_gs_err("E_USAGE", "--compile", 1, 1, "usage_compile_src_out_flags"); gs_sys_exit_group(2); }
        static const char u[] = "Usage: gs --compile <src.gs> <out.elf> [flags...]\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        gs_sys_exit_group(2);
    }
    const char *src = argv[2];
    const char *out = argv[3];
    const char *ordinal = "-1";
    const char *regions = "1";
    const char *scalars = "0";
    const char *bool_mask = "0";
    const char *geo = "32,0,0";
    int result_scalar = 1;
    int zero_owned = 0;
    int isolate = 1;
    int cli_entry = 0;
    int explicit_isolate = 0;
    int explicit_cli = 0;
    int explicit_regions = 0;
    int explicit_geo = 0;
    int explicit_result_scalar = 0;
    int wide_rpc = 0;
    int sys_fs_dir = 0;
    int sys_crypto = 0;
    int resolve_imports = 1;
    int emit_bpf_info = 0;
    int sandbox_landlock = gs_env_is_one(envp, "GS_SANDBOX_LANDLOCK");
    i32 effect_mask = 0;
    const char *deps[256];
    int dep_cnt = 0;
    const char *gen_dir = env_find(envp, "GS_SELFHOST_GEN_DIR");
    if (!gen_dir || !gen_dir[0]) gen_dir = GEN_DIR;

    for (int i = 4; i < argc; i++) {
        if (str_eq(argv[i], "--ordinal") && i + 1 < argc) { ordinal = argv[++i]; }
        else if (str_eq(argv[i], "--regions") && i + 1 < argc) { regions = argv[++i]; explicit_regions = 1; }
        else if (str_eq(argv[i], "--scalars") && i + 1 < argc) { scalars = argv[++i]; }
        else if (str_eq(argv[i], "--bool-mask") && i + 1 < argc) { bool_mask = argv[++i]; }
        else if (str_eq(argv[i], "--geo") && i + 1 < argc) { geo = argv[++i]; explicit_geo = 1; }
        else if (str_eq(argv[i], "--scalar-result")) { result_scalar = 1; explicit_result_scalar = 1; }
        else if (str_eq(argv[i], "--region-result")) { result_scalar = 0; explicit_result_scalar = 1; }
        else if (str_eq(argv[i], "--zero-owned")) { zero_owned = 1; }
        else if (str_eq(argv[i], "--no-isolate")) { isolate = 0; explicit_isolate = 1; }
        else if (str_eq(argv[i], "--isolate")) { isolate = 1; explicit_isolate = 1; }
        else if (str_eq(argv[i], "--cli")) { cli_entry = 1; explicit_cli = 1; }
        else if (str_eq(argv[i], "--no-cli")) { cli_entry = 0; explicit_cli = 1; }
        else if (str_eq(argv[i], "--wide-rpc")) { wide_rpc = 1; }
        else if (str_eq(argv[i], "--sys-fs-dir")) { sys_fs_dir = 1; }
        else if (str_eq(argv[i], "--sys-crypto")) { sys_crypto = 1; }
        else if (str_eq(argv[i], "--emit-bpf-info")) { emit_bpf_info = 1; }
        else if (str_eq(argv[i], "--sandbox-landlock")) { sandbox_landlock = 1; }
        else if (str_eq(argv[i], "--landlock-ro") && i + 1 < argc) { i++; sandbox_landlock = 1; }
        else if (str_eq(argv[i], "--no-imports")) { resolve_imports = 0; }
        else if (str_eq(argv[i], "--gen-dir") && i + 1 < argc) { gen_dir = argv[++i]; }
        else if (str_eq(argv[i], "--legacy-gen")) { gen_dir = "src/generated"; }
        else if (str_eq(argv[i], "--json") || str_eq(argv[i], "--diag-json")) { g_diag_json = 1; }
        else if (str_eq(argv[i], "--dep") && i + 1 < argc) {
            if (dep_cnt >= 256) {
                emit_gs_err("E_DEP_LIMIT", argv[i + 1], 1, 1, "max_256_explicit_deps");
                gs_sys_exit_group(1);
            }
            deps[dep_cnt++] = argv[++i];
        }
        else { gs_sys_exit_group(42); }
    }
    if (env_is_one(envp, "GS_NO_FAST_LAUNCHER")) {
        gs_sys_exit_group(42);
    }

    if (!file_exists_nofollow(src)) {
        emit_gs_err("E_MISSING_FILE", src, 1, 1, "check_source_file_path");
        gs_sys_exit_group(1);
    }
    for (int i = 0; i < dep_cnt; i++) {
        if (!file_exists_nofollow(deps[i])) {
            emit_gs_err("E_MISSING_DEP", deps[i], 1, 1, "verify_dep_path_or_gs_build");
            gs_sys_exit_group(1);
        }
    }

    char bundle_path[IMP_MAX_PATH];
    int has_temp = 0;
    const char *compile_src = bundle_stage_source(src, deps, dep_cnt, resolve_imports,
                                                  gen_dir, envp, bundle_path,
                                                  sizeof(bundle_path), &has_temp, -1);

    /* Bounded iterative lowering for recursive functions (Plan Point 3.4) */
    compile_src = rec_apply_to_bundle(src, compile_src, bundle_path, sizeof(bundle_path), &has_temp);

    /* Zero-cost compile-time lowering for `record` / `view` / bitfields */
    {
        const u8 *rv_in = 0;
        u64 rv_in_len = 0;
        if (has_temp) {
            rv_in = g_bundle_buf;
            rv_in_len = g_bundle_len;
        } else if (read_file_raw(src, g_bundle_buf, IMP_BUNDLE_CAP, &rv_in_len) == 0) {
            rv_in = g_bundle_buf;
        }
        if (rv_in && rv_in_len > 0) {
            u64 rv_out_len = 0;
            int rv_rc = rv_lower_source(rv_in, rv_in_len, &rv_out_len, src, has_temp);
            if (rv_rc < 0) {
                if (has_temp) gs_sys_unlink(bundle_path);
                gs_sys_exit_group(1);
            }
            if (rv_rc == 1) {
                if (!has_temp) {
                    i64 pid = gs_sys_getpid();
                    Arena pa;
                    gs_arena_init(&pa, (u8 *)bundle_path, sizeof(bundle_path) - 1);
                    i64 mk = gs_sys_mkdir(CACHE_DIR, 0700);
                    if (mk == 0 || mk == -17) {
                        gs_arena_append_cstr(&pa, ".gs-cache/.driver_rv_");
                    } else {
                        gs_arena_append_cstr(&pa, "/tmp/.gs_driver_rv_");
                    }
                    gs_arena_append_i64_dec(&pa, pid);
                    gs_arena_append_cstr(&pa, ".gs");
                    bundle_path[pa.pos] = 0;
                }
                gs_sys_unlink(bundle_path);
                i64 bfd = gs_sys_openat_safe_create(AT_FDCWD, bundle_path, 0600);
                if (bfd < 0) {
                    emit_gs_err("E_IO_WRITE", bundle_path, 1, 1, "check_cache_dir_permissions");
                    gs_sys_exit_group(1);
                }
                i64 wr = gs_sys_write_all(bfd, g_rv_out_buf, rv_out_len);
                gs_sys_close(bfd);
                if (wr < 0) {
                    gs_sys_unlink(bundle_path);
                    emit_gs_err("E_IO_WRITE", bundle_path, 1, 1, "check_disk_space");
                    gs_sys_exit_group(1);
                }
                gs_mem_copy(g_bundle_buf, g_rv_out_buf, rv_out_len);
                g_bundle_len = rv_out_len;
                compile_src = bundle_path;
                has_temp = 1;
            }
        }
    }

    /* Typed effect(...) check + call-graph BPF mask derivation */
    {
        const u8 *ef_in = 0;
        u64 ef_in_len = 0;
        if (has_temp) {
            ef_in = g_bundle_buf;
            ef_in_len = g_bundle_len;
        } else if (read_file_raw(src, g_bundle_buf, IMP_BUNDLE_CAP, &ef_in_len) == 0) {
            ef_in = g_bundle_buf;
            g_bundle_len = ef_in_len;
        }
        if (ef_in && ef_in_len > 0) {
            if (!explicit_cli && !cli_entry && !explicit_regions && !explicit_result_scalar &&
                !explicit_geo && gs_src_has_zero_arg_main(ef_in, ef_in_len)) {
                cli_entry = 1;
                regions = "0";
                scalars = "0";
            }
            u64 ef_out_len = 0;
            g_ef_saw_getdents64 = 0;
            int ef_rc = ef_check_and_lower_source(ef_in, ef_in_len, &ef_out_len, src, has_temp, &effect_mask);
            if (ef_rc < 0) {
                if (has_temp) gs_sys_unlink(bundle_path);
                gs_sys_exit_group(1);
            }
            if (ef_rc == 0 && cli_entry) {
                static const char pure_hdr[] = "effect(exit_group)\n";
                u64 hlen = sizeof(pure_hdr) - 1;
                if (ef_in_len + hlen <= IMP_BUNDLE_CAP) {
                    gs_mem_copy(g_rv_out_buf, pure_hdr, hlen);
                    gs_mem_copy(g_rv_out_buf + hlen, ef_in, ef_in_len);
                    ef_out_len = hlen + ef_in_len;
                    ef_rc = 1;
                }
            }
            if (ef_rc == 1) {
                if (!has_temp) {
                    i64 pid = gs_sys_getpid();
                    Arena pa;
                    gs_arena_init(&pa, (u8 *)bundle_path, sizeof(bundle_path) - 1);
                    i64 mk = gs_sys_mkdir(CACHE_DIR, 0700);
                    if (mk == 0 || mk == -17) {
                        gs_arena_append_cstr(&pa, ".gs-cache/.driver_ef_");
                    } else {
                        gs_arena_append_cstr(&pa, "/tmp/.gs_driver_ef_");
                    }
                    gs_arena_append_i64_dec(&pa, pid);
                    gs_arena_append_cstr(&pa, ".gs");
                    bundle_path[pa.pos] = 0;
                }
                gs_sys_unlink(bundle_path);
                i64 bfd = gs_sys_openat_safe_create(AT_FDCWD, bundle_path, 0600);
                if (bfd < 0) {
                    emit_gs_err("E_IO_WRITE", bundle_path, 1, 1, "check_cache_dir_permissions");
                    gs_sys_exit_group(1);
                }
                i64 wr = gs_sys_write_all(bfd, g_rv_out_buf, ef_out_len);
                gs_sys_close(bfd);
                if (wr < 0) {
                    gs_sys_unlink(bundle_path);
                    emit_gs_err("E_IO_WRITE", bundle_path, 1, 1, "check_disk_space");
                    gs_sys_exit_group(1);
                }
                gs_mem_copy(g_bundle_buf, g_rv_out_buf, ef_out_len);
                g_bundle_len = ef_out_len;
                compile_src = bundle_path;
                has_temp = 1;
            }
        }
    }
    /* Auto-detect CLI mode when main(argc, argv) or effect(proc|fs_ro|fs_rw) is declared
     * (lattice atoms: proc, fs_ro, fs_rw; network atoms: net_tcp, net_udp)
     * and the caller did not explicitly override --cli/--no-cli or --isolate/--no-isolate.
     * Frame/ABI gates (no main(argc, argv) and no proc/fs_ro/fs_rw effect) stay unchanged. */
    if (g_saw_std_kit) {
        if (!explicit_cli) cli_entry = 1;
        if (!explicit_regions) regions = "0";
        if (!explicit_isolate) isolate = 0;
        if (!explicit_result_scalar) result_scalar = 1;
    }
    if (((effect_mask & (EF_FS_RO | EF_FS_RW | EF_PROC)) != 0) ||
        gs_src_has_cli_trigger(g_bundle_buf, g_bundle_len)) {
        if (!explicit_cli) cli_entry = 1;
        if (!explicit_isolate) isolate = 0;
    }
    if (!explicit_cli && !cli_entry && !explicit_regions &&
        gs_src_has_pure_main(g_bundle_buf, g_bundle_len)) {
        static const char note[] =
            "note: pure fn main() compiled in frame-ABI mode (--no-cli); "
            "pass --cli --regions 0 --scalars 0 (or import \"std/kit\") for standalone execution\n";
        gs_sys_write_all(2, note, sizeof(note) - 1);
    }
    char effect_mask_str[16];
    {
        Arena ma;
        gs_arena_init(&ma, (u8 *)effect_mask_str, sizeof(effect_mask_str) - 1);
        gs_arena_append_i64_dec(&ma, (i64)effect_mask);
        effect_mask_str[ma.pos] = 0;
    }

    char ordinal_buf[32];
    if (has_temp && g_bundle_pre_fn_cnt > 0) {
        int ok_ord = 0;
        i64 ord_val = parse_i64_dec(ordinal, &ok_ord);
        if (ok_ord && ord_val >= 0) {
            Arena oa;
            gs_arena_init(&oa, (u8 *)ordinal_buf, sizeof(ordinal_buf) - 1);
            gs_arena_append_i64_dec(&oa, ord_val + g_bundle_pre_fn_cnt);
            ordinal_buf[oa.pos] = 0;
            ordinal = ordinal_buf;
        }
    }

    if (!LAUNCHER_PATH[0] || sys_access(LAUNCHER_PATH, 1) != 0) {
        emit_gs_err("E_MISSING_STAGE", LAUNCHER_PATH[0] ? LAUNCHER_PATH : "gs_launcher_p2.elf", 1, 1, "run_from_repo_or_set_GS_LAUNCHER_PATH");
        gs_sys_exit_group(1);
    }
    char *av[24];
    int n = 0;
    av[n++] = (char *)LAUNCHER_PATH;
    av[n++] = (char *)compile_src;
    av[n++] = (char *)out;
    av[n++] = (char *)"--ordinal";
    av[n++] = (char *)ordinal;
    av[n++] = (char *)"--regions";
    av[n++] = (char *)regions;
    av[n++] = (char *)"--scalars";
    av[n++] = (char *)scalars;
    av[n++] = (char *)"--bool-mask";
    av[n++] = (char *)bool_mask;
    av[n++] = (char *)"--geo";
    av[n++] = (char *)geo;
    av[n++] = (char *)(result_scalar ? "--scalar-result" : "--region-result");
    if (zero_owned) av[n++] = (char *)"--zero-owned";
    if (!isolate) av[n++] = (char *)"--no-isolate";
    if (g_ef_saw_getdents64 && (effect_mask & (EF_FS_RO | EF_FS_RW))) sys_fs_dir = 1;
    if (sys_fs_dir && !(effect_mask & (EF_FS_RO | EF_FS_RW))) {
        emit_gs_err("E_EFFECT_MISSING", src, 1, 1, "--sys-fs-dir_requires_effect_fs_ro_or_fs_rw_rc_-205");
        gs_sys_exit_group(51);
    }
    if (cli_entry) av[n++] = (char *)"--cli";
    if (wide_rpc) av[n++] = (char *)"--wide-rpc";
    if (sys_fs_dir) av[n++] = (char *)"--sys-fs-dir";
    if (sys_crypto) av[n++] = (char *)"--sys-crypto";
    if (effect_mask != 0) { av[n++] = (char *)"--effect-mask"; av[n++] = effect_mask_str; }
    av[n] = 0;

    char env_gen_buf[300];
    static const char pfx[] = "GS_SELFHOST_GEN_DIR=";
    u64 pl = gs_cstr_len(pfx);
    u64 gl = gs_cstr_len(gen_dir);
    if (pl + gl + 1 > sizeof(env_gen_buf)) {
        if (has_temp) gs_sys_unlink(bundle_path);
        gs_sys_exit_group(1);
    }
    gs_mem_copy((u8 *)env_gen_buf, (const u8 *)pfx, pl);
    gs_mem_copy((u8 *)(env_gen_buf + pl), (const u8 *)gen_dir, gl);
    env_gen_buf[pl + gl] = 0;

    char *ep[3] = { (char *)ENV_PATH, env_gen_buf, 0 };
    int rc = run_launcher_capture_err(av, ep);
    if (has_temp) gs_sys_unlink(bundle_path);
    if (rc != 0) {
        if (has_temp) {
            report_launcher_err(src, g_bundle_buf, g_bundle_len, 1);
        } else {
            u64 slen = 0;
            if (read_file_raw(src, g_file_buf, MAX_FILE_BYTES, &slen) == 0) {
                report_launcher_err(src, g_file_buf, slen, 0);
            } else {
                report_launcher_err(src, 0, 0, 0);
            }
        }
        gs_sys_exit_group(1);
    }
    if (emit_bpf_info && isolate) ef_emit_bpf_info(effect_mask);
    if (emit_bpf_info && sandbox_landlock) {
        i64 ll_abi = gs_landlock_probe_abi();
        gs_emit_landlock_status(1, ll_abi, "ENFORCED", ll_abi >= 1 ? "PASS" : "UNSUPPORTED");
    }
    gs_sys_exit_group(0);
}

static void copy_cstr_lim(char *dst, u64 cap, const char *src) {
    u64 n = gs_cstr_len(src);
    if (n + 1 > cap) { dst[0] = 0; return; }
    gs_mem_copy((u8 *)dst, (const u8 *)src, n);
    dst[n] = 0;
}

static int dirname_inplace(char *path) {
    u64 n = gs_cstr_len(path);
    while (n > 1 && path[n - 1] == '/') { path[--n] = 0; }
    while (n > 0 && path[n - 1] != '/') n--;
    if (n == 0) { path[0] = '.'; path[1] = 0; return 0; }
    if (n == 1) { path[1] = 0; return 1; }
    path[n - 1] = 0;
    return 1;
}

static void init_runtime_paths(char **envp) {
    g_launcher_path[0] = 0;
    g_gen_dir[0] = 0;
    g_env_gen[0] = 0;
    g_exe_root_dir[0] = 0;

    char exe_buf[512];
    char dir1[512];
    char dir2[512];
    int has_exe_parent = 0;
    i64 rlen = sys_readlink("/proc/self/exe", exe_buf, sizeof(exe_buf) - 1);
    if (rlen > 0 && rlen < (i64)(sizeof(exe_buf) - 1)) {
        exe_buf[rlen] = 0;
        copy_cstr_lim(dir1, sizeof(dir1), exe_buf);
        dirname_inplace(dir1);
        copy_cstr_lim(dir2, sizeof(dir2), dir1);
        if (dirname_inplace(dir2)) {
            has_exe_parent = 1;
            copy_cstr_lim(g_exe_root_dir, sizeof(g_exe_root_dir), dir2);
            dirname_inplace(g_exe_root_dir);
        }
    }

    const char *env_lnch = env_find(envp, "GS_LAUNCHER_PATH");
    if (env_lnch && env_lnch[0]) {
        /* Explicit env override: fail closed if missing/non-executable */
        copy_cstr_lim(g_launcher_path, sizeof(g_launcher_path), env_lnch);
        if (sys_access(g_launcher_path, 1) != 0) {
            emit_gs_err("E_LAUNCHER_MISSING", g_launcher_path, 1, 1, "check_GS_LAUNCHER_PATH");
            gs_sys_exit_group(1);
        }
    } else {
        const char *l_cands[8]; int nl = 0;
        char c_exe_s[512] = {0}, c_exe_1[512] = {0}, c_exe_2[512] = {0}, c_root_cas[512] = {0}, c_root_st[512] = {0};
        l_cands[nl++] = ".gs-cache/cas/gs_launcher_p2.elf";
        if (has_exe_parent) { join_path(c_exe_s, sizeof(c_exe_s), dir1, "stages/gs_launcher_p2.elf"); if (c_exe_s[0]) l_cands[nl++] = c_exe_s; }
        if (g_exe_root_dir[0]) {
            join_path(c_root_cas, sizeof(c_root_cas), g_exe_root_dir, ".gs-cache/cas/gs_launcher_p2.elf"); if (c_root_cas[0]) l_cands[nl++] = c_root_cas;
            join_path(c_root_st, sizeof(c_root_st), g_exe_root_dir, "bootstrap/stages/gs_launcher_p2.elf"); if (c_root_st[0]) l_cands[nl++] = c_root_st;
        }
        l_cands[nl++] = "bootstrap/stages/gs_launcher_p2.elf";
        if (has_exe_parent) {
            join_path(c_exe_1, sizeof(c_exe_1), dir1, "gs_launcher_p2.elf"); if (c_exe_1[0]) l_cands[nl++] = c_exe_1;
            join_path(c_exe_2, sizeof(c_exe_2), dir2, "bin/gs_launcher_p2.elf"); if (c_exe_2[0]) l_cands[nl++] = c_exe_2;
        }
        l_cands[nl++] = DEFAULT_LAUNCHER_PATH;
        copy_cstr_lim(g_launcher_path, sizeof(g_launcher_path), "bootstrap/stages/gs_launcher_p2.elf");
        for (int i = 0; i < nl; i++) {
            if (l_cands[i] && l_cands[i][0] && sys_access(l_cands[i], 1) == 0) { copy_cstr_lim(g_launcher_path, sizeof(g_launcher_path), l_cands[i]); break; }
        }
    }

    const char *env_gd = env_find(envp, "GS_SELFHOST_GEN_DIR");
    if (env_gd && env_gd[0]) {
        copy_cstr_lim(g_gen_dir, sizeof(g_gen_dir), env_gd);
    } else {
        const char *g_cands[7]; int ng = 0;
        char g_exe_s[512] = {0}, g_exe_2[512] = {0}, g_root_cas[512] = {0}, g_root_st[512] = {0};
        g_cands[ng++] = ".gs-cache/cas";
        if (has_exe_parent) { join_path(g_exe_s, sizeof(g_exe_s), dir1, "stages"); if (g_exe_s[0]) g_cands[ng++] = g_exe_s; }
        if (g_exe_root_dir[0]) {
            join_path(g_root_cas, sizeof(g_root_cas), g_exe_root_dir, ".gs-cache/cas"); if (g_root_cas[0]) g_cands[ng++] = g_root_cas;
            join_path(g_root_st, sizeof(g_root_st), g_exe_root_dir, "bootstrap/stages"); if (g_root_st[0]) g_cands[ng++] = g_root_st;
        }
        g_cands[ng++] = "bootstrap/stages";
        if (has_exe_parent) { join_path(g_exe_2, sizeof(g_exe_2), dir2, "gen"); if (g_exe_2[0]) g_cands[ng++] = g_exe_2; }
        g_cands[ng++] = DEFAULT_GEN_DIR;
        copy_cstr_lim(g_gen_dir, sizeof(g_gen_dir), "bootstrap/stages");
        char probe[512];
        for (int i = 0; i < ng; i++) {
            join_path(probe, sizeof(probe), g_cands[i], "native-source-inventory-builder-linux.elf");
            if (probe[0] && sys_access(probe, 0) == 0) { copy_cstr_lim(g_gen_dir, sizeof(g_gen_dir), g_cands[i]); break; }
        }
    }

    static const char pfx[] = "GS_SELFHOST_GEN_DIR=";
    u64 pl = gs_cstr_len(pfx);
    u64 gl = gs_cstr_len(g_gen_dir);
    if (pl + gl + 1 <= sizeof(g_env_gen)) {
        gs_mem_copy((u8 *)g_env_gen, (const u8 *)pfx, pl);
        gs_mem_copy((u8 *)(g_env_gen + pl), (const u8 *)g_gen_dir, gl);
        g_env_gen[pl + gl] = 0;
    }
}


/* ============================================================================
 * Unified Semantic Symbol Graph Agent Loop & Cached Zero-Libc Build/Run/Test
 *   gs query <file.gs> <symbol>
 *   gs patch <file.gs> <symbol> <expect_sha256> <repl.gs> [--out <out.elf>] [flags...]
 *   gs dedup [args...]
 *   gs build <src.gs> <out.elf> [flags...]
 *   gs run   <src.gs> [flags...]
 *   gs test  <src.gs> [flags...]
 * ============================================================================ */

static int run_child_wait(const char *path, char *const argv[], char *const envp[], int *exit_code) {
    i64 pid = gs_sys_fork();
    if (pid < 0) return -1;
    if (pid == 0) {
        gs_sys_execve(path, argv, envp);
        gs_sys_exit_group(127);
    }
    i32 wstatus = 0;
    while (gs_sys_wait4(pid, &wstatus, 0, 0) < 0) {}
    if ((wstatus & 0x7f) != 0) {
        if (exit_code) *exit_code = 128 + (wstatus & 0x7f);
        return -1;
    }
    int ec = (wstatus >> 8) & 0xff;
    if (exit_code) *exit_code = ec;
    return ec;
}

static int resolve_sibling_tool(char *out, u64 cap, const char *env_key,
                                const char *rel_repo, const char *rel_self, char **envp) {
    const char *ov = env_find(envp, env_key);
    if (ov && ov[0]) {
        copy_cstr_lim(out, cap, ov);
        return (sys_access(out, 1) == 0) ? 0 : -1;
    }
    if (g_exe_root_dir[0]) {
        join_path(out, cap, g_exe_root_dir, rel_repo);
        if (out[0] && sys_access(out, 1) == 0) return 0;
        join_path(out, cap, g_exe_root_dir, rel_self);
        if (out[0] && sys_access(out, 1) == 0) return 0;
    }
    copy_cstr_lim(out, cap, rel_repo);
    if (out[0] && sys_access(out, 1) == 0) return 0;
    return -1;
}

static int compute_build_cache_key(const char *src, const char *gen_dir, int argc, char **argv,
                                   int flag_start, char **envp, char hex16[17]) {
    g_mod_cnt = 0;
    g_order_cnt = 0;
    g_entry_had_imports = 0;
    g_saw_std_kit = 0;
    g_lmap_cnt = 0;
    if (resolve_visit(src, "", src, 1, 1, 1, 0, gen_dir, envp) != 0) {
        return -1;
    }
    static u8 keybuf[65536];
    Arena ka;
    gs_arena_init(&ka, keybuf, sizeof(keybuf));
    u8 d[32];
    char h[65];
    u64 fsz = 0;
    if (g_order_cnt > 0) {
        for (int i = 0; i < g_order_cnt; i++) {
            const char *mp = g_mod_tab[g_order[i]].path;
            if (read_file_and_hash(mp, g_file_buf, MAX_FILE_BYTES, &fsz, d, h) != 0) return -1;
            gs_arena_append_cstr(&ka, mp);
            gs_arena_append_bytes(&ka, d, 32);
        }
    } else {
        if (read_file_and_hash(src, g_file_buf, MAX_FILE_BYTES, &fsz, d, h) != 0) return -1;
        gs_arena_append_cstr(&ka, src);
        gs_arena_append_bytes(&ka, d, 32);
    }
    for (int i = flag_start; i < argc; i++) {
        gs_arena_append_u8(&ka, 0);
        gs_arena_append_cstr(&ka, argv[i]);
    }
    u8 final_d[32];
    u8 final_h[64];
    gs_sha256(ka.base, ka.pos, final_d);
    gs_hex_encode(final_d, 32, final_h);
    for (int k = 0; k < 16; k++) hex16[k] = (char)final_h[k];
    hex16[16] = 0;
    return 0;
}

static int copy_file_raw(const char *from, const char *to) {
    u64 sz = 0;
    u8 d[32];
    char h[65];
    if (read_file_and_hash(from, g_file_buf, MAX_FILE_BYTES, &sz, d, h) != 0) return -1;
    char tmp[IMP_MAX_PATH];
    append_suffix(tmp, sizeof(tmp), to, ".tmp");
    gs_sys_unlink(tmp);
    i64 fd = gs_sys_openat_safe_create(AT_FDCWD, tmp, 0755);
    if (fd < 0) return -1;
    i64 w = gs_sys_write_all(fd, g_file_buf, sz);
    gs_sys_close(fd);
    if (w < 0) {
        gs_sys_unlink(tmp);
        return -1;
    }
    if (gs_sys_rename(tmp, to) < 0) {
        gs_sys_unlink(tmp);
        return -1;
    }
    return 0;
}

static int cached_build_to(const char *src, const char *out_elf, int argc, char **argv,
                           int flag_start, char **envp, char key16[17], int *cache_hit, i64 *elapsed_ms) {
    i64 t0 = now_ms();
    const char *gen_dir = env_find(envp, "GS_SELFHOST_GEN_DIR");
    if (!gen_dir || !gen_dir[0]) gen_dir = GEN_DIR;
    if (!file_exists_nofollow(src)) {
        emit_gs_err("E_MISSING_FILE", src, 1, 1, "check_source_file_path");
        return -1;
    }
    if (compute_build_cache_key(src, gen_dir, argc, argv, flag_start, envp, key16) != 0) {
        return -1;
    }
    gs_sys_mkdir(CACHE_DIR, 0700);
    gs_sys_mkdir(".gs-cache/sym", 0700);
    char cache_path[IMP_MAX_PATH];
    Arena ca;
    gs_arena_init(&ca, (u8 *)cache_path, sizeof(cache_path) - 1);
    gs_arena_append_cstr(&ca, ".gs-cache/sym/");
    gs_arena_append_cstr(&ca, key16);
    gs_arena_append_cstr(&ca, ".elf");
    cache_path[ca.pos] = 0;

    if (file_exists_nofollow(cache_path)) {
        u64 sz = 0;
        u8 d[32];
        char h[65];
        if (read_file_and_hash(cache_path, g_file_buf, MAX_FILE_BYTES, &sz, d, h) == 0 &&
            verify_elf64_zero_libc(g_file_buf, sz)) {
            if (!str_eq(cache_path, out_elf)) {
                if (copy_file_raw(cache_path, out_elf) != 0) return -1;
            }
            if (cache_hit) *cache_hit = 1;
            if (elapsed_ms) *elapsed_ms = now_ms() - t0;
            return 0;
        }
    }

    char self_exe[IMP_MAX_PATH];
    i64 sl = sys_readlink("/proc/self/exe", self_exe, sizeof(self_exe) - 1);
    if (sl <= 0) return -1;
    self_exe[sl] = 0;

    char *cv[40];
    int n = 0;
    cv[n++] = self_exe;
    cv[n++] = (char *)"--compile";
    cv[n++] = (char *)src;
    cv[n++] = cache_path;
    for (int i = flag_start; i < argc && n < 39; i++) cv[n++] = argv[i];
    cv[n] = 0;

    int ec = 0;
    if (run_child_wait(self_exe, cv, envp, &ec) != 0 || ec != 0) return -1;
    if (!str_eq(cache_path, out_elf)) {
        if (copy_file_raw(cache_path, out_elf) != 0) return -1;
    }
    if (cache_hit) *cache_hit = 0;
    if (elapsed_ms) *elapsed_ms = now_ms() - t0;
    return 0;
}

static void cmd_symgraph_query(int argc, char **argv, char **envp) {
    if (argc < 4) {
        static const char u[] = "Usage: gs query <file.gs> <symbol>\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        gs_sys_exit_group(2);
    }
    char qbin[IMP_MAX_PATH];
    if (resolve_sibling_tool(qbin, sizeof(qbin), "GS_QUERY_BIN",
                             "selfhost-pure-gs/gates/symbol-store/gs_symbol_query_core.elf",
                             "selfhost-pure-gs/gates/symbol-store/gs_symbol_query_core.elf",
                             envp) != 0) {
        emit_gs_err("E_QUERY_BIN_MISSING", qbin, 1, 1, "build_gs_symbol_query_core");
        gs_sys_exit_group(1);
    }
    char *av[5];
    av[0] = qbin;
    av[1] = (char *)"query";
    av[2] = argv[2];
    av[3] = argv[3];
    av[4] = 0;
    gs_sys_execve(qbin, av, envp);
    gs_sys_exit_group(127);
}

static int lazy_build_cli_tool(const char *self_exe, const char *src, const char *out_elf, char **envp) {
    if (file_exists_nofollow(out_elf)) return 0;
    char *cv[12];
    int n = 0;
    cv[n++] = (char *)self_exe;
    cv[n++] = (char *)"--det-compile";
    cv[n++] = (char *)src;
    cv[n++] = (char *)out_elf;
    cv[n++] = (char *)"--cli";
    cv[n++] = (char *)"--regions";
    cv[n++] = (char *)"0";
    cv[n++] = (char *)"--scalars";
    cv[n++] = (char *)"0";
    cv[n] = 0;
    i64 pid = gs_sys_fork();
    if (pid < 0) return -1;
    if (pid == 0) {
        gs_sys_dup2(2, 1);
        gs_sys_execve(self_exe, cv, envp);
        gs_sys_exit_group(127);
    }
    i32 wstatus = 0;
    i64 wr = gs_sys_wait4(pid, &wstatus, 0, 0);
    if (wr < 0) return -1;
    int ec = (wstatus & 0x7f) == 0 ? ((wstatus >> 8) & 0xff) : -1;
    if (ec != 0) return -1;
    return file_exists_nofollow(out_elf) ? 0 : -1;
}

static int concat_two_files(const char *a, const char *b, const char *out) {
    i64 fd_out = gs_sys_openat_safe_create(AT_FDCWD, out, 0644);
    if (fd_out < 0) return -1;
    const char *srcs[2] = { a, b };
    u8 buf[4096];
    int ok = 0;
    for (int s = 0; s < 2; s++) {
        i64 fd_in = gs_sys_openat_ro_nofollow(AT_FDCWD, srcs[s]);
        if (fd_in < 0) { ok = -1; break; }
        for (;;) {
            i64 r = gs_sys_read(fd_in, buf, sizeof(buf));
            if (r < 0) { ok = -1; break; }
            if (r == 0) break;
            if (gs_sys_write_all(fd_out, buf, (u64)r) < 0) { ok = -1; break; }
        }
        gs_sys_close(fd_in);
        if (ok != 0) break;
    }
    gs_sys_close(fd_out);
    if (ok != 0) gs_sys_unlink(out);
    return ok;
}

static void cmd_xray_map(int argc, char **argv, char **envp, int mode) {
    if ((mode == 2 && argc < 4) || (mode != 2 && argc < 3)) {
        static const char u_map[] = "Usage: gs map|xray <file1.gs> [file2.gs ...]\n";
        static const char u_imp[] = "Usage: gs impact <target_fn> <file1.gs> [file2.gs ...]\n";
        if (mode == 2) gs_sys_write_all(2, u_imp, sizeof(u_imp) - 1);
        else gs_sys_write_all(2, u_map, sizeof(u_map) - 1);
        gs_sys_exit_group(2);
    }
    char xbin[IMP_MAX_PATH];
    if (resolve_sibling_tool(xbin, sizeof(xbin), "GS_XRAY_MAP_BIN",
                             "scripts/pure-gs/gs_xray_map.elf",
                             "scripts/pure-gs/gs_xray_map.elf",
                             envp) != 0) {
        static const char lazy_bin[] = "/tmp/.gs_xray_map_lazy.elf";
        if (lazy_build_cli_tool(argv[0], "scripts/pure-gs/gs_xray_map.gs", lazy_bin, envp) != 0) {
            emit_gs_err("E_XRAY_MAP_BIN_MISSING", xbin, 1, 1, "build_gs_xray_map");
            gs_sys_exit_group(1);
        }
        cstr_copy(xbin, sizeof(xbin), lazy_bin);
    }
    char *av[256];
    int n = 0;
    av[n++] = xbin;
    if (mode == 2) {
        av[n++] = (char *)"impact";
        av[n++] = (char *)"0";
        av[n++] = argv[3];
        av[n++] = argv[2];
        for (int i = 3; i < argc && n < 255; i++) av[n++] = argv[i];
    } else {
        av[n++] = (char *)"map";
        av[n++] = (mode == 1) ? (char *)"1" : (char *)"0";
        av[n++] = argv[2];
        av[n++] = (char *)"-";
        for (int i = 2; i < argc && n < 255; i++) av[n++] = argv[i];
    }
    av[n] = 0;
    gs_sys_execve(xbin, av, envp);
    gs_sys_exit_group(127);
}

static void cmd_symgraph_dedup(int argc, char **argv, char **envp) {
    char dbin[IMP_MAX_PATH];
    if (resolve_sibling_tool(dbin, sizeof(dbin), "GS_DEDUP_BIN",
                             "tools/gs-std-dedup/gs_std_dedup.elf",
                             "tools/gs-std-dedup/gs_std_dedup.elf",
                             envp) != 0) {
        static const char lazy_src[] = "/tmp/.gs_std_dedup_src.gs";
        static const char lazy_bin[] = "/tmp/.gs_std_dedup_lazy.elf";
        if (!file_exists_nofollow(lazy_bin)) {
            if (concat_two_files("tools/gs-std-dedup/dedup-parts/gs_std_dedup_p01.gs",
                                 "tools/gs-std-dedup/dedup-parts/gs_std_dedup_p02.gs",
                                 lazy_src) != 0 ||
                lazy_build_cli_tool(argv[0], lazy_src, lazy_bin, envp) != 0) {
                emit_gs_err("E_DEDUP_BIN_MISSING", dbin, 1, 1, "build_gs_std_dedup");
                gs_sys_exit_group(1);
            }
        }
        cstr_copy(dbin, sizeof(dbin), lazy_bin);
    }
    char *av[256];
    int n = 0;
    av[n++] = dbin;
    for (int i = 2; i < argc && n < 255; i++) av[n++] = argv[i];
    av[n] = 0;
    gs_sys_execve(dbin, av, envp);
    gs_sys_exit_group(127);
}

static void cmd_symgraph_patch(int argc, char **argv, char **envp) {
    if (argc < 6) {
        static const char u[] =
            "Usage: gs patch <file.gs> <symbol> <expect_sha256> <repl.gs> [--out <out.elf>] [flags...]\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        gs_sys_exit_group(2);
    }
    i64 t0 = now_ms();
    const char *file = argv[2];
    const char *sym = argv[3];
    const char *expect = argv[4];
    const char *repl = argv[5];
    const char *out_elf = 0;
    int flag_start = argc;
    for (int i = 6; i < argc; i++) {
        if (str_eq(argv[i], "--out") && i + 1 < argc) {
            out_elf = argv[++i];
            flag_start = i + 1;
            break;
        }
    }

    char pbin[IMP_MAX_PATH];
    if (resolve_sibling_tool(pbin, sizeof(pbin), "GS_PATCH_BIN",
                             "selfhost-pure-gs/gates/symbol-store/gs_symbol_patch_core.elf",
                             "selfhost-pure-gs/gates/symbol-store/gs_symbol_patch_core.elf",
                             envp) != 0) {
        emit_gs_err("E_PATCH_BIN_MISSING", pbin, 1, 1, "build_gs_symbol_patch_core");
        gs_sys_exit_group(1);
    }
    char *pav[7];
    pav[0] = pbin;
    pav[1] = (char *)"gs-patch";
    pav[2] = (char *)file;
    pav[3] = (char *)sym;
    pav[4] = (char *)expect;
    pav[5] = (char *)repl;
    pav[6] = 0;
    int ec = 0;
    if (run_child_wait(pbin, pav, envp, &ec) != 0 || ec != 0) {
        gs_sys_exit_group(ec ? ec : 1);
    }

    char dbin[IMP_MAX_PATH];
    if (resolve_sibling_tool(dbin, sizeof(dbin), "GS_DEDUP_BIN",
                             "tools/gs-std-dedup/gs_std_dedup.elf",
                             "tools/gs-std-dedup/gs_std_dedup.elf",
                             envp) == 0) {
        char idx[IMP_MAX_PATH];
        if (g_exe_root_dir[0]) join_path(idx, sizeof(idx), g_exe_root_dir, "evolution/std-semantic-index.tsv");
        else copy_cstr_lim(idx, sizeof(idx), "evolution/std-semantic-index.tsv");
        if (file_exists_nofollow(idx)) {
            char *dav[6];
            dav[0] = dbin;
            dav[1] = (char *)"--strict";
            dav[2] = (char *)"--index";
            dav[3] = idx;
            dav[4] = (char *)file;
            dav[5] = 0;
            if (run_child_wait(dbin, dav, envp, &ec) != 0 || ec != 0) {
                emit_gs_err("E_DEDUP_REJECTED", file, 1, 1, "run_gs_dedup_autofix");
                gs_sys_exit_group(ec ? ec : 1);
            }
        }
    }

    char key16[17];
    key16[0] = 0;
    int hit = 0;
    i64 build_ms = 0;
    if (out_elf && out_elf[0]) {
        if (cached_build_to(file, out_elf, argc, argv, flag_start, envp, key16, &hit, &build_ms) != 0) {
            gs_sys_exit_group(1);
        }
    }
    i64 total_ms = now_ms() - t0;
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_append_cstr(&g_out, "GS_PATCH_LOOP=PASS symbol=");
    gs_arena_append_cstr(&g_out, sym);
    gs_arena_append_cstr(&g_out, " dedup=OK");
    if (out_elf && out_elf[0]) {
        gs_arena_append_cstr(&g_out, " key=");
        gs_arena_append_cstr(&g_out, key16);
        gs_arena_append_cstr(&g_out, " cache_hit=");
        gs_arena_append_i64_dec(&g_out, hit);
        gs_arena_append_cstr(&g_out, " build_ms=");
        gs_arena_append_i64_dec(&g_out, build_ms);
    }
    gs_arena_append_cstr(&g_out, " total_ms=");
    gs_arena_append_i64_dec(&g_out, total_ms);
    gs_arena_append_u8(&g_out, '\n');
    gs_sys_write_all(1, g_out.base, g_out.pos);
    gs_sys_exit_group(0);
}

static void cmd_gs_build(int argc, char **argv, char **envp) {
    if (argc < 4) {
        if (g_diag_json) { emit_gs_err("E_USAGE", "build", 1, 1, "usage_build_src_out_flags"); gs_sys_exit_group(2); }
        static const char u[] = "Usage: gs build <src.gs> <out.elf> [flags...]\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        gs_sys_exit_group(2);
    }
    char key16[17];
    int hit = 0;
    i64 ms = 0;
    if (cached_build_to(argv[2], argv[3], argc, argv, 4, envp, key16, &hit, &ms) != 0) {
        gs_sys_exit_group(1);
    }
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_append_cstr(&g_out, hit ? "GS_BUILD=CACHE_HIT key=" : "GS_BUILD=OK key=");
    gs_arena_append_cstr(&g_out, key16);
    gs_arena_append_cstr(&g_out, " deps=");
    gs_arena_append_i64_dec(&g_out, g_order_cnt);
    gs_arena_append_cstr(&g_out, " elapsed_ms=");
    gs_arena_append_i64_dec(&g_out, ms);
    gs_arena_append_cstr(&g_out, " zero_libc=1\n");
    gs_sys_write_all(1, g_out.base, g_out.pos);
    gs_sys_exit_group(0);
}

static void cmd_gs_run_or_test(int argc, char **argv, char **envp, int is_test) {
    if (argc < 3) {
        if (g_diag_json) { emit_gs_err("E_USAGE", is_test ? "test" : "run", 1, 1, "usage_run_or_test_src_flags"); gs_sys_exit_group(2); }
        static const char u[] = "Usage: gs run|test <src.gs> [flags...]\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        gs_sys_exit_group(2);
    }
    char key16[17];
    int hit = 0;
    i64 ms = 0;
    char tmp_out[IMP_MAX_PATH];
    copy_cstr_lim(tmp_out, sizeof(tmp_out), ".gs-cache/sym/.run.elf");
    if (cached_build_to(argv[2], tmp_out, argc, argv, 3, envp, key16, &hit, &ms) != 0) {
        gs_sys_exit_group(1);
    }
    char cache_path[IMP_MAX_PATH];
    Arena ca;
    gs_arena_init(&ca, (u8 *)cache_path, sizeof(cache_path) - 1);
    gs_arena_append_cstr(&ca, ".gs-cache/sym/");
    gs_arena_append_cstr(&ca, key16);
    gs_arena_append_cstr(&ca, ".elf");
    cache_path[ca.pos] = 0;

    char *av[2];
    av[0] = cache_path;
    av[1] = 0;
    if (!is_test) {
        gs_sys_execve(cache_path, av, envp);
        gs_sys_exit_group(127);
    }
    int ec = 0;
    run_child_wait(cache_path, av, envp, &ec);
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_append_cstr(&g_out, ec == 0 ? "GS_TEST=PASS key=" : "GS_TEST=FAIL key=");
    gs_arena_append_cstr(&g_out, key16);
    gs_arena_append_cstr(&g_out, " exit=");
    gs_arena_append_i64_dec(&g_out, ec);
    gs_arena_append_cstr(&g_out, " cache_hit=");
    gs_arena_append_i64_dec(&g_out, hit);
    gs_arena_append_cstr(&g_out, " build_ms=");
    gs_arena_append_i64_dec(&g_out, ms);
    gs_arena_append_u8(&g_out, '\n');
    gs_sys_write_all(1, g_out.base, g_out.pos);
    gs_sys_exit_group(ec);
}

static const char *argv0_basename(const char *p) {
    if (!p) return "";
    const char *b = p;
    for (const char *q = p; *q; q++) if (*q == '/') b = q + 1;
    return b;
}

static int cas_is_hex64(const char *s) {
    for (int i = 0; i < 64; i++) {
        char c = s[i];
        if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return 0;
    }
    return s[64] == '\0';
}

static int cas_is_tmp_name(const char *s) {
    if (s[0] == '.' && s[1] == 't' && s[2] == 'm' && s[3] == 'p') return 1;
    u64 n = 0;
    while (s[n]) n++;
    return (n >= 4 && s[n-4] == '.' && s[n-3] == 't' && s[n-2] == 'm' && s[n-1] == 'p');
}

static u64 cas_stat_size(const void *st) {
    const u8 *sb = (const u8 *)st;
    u64 sz = 0;
    for (int k = 0; k < 8; k++) sz |= ((u64)sb[48 + k] << (k * 8));
    return sz;
}

static int cas_is_regular(const char *full_path, u8 d_type) {
    if (d_type == 8) return 1;
    if (d_type != 0) return 0;
    if (gs_sys_lstat(full_path, g_stat) < 0) return 0;
    const u8 *sb = (const u8 *)g_stat;
    u32 mode = (u32)sb[24] | ((u32)sb[25] << 8) | ((u32)sb[26] << 16) | ((u32)sb[27] << 24);
    return (mode & 0170000U) == 0100000U;
}

static void cmd_cache_stats(const char *cas_dir, int json_mode) {
    const char *dir = (cas_dir && cas_dir[0]) ? cas_dir : ".gs-cache/cas";
    i64 dfd = gs_sys_openat(AT_FDCWD, dir, 0x90000, 0);
    if (dfd < 0) {
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        if (json_mode) {
            gs_arena_append_cstr(&g_out, "{\"status\":\"OK\",\"dir\":\""); json_append_esc(&g_out, dir);
            gs_arena_append_cstr(&g_out, "\",\"exists\":false,\"files\":0,\"valid\":0,\"corrupt\":0,\"non_cas\":0,\"total_bytes\":0}\n");
        } else {
            gs_arena_append_cstr(&g_out, "GS_CACHE_STATS=OK dir=");
            gs_arena_append_cstr(&g_out, dir);
            gs_arena_append_cstr(&g_out, " exists=0 files=0 valid=0 corrupt=0 non_cas=0 total_bytes=0\n");
        }
        gs_sys_write_all(1, g_out.base, g_out.pos);
        gs_sys_exit_group(0);
    }
    u8 dent[8192];
    char fpath[512];
    i64 files = 0, valid = 0, corrupt = 0, non_cas = 0;
    u64 total_bytes = 0;
    for (;;) {
        i64 nread = gs_sys_getdents64(dfd, dent, sizeof(dent));
        if (nread <= 0) break;
        i64 pos = 0;
        while (pos + 20 <= nread) {
            u16 reclen = (u16)dent[pos + 16] | ((u16)dent[pos + 17] << 8);
            if (reclen < 20 || pos + reclen > nread) break;
            u8 dtype = dent[pos + 18];
            const char *name = (const char *)(dent + pos + 19);
            pos += reclen;
            if (name[0] == '.' && (name[1] == '\0' || (name[1] == '.' && name[2] == '\0'))) continue;
            join_path(fpath, sizeof(fpath), dir, name);
            if (!cas_is_regular(fpath, dtype)) continue;
            files++;
            if (cas_is_hex64(name)) {
                u64 sz = 0; u8 dig[32]; char hex[65];
                if (read_file_and_hash(fpath, g_file_buf, MAX_FILE_BYTES, &sz, dig, hex) == 0 && str_eq(hex, name)) {
                    valid++;
                    total_bytes += sz;
                } else {
                    corrupt++;
                }
            } else {
                non_cas++;
                if (gs_sys_lstat(fpath, g_stat) == 0) total_bytes += cas_stat_size(g_stat);
            }
        }
    }
    gs_sys_close(dfd);
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    if (json_mode) {
        gs_arena_append_cstr(&g_out, "{\"status\":\"");
        gs_arena_append_cstr(&g_out, corrupt == 0 ? "OK" : "WARN");
        gs_arena_append_cstr(&g_out, "\",\"dir\":\""); json_append_esc(&g_out, dir);
        gs_arena_append_cstr(&g_out, "\",\"exists\":true,\"files\":"); gs_arena_append_i64_dec(&g_out, files);
        gs_arena_append_cstr(&g_out, ",\"valid\":"); gs_arena_append_i64_dec(&g_out, valid);
        gs_arena_append_cstr(&g_out, ",\"corrupt\":"); gs_arena_append_i64_dec(&g_out, corrupt);
        gs_arena_append_cstr(&g_out, ",\"non_cas\":"); gs_arena_append_i64_dec(&g_out, non_cas);
        gs_arena_append_cstr(&g_out, ",\"total_bytes\":"); gs_arena_append_i64_dec(&g_out, (i64)total_bytes);
        gs_arena_append_cstr(&g_out, "}\n");
    } else {
        gs_arena_append_cstr(&g_out, corrupt == 0 ? "GS_CACHE_STATS=OK dir=" : "GS_CACHE_STATS=WARN dir=");
        gs_arena_append_cstr(&g_out, dir);
        gs_arena_append_cstr(&g_out, " exists=1 files=");
        gs_arena_append_i64_dec(&g_out, files);
        gs_arena_append_cstr(&g_out, " valid=");
        gs_arena_append_i64_dec(&g_out, valid);
        gs_arena_append_cstr(&g_out, " corrupt=");
        gs_arena_append_i64_dec(&g_out, corrupt);
        gs_arena_append_cstr(&g_out, " non_cas=");
        gs_arena_append_i64_dec(&g_out, non_cas);
        gs_arena_append_cstr(&g_out, " total_bytes=");
        gs_arena_append_i64_dec(&g_out, (i64)total_bytes);
        gs_arena_append_u8(&g_out, '\n');
    }
    gs_sys_write_all(1, g_out.base, g_out.pos);
    gs_sys_exit_group(corrupt == 0 ? 0 : 1);
}

#define MAX_PIN_HASHES 256
static char g_pin_hashes[MAX_PIN_HASHES][65];
static int  g_pin_count = 0;

static void cas_pin_add(const char *h) {
    if (!cas_is_hex64(h)) return;
    for (int i = 0; i < g_pin_count; i++) if (str_eq(g_pin_hashes[i], h)) return;
    if (g_pin_count < MAX_PIN_HASHES) { copy_cstr_lim(g_pin_hashes[g_pin_count], 65, h); g_pin_count++; }
}

static int cas_is_pinned(const char *h) {
    for (int i = 0; i < g_pin_count; i++) if (str_eq(g_pin_hashes[i], h)) return 1;
    return 0;
}

static i64 act_sys_readlink(const char *path, char *buf, u64 bufsz);
static const char *act_basename(const char *p);
static int act_extract_json_str(const char *line, u64 llen, const char *key, char *out, u64 cap);
static void act_last_receipt_hash(const char *receipts_path, char out_hex[65]);

static void act_bytes_to_hex(const u8 dig[32], char out[65]);
static void cas_load_pin_consumer(const char *consumer_dir);

static void cas_pins_dir_from_cas(const char *cas_dir, char *out, u64 cap) {
    u64 n = 0; while (cas_dir[n]) n++;
    if (n > 4 && cas_dir[n-4] == '/' && cas_dir[n-3] == 'c' && cas_dir[n-2] == 'a' && cas_dir[n-1] == 's') {
        u64 plen = n - 4;
        if (plen + 6 > cap) plen = cap - 6;
        for (u64 i = 0; i < plen; i++) out[i] = cas_dir[i];
        out[plen] = '/'; out[plen+1] = 'p'; out[plen+2] = 'i'; out[plen+3] = 'n'; out[plen+4] = 's'; out[plen+5] = '\0';
        return;
    }
    copy_cstr_lim(out, cap, ".gs-cache/pins");
}

static void cas_ensure_dir_p(const char *dir) {
    char tmp[512]; copy_cstr_lim(tmp, sizeof(tmp), dir);
    for (u64 i = 1; tmp[i]; i++) if (tmp[i] == '/') { tmp[i] = '\0'; gs_sys_mkdir(tmp, 0700); tmp[i] = '/'; }
    gs_sys_mkdir(tmp, 0700);
}

static void cas_register_pin_consumer(const char *cas_dir, const char *consumer_dir) {
    char pins_dir[512], pfile[640], tfile[640], hex[65]; u8 dig[32];
    u64 clen = 0; while (consumer_dir[clen]) clen++;
    if (clen == 0 || clen > 500) return;
    cas_pins_dir_from_cas(cas_dir, pins_dir, sizeof(pins_dir));
    cas_ensure_dir_p(pins_dir);
    gs_sha256((const u8 *)consumer_dir, clen, dig);
    act_bytes_to_hex(dig, hex);
    char fname[72]; copy_cstr_lim(fname, sizeof(fname), hex);
    fname[64] = '.'; fname[65] = 'p'; fname[66] = 'i'; fname[67] = 'n'; fname[68] = '\0';
    join_path(pfile, sizeof(pfile), pins_dir, fname);
    u8 tb[80]; Arena ta; gs_arena_init(&ta, tb, sizeof(tb));
    gs_arena_append_cstr(&ta, ".pin.tmp."); gs_arena_append_i64_dec(&ta, gs_sys_getpid()); gs_arena_append_u8(&ta, 0);
    join_path(tfile, sizeof(tfile), pins_dir, (const char *)tb);
    gs_sys_unlink(tfile);
    i64 fd = gs_sys_openat(AT_FDCWD, tfile, 0xA0241, 0600);
    if (fd < 0) return;
    gs_sys_write_all(fd, consumer_dir, clen);
    gs_sys_write_all(fd, "\n", 1);
    gs_sys_close(fd);
    gs_sys_rename(tfile, pfile);
}

static int cas_load_pins_registry(const char *cas_dir) {
    char pins_dir[512], pfile[640], cbuf[512];
    cas_pins_dir_from_cas(cas_dir, pins_dir, sizeof(pins_dir));
    i64 dfd = gs_sys_openat(AT_FDCWD, pins_dir, 0x90000, 0);
    if (dfd < 0) return 0;
    u8 dent[8192]; int loaded = 0;
    for (;;) {
        i64 nread = gs_sys_getdents64(dfd, dent, sizeof(dent));
        if (nread <= 0) break;
        i64 pos = 0;
        while (pos + 20 <= nread) {
            u16 reclen = (u16)dent[pos + 16] | ((u16)dent[pos + 17] << 8);
            if (reclen < 20 || pos + reclen > nread) break;
            const char *name = (const char *)(dent + pos + 19);
            pos += reclen;
            if (name[0] == '.' && (name[1] == '\0' || (name[1] == '.' && name[2] == '\0'))) continue;
            u64 nl = 0; while (name[nl]) nl++;
            if (nl < 5 || name[nl-4] != '.' || name[nl-3] != 'p' || name[nl-2] != 'i' || name[nl-1] != 'n') continue;
            join_path(pfile, sizeof(pfile), pins_dir, name);
            i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, pfile);
            if (fd < 0) continue;
            i64 rn = gs_sys_read_all(fd, cbuf, sizeof(cbuf) - 1);
            gs_sys_close(fd);
            if (rn <= 0) continue;
            cbuf[rn] = '\0';
            for (i64 k = 0; k < rn; k++) if (cbuf[k] == '\n' || cbuf[k] == '\r') { cbuf[k] = '\0'; break; }
            if (cbuf[0]) { cas_load_pin_consumer(cbuf); loaded++; }
        }
    }
    gs_sys_close(dfd);
    return loaded;
}

static void cas_load_pin_consumer(const char *consumer_dir) {
    char cur_link[512], rec_path[512], lbuf[512], tok[128];
    join_path(cur_link, sizeof(cur_link), consumer_dir, "current");
    i64 rl = act_sys_readlink(cur_link, lbuf, sizeof(lbuf) - 1);
    if (rl > 0) { lbuf[rl] = '\0'; cas_pin_add(act_basename(lbuf)); }
    join_path(rec_path, sizeof(rec_path), consumer_dir, "receipts.jsonl");
    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, rec_path);
    if (fd < 0) return;
    i64 n = gs_sys_read_all(fd, g_file_buf2, MAX_FILE_BYTES - 1);
    gs_sys_close(fd);
    if (n <= 0) return;
    g_file_buf2[n] = '\0';
    const char *cur = (const char *)g_file_buf2, *end = cur + n;
    while (cur < end) {
        const char *nl = cur; while (nl < end && *nl != '\n') nl++;
        u64 llen = (u64)(nl - cur);
        if (act_extract_json_str(cur, llen, "artifact_sha256", tok, sizeof(tok))) cas_pin_add(tok);
        if (act_extract_json_str(cur, llen, "prev", tok, sizeof(tok))) cas_pin_add(tok);
        if (act_extract_json_str(cur, llen, "new", tok, sizeof(tok))) cas_pin_add(tok);
        cur = (nl < end) ? nl + 1 : end;
    }
}

static i64 cas_stat_mtime_sec(const u8 *st) {
    u64 v = 0;
    for (int i = 0; i < 8; i++) v |= ((u64)st[88 + i]) << (i * 8);
    return (i64)v;
}

typedef struct { char name[65]; u64 size; i64 mtime; } GcUnpinned;
static GcUnpinned g_gc_unpinned[1024];

static void cmd_cache_gc_ex(const char *cas_dir, int dry_run, const char **pin_dirs, int pin_n, i64 max_bytes, i64 min_age, int json_mode) {
    const char *dir = (cas_dir && cas_dir[0]) ? cas_dir : ".gs-cache/cas";
    i64 dfd = gs_sys_openat(AT_FDCWD, dir, 0x90000, 0);
    if (dfd < 0) {
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        if (json_mode) {
            gs_arena_append_cstr(&g_out, "{\"status\":\"OK\",\"dir\":\""); json_append_esc(&g_out, dir);
            gs_arena_append_cstr(&g_out, "\",\"exists\":false,\"scanned\":0,\"kept\":0,\"pins_consumers\":0,\"pinned_kept\":0,\"removed_corrupt\":0,\"removed_tmp\":0,\"bytes_freed\":0,\"dry_run\":");
            gs_arena_append_cstr(&g_out, dry_run ? "true" : "false");
            gs_arena_append_cstr(&g_out, "}\n");
        } else {
            gs_arena_append_cstr(&g_out, "GS_CACHE_GC=OK dir=");
            gs_arena_append_cstr(&g_out, dir);
            gs_arena_append_cstr(&g_out, " exists=0 scanned=0 kept=0 removed_corrupt=0 removed_tmp=0 bytes_freed=0 dry_run=");
            gs_arena_append_i64_dec(&g_out, dry_run ? 1 : 0);
            gs_arena_append_u8(&g_out, '\n');
        }
        gs_sys_write_all(1, g_out.base, g_out.pos);
        gs_sys_exit_group(0);
    }
    u8 dent[8192];
    char fpath[512];
    g_pin_count = 0;
    int pins_consumers = cas_load_pins_registry(dir);
    for (int pi = 0; pi < pin_n; pi++) { cas_load_pin_consumer(pin_dirs[pi]); pins_consumers++; }
    i64 scanned = 0, kept = 0, pinned_kept = 0, removed_corrupt = 0, removed_tmp = 0, evicted_quota = 0, unp_n = 0;
    i64 skipped_min_age = 0;
    TimeSpec now_ts = {0, 0};
    i64 now_sec = (min_age > 0 && gs_sys_clock_gettime(0, &now_ts) == 0) ? now_ts.tv_sec : 0;
    u64 gc_total_bytes = 0;
    u64 bytes_freed = 0;
    for (;;) {
        i64 nread = gs_sys_getdents64(dfd, dent, sizeof(dent));
        if (nread <= 0) break;
        i64 pos = 0;
        while (pos + 20 <= nread) {
            u16 reclen = (u16)dent[pos + 16] | ((u16)dent[pos + 17] << 8);
            if (reclen < 20 || pos + reclen > nread) break;
            u8 dtype = dent[pos + 18];
            const char *name = (const char *)(dent + pos + 19);
            pos += reclen;
            if (name[0] == '.' && (name[1] == '\0' || (name[1] == '.' && name[2] == '\0'))) continue;
            join_path(fpath, sizeof(fpath), dir, name);
            if (!cas_is_regular(fpath, dtype)) continue;
            scanned++;
            if (cas_is_hex64(name)) {
                if (cas_is_pinned(name)) {
                    kept++; pinned_kept++;
                    if (gs_sys_lstat(fpath, g_stat) == 0) gc_total_bytes += cas_stat_size(g_stat);
                } else {
                u64 sz = 0; u8 dig[32]; char hex[65];
                if (read_file_and_hash(fpath, g_file_buf, MAX_FILE_BYTES, &sz, dig, hex) == 0 && str_eq(hex, name)) {
                    kept++;
                    gc_total_bytes += sz;
                    if (max_bytes >= 0 && unp_n < 1024) {
                        copy_cstr_lim(g_gc_unpinned[unp_n].name, 65, name);
                        g_gc_unpinned[unp_n].size = sz;
                        g_gc_unpinned[unp_n].mtime = (gs_sys_lstat(fpath, g_stat) == 0) ? cas_stat_mtime_sec(g_stat) : 0;
                        unp_n++;
                    }
                } else if (dry_run || gs_sys_unlink(fpath) == 0) {
                    removed_corrupt++;
                    bytes_freed += sz;
                }
                }
            } else if (cas_is_tmp_name(name)) {
                u64 sz = (gs_sys_lstat(fpath, g_stat) == 0) ? cas_stat_size(g_stat) : 0;
                if (dry_run || gs_sys_unlink(fpath) == 0) {
                    removed_tmp++;
                    bytes_freed += sz;
                }
            } else {
                kept++;
            }
        }
    }
    gs_sys_close(dfd);
    if (max_bytes >= 0 && (i64)gc_total_bytes > max_bytes) {
        for (i64 a = 0; a < unp_n; a++) {
            for (i64 b = a + 1; b < unp_n; b++) {
                int swap = 0;
                if (g_gc_unpinned[b].mtime < g_gc_unpinned[a].mtime) swap = 1;
                else if (g_gc_unpinned[b].mtime == g_gc_unpinned[a].mtime) {
                    const char *sa = g_gc_unpinned[a].name, *sb = g_gc_unpinned[b].name;
                    int k = 0; while (sa[k] && sb[k] && sa[k] == sb[k]) k++;
                    if ((u8)sb[k] < (u8)sa[k]) swap = 1;
                }
                if (swap) { GcUnpinned tmp = g_gc_unpinned[a]; g_gc_unpinned[a] = g_gc_unpinned[b]; g_gc_unpinned[b] = tmp; }
            }
        }
        for (i64 i = 0; i < unp_n && (i64)gc_total_bytes > max_bytes; i++) {
            if (min_age > 0 && now_sec > 0 && (now_sec - g_gc_unpinned[i].mtime) < min_age) {
                skipped_min_age++;
                continue;
            }
            char ef[640];
            join_path(ef, sizeof(ef), dir, g_gc_unpinned[i].name);
            if (dry_run || gs_sys_unlink(ef) == 0) {
                evicted_quota++;
                kept--;
                bytes_freed += g_gc_unpinned[i].size;
                gc_total_bytes = (gc_total_bytes >= g_gc_unpinned[i].size) ? (gc_total_bytes - g_gc_unpinned[i].size) : 0;
            }
        }
    }
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    if (json_mode) {
        gs_arena_append_cstr(&g_out, "{\"status\":\"OK\",\"dir\":\""); json_append_esc(&g_out, dir);
        gs_arena_append_cstr(&g_out, "\",\"exists\":true,\"scanned\":"); gs_arena_append_i64_dec(&g_out, scanned);
        gs_arena_append_cstr(&g_out, ",\"kept\":"); gs_arena_append_i64_dec(&g_out, kept);
        gs_arena_append_cstr(&g_out, ",\"pins_consumers\":"); gs_arena_append_i64_dec(&g_out, pins_consumers);
        gs_arena_append_cstr(&g_out, ",\"pinned_kept\":"); gs_arena_append_i64_dec(&g_out, pinned_kept);
        gs_arena_append_cstr(&g_out, ",\"removed_corrupt\":"); gs_arena_append_i64_dec(&g_out, removed_corrupt);
        gs_arena_append_cstr(&g_out, ",\"removed_tmp\":"); gs_arena_append_i64_dec(&g_out, removed_tmp);
        gs_arena_append_cstr(&g_out, ",\"bytes_freed\":"); gs_arena_append_i64_dec(&g_out, (i64)bytes_freed);
        if (max_bytes >= 0) { gs_arena_append_cstr(&g_out, ",\"max_bytes\":"); gs_arena_append_i64_dec(&g_out, max_bytes); gs_arena_append_cstr(&g_out, ",\"evicted_quota\":"); gs_arena_append_i64_dec(&g_out, evicted_quota); }
        if (min_age >= 0) { gs_arena_append_cstr(&g_out, ",\"min_age\":"); gs_arena_append_i64_dec(&g_out, min_age); gs_arena_append_cstr(&g_out, ",\"skipped_min_age\":"); gs_arena_append_i64_dec(&g_out, skipped_min_age); }
        gs_arena_append_cstr(&g_out, ",\"dry_run\":"); gs_arena_append_cstr(&g_out, dry_run ? "true" : "false");
        gs_arena_append_cstr(&g_out, "}\n");
    } else {
        gs_arena_append_cstr(&g_out, "GS_CACHE_GC=OK dir=");
        gs_arena_append_cstr(&g_out, dir);
        gs_arena_append_cstr(&g_out, " exists=1 scanned=");
        gs_arena_append_i64_dec(&g_out, scanned);
        gs_arena_append_cstr(&g_out, " kept=");
        gs_arena_append_i64_dec(&g_out, kept);
        gs_arena_append_cstr(&g_out, " pins_consumers=");
        gs_arena_append_i64_dec(&g_out, pins_consumers);
        gs_arena_append_cstr(&g_out, " pinned_kept=");
        gs_arena_append_i64_dec(&g_out, pinned_kept);
        gs_arena_append_cstr(&g_out, " removed_corrupt=");
        gs_arena_append_i64_dec(&g_out, removed_corrupt);
        gs_arena_append_cstr(&g_out, " removed_tmp=");
        gs_arena_append_i64_dec(&g_out, removed_tmp);
        gs_arena_append_cstr(&g_out, " bytes_freed=");
        gs_arena_append_i64_dec(&g_out, (i64)bytes_freed);
        gs_arena_append_cstr(&g_out, " dry_run=");
        gs_arena_append_i64_dec(&g_out, dry_run ? 1 : 0);
        if (min_age >= 0) { gs_arena_append_cstr(&g_out, " min_age="); gs_arena_append_i64_dec(&g_out, min_age); gs_arena_append_cstr(&g_out, " skipped_min_age="); gs_arena_append_i64_dec(&g_out, skipped_min_age); }
        gs_arena_append_u8(&g_out, '\n');
    }
    gs_sys_write_all(1, g_out.base, g_out.pos);
    gs_sys_exit_group(0);
}

static i64 act_sys_symlink(const char *target, const char *linkpath) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"((i64)88), "D"(target), "S"(linkpath) : "rcx", "r11", "memory");
    return ret;
}

static i64 act_sys_readlink(const char *path, char *buf, u64 bufsz) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"((i64)89), "D"(path), "S"(buf), "d"(bufsz) : "rcx", "r11", "memory");
    return ret;
}

static const char *act_basename(const char *p) {
    const char *last = p;
    for (const char *s = p; *s; s++) if (*s == '/') last = s + 1;
    return last;
}

static int act_extract_json_str(const char *line, u64 llen, const char *key, char *out, u64 cap) {
    u64 klen = 0; while (key[klen]) klen++;
    for (u64 i = 0; i + klen + 3 < llen; i++) {
        if (line[i] == '"' && i + 1 + klen < llen && line[i + 1 + klen] == '"' && line[i + 2 + klen] == ':' && line[i + 3 + klen] == '"') {
            int match = 1;
            for (u64 k = 0; k < klen; k++) if (line[i + 1 + k] != key[k]) { match = 0; break; }
            if (!match) continue;
            u64 vstart = i + 4 + klen, o = 0;
            while (vstart + o < llen && line[vstart + o] != '"' && o + 1 < cap) { out[o] = line[vstart + o]; o++; }
            out[o] = '\0';
            return (vstart + o < llen && line[vstart + o] == '"') ? 1 : 0;
        }
    }
    return 0;
}

static int act_has_request_id(const char *receipts_path, const char *req_id) {
    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, receipts_path);
    if (fd < 0) return 0;
    i64 n = gs_sys_read_all(fd, g_file_buf2, MAX_FILE_BYTES - 1);
    gs_sys_close(fd);
    if (n <= 0) return 0;
    g_file_buf2[n] = '\0';
    char found[256];
    const char *cur = (const char *)g_file_buf2, *end = cur + n;
    while (cur < end) {
        const char *nl = cur; while (nl < end && *nl != '\n') nl++;
        if (act_extract_json_str(cur, (u64)(nl - cur), "request_id", found, sizeof(found)) && str_eq(found, req_id)) return 1;
        cur = (nl < end) ? nl + 1 : end;
    }
    return 0;
}

static int act_find_prev_receipt(const char *receipts_path, char *out_prev, u64 prev_cap, char *out_cas_dir, u64 cd_cap) {
    out_prev[0] = '\0'; out_cas_dir[0] = '\0';
    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, receipts_path);
    if (fd < 0) return 0;
    i64 n = gs_sys_read_all(fd, g_file_buf2, MAX_FILE_BYTES - 1);
    gs_sys_close(fd);
    if (n <= 0) return 0;
    g_file_buf2[n] = '\0';
    const char *cur = (const char *)g_file_buf2, *end = cur + n;
    char op[32], prev[128], cd[256];
    int found = 0;
    while (cur < end) {
        const char *nl = cur; while (nl < end && *nl != '\n') nl++;
        u64 llen = (u64)(nl - cur);
        if (act_extract_json_str(cur, llen, "op", op, sizeof(op)) && str_eq(op, "activate") &&
            act_extract_json_str(cur, llen, "prev", prev, sizeof(prev)) && !str_eq(prev, "none") && cas_is_hex64(prev)) {
            copy_cstr_lim(out_prev, prev_cap, prev);
            if (act_extract_json_str(cur, llen, "cas_dir", cd, sizeof(cd)) && cd[0]) copy_cstr_lim(out_cas_dir, cd_cap, cd);
            found = 1;
        }
        cur = (nl < end) ? nl + 1 : end;
    }
    return found;
}

static int act_append_receipt(const char *receipts_path, const char *line, u64 len) {
    i64 fd = gs_sys_openat(AT_FDCWD, receipts_path, 0xA0441, 0600);
    if (fd < 0) return -1;
    i64 wr = gs_sys_write_all(fd, line, len);
    gs_sys_close(fd);
    return (wr >= 0) ? 0 : -1;
}

static int act_atomic_symlink(const char *consumer_dir, const char *target) {
    char tmp_link[512], cur_link[512];
    u8 tname_b[64]; Arena ta;
    gs_arena_init(&ta, tname_b, sizeof(tname_b));
    gs_arena_append_cstr(&ta, ".current.tmp.");
    gs_arena_append_i64_dec(&ta, gs_sys_getpid());
    gs_arena_append_u8(&ta, 0);
    join_path(tmp_link, sizeof(tmp_link), consumer_dir, (const char *)tname_b);
    join_path(cur_link, sizeof(cur_link), consumer_dir, "current");
    gs_sys_unlink(tmp_link);
    if (act_sys_symlink(target, tmp_link) < 0) return -1;
    if (gs_sys_rename(tmp_link, cur_link) < 0) { gs_sys_unlink(tmp_link); return -1; }
    return 0;
}


/* ---- Unified Triad op=2 staging receipt & shared CAS key gate ---- */
#define TRIAD_CHAIN_SALT 2048256LL

static i64 triad_mix64(i64 x) {
    u64 ux = (u64)x;
    i64 xs = x >> 17;
    u64 a = (ux ^ (u64)xs) * 1315423911ULL;
    i64 as = ((i64)a) >> 13;
    u64 b = (a ^ (u64)as) * 2654435761ULL;
    i64 bs = ((i64)b) >> 16;
    return (i64)((b ^ (u64)bs) & 0x7FFFFFFFULL);
}

static int triad_hex_nibble(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return 10 + (c - 'a');
    if (c >= 'A' && c <= 'F') return 10 + (c - 'A');
    return -1;
}

static i64 triad_short_hash31_hex(const char *hex) {
    if (!hex) return 0;
    u64 v = 0;
    for (int i = 0; i < 8; i++) {
        int nib = triad_hex_nibble(hex[i]);
        if (nib < 0) return 0;
        v = (v << 4) | (u64)nib;
    }
    i64 r = (i64)(v & 0x7FFFFFFFULL);
    return r > 0 ? r : 1;
}

static i64 triad_str_hash31(const char *s) {
    if (!s || !s[0]) return 0;
    u64 len = 0; while (s[len]) len++;
    u8 dig[32]; char hex[65];
    gs_sha256((const u8 *)s, len, dig);
    act_bytes_to_hex(dig, hex);
    return triad_short_hash31_hex(hex);
}

static int triad_parse_i64_dec(const char *s, i64 *out) {
    if (!s || !s[0]) return 0;
    u64 i = 0; int neg = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    if (s[i] < '0' || s[i] > '9') return 0;
    u64 acc = 0;
    while (s[i] >= '0' && s[i] <= '9') {
        acc = acc * 10ULL + (u64)(s[i] - '0');
        i++;
    }
    if (s[i] != '\0') return 0;
    *out = neg ? -(i64)acc : (i64)acc;
    return 1;
}

static int triad_parse_u64_prefix(const char *s, u64 slen, u64 *pos, i64 *out) {
    u64 i = *pos;
    if (i >= slen || s[i] < '0' || s[i] > '9') return 0;
    i64 acc = 0;
    while (i < slen && s[i] >= '0' && s[i] <= '9') {
        acc = acc * 10 + (s[i] - '0');
        i++;
    }
    *pos = i;
    *out = acc;
    return 1;
}

static int triad_starts_with(const char *s, const char *pfx) {
    u64 i = 0;
    while (pfx[i]) {
        if (s[i] != pfx[i]) return 0;
        i++;
    }
    return 1;
}

static int triad_parse_proof_digest(const char *proof, i64 *fp, i64 *d0, i64 *d1, i64 *d2) {
    if (!proof || !triad_starts_with(proof, "triad-fp31:")) return 0;
    u64 plen = 0; while (proof[plen]) plen++;
    u64 pos = 11;
    if (!triad_parse_u64_prefix(proof, plen, &pos, fp)) return 0;
    if (pos + 4 > plen || !triad_starts_with(proof + pos, ":d0=")) return 0;
    pos += 4;
    if (!triad_parse_u64_prefix(proof, plen, &pos, d0)) return 0;
    if (pos + 4 > plen || !triad_starts_with(proof + pos, ":d1=")) return 0;
    pos += 4;
    if (!triad_parse_u64_prefix(proof, plen, &pos, d1)) return 0;
    if (pos + 4 > plen || !triad_starts_with(proof + pos, ":d2=")) return 0;
    pos += 4;
    if (!triad_parse_u64_prefix(proof, plen, &pos, d2)) return 0;
    return pos == plen;
}

static int triad_path_is_prod_denied(const char *p) {
    if (!p || !p[0]) return 1;
    return triad_starts_with(p, "/srv/office") ||
           triad_starts_with(p, "/srv/greenchat") ||
           triad_starts_with(p, "/srv/slteshka") ||
           triad_starts_with(p, "/var/lib/postgresql");
}

static int triad_find_key_val(const char *s, u64 slen, const char *key, u64 *vpos) {
    u64 kl = 0; while (key[kl]) kl++;
    for (u64 i = 0; i + kl + 3 <= slen; i++) {
        if (s[i] != '"') continue;
        int match = 1;
        for (u64 k = 0; k < kl; k++) if (s[i + 1 + k] != key[k]) { match = 0; break; }
        if (!match || s[i + 1 + kl] != '"') continue;
        u64 j = i + 2 + kl;
        while (j < slen && (s[j] == ' ' || s[j] == '\t')) j++;
        if (j >= slen || s[j] != ':') continue;
        j++;
        while (j < slen && (s[j] == ' ' || s[j] == '\t')) j++;
        if (j >= slen) return 0;
        *vpos = j;
        return 1;
    }
    return 0;
}

static int triad_extract_json_str(const char *s, u64 slen, const char *key, char *out, u64 cap) {
    u64 vp = 0;
    if (!triad_find_key_val(s, slen, key, &vp)) return 0;
    if (s[vp] != '"') return 0;
    u64 i = vp + 1, oi = 0;
    while (i < slen && s[i] != '"') {
        if (s[i] == '\\' && i + 1 < slen) i++;
        if (oi + 1 < cap) out[oi++] = s[i];
        i++;
    }
    if (i >= slen) return 0;
    out[oi] = '\0';
    return 1;
}

static int triad_extract_json_obj(const char *s, u64 slen, const char *key, const char **optr, u64 *olen) {
    u64 vp = 0;
    if (!triad_find_key_val(s, slen, key, &vp)) return 0;
    if (s[vp] != '{') return 0;
    int depth = 0, in_str = 0, esc = 0;
    for (u64 i = vp; i < slen; i++) {
        char c = s[i];
        if (in_str) {
            if (esc) esc = 0;
            else if (c == '\\') esc = 1;
            else if (c == '"') in_str = 0;
            continue;
        }
        if (c == '"') in_str = 1;
        else if (c == '{') depth++;
        else if (c == '}') {
            depth--;
            if (depth == 0) {
                *optr = s + vp;
                *olen = (i - vp) + 1;
                return 1;
            }
        }
    }
    return 0;
}

static int triad_extract_json_bool(const char *s, u64 slen, const char *key, int *out) {
    u64 vp = 0;
    if (!triad_find_key_val(s, slen, key, &vp)) return 0;
    if (vp + 4 <= slen && s[vp] == 't' && s[vp+1] == 'r' && s[vp+2] == 'u' && s[vp+3] == 'e') {
        *out = 1; return 1;
    }
    if (vp + 5 <= slen && s[vp] == 'f' && s[vp+1] == 'a' && s[vp+2] == 'l' && s[vp+3] == 's' && s[vp+4] == 'e') {
        *out = 0; return 1;
    }
    return 0;
}

static int triad_extract_json_i64(const char *s, u64 slen, const char *key, i64 *out) {
    u64 vp = 0;
    if (!triad_find_key_val(s, slen, key, &vp)) return 0;
    int neg = 0;
    if (s[vp] == '-') { neg = 1; vp++; }
    if (vp >= slen || s[vp] < '0' || s[vp] > '9') return 0;
    i64 acc = 0;
    while (vp < slen && s[vp] >= '0' && s[vp] <= '9') {
        acc = acc * 10 + (s[vp] - '0');
        vp++;
    }
    *out = neg ? -acc : acc;
    return 1;
}

static int triad_json_array_has_str(const char *s, u64 slen, const char *key, const char *needle) {
    u64 vp = 0;
    if (!triad_find_key_val(s, slen, key, &vp)) return 0;
    if (s[vp] != '[') return 0;
    u64 i = vp + 1;
    while (i < slen && s[i] != ']') {
        while (i < slen && (s[i] == ' ' || s[i] == '\t' || s[i] == ',')) i++;
        if (i >= slen || s[i] == ']') break;
        if (s[i] != '"') return 0;
        i++;
        char buf[128]; u64 bi = 0;
        while (i < slen && s[i] != '"') {
            if (s[i] == '\\' && i + 1 < slen) i++;
            if (bi + 1 < sizeof(buf)) buf[bi++] = s[i];
            i++;
        }
        buf[bi] = '\0';
        if (i < slen && s[i] == '"') i++;
        if (str_eq(buf, needle)) return 1;
    }
    return 0;
}

static i64 triad_act_commit(i64 op_kind, i64 triad_fp, i64 art_sha, i64 d0, i64 d1, i64 d2, i64 cons_fp, i64 idem_fp) {
    i64 a0 = triad_mix64(triad_fp ^ (art_sha * 7 + op_kind * 13 + TRIAD_CHAIN_SALT));
    i64 a1 = triad_mix64(a0 ^ (d0 * 17 + d1 * 19 + d2 * 23));
    return triad_mix64(a1 ^ (cons_fp * 29 + idem_fp * 31)) & 0x7FFFFFFFLL;
}

/* Returns 0 on valid op=2 gs-local-activation-receipt/v2 line, else rc=11..18 (matches integration/e2e-triad/frame_abi_triad_verifier.gs). */
static int triad_verify_v2_receipt_line(const char *line, u64 llen, i64 expected_triad_fp, const char *expected_elf_sha, i64 *out_act_fp) {
    char schema_buf[96], op_buf[32], state_buf[64], proof_buf[256];
    char prev_ver[128], prev_target[256], link_path[256], active_after[256];
    char consumer_buf[128], idem_buf[128];
    char art_sha_hex[96], art_path[256];

    schema_buf[0] = '\0';
    triad_extract_json_str(line, llen, "schema", schema_buf, sizeof(schema_buf));
    i64 rcpt_ver = str_eq(schema_buf, "gs-local-activation-receipt/v2") ? 2 :
                   (str_eq(schema_buf, "gs-local-activation-receipt/v1") ? 1 : 0);
    if (rcpt_ver != 2) return 11;

    op_buf[0] = '\0'; state_buf[0] = '\0';
    triad_extract_json_str(line, llen, "operation", op_buf, sizeof(op_buf));
    triad_extract_json_str(line, llen, "state", state_buf, sizeof(state_buf));
    i64 op_kind = str_eq(op_buf, "activate") ? 1 : (str_eq(op_buf, "rollback") ? 2 : 0);
    i64 state_code = str_eq(state_buf, "Confirmed") ? 1 :
                     (str_eq(state_buf, "RolledBackConfirmed") ? 2 :
                     (str_eq(state_buf, "ROLLBACK") ? 3 : 0));
    if (!((op_kind == 1 && state_code == 1) || (op_kind == 2 && state_code == 2))) return 12;

    proof_buf[0] = '\0';
    triad_extract_json_str(line, llen, "proof", proof_buf, sizeof(proof_buf));
    i64 proof_fp = 0, d0 = 0, d1 = 0, d2 = 0;
    if (!triad_parse_proof_digest(proof_buf, &proof_fp, &d0, &d1, &d2)) {
        proof_fp = 0; d0 = 0; d1 = 0; d2 = 0;
    }
    if (expected_triad_fp <= 0 || proof_fp != expected_triad_fp) return 13;

    const char *art_obj = 0; u64 art_olen = 0;
    art_sha_hex[0] = '\0'; art_path[0] = '\0';
    if (triad_extract_json_obj(line, llen, "artifact", &art_obj, &art_olen)) {
        triad_extract_json_str(art_obj, art_olen, "sha256", art_sha_hex, sizeof(art_sha_hex));
        triad_extract_json_str(art_obj, art_olen, "path", art_path, sizeof(art_path));
    }
    i64 art_sha31 = cas_is_hex64(art_sha_hex) ? triad_short_hash31_hex(art_sha_hex) : 0;
    i64 exp_sha31 = (expected_elf_sha && cas_is_hex64(expected_elf_sha)) ? triad_short_hash31_hex(expected_elf_sha) : 0;
    if (art_sha31 <= 0 || exp_sha31 != art_sha31) return 14;

    const char *conf_obj = 0; u64 conf_olen = 0;
    int conf_ok_bool = 0; i64 conf_rc = -1;
    int confirm_ok = 0;
    if (triad_extract_json_obj(line, llen, "independent_confirming_request", &conf_obj, &conf_olen)) {
        if (triad_extract_json_bool(conf_obj, conf_olen, "ok", &conf_ok_bool) &&
            triad_extract_json_i64(conf_obj, conf_olen, "returncode", &conf_rc) &&
            conf_ok_bool == 1 && conf_rc == 0) {
            confirm_ok = 1;
        }
    }
    if (confirm_ok != 1) return 15;

    prev_ver[0] = '\0'; prev_target[0] = '\0';
    link_path[0] = '\0'; active_after[0] = '\0';
    consumer_buf[0] = '\0'; idem_buf[0] = '\0';
    triad_extract_json_str(line, llen, "prev_version", prev_ver, sizeof(prev_ver));
    triad_extract_json_str(line, llen, "prev_target", prev_target, sizeof(prev_target));
    triad_extract_json_str(line, llen, "link_path", link_path, sizeof(link_path));
    triad_extract_json_str(line, llen, "active_target_after", active_after, sizeof(active_after));
    triad_extract_json_str(line, llen, "consumer", consumer_buf, sizeof(consumer_buf));
    triad_extract_json_str(line, llen, "idempotency_key", idem_buf, sizeof(idem_buf));

    int has_idem_replay = 0, idem_replay_val = 0;
    has_idem_replay = triad_extract_json_bool(line, llen, "idempotent_replay", &idem_replay_val);
    int has_rb = 0, rb_val = 0;
    has_rb = triad_extract_json_bool(line, llen, "rolled_back", &rb_val);

    int flags = 0;
    if (active_after[0] && art_path[0] && str_eq(active_after, art_path)) flags |= 1;
    if (idem_buf[0] && has_idem_replay) flags |= 2;
    if (link_path[0] && !triad_path_is_prod_denied(link_path)) flags |= 4;
    if (state_buf[0] && triad_json_array_has_str(line, llen, "transitions", state_buf)) flags |= 8;
    if (has_rb && ((op_kind == 1 && state_code == 1 && rb_val == 0) ||
                   (op_kind == 2 && state_code == 2 && rb_val == 1))) flags |= 16;
    if ((flags & 31) != 31) return 16;

    if (d0 <= 0 || d1 <= 0 || d2 <= 0) return 17;

    int prev_ok = (prev_ver[0] != '\0' && (op_kind != 2 || prev_target[0] != '\0')) ? 1 : 0;
    i64 cons_fp = triad_str_hash31(consumer_buf);
    i64 idem_fp = triad_str_hash31(idem_buf);
    if (cons_fp <= 0 || idem_fp <= 0 || prev_ok != 1) return 18;

    if (out_act_fp) *out_act_fp = triad_act_commit(op_kind, expected_triad_fp, art_sha31, d0, d1, d2, cons_fp, idem_fp);
    return 0;
}

/* Verify shared content-addressed triad cache entry (<cache_dir>/<cas_key>.{elf,json}).
 * Returns 0 on OK, 19 missing/unreadable, 20 schema/key mismatch, 21 ELF SHA mismatch, 22 expected SHA mismatch. */
static int triad_verify_cas_entry(const char *cache_dir, const char *cas_key, const char *exp_elf_sha) {
    if (!cache_dir || !cache_dir[0] || !cas_key || !cas_is_hex64(cas_key)) return 19;
    char elf_path[512], meta_path[512], fname[96];
    copy_cstr_lim(fname, sizeof(fname), cas_key);
    u64 kl = 0; while (fname[kl]) kl++;
    copy_cstr_lim(fname + kl, sizeof(fname) - kl, ".elf");
    join_path(elf_path, sizeof(elf_path), cache_dir, fname);
    copy_cstr_lim(fname + kl, sizeof(fname) - kl, ".json");
    join_path(meta_path, sizeof(meta_path), cache_dir, fname);

    i64 mfd = gs_sys_openat_ro_nofollow(AT_FDCWD, meta_path);
    if (mfd < 0) return 19;
    i64 mn = gs_sys_read_all(mfd, g_file_buf2, MAX_FILE_BYTES - 1);
    gs_sys_close(mfd);
    if (mn <= 0) return 19;
    g_file_buf2[mn] = '\0';

    char m_schema[64], m_key[96], m_sha[96];
    m_schema[0] = '\0'; m_key[0] = '\0'; m_sha[0] = '\0';
    triad_extract_json_str((const char *)g_file_buf2, (u64)mn, "schema", m_schema, sizeof(m_schema));
    triad_extract_json_str((const char *)g_file_buf2, (u64)mn, "cache_key", m_key, sizeof(m_key));
    triad_extract_json_str((const char *)g_file_buf2, (u64)mn, "elf_sha256", m_sha, sizeof(m_sha));
    if (!str_eq(m_schema, "gs-triad-cache-entry/v1") || !str_eq(m_key, cas_key) || !cas_is_hex64(m_sha)) return 20;

    u64 esz = 0; u8 edig[32]; char ehex[65];
    if (read_file_and_hash(elf_path, g_file_buf, MAX_FILE_BYTES, &esz, edig, ehex) < 0) return 19;
    if (!str_eq(ehex, m_sha)) return 21;
    if (exp_elf_sha && exp_elf_sha[0] && !str_eq(ehex, exp_elf_sha)) return 22;
    return 0;
}

static void cmd_activate(const char *cas_sha, const char *consumer_dir, const char *ev_sha, const char *req_id, const char *cas_dir_arg, const char *receipt_ref, const char *triad_cas_key, i64 triad_fp, int json_mode) {
    if (receipt_ref && receipt_ref[0] && !cas_is_hex64(receipt_ref)) {
        static const char e[] = "ERR[activate]: --receipt-ref must be 64 lowercase hex chars\n";
        gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(2);
    }
    if (triad_cas_key && triad_cas_key[0] && !cas_is_hex64(triad_cas_key)) {
        static const char e[] = "ERR[activate]: --triad-cas-key must be 64 lowercase hex chars\n";
        gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(2);
    }
    if (!cas_is_hex64(cas_sha) || !cas_is_hex64(ev_sha)) {
        if (json_mode) json_fail_exit("ACTIVATE_INVALID_HASH", "cas_sha256 and evidence_sha256 must be 64 lowercase hex chars", 2);
        static const char e[] = "ERR[activate]: cas_sha256 and evidence_sha256 must be 64 lowercase hex chars\n";
        gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(2);
    }
    const char *cas_dir = (cas_dir_arg && cas_dir_arg[0]) ? cas_dir_arg : ".gs-cache/cas";
    const char *rid = (req_id && req_id[0]) ? req_id : cas_sha;
    i64 mk = gs_sys_mkdir(consumer_dir, 0700);
    if (mk < 0 && mk != -17) { report_io_err("activate", consumer_dir, mk); gs_sys_exit_group(1); }
    char art_path[512], cur_link[512], rec_path[512];
    join_path(art_path, sizeof(art_path), cas_dir, cas_sha);
    join_path(cur_link, sizeof(cur_link), consumer_dir, "current");
    join_path(rec_path, sizeof(rec_path), consumer_dir, "receipts.jsonl");
    u64 sz = 0; u8 dig[32]; char hex[65];
    if (read_file_and_hash(art_path, g_file_buf, MAX_FILE_BYTES, &sz, dig, hex) < 0 || !str_eq(hex, cas_sha)) {
        if (json_mode) json_fail_exit("ACTIVATE_CAS_MISMATCH", "CAS artifact missing or SHA-256 mismatch", 1);
        static const char e[] = "ERR[activate]: CAS artifact missing or SHA-256 mismatch (fail-closed)\n";
        gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
    }
    char prev_buf[512];
    i64 rl = act_sys_readlink(cur_link, prev_buf, sizeof(prev_buf) - 1);
    const char *prev = "none";
    if (rl > 0) { prev_buf[rl] = '\0'; prev = act_basename(prev_buf); }
    if (act_has_request_id(rec_path, rid)) {
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        if (json_mode) {
            gs_arena_append_cstr(&g_out, "{\"status\":\"IDEMPOTENT\",\"request_id\":\""); json_append_esc(&g_out, rid);
            gs_arena_append_cstr(&g_out, "\",\"artifact\":\""); json_append_esc(&g_out, cas_sha);
            gs_arena_append_cstr(&g_out, "\",\"active\":\""); json_append_esc(&g_out, prev);
            gs_arena_append_cstr(&g_out, "\",\"consumer\":\""); json_append_esc(&g_out, consumer_dir);
            gs_arena_append_cstr(&g_out, "\",\"replayed\":true}\n");
        } else {
            gs_arena_append_cstr(&g_out, "GS_ACTIVATE=IDEMPOTENT request_id=");
            gs_arena_append_cstr(&g_out, rid);
            gs_arena_append_cstr(&g_out, " artifact=");
            gs_arena_append_cstr(&g_out, cas_sha);
            gs_arena_append_cstr(&g_out, " active=");
            gs_arena_append_cstr(&g_out, prev);
            gs_arena_append_cstr(&g_out, " consumer=");
            gs_arena_append_cstr(&g_out, consumer_dir);
            gs_arena_append_u8(&g_out, '\n');
        }
        gs_sys_write_all(1, g_out.base, g_out.pos); gs_sys_exit_group(0);
    }
    if (act_atomic_symlink(consumer_dir, art_path) < 0) {
        if (json_mode) json_fail_exit("ACTIVATE_RENAME_FAILED", "atomic symlink+rename failed", 1);
        static const char e[] = "ERR[activate]: atomic symlink+rename failed\n";
        gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
    }
    u8 jbuf[1024]; Arena ja;
    gs_arena_init(&ja, jbuf, sizeof(jbuf));
    gs_arena_append_cstr(&ja, "{\"op\":\"activate\",\"request_id\":\""); gs_arena_append_cstr(&ja, rid);
    gs_arena_append_cstr(&ja, "\",\"source\":\"cas\",\"cas_dir\":\""); gs_arena_append_cstr(&ja, cas_dir);
    gs_arena_append_cstr(&ja, "\",\"artifact_sha256\":\""); gs_arena_append_cstr(&ja, cas_sha);
    gs_arena_append_cstr(&ja, "\",\"evidence_sha256\":\""); gs_arena_append_cstr(&ja, ev_sha);
    gs_arena_append_cstr(&ja, "\",\"consumer\":\""); gs_arena_append_cstr(&ja, consumer_dir);
    gs_arena_append_cstr(&ja, "\",\"prev\":\""); gs_arena_append_cstr(&ja, prev);
    gs_arena_append_cstr(&ja, "\",\"new\":\""); gs_arena_append_cstr(&ja, cas_sha);
    if (receipt_ref && receipt_ref[0]) {
        gs_arena_append_cstr(&ja, "\",\"receipt_ref\":\""); gs_arena_append_cstr(&ja, receipt_ref);
    }
    char prev_rec_h[65]; act_last_receipt_hash(rec_path, prev_rec_h);
    gs_arena_append_cstr(&ja, "\",\"prev_receipt_sha256\":\""); gs_arena_append_cstr(&ja, prev_rec_h);
    gs_arena_append_cstr(&ja, "\",\"bytes\":"); gs_arena_append_i64_dec(&ja, (i64)sz);
    if (triad_cas_key && triad_cas_key[0]) {
        gs_arena_append_cstr(&ja, ",\"triad_cas_key\":\""); gs_arena_append_cstr(&ja, triad_cas_key);
        gs_arena_append_cstr(&ja, "\"");
    }
    if (triad_fp > 0) {
        gs_arena_append_cstr(&ja, ",\"triad_fp31\":"); gs_arena_append_i64_dec(&ja, triad_fp);
    }
    gs_arena_append_cstr(&ja, "}\n");
    if (act_append_receipt(rec_path, (const char *)ja.base, ja.pos) < 0) {
        if (json_mode) json_fail_exit("ACTIVATE_RECEIPT_FAILED", "failed to append receipt", 1);
        static const char e[] = "ERR[activate]: failed to append receipt\n";
        gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
    }
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    cas_register_pin_consumer(cas_dir, consumer_dir);
    if (json_mode) {
        gs_arena_append_cstr(&g_out, "{\"status\":\"OK\",\"request_id\":\""); json_append_esc(&g_out, rid);
        gs_arena_append_cstr(&g_out, "\",\"artifact\":\""); json_append_esc(&g_out, cas_sha);
        gs_arena_append_cstr(&g_out, "\",\"prev\":\""); json_append_esc(&g_out, prev);
        gs_arena_append_cstr(&g_out, "\",\"new\":\""); json_append_esc(&g_out, cas_sha);
        gs_arena_append_cstr(&g_out, "\",\"consumer\":\""); json_append_esc(&g_out, consumer_dir);
        gs_arena_append_cstr(&g_out, "\",\"bytes\":"); gs_arena_append_i64_dec(&g_out, (i64)sz);
        gs_arena_append_cstr(&g_out, ",\"replayed\":false}\n");
    } else {
        gs_arena_append_cstr(&g_out, "GS_ACTIVATE=OK request_id="); gs_arena_append_cstr(&g_out, rid);
        gs_arena_append_cstr(&g_out, " artifact="); gs_arena_append_cstr(&g_out, cas_sha);
        gs_arena_append_cstr(&g_out, " prev="); gs_arena_append_cstr(&g_out, prev);
        gs_arena_append_cstr(&g_out, " new="); gs_arena_append_cstr(&g_out, cas_sha);
        gs_arena_append_cstr(&g_out, " consumer="); gs_arena_append_cstr(&g_out, consumer_dir);
        gs_arena_append_cstr(&g_out, " bytes="); gs_arena_append_i64_dec(&g_out, (i64)sz);
        gs_arena_append_u8(&g_out, '\n');
    }
    gs_sys_write_all(1, g_out.base, g_out.pos); gs_sys_exit_group(0);
}

static void cmd_rollback(const char *consumer_dir, const char *triad_cas_key, i64 triad_fp, int json_mode) {
    if (triad_cas_key && triad_cas_key[0] && !cas_is_hex64(triad_cas_key)) {
        static const char e[] = "ERR[rollback]: --triad-cas-key must be 64 lowercase hex chars\n";
        gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(2);
    }
    char cur_link[512], rec_path[512];
    join_path(cur_link, sizeof(cur_link), consumer_dir, "current");
    join_path(rec_path, sizeof(rec_path), consumer_dir, "receipts.jsonl");
    char cur_buf[512];
    i64 rl = act_sys_readlink(cur_link, cur_buf, sizeof(cur_buf) - 1);
    if (rl <= 0) {
        if (json_mode) json_fail_exit("ROLLBACK_NO_ACTIVE", "no active symlink", 1);
        static const char e[] = "ERR[rollback]: no active symlink\n";
        gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
    }
    cur_buf[rl] = '\0';
    const char *cur_hash = act_basename(cur_buf);
    char prev_hash[128], cas_dir[256];
    if (!act_find_prev_receipt(rec_path, prev_hash, sizeof(prev_hash), cas_dir, sizeof(cas_dir))) {
        if (json_mode) json_fail_exit("ROLLBACK_NO_PREV", "no previous version in receipts", 1);
        static const char e[] = "ERR[rollback]: no previous version in receipts\n";
        gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
    }
    const char *cd = cas_dir[0] ? cas_dir : ".gs-cache/cas";
    char target_path[512];
    join_path(target_path, sizeof(target_path), cd, prev_hash);
    u64 sz = 0; u8 dig[32]; char hex[65];
    if (read_file_and_hash(target_path, g_file_buf, MAX_FILE_BYTES, &sz, dig, hex) < 0 || !str_eq(hex, prev_hash)) {
        if (json_mode) json_fail_exit("ROLLBACK_CAS_MISMATCH", "previous CAS artifact missing or SHA-256 mismatch", 1);
        static const char e[] = "ERR[rollback]: previous CAS artifact missing or SHA-256 mismatch\n";
        gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
    }
    if (act_atomic_symlink(consumer_dir, target_path) < 0) {
        if (json_mode) json_fail_exit("ROLLBACK_RENAME_FAILED", "atomic symlink+rename failed", 1);
        static const char e[] = "ERR[rollback]: atomic symlink+rename failed\n";
        gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
    }
    u8 jbuf[1024]; Arena ja;
    gs_arena_init(&ja, jbuf, sizeof(jbuf));
    gs_arena_append_cstr(&ja, "{\"op\":\"rollback\",\"source\":\"cas\",\"cas_dir\":\""); gs_arena_append_cstr(&ja, cd);
    gs_arena_append_cstr(&ja, "\",\"consumer\":\""); gs_arena_append_cstr(&ja, consumer_dir);
    gs_arena_append_cstr(&ja, "\",\"prev\":\""); gs_arena_append_cstr(&ja, cur_hash);
    gs_arena_append_cstr(&ja, "\",\"new\":\""); gs_arena_append_cstr(&ja, prev_hash);
    char prev_rec_h[65]; act_last_receipt_hash(rec_path, prev_rec_h);
    gs_arena_append_cstr(&ja, "\",\"prev_receipt_sha256\":\""); gs_arena_append_cstr(&ja, prev_rec_h);
    gs_arena_append_cstr(&ja, "\",\"bytes\":"); gs_arena_append_i64_dec(&ja, (i64)sz);
    if (triad_cas_key && triad_cas_key[0]) {
        gs_arena_append_cstr(&ja, ",\"triad_cas_key\":\""); gs_arena_append_cstr(&ja, triad_cas_key);
        gs_arena_append_cstr(&ja, "\"");
    }
    if (triad_fp > 0) {
        gs_arena_append_cstr(&ja, ",\"triad_fp31\":"); gs_arena_append_i64_dec(&ja, triad_fp);
    }
    gs_arena_append_cstr(&ja, "}\n");
    if (act_append_receipt(rec_path, (const char *)ja.base, ja.pos) < 0) {
        if (json_mode) json_fail_exit("ROLLBACK_RECEIPT_FAILED", "failed to append receipt", 1);
        static const char e[] = "ERR[rollback]: failed to append receipt\n";
        gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
    }
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    cas_register_pin_consumer(cd, consumer_dir);
    if (json_mode) {
        gs_arena_append_cstr(&g_out, "{\"status\":\"OK\",\"consumer\":\""); json_append_esc(&g_out, consumer_dir);
        gs_arena_append_cstr(&g_out, "\",\"prev\":\""); json_append_esc(&g_out, cur_hash);
        gs_arena_append_cstr(&g_out, "\",\"new\":\""); json_append_esc(&g_out, prev_hash);
        gs_arena_append_cstr(&g_out, "\"}\n");
    } else {
        gs_arena_append_cstr(&g_out, "GS_ROLLBACK=OK consumer="); gs_arena_append_cstr(&g_out, consumer_dir);
        gs_arena_append_cstr(&g_out, " prev="); gs_arena_append_cstr(&g_out, cur_hash);
        gs_arena_append_cstr(&g_out, " new="); gs_arena_append_cstr(&g_out, prev_hash);
        gs_arena_append_u8(&g_out, '\n');
    }
    gs_sys_write_all(1, g_out.base, g_out.pos); gs_sys_exit_group(0);
}

static void act_bytes_to_hex(const u8 dig[32], char out[65]) {
    static const char hx[] = "0123456789abcdef";
    for (int i = 0; i < 32; i++) { out[i * 2] = hx[(dig[i] >> 4) & 0xF]; out[i * 2 + 1] = hx[dig[i] & 0xF]; }
    out[64] = '\0';
}

static void act_last_receipt_hash(const char *receipts_path, char out_hex[65]) {
    static const char genesis[] = "0000000000000000000000000000000000000000000000000000000000000000";
    copy_cstr_lim(out_hex, 65, genesis);
    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, receipts_path);
    if (fd < 0) return;
    i64 n = gs_sys_read_all(fd, g_file_buf2, MAX_FILE_BYTES - 1);
    gs_sys_close(fd);
    if (n <= 0) return;
    const u8 *cur = g_file_buf2, *end = cur + n, *last_s = 0, *last_e = 0;
    while (cur < end) {
        const u8 *nl = cur; while (nl < end && *nl != '\n') nl++;
        const u8 *le = (nl < end) ? nl + 1 : end;
        if (nl > cur) { last_s = cur; last_e = le; }
        cur = le;
    }
    if (last_s && last_e > last_s) { u8 d[32]; gs_sha256(last_s, (u64)(last_e - last_s), d); act_bytes_to_hex(d, out_hex); }
}

static int sc_is_lhex(char c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
}

static int sc_ends_with_elf(const char *s) {
    u64 n = 0; while (s[n]) n++;
    return n >= 5 && s[n-4] == '.' && s[n-3] == 'e' && s[n-2] == 'l' && s[n-1] == 'f';
}

static int sc_parse_sum_line(const u8 *line, u64 len, char hex_out[65], char name_out[256]) {
    if (len < 66) return 0;
    for (u64 i = 0; i < 64; i++) {
        if (!sc_is_lhex((char)line[i])) return 0;
        hex_out[i] = (char)line[i];
    }
    hex_out[64] = '\0';
    u64 p = 64;
    if (line[p] != ' ' && line[p] != '\t') return 0;
    while (p < len && (line[p] == ' ' || line[p] == '\t')) p++;
    if (p < len && line[p] == '*') p++;
    u64 out = 0;
    while (p < len && line[p] != '\r' && line[p] != '\n' && out + 1 < 256) {
        name_out[out++] = (char)line[p++];
    }
    name_out[out] = '\0';
    return out > 0;
}

static int sc_verify_bootstrap_bundle(const char *root, u64 *out_total, int *out_elf_ok) {
    char p_sum[512], p_dir[512], p_file[768], exp_hex[65], name[256], got_hex[65];
    u8 dig[32];
    u64 total = 0;
    int elf_ok = 0, bad = 0;

    join_path(p_sum, sizeof(p_sum), root, "bootstrap/gs-seed.x86_64.elf.sha256");
    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, p_sum);
    if (fd < 0) { bad++; }
    else {
        i64 rn = gs_sys_read_all(fd, g_file_buf2, 4096);
        gs_sys_close(fd);
        if (rn <= 0 || !sc_parse_sum_line(g_file_buf2, (u64)rn, exp_hex, name)) {
            bad++;
        } else {
            u64 sz = 0;
            join_path(p_file, sizeof(p_file), root, "bootstrap/gs-seed.x86_64.elf");
            if (read_file_and_hash(p_file, g_file_buf, MAX_FILE_BYTES, &sz, dig, got_hex) == 0 &&
                verify_elf64_zero_libc(g_file_buf, sz) && str_eq(got_hex, exp_hex)) {
                elf_ok++;
                total += sz;
            } else {
                bad++;
            }
        }
    }

    join_path(p_dir, sizeof(p_dir), root, "bootstrap/stages");
    join_path(p_sum, sizeof(p_sum), root, "bootstrap/stages/SHA256SUMS");
    fd = gs_sys_openat_ro_nofollow(AT_FDCWD, p_sum);
    if (fd < 0) { bad++; }
    else {
        i64 rn = gs_sys_read_all(fd, g_file_buf2, 65536);
        gs_sys_close(fd);
        if (rn <= 0) {
            bad++;
        } else {
            const u8 *cur = g_file_buf2, *end = cur + rn;
            while (cur < end) {
                const u8 *nl = cur;
                while (nl < end && *nl != '\n') nl++;
                u64 llen = (u64)(nl - cur);
                if (llen > 0) {
                    if (!sc_parse_sum_line(cur, llen, exp_hex, name)) {
                        bad++;
                    } else if (sc_ends_with_elf(name)) {
                        u64 sz = 0;
                        join_path(p_file, sizeof(p_file), p_dir, name);
                        if (read_file_and_hash(p_file, g_file_buf, MAX_FILE_BYTES, &sz, dig, got_hex) == 0 &&
                            verify_elf64_zero_libc(g_file_buf, sz) && str_eq(got_hex, exp_hex)) {
                            elf_ok++;
                            total += sz;
                        } else {
                            bad++;
                        }
                    }
                }
                cur = (nl < end) ? nl + 1 : end;
            }
        }
    }

    if (out_total) *out_total = total;
    if (out_elf_ok) *out_elf_ok = elf_ok;
    return (bad == 0 && elf_ok == 7 && total > 0 && total < 1048576ULL) ? 1 : 0;
}

static int sc_verify_runtime_sums(const char *root, int *out_ok, int *out_fail) {
    char p_sum[512], p_dir[512], p_file[512], exp_hex[65], got_hex[65], name[256];
    u8 dig[32];
    int ok_cnt = 0, bad = 0;
    join_path(p_dir, sizeof(p_dir), root, "selfhost-pure-gs/runtime");
    join_path(p_sum, sizeof(p_sum), p_dir, "SHA256SUMS");
    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, p_sum);
    if (fd < 0) {
        join_path(p_dir, sizeof(p_dir), root, "bootstrap/stages");
        join_path(p_sum, sizeof(p_sum), p_dir, "SHA256SUMS");
        fd = gs_sys_openat_ro_nofollow(AT_FDCWD, p_sum);
    }
    if (fd < 0) { if (out_ok) *out_ok = 0; if (out_fail) *out_fail = 1; return 0; }
    i64 n = gs_sys_read_all(fd, g_file_buf2, MAX_FILE_BYTES - 1);
    gs_sys_close(fd);
    if (n <= 0) { if (out_ok) *out_ok = 0; if (out_fail) *out_fail = 1; return 0; }
    const u8 *cur = g_file_buf2, *end = cur + n;
    while (cur < end) {
        const u8 *nl = cur;
        while (nl < end && *nl != '\n') nl++;
        u64 ln = (u64)(nl - cur);
        if (ln > 66 && cur[64] == ' ' && (cur[65] == ' ' || cur[65] == '*')) {
            for (u64 i = 0; i < 64; i++) exp_hex[i] = (char)cur[i];
            exp_hex[64] = 0;
            u64 off = 66;
            while (off < ln && cur[off] == ' ') off++;
            u64 nl2 = ln - off;
            if (cas_is_hex64(exp_hex) && nl2 > 0 && nl2 < sizeof(name)) {
                for (u64 i = 0; i < nl2; i++) name[i] = (char)cur[off + i];
                name[nl2] = 0;
                u64 sz = 0;
                join_path(p_file, sizeof(p_file), p_dir, name);
                if (read_file_and_hash(p_file, g_file_buf, MAX_FILE_BYTES, &sz, dig, got_hex) == 0 &&
                    str_eq(got_hex, exp_hex)) {
                    ok_cnt++;
                } else {
                    bad++;
                }
            } else {
                bad++;
            }
        }
        cur = (nl < end) ? nl + 1 : end;
    }
    if (out_ok) *out_ok = ok_cnt;
    if (out_fail) *out_fail = bad;
    return (bad == 0 && ok_cnt > 0) ? 1 : 0;
}

static void cmd_supply_chain_verify_ex(const char *root, int json_mode, int strict_headroom, int verify_runtime) {
    u64 total = 0;
    int elf_ok = 0;
    int ok = sc_verify_bootstrap_bundle(root, &total, &elf_ok);
    if (total > 1048576ULL) ok = 0;
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    i64 headroom = (i64)1048576 - (i64)total;
    int headroom_warn = (headroom < 131072) ? 1 : 0;
    int hr_fail = (strict_headroom && headroom_warn && ok) ? 1 : 0;
    if (hr_fail) ok = 0;
    int rt_ok = 0, rt_fail = 0, rt_bad = 0;
    if (verify_runtime) {
        if (!sc_verify_runtime_sums(root, &rt_ok, &rt_fail)) { rt_bad = 1; ok = 0; }
    }
    if (json_mode) {
        gs_arena_append_cstr(&g_out, "{\"status\":\"");
        gs_arena_append_cstr(&g_out, ok ? "PASS" : "FAIL");
        if (!ok) {
            if (hr_fail) gs_arena_append_cstr(&g_out, "\",\"code\":\"HEADROOM_BELOW_THRESHOLD\",\"detail\":\"bootstrap headroom below 131072 bytes");
            else if (rt_bad && !hr_fail) gs_arena_append_cstr(&g_out, "\",\"code\":\"RUNTIME_SUMS_FAIL\",\"detail\":\"runtime SHA256SUMS verification failed");
            else gs_arena_append_cstr(&g_out, "\",\"code\":\"SUPPLY_CHAIN_FAIL\",\"detail\":\"bootstrap verification or size cap failed");
        }
        gs_arena_append_cstr(&g_out, "\",\"elf_ok\":"); gs_arena_append_i64_dec(&g_out, elf_ok);
        gs_arena_append_cstr(&g_out, ",\"elf_expected\":7,\"total_bytes\":"); gs_arena_append_i64_dec(&g_out, (i64)total);
        gs_arena_append_cstr(&g_out, ",\"cap_bytes\":1048576,\"headroom_bytes\":");
        gs_arena_append_i64_dec(&g_out, headroom);
        gs_arena_append_cstr(&g_out, ",\"headroom_warn\":");
        gs_arena_append_cstr(&g_out, headroom_warn ? "true" : "false");
        if (verify_runtime) {
            gs_arena_append_cstr(&g_out, ",\"runtime_ok\":"); gs_arena_append_i64_dec(&g_out, rt_ok);
            gs_arena_append_cstr(&g_out, ",\"runtime_fail\":"); gs_arena_append_i64_dec(&g_out, rt_fail);
        }
        gs_arena_append_cstr(&g_out, ",\"zero_libc\":true}\n");
    } else {
        gs_arena_append_cstr(&g_out, ok ? "GS_SUPPLY_CHAIN_VERIFY=PASS" : "GS_SUPPLY_CHAIN_VERIFY=FAIL");
        gs_arena_append_cstr(&g_out, " elf_ok="); gs_arena_append_i64_dec(&g_out, elf_ok);
        gs_arena_append_cstr(&g_out, "/7 total_bytes="); gs_arena_append_i64_dec(&g_out, (i64)total);
        gs_arena_append_cstr(&g_out, " cap_bytes=1048576 headroom_warn=");
        gs_arena_append_i64_dec(&g_out, headroom_warn);
        if (verify_runtime) {
            gs_arena_append_cstr(&g_out, " runtime_ok="); gs_arena_append_i64_dec(&g_out, rt_ok);
            gs_arena_append_cstr(&g_out, " runtime_fail="); gs_arena_append_i64_dec(&g_out, rt_fail);
        }
        gs_arena_append_cstr(&g_out, " zero_libc=1\n");
    }
    gs_sys_write_all(1, g_out.base, g_out.pos);
    gs_sys_exit_group(ok ? 0 : 1);
}

static int verify_receipts_chain_rc(const char *consumer_dir, i64 *out_lines, char head_out[65]) {
    static const char genesis[] = "0000000000000000000000000000000000000000000000000000000000000000";
    char rec_path[512], expected[65], got[128];
    join_path(rec_path, sizeof(rec_path), consumer_dir, "receipts.jsonl");
    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, rec_path);
    if (fd < 0) return 1;
    i64 n = gs_sys_read_all(fd, g_file_buf2, MAX_FILE_BYTES - 1);
    gs_sys_close(fd);
    if (n <= 0) return 1;
    copy_cstr_lim(expected, 65, genesis);
    const u8 *cur = g_file_buf2, *end = cur + n;
    i64 lines = 0;
    while (cur < end) {
        const u8 *nl = cur; while (nl < end && *nl != '\n') nl++;
        const u8 *le = (nl < end) ? nl + 1 : end;
        if (nl == cur) { cur = le; continue; }
        lines++;
        if (!act_extract_json_str((const char *)cur, (u64)(nl - cur), "prev_receipt_sha256", got, sizeof(got)) ||
            !str_eq(got, expected)) {
            if (out_lines) *out_lines = lines;
            return 1;
        }
        u8 d[32]; gs_sha256(cur, (u64)(le - cur), d); act_bytes_to_hex(d, expected);
        cur = le;
    }
    if (out_lines) *out_lines = lines;
    if (head_out) copy_cstr_lim(head_out, 65, expected);
    return 0;
}

static int rva_has_receipts_file(const char *dir) {
    char rp[512];
    join_path(rp, sizeof(rp), dir, "receipts.jsonl");
    return (gs_sys_lstat(rp, g_stat) == 0);
}

static void rva_check_one(const char *cbuf, i64 *total, i64 *pass, i64 *fail, Arena *items, int json_mode) {
    char head_h[65];
    (*total)++;
    i64 lines = 0;
    head_h[0] = '\0';
    int ok = (verify_receipts_chain_rc(cbuf, &lines, head_h) == 0);
    if (ok) (*pass)++; else (*fail)++;
    if (json_mode) {
        if (*total > 1) gs_arena_append_u8(items, ',');
        gs_arena_append_cstr(items, "{\"consumer\":\"");
        json_append_esc(items, cbuf);
        gs_arena_append_cstr(items, ok ? "\",\"status\":\"PASS\",\"lines\":" : "\",\"status\":\"FAIL\",\"line\":");
        gs_arena_append_i64_dec(items, lines);
        if (ok) {
            gs_arena_append_cstr(items, ",\"head\":\"");
            gs_arena_append_cstr(items, head_h);
            gs_arena_append_cstr(items, "\"");
        }
        gs_arena_append_u8(items, '}');
    } else if (ok) {
        gs_arena_append_cstr(&g_out, "RECEIPTS_CONSUMER=PASS consumer=");
        gs_arena_append_cstr(&g_out, cbuf);
        gs_arena_append_cstr(&g_out, " lines=");
        gs_arena_append_i64_dec(&g_out, lines);
        gs_arena_append_u8(&g_out, '\n');
    } else {
        gs_arena_append_cstr(&g_out, "RECEIPTS_CONSUMER=FAIL consumer=");
        gs_arena_append_cstr(&g_out, cbuf);
        gs_arena_append_cstr(&g_out, " line=");
        gs_arena_append_i64_dec(&g_out, lines);
        gs_arena_append_u8(&g_out, '\n');
    }
}

static void cmd_receipts_verify_all_ex(const char *cas_dir, int json_mode, const char **explicit_dirs, int explicit_n) {
    if (explicit_n > 0) {
        i64 total = 0, pass = 0, fail = 0;
        static u8 exp_items_buf[16384];
        Arena items;
        gs_arena_init(&items, exp_items_buf, sizeof(exp_items_buf));
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        for (int i = 0; i < explicit_n; i++) {
            rva_check_one(explicit_dirs[i], &total, &pass, &fail, &items, json_mode);
        }
        if (json_mode) {
            gs_arena_append_cstr(&g_out, "{\"status\":\"");
            gs_arena_append_cstr(&g_out, (fail == 0) ? "PASS" : "FAIL");
            if (fail != 0) { gs_arena_append_cstr(&g_out, "\",\"code\":\"RECEIPTS_VERIFY_ALL_FAIL\",\"detail\":\"one or more consumer receipt chains failed"); }
            gs_arena_append_cstr(&g_out, "\",\"total\":"); gs_arena_append_i64_dec(&g_out, total);
            gs_arena_append_cstr(&g_out, ",\"pass\":"); gs_arena_append_i64_dec(&g_out, pass);
            gs_arena_append_cstr(&g_out, ",\"fail\":"); gs_arena_append_i64_dec(&g_out, fail);
            gs_arena_append_cstr(&g_out, ",\"consumers\":[");
            gs_arena_append_bytes(&g_out, items.base, items.pos);
            gs_arena_append_cstr(&g_out, "]}\n");
        } else {
            gs_arena_append_cstr(&g_out, (fail == 0) ? "GS_RECEIPTS_VERIFY_ALL=PASS" : "GS_RECEIPTS_VERIFY_ALL=FAIL");
            gs_arena_append_cstr(&g_out, " total="); gs_arena_append_i64_dec(&g_out, total);
            gs_arena_append_cstr(&g_out, " pass="); gs_arena_append_i64_dec(&g_out, pass);
            gs_arena_append_cstr(&g_out, " fail="); gs_arena_append_i64_dec(&g_out, fail);
            gs_arena_append_u8(&g_out, '\n');
        }
        gs_sys_write_all(1, g_out.base, g_out.pos);
        gs_sys_exit_group((fail == 0) ? 0 : 1);
    }
    char pins_dir[512], pfile[640], cbuf[512];
    cas_pins_dir_from_cas(cas_dir, pins_dir, sizeof(pins_dir));
    i64 dfd = gs_sys_openat(AT_FDCWD, pins_dir, 0x90000, 0);
    i64 total = 0, pass = 0, fail = 0;
    static u8 items_buf[16384];
    Arena items;
    gs_arena_init(&items, items_buf, sizeof(items_buf));
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    if (dfd >= 0) {
        u8 dent[8192];
        for (;;) {
            i64 nread = gs_sys_getdents64(dfd, dent, sizeof(dent));
            if (nread <= 0) break;
            i64 pos = 0;
            while (pos + 20 <= nread) {
                u16 reclen = (u16)dent[pos + 16] | ((u16)dent[pos + 17] << 8);
                if (reclen < 20 || pos + reclen > nread) break;
                const char *name = (const char *)(dent + pos + 19);
                pos += reclen;
                if (name[0] == '.' && (name[1] == '\0' || (name[1] == '.' && name[2] == '\0'))) continue;
                u64 nl = 0; while (name[nl]) nl++;
                if (nl < 5 || name[nl-4] != '.' || name[nl-3] != 'p' || name[nl-2] != 'i' || name[nl-1] != 'n') continue;
                join_path(pfile, sizeof(pfile), pins_dir, name);
                i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, pfile);
                if (fd < 0) continue;
                i64 rn = gs_sys_read_all(fd, cbuf, sizeof(cbuf) - 1);
                gs_sys_close(fd);
                if (rn <= 0) continue;
                cbuf[rn] = '\0';
                for (i64 k = 0; k < rn; k++) if (cbuf[k] == '\n' || cbuf[k] == '\r') { cbuf[k] = '\0'; break; }
                if (!cbuf[0]) continue;
                if (gs_sys_lstat(cbuf, g_stat) != 0) continue;
                rva_check_one(cbuf, &total, &pass, &fail, &items, json_mode);
            }
        }
        gs_sys_close(dfd);
    }
    if (json_mode) {
        gs_arena_append_cstr(&g_out, "{\"status\":\"");
        gs_arena_append_cstr(&g_out, (fail == 0) ? "PASS" : "FAIL");
        if (fail != 0) { gs_arena_append_cstr(&g_out, "\",\"code\":\"RECEIPTS_VERIFY_ALL_FAIL\",\"detail\":\"one or more consumer receipt chains failed"); }
        gs_arena_append_cstr(&g_out, "\",\"total\":"); gs_arena_append_i64_dec(&g_out, total);
        gs_arena_append_cstr(&g_out, ",\"pass\":"); gs_arena_append_i64_dec(&g_out, pass);
        gs_arena_append_cstr(&g_out, ",\"fail\":"); gs_arena_append_i64_dec(&g_out, fail);
        gs_arena_append_cstr(&g_out, ",\"consumers\":[");
        gs_arena_append_bytes(&g_out, items.base, items.pos);
        gs_arena_append_cstr(&g_out, "]}\n");
    } else {
        gs_arena_append_cstr(&g_out, (fail == 0) ? "GS_RECEIPTS_VERIFY_ALL=PASS" : "GS_RECEIPTS_VERIFY_ALL=FAIL");
        gs_arena_append_cstr(&g_out, " total="); gs_arena_append_i64_dec(&g_out, total);
        gs_arena_append_cstr(&g_out, " pass="); gs_arena_append_i64_dec(&g_out, pass);
        gs_arena_append_cstr(&g_out, " fail="); gs_arena_append_i64_dec(&g_out, fail);
        gs_arena_append_u8(&g_out, '\n');
    }
    gs_sys_write_all(1, g_out.base, g_out.pos);
    gs_sys_exit_group((fail == 0) ? 0 : 1);
}

/* cmd_receipts_verify_all replaced by cmd_receipts_verify_all_ex */

static void cmd_verify_receipts(const char *consumer_dir, int triad_v2, i64 triad_fp, const char *exp_sha, const char *cas_key, const char *cache_dir, int json_mode) {
    static const char genesis[] = "0000000000000000000000000000000000000000000000000000000000000000";
    char rec_path[512];
    if (cache_dir && cache_dir[0] && cas_key && cas_key[0]) {
        int crc = triad_verify_cas_entry(cache_dir, cas_key, exp_sha);
        if (crc != 0) {
            gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
            if (json_mode) {
                gs_arena_append_cstr(&g_out, "{\"status\":\"FAIL\",\"stage\":\"cas\",\"rc\":");
                gs_arena_append_i64_dec(&g_out, crc);
                gs_arena_append_cstr(&g_out, ",\"cas_key\":\""); json_append_esc(&g_out, cas_key);
                gs_arena_append_cstr(&g_out, "\"}\n");
                gs_sys_write_all(1, g_out.base, g_out.pos);
            } else {
                gs_arena_append_cstr(&g_out, "ERR[verify-receipts]: cas verify failed rc=");
                gs_arena_append_i64_dec(&g_out, crc);
                gs_arena_append_u8(&g_out, '\n');
                gs_sys_write_all(2, g_out.base, g_out.pos);
            }
            gs_sys_exit_group(crc);
        }
    }
    int cas_verified = (cache_dir && cache_dir[0] && cas_key && cas_key[0]) ? 1 : 0;

    if (triad_v2) {
        /* consumer_dir may point directly to a single receipt JSON file or a directory containing receipts.jsonl */
        i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, consumer_dir);
        if (fd < 0) {
            join_path(rec_path, sizeof(rec_path), consumer_dir, "receipts.jsonl");
            fd = gs_sys_openat_ro_nofollow(AT_FDCWD, rec_path);
        }
        if (fd < 0) { static const char e[] = "ERR[verify-receipts]: missing triad-v2 receipt input\n"; gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1); }
        i64 n = gs_sys_read_all(fd, g_file_buf2, MAX_FILE_BYTES - 1);
        gs_sys_close(fd);
        if (n <= 0) { static const char e[] = "ERR[verify-receipts]: empty triad-v2 receipt input\n"; gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1); }
        g_file_buf2[n] = '\0';
        const u8 *cur = g_file_buf2, *end = cur + n;
        i64 lines = 0, last_act_fp = 0;
        while (cur < end) {
            const u8 *nl = cur; while (nl < end && *nl != '\n') nl++;
            const u8 *le = (nl < end) ? nl + 1 : end;
            u64 llen = (u64)(nl - cur);
            if (llen == 0) { cur = le; continue; }
            lines++;
            i64 act_fp = 0;
            int vrc = triad_verify_v2_receipt_line((const char *)cur, llen, triad_fp, exp_sha, &act_fp);
            if (vrc != 0) {
                gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
                if (json_mode) {
                    gs_arena_append_cstr(&g_out, "{\"status\":\"FAIL\",\"stage\":\"triad-v2\",\"line\":");
                    gs_arena_append_i64_dec(&g_out, lines);
                    gs_arena_append_cstr(&g_out, ",\"rc\":"); gs_arena_append_i64_dec(&g_out, vrc);
                    gs_arena_append_cstr(&g_out, "}\n");
                    gs_sys_write_all(1, g_out.base, g_out.pos);
                } else {
                    gs_arena_append_cstr(&g_out, "ERR[verify-receipts]: triad-v2 fail at line ");
                    gs_arena_append_i64_dec(&g_out, lines);
                    gs_arena_append_cstr(&g_out, " rc="); gs_arena_append_i64_dec(&g_out, vrc);
                    gs_arena_append_u8(&g_out, '\n');
                    gs_sys_write_all(2, g_out.base, g_out.pos);
                }
                gs_sys_exit_group(vrc);
            }
            last_act_fp = act_fp;
            cur = le;
        }
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        if (json_mode) {
            gs_arena_append_cstr(&g_out, "{\"status\":\"PASS\",\"stage\":\"triad-v2\",\"lines\":");
            gs_arena_append_i64_dec(&g_out, lines);
            gs_arena_append_cstr(&g_out, ",\"act_fp31\":"); gs_arena_append_i64_dec(&g_out, last_act_fp);
            gs_arena_append_cstr(&g_out, ",\"cas_verified\":"); gs_arena_append_cstr(&g_out, cas_verified ? "true" : "false");
            if (cas_key && cas_key[0]) {
                gs_arena_append_cstr(&g_out, ",\"cas_key\":\""); json_append_esc(&g_out, cas_key);
                gs_arena_append_cstr(&g_out, "\"");
            }
            gs_arena_append_cstr(&g_out, "}\n");
        } else {
            gs_arena_append_cstr(&g_out, "GS_VERIFY_RECEIPTS=PASS stage=triad-v2 lines=");
            gs_arena_append_i64_dec(&g_out, lines);
            gs_arena_append_cstr(&g_out, " act_fp31="); gs_arena_append_i64_dec(&g_out, last_act_fp);
            gs_arena_append_cstr(&g_out, " cas_verified="); gs_arena_append_i64_dec(&g_out, cas_verified);
            gs_arena_append_u8(&g_out, '\n');
        }
        gs_sys_write_all(1, g_out.base, g_out.pos);
        gs_sys_exit_group(0);
    }

    join_path(rec_path, sizeof(rec_path), consumer_dir, "receipts.jsonl");
    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, rec_path);
    if (fd < 0) { if (json_mode) json_fail_exit("RECEIPTS_MISSING", "missing receipts.jsonl", 1); static const char e[] = "ERR[verify-receipts]: missing receipts.jsonl\n"; gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1); }
    i64 n = gs_sys_read_all(fd, g_file_buf2, MAX_FILE_BYTES - 1);
    gs_sys_close(fd);
    if (n <= 0) { if (json_mode) json_fail_exit("RECEIPTS_EMPTY", "empty receipts.jsonl", 1); static const char e[] = "ERR[verify-receipts]: empty receipts.jsonl\n"; gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1); }
    char expected[65], got[128];
    copy_cstr_lim(expected, 65, genesis);
    const u8 *cur = g_file_buf2, *end = cur + n;
    i64 lines = 0;
    while (cur < end) {
        const u8 *nl = cur; while (nl < end && *nl != '\n') nl++;
        const u8 *le = (nl < end) ? nl + 1 : end;
        if (nl == cur) { cur = le; continue; }
        lines++;
        if (!act_extract_json_str((const char *)cur, (u64)(nl - cur), "prev_receipt_sha256", got, sizeof(got)) || !str_eq(got, expected)) {
            gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
            if (json_mode) {
                gs_arena_append_cstr(&g_out, "{\"status\":\"FAIL\",\"code\":\"RECEIPT_CHAIN_BREAK\",\"detail\":\"prev_receipt_sha256 mismatch\",\"consumer\":\""); json_append_esc(&g_out, consumer_dir);
                gs_arena_append_cstr(&g_out, "\",\"line\":"); gs_arena_append_i64_dec(&g_out, lines);
                gs_arena_append_cstr(&g_out, "}\n");
                gs_sys_write_all(1, g_out.base, g_out.pos);
            } else {
                gs_arena_append_cstr(&g_out, "ERR[verify-receipts]: chain break at line ");
                gs_arena_append_i64_dec(&g_out, lines);
                gs_arena_append_u8(&g_out, '\n');
                gs_sys_write_all(2, g_out.base, g_out.pos);
            }
            gs_sys_exit_group(1);
        }
        u8 d[32]; gs_sha256(cur, (u64)(le - cur), d); act_bytes_to_hex(d, expected);
        cur = le;
    }
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    if (json_mode) {
        gs_arena_append_cstr(&g_out, "{\"status\":\"PASS\",\"consumer\":\""); json_append_esc(&g_out, consumer_dir);
        gs_arena_append_cstr(&g_out, "\",\"lines\":"); gs_arena_append_i64_dec(&g_out, lines);
        gs_arena_append_cstr(&g_out, ",\"head\":\""); gs_arena_append_cstr(&g_out, expected);
        gs_arena_append_cstr(&g_out, "\"}\n");
    } else {
        gs_arena_append_cstr(&g_out, "GS_VERIFY_RECEIPTS=PASS consumer=");
        gs_arena_append_cstr(&g_out, consumer_dir);
        gs_arena_append_cstr(&g_out, " lines=");
        gs_arena_append_i64_dec(&g_out, lines);
        gs_arena_append_cstr(&g_out, " head=");
        gs_arena_append_cstr(&g_out, expected);
        gs_arena_append_u8(&g_out, '\n');
    }
    gs_sys_write_all(1, g_out.base, g_out.pos);
    gs_sys_exit_group(0);
}

static void cmd_pins_list(const char *cas_dir, int json_mode) {
    static const char genesis[] = "0000000000000000000000000000000000000000000000000000000000000000";
    char pins_dir[512], pfile[640], cbuf[512], cur_link[512], lbuf[512], rec_path[512];
    cas_pins_dir_from_cas(cas_dir, pins_dir, sizeof(pins_dir));
    i64 dfd = gs_sys_openat(AT_FDCWD, pins_dir, 0x90000, 0);
    i64 total = 0, live = 0, missing = 0;
    static u8 pl_buf[16384];
    Arena pl_items;
    gs_arena_init(&pl_items, pl_buf, sizeof(pl_buf));
    if (dfd >= 0) {
        u8 dent[8192];
        for (;;) {
            i64 nread = gs_sys_getdents64(dfd, dent, sizeof(dent));
            if (nread <= 0) break;
            i64 pos = 0;
            while (pos + 20 <= nread) {
                u16 reclen = (u16)dent[pos + 16] | ((u16)dent[pos + 17] << 8);
                if (reclen < 20 || pos + reclen > nread) break;
                const char *name = (const char *)(dent + pos + 19);
                pos += reclen;
                if (name[0] == '.' && (name[1] == '\0' || (name[1] == '.' && name[2] == '\0'))) continue;
                u64 nl = 0; while (name[nl]) nl++;
                if (nl < 5 || name[nl-4] != '.' || name[nl-3] != 'p' || name[nl-2] != 'i' || name[nl-1] != 'n') continue;
                join_path(pfile, sizeof(pfile), pins_dir, name);
                i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, pfile);
                if (fd < 0) continue;
                i64 rn = gs_sys_read_all(fd, cbuf, sizeof(cbuf) - 1);
                gs_sys_close(fd);
                if (rn <= 0) continue;
                cbuf[rn] = '\0';
                for (i64 k = 0; k < rn; k++) if (cbuf[k] == '\n' || cbuf[k] == '\r') { cbuf[k] = '\0'; break; }
                if (!cbuf[0]) continue;
                total++;
                int ex = (gs_sys_lstat(cbuf, g_stat) == 0) ? 1 : 0;
                if (ex) live++; else missing++;
                const char *active = "none";
                if (ex) {
                    join_path(cur_link, sizeof(cur_link), cbuf, "current");
                    i64 rl = act_sys_readlink(cur_link, lbuf, sizeof(lbuf) - 1);
                    if (rl > 0) { lbuf[rl] = '\0'; active = act_basename(lbuf); }
                }
                i64 rcnt = 0;
                char head_h[65];
                copy_cstr_lim(head_h, sizeof(head_h), genesis);
                if (ex) {
                    join_path(rec_path, sizeof(rec_path), cbuf, "receipts.jsonl");
                    i64 rfd = gs_sys_openat_ro_nofollow(AT_FDCWD, rec_path);
                    if (rfd >= 0) {
                        i64 gn = gs_sys_read_all(rfd, g_file_buf2, MAX_FILE_BYTES - 1);
                        gs_sys_close(rfd);
                        if (gn > 0) {
                            const u8 *cur = g_file_buf2, *end = cur + gn;
                            while (cur < end) {
                                const u8 *nl2 = cur; while (nl2 < end && *nl2 != '\n') nl2++;
                                const u8 *le = (nl2 < end) ? nl2 + 1 : end;
                                if (nl2 > cur) {
                                    rcnt++;
                                    u8 dg[32]; gs_sha256(cur, (u64)(le - cur), dg);
                                    act_bytes_to_hex(dg, head_h);
                                }
                                cur = le;
                            }
                        }
                    }
                }
                if (json_mode) {
                    if (total > 1) gs_arena_append_u8(&pl_items, ',');
                    gs_arena_append_cstr(&pl_items, "{\"consumer\":\""); json_append_esc(&pl_items, cbuf);
                    gs_arena_append_cstr(&pl_items, "\",\"exists\":"); gs_arena_append_cstr(&pl_items, ex ? "true" : "false");
                    gs_arena_append_cstr(&pl_items, ",\"active\":\""); json_append_esc(&pl_items, active);
                    gs_arena_append_cstr(&pl_items, "\",\"receipts\":"); gs_arena_append_i64_dec(&pl_items, rcnt);
                    gs_arena_append_cstr(&pl_items, ",\"head\":\""); gs_arena_append_cstr(&pl_items, head_h);
                    gs_arena_append_cstr(&pl_items, "\"}");
                } else {
                    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
                    gs_arena_append_cstr(&g_out, "PIN consumer="); gs_arena_append_cstr(&g_out, cbuf);
                    gs_arena_append_cstr(&g_out, " exists="); gs_arena_append_i64_dec(&g_out, ex);
                    gs_arena_append_cstr(&g_out, " active="); gs_arena_append_cstr(&g_out, active);
                    gs_arena_append_cstr(&g_out, " receipts="); gs_arena_append_i64_dec(&g_out, rcnt);
                    gs_arena_append_cstr(&g_out, " head="); gs_arena_append_cstr(&g_out, head_h);
                    gs_arena_append_u8(&g_out, '\n');
                    gs_sys_write_all(1, g_out.base, g_out.pos);
                }
            }
        }
        gs_sys_close(dfd);
    }
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    if (json_mode) {
        gs_arena_append_cstr(&g_out, "{\"status\":\"OK\",\"pins_dir\":\""); json_append_esc(&g_out, pins_dir);
        gs_arena_append_cstr(&g_out, "\",\"total\":"); gs_arena_append_i64_dec(&g_out, total);
        gs_arena_append_cstr(&g_out, ",\"live\":"); gs_arena_append_i64_dec(&g_out, live);
        gs_arena_append_cstr(&g_out, ",\"missing\":"); gs_arena_append_i64_dec(&g_out, missing);
        gs_arena_append_cstr(&g_out, ",\"consumers\":[");
        gs_arena_append_bytes(&g_out, pl_items.base, pl_items.pos);
        gs_arena_append_cstr(&g_out, "]}\n");
    } else {
        gs_arena_append_cstr(&g_out, "GS_PINS_LIST=OK pins_dir="); gs_arena_append_cstr(&g_out, pins_dir);
        gs_arena_append_cstr(&g_out, " total="); gs_arena_append_i64_dec(&g_out, total);
        gs_arena_append_cstr(&g_out, " live="); gs_arena_append_i64_dec(&g_out, live);
        gs_arena_append_cstr(&g_out, " missing="); gs_arena_append_i64_dec(&g_out, missing);
        gs_arena_append_u8(&g_out, '\n');
    }
    gs_sys_write_all(1, g_out.base, g_out.pos);
    gs_sys_exit_group(0);
}

static void cmd_pins_prune(const char *cas_dir, int dry_run, int json_mode) {
    char pins_dir[512], pfile[640], cbuf[512];
    cas_pins_dir_from_cas(cas_dir, pins_dir, sizeof(pins_dir));
    i64 dfd = gs_sys_openat(AT_FDCWD, pins_dir, 0x90000, 0);
    i64 scanned = 0, kept = 0, pruned = 0;
    if (dfd >= 0) {
        u8 dent[8192];
        for (;;) {
            i64 nread = gs_sys_getdents64(dfd, dent, sizeof(dent));
            if (nread <= 0) break;
            i64 pos = 0;
            while (pos + 20 <= nread) {
                u16 reclen = (u16)dent[pos + 16] | ((u16)dent[pos + 17] << 8);
                if (reclen < 20 || pos + reclen > nread) break;
                const char *name = (const char *)(dent + pos + 19);
                pos += reclen;
                if (name[0] == '.' && (name[1] == '\0' || (name[1] == '.' && name[2] == '\0'))) continue;
                u64 nl = 0; while (name[nl]) nl++;
                if (nl < 5 || name[nl-4] != '.' || name[nl-3] != 'p' || name[nl-2] != 'i' || name[nl-1] != 'n') continue;
                join_path(pfile, sizeof(pfile), pins_dir, name);
                i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, pfile);
                if (fd < 0) continue;
                i64 rn = gs_sys_read_all(fd, cbuf, sizeof(cbuf) - 1);
                gs_sys_close(fd);
                if (rn <= 0) continue;
                cbuf[rn] = '\0';
                for (i64 k = 0; k < rn; k++) if (cbuf[k] == '\n' || cbuf[k] == '\r') { cbuf[k] = '\0'; break; }
                if (!cbuf[0]) continue;
                scanned++;
                if (gs_sys_lstat(cbuf, g_stat) == 0) {
                    kept++;
                } else {
                    if (dry_run || gs_sys_unlink(pfile) == 0) pruned++;
                }
            }
        }
        gs_sys_close(dfd);
    }
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    if (json_mode) {
        gs_arena_append_cstr(&g_out, "{\"status\":\"OK\",\"pins_dir\":\""); json_append_esc(&g_out, pins_dir);
        gs_arena_append_cstr(&g_out, "\",\"scanned\":"); gs_arena_append_i64_dec(&g_out, scanned);
        gs_arena_append_cstr(&g_out, ",\"kept\":"); gs_arena_append_i64_dec(&g_out, kept);
        gs_arena_append_cstr(&g_out, ",\"pruned\":"); gs_arena_append_i64_dec(&g_out, pruned);
        gs_arena_append_cstr(&g_out, ",\"dry_run\":"); gs_arena_append_cstr(&g_out, dry_run ? "true" : "false");
        gs_arena_append_cstr(&g_out, "}\n");
    } else {
        gs_arena_append_cstr(&g_out, "GS_PINS_PRUNE=OK pins_dir="); gs_arena_append_cstr(&g_out, pins_dir);
        gs_arena_append_cstr(&g_out, " scanned="); gs_arena_append_i64_dec(&g_out, scanned);
        gs_arena_append_cstr(&g_out, " kept="); gs_arena_append_i64_dec(&g_out, kept);
        gs_arena_append_cstr(&g_out, " pruned="); gs_arena_append_i64_dec(&g_out, pruned);
        gs_arena_append_cstr(&g_out, " dry_run="); gs_arena_append_i64_dec(&g_out, dry_run ? 1 : 0);
        gs_arena_append_u8(&g_out, '\n');
    }
    gs_sys_write_all(1, g_out.base, g_out.pos);
    gs_sys_exit_group(0);
}

static int selftest_run_self(const char *self_path, char *const argv[]) {
    char *const empty_env[] = { 0 };
    i64 pid = gs_sys_fork();
    if (pid < 0) return -1;
    if (pid == 0) {
        i64 devnull = gs_sys_openat(AT_FDCWD, "/dev/null", 0x20001, 0);
        if (devnull >= 0) { gs_sys_dup2(devnull, 1); gs_sys_dup2(devnull, 2); if (devnull > 2) gs_sys_close(devnull); }
        gs_sys_execve(self_path, argv, empty_env);
        gs_sys_exit_group(127);
    }
    i32 st = 0;
    if (gs_sys_wait4(pid, &st, 0, 0) < 0) return -1;
    return ((st & 0x7f) == 0) ? ((st >> 8) & 0xff) : -1;
}

static int selftest_run_self_out(const char *self_path, char *const argv[], const char *out_path, char *buf, u64 cap) {
    char *const empty_env[] = { 0 };
    gs_sys_unlink(out_path);
    i64 pid = gs_sys_fork();
    if (pid < 0) return -1;
    if (pid == 0) {
        i64 ofd = gs_sys_openat(AT_FDCWD, out_path, 0xA0241, 0600);
        if (ofd >= 0) { gs_sys_dup2(ofd, 1); if (ofd > 2) gs_sys_close(ofd); }
        i64 devnull = gs_sys_openat(AT_FDCWD, "/dev/null", 0x20001, 0);
        if (devnull >= 0) { gs_sys_dup2(devnull, 2); if (devnull > 2) gs_sys_close(devnull); }
        gs_sys_execve(self_path, argv, empty_env);
        gs_sys_exit_group(127);
    }
    i32 st = 0;
    if (gs_sys_wait4(pid, &st, 0, 0) < 0) return -1;
    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, out_path);
    if (fd >= 0) {
        i64 n = gs_sys_read_all(fd, (u8 *)buf, cap - 1);
        gs_sys_close(fd);
        buf[(n > 0) ? (u64)n : 0] = '\0';
    } else { buf[0] = '\0'; }
    gs_sys_unlink(out_path);
    return ((st & 0x7f) == 0) ? ((st >> 8) & 0xff) : -1;
}

static int selftest_contains(const char *hay, const char *needle) {
    u64 nlen = 0; while (needle[nlen]) nlen++;
    for (u64 i = 0; hay[i]; i++) {
        u64 j = 0;
        while (j < nlen && hay[i + j] == needle[j]) j++;
        if (j == nlen) return 1;
    }
    return 0;
}

static int selftest_write_blob(const char *path, const char *data, u64 len) {
    gs_sys_unlink(path);
    i64 fd = gs_sys_openat(AT_FDCWD, path, 0xA0241, 0600);
    if (fd < 0) return -1;
    gs_sys_write_all(fd, data, len);
    gs_sys_close(fd);
    return 0;
}

static void selftest_rm_consumer(const char *dir, const char *pins_dir, const char *hash_hex) {
    char f[640];
    join_path(f, sizeof(f), dir, "current"); gs_sys_unlink(f);
    join_path(f, sizeof(f), dir, "receipts.jsonl"); gs_sys_unlink(f);
    sys_rmdir(dir);
    if (pins_dir && hash_hex) {
        char pn[72]; copy_cstr_lim(pn, sizeof(pn), hash_hex);
        pn[64] = '.'; pn[65] = 'p'; pn[66] = 'i'; pn[67] = 'n'; pn[68] = '\0';
        join_path(f, sizeof(f), pins_dir, pn); gs_sys_unlink(f);
    }
}

static void cmd_multicall_selftest(const char *self_path) {
    static const char ok[] = "GS_MULTICALL_SELFTEST=PASS checks=sha256,check-elf64,verify,activate,receipts,receipts-all,tamper,rollback,pins-list,pins-prune,supply-chain,json-envelope\n";
    u8 d[32]; char hex[65]; u64 sz = 0;
    if (read_file_and_hash(self_path, g_file_buf, MAX_FILE_BYTES, &sz, d, hex) < 0) {
        static const char e[] = "ERR[selftest]: self read failed\n";
        gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
    }
    if (!verify_elf64_zero_libc(g_file_buf, sz)) {
        static const char e[] = "ERR[selftest]: self elf64 check failed\n";
        gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
    }
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_append_cstr(&g_out, "GS_MULTICALL_SELFTEST=START bytes=");
    gs_arena_append_i64_dec(&g_out, (i64)sz);
    gs_arena_append_cstr(&g_out, " sha256="); gs_arena_append_cstr(&g_out, hex);
    gs_arena_append_cstr(&g_out, " zero_libc=1\n");
    gs_sys_write_all(1, g_out.base, g_out.pos);

    u8 wb[96]; Arena wa; gs_arena_init(&wa, wb, sizeof(wb));
    gs_arena_append_cstr(&wa, "/tmp/gs-st-act-"); gs_arena_append_i64_dec(&wa, gs_sys_getpid()); gs_arena_append_u8(&wa, 0);
    const char *root = (const char *)wb;
    char cas_d[256], pins_d[256], ca[256], cb[256], fv1[512], fv2[512], rec_a[512];
    join_path(cas_d, sizeof(cas_d), root, "cas");
    join_path(pins_d, sizeof(pins_d), root, "pins");
    join_path(ca, sizeof(ca), root, "ca");
    join_path(cb, sizeof(cb), root, "cb");
    gs_sys_mkdir(root, 0700); gs_sys_mkdir(cas_d, 0700);

    static const char pv1[] = "st-v1\n"; static const char pv2[] = "st-v2\n";
    u8 dv1[32], dv2[32], dev[32], drr[32], dca[32], dcb[32];
    char hv1[65], hv2[65], hev[65], hrr[65], hca[65], hcb[65];
    gs_sha256((const u8 *)pv1, sizeof(pv1) - 1, dv1); act_bytes_to_hex(dv1, hv1);
    gs_sha256((const u8 *)pv2, sizeof(pv2) - 1, dv2); act_bytes_to_hex(dv2, hv2);
    gs_sha256((const u8 *)"ev", 2, dev); act_bytes_to_hex(dev, hev);
    gs_sha256((const u8 *)"rr", 2, drr); act_bytes_to_hex(drr, hrr);
    u64 lca = 0; while (ca[lca]) lca++;
    u64 lcb = 0; while (cb[lcb]) lcb++;
    gs_sha256((const u8 *)ca, lca, dca); act_bytes_to_hex(dca, hca);
    gs_sha256((const u8 *)cb, lcb, dcb); act_bytes_to_hex(dcb, hcb);

    join_path(fv1, sizeof(fv1), cas_d, hv1);
    join_path(fv2, sizeof(fv2), cas_d, hv2);
    selftest_write_blob(fv1, pv1, sizeof(pv1) - 1);
    selftest_write_blob(fv2, pv2, sizeof(pv2) - 1);

    int fail = 0;
    char *av1[] = { (char *)self_path, (char *)"activate", hv1, ca, hev, (char *)"r1", (char *)"--cas-dir", cas_d, (char *)"--receipt-ref", hrr, 0 };
    char *av2[] = { (char *)self_path, (char *)"activate", hv2, ca, hev, (char *)"r2", (char *)"--cas-dir", cas_d, (char *)"--receipt-ref", hrr, 0 };
    char *avb[] = { (char *)self_path, (char *)"activate", hv1, cb, hev, (char *)"rb", (char *)"--cas-dir", cas_d, 0 };
    char *avr[] = { (char *)self_path, (char *)"verify-receipts", ca, 0 };
    char *arb[] = { (char *)self_path, (char *)"rollback", ca, 0 };
    char *apl[] = { (char *)self_path, (char *)"pins-list", cas_d, 0 };
    char *appd[] = { (char *)self_path, (char *)"pins-prune", (char *)"--dry-run", cas_d, 0 };
    char *appl[] = { (char *)self_path, (char *)"pins-prune", cas_d, 0 };

    if (selftest_run_self(self_path, av1) != 0) fail = 1;
    if (!fail && selftest_run_self(self_path, av2) != 0) fail = 2;
    if (!fail && selftest_run_self(self_path, av2) != 0) fail = 3;
    if (!fail && selftest_run_self(self_path, avb) != 0) fail = 4;
    char *arva[] = { (char *)self_path, (char *)"receipts-verify-all", cas_d, 0 };
    char *arvaj[] = { (char *)self_path, (char *)"receipts-verify-all", (char *)"--json", cas_d, 0 };
    if (!fail && selftest_run_self(self_path, avr) != 0) fail = 5;
    if (!fail && selftest_run_self(self_path, arva) != 0) fail = 12;
    if (!fail && selftest_run_self(self_path, arvaj) != 0) fail = 14;

    join_path(rec_a, sizeof(rec_a), ca, "receipts.jsonl");
    if (!fail) {
        i64 rfd = gs_sys_openat_ro_nofollow(AT_FDCWD, rec_a);
        i64 rn = (rfd >= 0) ? gs_sys_read_all(rfd, g_file_buf2, MAX_FILE_BYTES - 1) : -1;
        if (rfd >= 0) gs_sys_close(rfd);
        if (rn <= 10) { fail = 6; }
        else {
            g_file_buf2[8] ^= 1;
            selftest_write_blob(rec_a, (const char *)g_file_buf2, (u64)rn);
            if (selftest_run_self(self_path, avr) == 0) fail = 7;
            if (!fail && selftest_run_self(self_path, arva) == 0) fail = 13;
            g_file_buf2[8] ^= 1;
            selftest_write_blob(rec_a, (const char *)g_file_buf2, (u64)rn);
        }
    }
    if (!fail) {
        char sc_bad[256], sc_boot[320], sc_sum[384];
        join_path(sc_bad, sizeof(sc_bad), root, "sc_bad");
        join_path(sc_boot, sizeof(sc_boot), sc_bad, "bootstrap");
        join_path(sc_sum, sizeof(sc_sum), sc_boot, "gs-seed.x86_64.elf.sha256");
        gs_sys_mkdir(sc_bad, 0700);
        gs_sys_mkdir(sc_boot, 0700);
        static const char bad_sum[] = "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff  gs-seed.x86_64.elf\n";
        selftest_write_blob(sc_sum, bad_sum, sizeof(bad_sum) - 1);
        char *asc_neg[] = { (char *)self_path, (char *)"supply-chain-verify", sc_bad, 0 };
        if (selftest_run_self(self_path, asc_neg) == 0) fail = 16;
        gs_sys_unlink(sc_sum); sys_rmdir(sc_boot); sys_rmdir(sc_bad);
        if (!fail && file_exists_nofollow("bootstrap/gs-seed.x86_64.elf.sha256")) {
            char *asc_pos[] = { (char *)self_path, (char *)"supply-chain-verify", (char *)".", 0 };
            char *asc_posj[] = { (char *)self_path, (char *)"supply-chain-verify", (char *)"--json", (char *)".", 0 };
            if (selftest_run_self(self_path, asc_pos) != 0) fail = 15;
            if (!fail && selftest_run_self(self_path, asc_posj) != 0) fail = 17;
        }
    }
    if (!fail && selftest_run_self(self_path, arb) != 0) fail = 8;
    if (!fail && selftest_run_self(self_path, apl) != 0) fail = 9;
    selftest_rm_consumer(cb, 0, 0);
    if (!fail && selftest_run_self(self_path, appd) != 0) fail = 10;
    if (!fail && selftest_run_self(self_path, appl) != 0) fail = 11;

    selftest_rm_consumer(ca, pins_d, hca);
    selftest_rm_consumer(cb, pins_d, hcb);
    gs_sys_unlink(fv1); gs_sys_unlink(fv2);
    sys_rmdir(cas_d); sys_rmdir(pins_d); sys_rmdir(root);

    if (fail) {
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_append_cstr(&g_out, "ERR[selftest]: lifecycle step failed code=");
        gs_arena_append_i64_dec(&g_out, fail); gs_arena_append_u8(&g_out, '\n');
        gs_sys_write_all(2, g_out.base, g_out.pos); gs_sys_exit_group(1);
    }
    {
        char jout[1024];
        char *va[] = { (char *)self_path, (char *)"verify-receipts", (char *)"--json", (char *)"/tmp/.gs-selftest-nonexistent-dir", 0 };
        int rcm = selftest_run_self_out(self_path, va, "/tmp/.gs-selftest-jout.tmp", jout, sizeof(jout));
        if (rcm == 0 || !selftest_contains(jout, "\"status\":\"FAIL\"") || !selftest_contains(jout, "\"code\":\"RECEIPTS_MISSING\"") || !selftest_contains(jout, "\"detail\":\"")) {
            static const char e[] = "ERR[selftest]: json-envelope missing receipt failed\n";
            gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
        }
        char *sa[] = { (char *)self_path, (char *)"supply-chain-verify", (char *)"--json", (char *)".", 0 };
        selftest_run_self_out(self_path, sa, "/tmp/.gs-selftest-jout2.tmp", jout, sizeof(jout));
        if (!selftest_contains(jout, "\"cap_bytes\":1048576") || !selftest_contains(jout, "\"headroom_bytes\":")) {
            static const char e[] = "ERR[selftest]: json-envelope headroom missing\n";
            gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
        }
    }
    {
        char jout[1024];
        char *ua[] = { (char *)self_path, (char *)"activate", (char *)"--json", 0 };
        int rcu = selftest_run_self_out(self_path, ua, "/tmp/.gs-selftest-jout3.tmp", jout, sizeof(jout));
        if (rcu != 2 || !selftest_contains(jout, "\"status\":\"FAIL\"") || !selftest_contains(jout, "\"code\":\"USAGE_MISSING_ARGS\"")) {
            static const char e[] = "ERR[selftest]: USAGE_MISSING_ARGS envelope failed\n";
            gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
        }
        static const char gc_dir[] = "/tmp/.gs-selftest-minage";
        static const char gc_blob[] = "min-age-grace-window-test";
        u8 gc_dig[32]; char gc_hex[65]; char gc_path[256];
        gs_sha256((const u8 *)gc_blob, sizeof(gc_blob) - 1, gc_dig);
        gs_hex_encode(gc_dig, 32, (u8 *)gc_hex);
        gc_hex[64] = '\0';
        gs_sys_mkdir(gc_dir, 0700);
        join_path(gc_path, sizeof(gc_path), gc_dir, gc_hex);
        selftest_write_blob(gc_path, gc_blob, sizeof(gc_blob) - 1);
        char *gca[] = { (char *)self_path, (char *)"cache-gc", (char *)"--max-bytes", (char *)"0", (char *)"--min-age", (char *)"3600", (char *)"--json", (char *)gc_dir, 0 };
        int rcg = selftest_run_self_out(self_path, gca, "/tmp/.gs-selftest-jout4.tmp", jout, sizeof(jout));
        gs_sys_unlink(gc_path); sys_rmdir(gc_dir);
        if (rcg != 0 || !selftest_contains(jout, "\"kept\":1") || !selftest_contains(jout, "\"evicted_quota\":0") || !selftest_contains(jout, "\"skipped_min_age\":1")) {
            static const char e[] = "ERR[selftest]: cache-gc --min-age failed\n";
            gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
        }

    {
        char jout[1024];
        char *cs1[] = { (char *)self_path, (char *)"cache-stats", (char *)"/tmp/.gs-selftest-missing-cas", (char *)"--json", 0 };
        int rcs1 = selftest_run_self_out(self_path, cs1, "/tmp/.gs-selftest-jout5.tmp", jout, sizeof(jout));
        if (rcs1 != 0 || !selftest_contains(jout, "\"status\":\"OK\"") || !selftest_contains(jout, "\"exists\":false") || !selftest_contains(jout, "\"files\":0")) {
            static const char e[] = "ERR[selftest]: cache-stats --json missing failed\n";
            gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
        }
        static const char cs_dir[] = "/tmp/.gs-selftest-cs";
        static const char cs_blob[] = "cache-stats-json-v22";
        u8 cs_dig[32]; char cs_hex[65]; char cs_path[256];
        gs_sha256((const u8 *)cs_blob, sizeof(cs_blob) - 1, cs_dig);
        gs_hex_encode(cs_dig, 32, (u8 *)cs_hex);
        cs_hex[64] = '\0';
        gs_sys_mkdir(cs_dir, 0700);
        join_path(cs_path, sizeof(cs_path), cs_dir, cs_hex);
        selftest_write_blob(cs_path, cs_blob, sizeof(cs_blob) - 1);
        char *cs2[] = { (char *)self_path, (char *)"cache-stats", (char *)cs_dir, (char *)"--json", 0 };
        int rcs2 = selftest_run_self_out(self_path, cs2, "/tmp/.gs-selftest-jout6.tmp", jout, sizeof(jout));
        gs_sys_unlink(cs_path); sys_rmdir(cs_dir);
        if (rcs2 != 0 || !selftest_contains(jout, "\"status\":\"OK\"") || !selftest_contains(jout, "\"exists\":true") || !selftest_contains(jout, "\"valid\":1")) {
            static const char e[] = "ERR[selftest]: cache-stats --json existing failed\n";
            gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
        }

    {
        char jout[1024];
        char *rm[] = { (char *)self_path, (char *)"receipts-verify-all", (char *)"/tmp/.gs-selftest-rva-missing", (char *)"--json", 0 };
        int rcm = selftest_run_self_out(self_path, rm, "/tmp/.gs-selftest-jout7.tmp", jout, sizeof(jout));
        if (rcm != 0 || !selftest_contains(jout, "\"status\":\"PASS\"") || !selftest_contains(jout, "\"total\":0") || !selftest_contains(jout, "\"fail\":0")) {
            static const char e[] = "ERR[selftest]: receipts-verify-all missing-dir --json failed\n";
            gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
        }
        char *sr[] = { (char *)self_path, (char *)"supply-chain-verify", (char *)"--json", (char *)"--strict-headroom", (char *)".", 0 };
        int rcs = selftest_run_self_out(self_path, sr, "/tmp/.gs-selftest-jout8.tmp", jout, sizeof(jout));
        if (rcs != 0 || !selftest_contains(jout, "\"headroom_warn\":false")) {
            static const char e[] = "ERR[selftest]: supply-chain-verify --strict-headroom failed\n";
            gs_sys_write_all(2, e, sizeof(e) - 1); gs_sys_exit_group(1);
        }
    }
    }
    }
    gs_sys_write_all(1, ok, sizeof(ok) - 1);
    gs_sys_exit_group(0);
}

void gs_driver_main(int argc, char **argv, char **envp) {
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    init_runtime_paths(envp);
    const char *prog = (argc > 0) ? argv0_basename(argv[0]) : "";
    if (str_eq(prog, "gs_sha256") || str_eq(prog, "gs_sha256.elf")) {
        if (argc < 2) { static const char u[] = "Usage: gs_sha256 <file>\n"; gs_sys_write_all(2, u, sizeof(u)-1); gs_sys_exit_group(2); }
        cmd_sha256(argv[1]);
    } else if (str_eq(prog, "gs_doctor") || str_eq(prog, "gs_doctor.elf")) {
        cmd_doctor_ex((argc >= 2) ? argv[1] : ".", envp, 0, 0);
    }
    int json_mode = 0;
    for (int i = 1; i < argc; i++) {
        if (str_eq(argv[i], "--json")) { json_mode = 1; g_diag_json = 1; }
        else if (str_eq(argv[i], "--diag-json")) g_diag_json = 1;
    }
    if (argc >= 2 && str_eq(argv[1], "--normalize")) {
        gs_sys_exit_group(run_normalize_cmd(argc, argv));
    }
    if (argc < 2 || str_eq(argv[1], "--verify-stack") || str_eq(argv[1], "verify") || str_eq(argv[1], "verify-stack") || str_eq(argv[1], "--json")) {
        cmd_verify_stack(json_mode);
    } else if (str_eq(argv[1], "--fixed-point") || str_eq(argv[1], "fixed-point")) {
        cmd_fixed_point(json_mode, envp);
    } else if (str_eq(argv[1], "--sandbox-landlock") || str_eq(argv[1], "sandbox-landlock")) {
        cmd_sandbox_landlock(argc, argv, envp);
    } else if (str_eq(argv[1], "--doctor") || str_eq(argv[1], "doctor")) {
        int jm = 0, vr = 0; const char *rdir = ".";
        for (int i = 2; i < argc; i++) { if (str_eq(argv[i], "--json")) jm = 1; else if (str_eq(argv[i], "--verify-runtime")) vr = 1; else rdir = argv[i]; }
        cmd_doctor_ex(rdir, envp, jm, vr);
    } else if (str_eq(argv[1], "--bootstrap") || str_eq(argv[1], "bootstrap")) {
        const char *seed = (argc >= 3) ? argv[2] : GEN_DIR;
        cmd_bootstrap(seed, envp);
    } else if (str_eq(argv[1], "--list-deps") || str_eq(argv[1], "list-deps")) {
        cmd_list_deps(argc, argv, envp);
    } else if (str_eq(argv[1], "--compile") || str_eq(argv[1], "compile")) {
        cmd_compile(argc, argv, envp);
    } else if (str_eq(argv[1], "--det-compile") || str_eq(argv[1], "det-compile")) {
        cmd_det_compile(argc, argv, envp);
    } else if (str_eq(argv[1], "build")) {
        cmd_gs_build(argc, argv, envp);
    } else if (str_eq(argv[1], "run")) {
        cmd_gs_run_or_test(argc, argv, envp, 0);
    } else if (str_eq(argv[1], "test")) {
        cmd_gs_run_or_test(argc, argv, envp, 1);
    } else if (str_eq(argv[1], "query") || str_eq(argv[1], "--query")) {
        cmd_symgraph_query(argc, argv, envp);
    } else if (str_eq(argv[1], "patch") || str_eq(argv[1], "--patch")) {
        cmd_symgraph_patch(argc, argv, envp);
    } else if (str_eq(argv[1], "dedup") || str_eq(argv[1], "--dedup")) {
        cmd_symgraph_dedup(argc, argv, envp);
    } else if (str_eq(argv[1], "map") || str_eq(argv[1], "--map")) {
        cmd_xray_map(argc, argv, envp, 0);
    } else if (str_eq(argv[1], "xray") || str_eq(argv[1], "--xray")) {
        cmd_xray_map(argc, argv, envp, 1);
    } else if (str_eq(argv[1], "impact") || str_eq(argv[1], "--impact")) {
        cmd_xray_map(argc, argv, envp, 2);
    } else if (str_eq(argv[1], "cache-stats") || str_eq(argv[1], "--cache-stats")) {
        int jm = 0; const char *cdir = ".gs-cache/cas";
        for (int j = 2; j < argc; j++) if (str_eq(argv[j], "--json")) jm = 1;
        for (int i = 2; i < argc; i++) { if (str_eq(argv[i], "--json")) jm = 1; else cdir = argv[i]; }
        cmd_cache_stats(cdir, jm);
    } else if (str_eq(argv[1], "cache-gc") || str_eq(argv[1], "--cache-gc")) {
        int dry = 0, jm = 0, pn = 0; i64 max_bytes = -1, min_age = -1;
        for (int i = 2; i < argc; i++) if (str_eq(argv[i], "--json")) jm = 1;
        const char *cdir = ".gs-cache/cas";
        const char *pdirs[16];
        for (int i = 2; i < argc; i++) {
            if (str_eq(argv[i], "--dry-run")) dry = 1;
            else if (str_eq(argv[i], "--json")) jm = 1;
            else if (str_eq(argv[i], "--pin-consumer") && i + 1 < argc && pn < 16) pdirs[pn++] = argv[++i];
            else if (str_eq(argv[i], "--max-bytes")) {
                if (i + 1 >= argc || !triad_parse_i64_dec(argv[i + 1], &max_bytes) || max_bytes < 0) {
                    if (jm) json_fail_exit("USAGE_INVALID_MAX_BYTES", "--max-bytes requires non-negative integer", 2);
                    static const char u[] = "Usage: gs cache-gc [--dry-run] [--json] [--max-bytes <N>] [--pin-consumer <dir>] [cas_dir]\n";
                    gs_sys_write_all(2, u, sizeof(u) - 1); gs_sys_exit_group(2);
                }
                i++;
            } else if (str_eq(argv[i], "--min-age")) {
                if (i + 1 >= argc || !triad_parse_i64_dec(argv[i + 1], &min_age) || min_age < 0) {
                    if (jm) json_fail_exit("USAGE_INVALID_MIN_AGE", "--min-age requires non-negative integer", 2);
                    static const char u[] = "Usage: gs cache-gc [--dry-run] [--json] [--max-bytes <N>] [--pin-consumer <dir>] [cas_dir]\n";
                    gs_sys_write_all(2, u, sizeof(u) - 1); gs_sys_exit_group(2);
                }
                i++;
            } else cdir = argv[i];
        }
        cmd_cache_gc_ex(cdir, dry, pdirs, pn, max_bytes, min_age, jm);
    } else if (str_eq(argv[1], "verify-receipts") || str_eq(argv[1], "--verify-receipts")) {
        int jm = 0, tv2 = 0; i64 tfp = 0;
        for (int j = 2; j < argc; j++) if (str_eq(argv[j], "--json")) jm = 1;
        const char *cdir = "", *es = "", *ck = "", *cd = "";
        for (int i = 2; i < argc; i++) {
            if (str_eq(argv[i], "--json")) jm = 1;
            else if (str_eq(argv[i], "--triad-v2")) tv2 = 1;
            else if (str_eq(argv[i], "--triad-fp") && i + 1 < argc) { if (!triad_parse_i64_dec(argv[++i], &tfp)) { if (jm) json_fail_exit("USAGE_INVALID_TRIAD_FP", "--triad-fp requires integer", 2); gs_sys_exit_group(2); } }
            else if (str_eq(argv[i], "--expected-sha256") && i + 1 < argc) es = argv[++i];
            else if (str_eq(argv[i], "--cas-key") && i + 1 < argc) ck = argv[++i];
            else if (str_eq(argv[i], "--cache-dir") && i + 1 < argc) cd = argv[++i];
            else if (!cdir[0]) cdir = argv[i];
        }
        if (!cdir[0]) { if (jm) json_fail_exit("USAGE_MISSING_ARGS", "Usage: gs verify-receipts [--json] <consumer_dir_or_file>", 2); static const char u[] = "Usage: gs verify-receipts [--json] [--triad-v2 --triad-fp <n> --expected-sha256 <hex64>] [--cas-key <hex64> --cache-dir <dir>] <consumer_dir_or_file>\n"; gs_sys_write_all(2, u, sizeof(u) - 1); gs_sys_exit_group(2); }
        cmd_verify_receipts(cdir, tv2, tfp, es, ck, cd, jm);
    } else if (str_eq(argv[1], "activate") || str_eq(argv[1], "--activate")) {
        int jm = 0, posn = 0; i64 tfp = 0;
        for (int j = 2; j < argc; j++) if (str_eq(argv[j], "--json")) jm = 1;
        const char *pos[4] = { "", "", "", "" };
        const char *cas_dir = ".gs-cache/cas", *ev_override = "", *rref = "", *tck = "";
        for (int i = 2; i < argc; i++) {
            if (str_eq(argv[i], "--json")) jm = 1;
            else if (str_eq(argv[i], "--cas-dir") && i + 1 < argc) cas_dir = argv[++i];
            else if (str_eq(argv[i], "--evidence-sha256") && i + 1 < argc) ev_override = argv[++i];
            else if (str_eq(argv[i], "--receipt-ref") && i + 1 < argc) rref = argv[++i];
            else if (str_eq(argv[i], "--triad-cas-key") && i + 1 < argc) tck = argv[++i];
            else if (str_eq(argv[i], "--triad-fp") && i + 1 < argc) { if (!triad_parse_i64_dec(argv[++i], &tfp)) { if (jm) json_fail_exit("USAGE_INVALID_TRIAD_FP", "--triad-fp requires integer", 2); gs_sys_exit_group(2); } }
            else if (posn < 4) pos[posn++] = argv[i];
        }
        if (posn < 3) { if (jm) json_fail_exit("USAGE_MISSING_ARGS", "Usage: gs activate [--json] <cas_sha256> <consumer_dir> <evidence_sha256> [request_id]", 2); static const char u[] = "Usage: gs activate [--json] <cas_sha256> <consumer_dir> <evidence_sha256> [request_id] [--cas-dir <dir>] [--evidence-sha256 <hex64>] [--receipt-ref <hex64>] [--triad-cas-key <hex64>] [--triad-fp <n>]\n"; gs_sys_write_all(2, u, sizeof(u) - 1); gs_sys_exit_group(2); }
        const char *ev_sha = ev_override[0] ? ev_override : pos[2];
        cmd_activate(pos[0], pos[1], ev_sha, pos[3], cas_dir, rref, tck, tfp, jm);
    } else if (str_eq(argv[1], "supply-chain-verify") || str_eq(argv[1], "--supply-chain-verify")) {
        int jm = 0, sh = 0; const char *rdir = ".";
        for (int j = 2; j < argc; j++) if (str_eq(argv[j], "--json")) jm = 1;
        int vr = 0;
        for (int i = 2; i < argc; i++) { if (str_eq(argv[i], "--json")) jm = 1; else if (str_eq(argv[i], "--strict-headroom")) sh = 1; else if (str_eq(argv[i], "--verify-runtime")) vr = 1; else rdir = argv[i]; }
        cmd_supply_chain_verify_ex(rdir, jm, sh, vr);
    } else if (str_eq(argv[1], "receipts-verify-all") || str_eq(argv[1], "--receipts-verify-all")) {
        int jm = 0, pn = 0; const char *pos[64];
        for (int j = 2; j < argc; j++) if (str_eq(argv[j], "--json")) jm = 1;
        for (int i = 2; i < argc; i++) { if (str_eq(argv[i], "--json")) jm = 1; else if (pn < 64) pos[pn++] = argv[i]; }
        if (pn == 0) cmd_receipts_verify_all_ex(".gs-cache/cas", jm, 0, 0);
        else if (pn == 1 && !rva_has_receipts_file(pos[0])) cmd_receipts_verify_all_ex(pos[0], jm, 0, 0);
        else cmd_receipts_verify_all_ex(".gs-cache/cas", jm, pos, pn);
    } else if (str_eq(argv[1], "pins-list") || str_eq(argv[1], "--pins-list")) {
        int jm = 0; const char *cdir = ".gs-cache/cas";
        for (int j = 2; j < argc; j++) if (str_eq(argv[j], "--json")) jm = 1;
        for (int i = 2; i < argc; i++) { if (str_eq(argv[i], "--json")) jm = 1; else cdir = argv[i]; }
        cmd_pins_list(cdir, jm);
    } else if (str_eq(argv[1], "pins-prune") || str_eq(argv[1], "--pins-prune")) {
        int dry = 0, jm = 0; const char *cdir = ".gs-cache/cas";
        for (int j = 2; j < argc; j++) if (str_eq(argv[j], "--json")) jm = 1;
        for (int i = 2; i < argc; i++) { if (str_eq(argv[i], "--dry-run")) dry = 1; else if (str_eq(argv[i], "--json")) jm = 1; else cdir = argv[i]; }
        cmd_pins_prune(cdir, dry, jm);
    } else if (str_eq(argv[1], "rollback") || str_eq(argv[1], "--rollback")) {
        int jm = 0; i64 tfp = 0; const char *cdir = "", *tck = "";
        for (int j = 2; j < argc; j++) if (str_eq(argv[j], "--json")) jm = 1;
        for (int i = 2; i < argc; i++) {
            if (str_eq(argv[i], "--json")) jm = 1;
            else if (str_eq(argv[i], "--triad-cas-key") && i + 1 < argc) tck = argv[++i];
            else if (str_eq(argv[i], "--triad-fp") && i + 1 < argc) { if (!triad_parse_i64_dec(argv[++i], &tfp)) { if (jm) json_fail_exit("USAGE_INVALID_TRIAD_FP", "--triad-fp requires integer", 2); gs_sys_exit_group(2); } }
            else if (!cdir[0]) cdir = argv[i];
        }
        if (!cdir[0]) { if (jm) json_fail_exit("USAGE_MISSING_ARGS", "Usage: gs rollback [--json] <consumer_dir>", 2); static const char u[] = "Usage: gs rollback [--json] [--triad-cas-key <hex64>] [--triad-fp <n>] <consumer_dir>\n"; gs_sys_write_all(2, u, sizeof(u) - 1); gs_sys_exit_group(2); }
        cmd_rollback(cdir, tck, tfp, jm);
    } else if (str_eq(argv[1], "selftest") || str_eq(argv[1], "--selftest")) {
        cmd_multicall_selftest(argc > 0 ? argv[0] : "bootstrap/gs-seed.x86_64.elf");
    } else if (str_eq(argv[1], "--sha256") || str_eq(argv[1], "sha256")) {
        if (argc < 3) {
            static const char u[] = "Usage: gs --sha256 <file>\n";
            gs_sys_write_all(2, u, sizeof(u) - 1);
            gs_sys_exit_group(2);
        }
        cmd_sha256(argv[2]);
    } else if (str_eq(argv[1], "--check-elf64") || str_eq(argv[1], "check-elf64")) {
        if (argc < 3) {
            static const char u[] = "Usage: gs --check-elf64 <file>\n";
            gs_sys_write_all(2, u, sizeof(u) - 1);
            gs_sys_exit_group(2);
        }
        cmd_check_elf64(argv[2]);
    } else if (str_eq(argv[1], "--version") || str_eq(argv[1], "version") || str_eq(argv[1], "-V")) {
        static const char v[] = "gs multicall v25 (gs_driver_p3 zero-libc: sha256/doctor/build/run/test/verify/fixed-point/query/patch/dedup/map/xray/impact/cache-stats/cache-gc/activate/rollback/verify-receipts/receipts-verify-all/supply-chain-verify/selftest)\n";
        gs_sys_write_all(1, v, sizeof(v) - 1);
        gs_sys_exit_group(0);
    } else if (str_eq(argv[1], "--help") || str_eq(argv[1], "-h") || str_eq(argv[1], "help")) {
        static const char u[] =
            "Usage: gs <cmd> [args...]\n"
            "  --det-compile|--compile|build|run|test <src.gs> [out.elf] [flags]\n"
            "  --verify-stack|--fixed-point|--doctor|--bootstrap|--list-deps|--sha256|--check-elf64\n"
            "  query|patch|dedup|map|xray|impact|cache-stats|cache-gc|activate|rollback\n"
            "  verify-receipts|pins-list|pins-prune|--version\n";
        gs_sys_write_all(1, u, sizeof(u) - 1);
        gs_sys_exit_group(0);
    } else {
        u8 ebuf[256];
        Arena ea;
        gs_arena_init(&ea, ebuf, sizeof(ebuf));
        gs_arena_append_cstr(&ea, "ERR: unknown flag: ");
        gs_arena_append_cstr(&ea, argv[1]);
        gs_arena_append_cstr(&ea, " (try --help)\n");
        gs_sys_write_all(2, ea.base, ea.pos);
        gs_sys_exit_group(2);
    }
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %edi\n"
    "  lea 8(%rsp), %rsi\n"
    "  lea 16(%rsp,%rdi,8), %rdx\n"
    "  and $-16, %rsp\n"
    "  call gs_driver_main\n"
    "  mov $231, %eax\n"
    "  xor %edi, %edi\n"
    "  syscall\n"
);
