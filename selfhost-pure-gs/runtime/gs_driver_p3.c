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
            "native-source-inventory-builder-linux.elf",  "2", "1048576,262144,0" },
    { "S2", "src/selfhost/source-inventory-resolver.gs",
            "native-source-inventory-resolver-linux.elf", "8", "1048576,393216,0" },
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

static int wait_exit_ok(i64 pid) {
    if (pid <= 0) return 0;
    i32 st = 0;
    if (gs_sys_wait4(pid, &st, 0, 0) < 0) return 0;
    return (st == 0);
}

static void cmd_fixed_point(int json_mode) {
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
    i64 pids[5];
    for (int i = 0; i < 5; i++) {
        join_path(out_paths[i], sizeof(out_paths[i]), FP_TMP_DIR, STAGES[i].bin);
        gs_sys_unlink(out_paths[i]);
        char *argv[15];
        argv[0]  = (char *)LAUNCHER_PATH;
        argv[1]  = (char *)STAGES[i].src;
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

static void cmd_det_compile(int argc, char **argv) {
    if (argc < 4) {
        static const char u[] = "Usage: gs_driver_p3.elf --det-compile <src.gs> <out.elf> [flags...]\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        gs_sys_exit_group(2);
    }
    const char *src = argv[2];
    const char *out = argv[3];
    char r1[512], r2[512];
    append_suffix(r1, sizeof(r1), out, ".det_r1");
    append_suffix(r2, sizeof(r2), out, ".det_r2");
    if (r1[0] == 0 || r2[0] == 0) {
        report_io_err("det-compile", out, -22);
        gs_sys_exit_group(2);
    }
    gs_sys_unlink(r1);
    gs_sys_unlink(r2);

    char *av1[32], *av2[32];
    int n = 0;
    av1[n] = (char *)LAUNCHER_PATH; av2[n] = (char *)LAUNCHER_PATH; n++;
    av1[n] = (char *)src;           av2[n] = (char *)src;           n++;
    av1[n] = r1;                    av2[n] = r2;                    n++;
    for (int i = 4; i < argc && n < 31; i++) {
        av1[n] = argv[i]; av2[n] = argv[i]; n++;
    }
    av1[n] = 0; av2[n] = 0;

    i64 t0 = now_ms();
    i64 p1 = spawn_launcher(av1);
    i64 p2 = spawn_launcher(av2);
    int ok1 = wait_exit_ok(p1);
    int ok2 = wait_exit_ok(p2);
    i64 elapsed = now_ms() - t0;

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

static void cmd_doctor(const char *root, char **envp) {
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
        gs_sys_write_all(2, "ERR[doctor]: missing gs_zero_node_doctor.elf\n", 45);
        gs_sys_exit_group(1);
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

static int build_gen_parallel(const char *in_gen_dir, const char *out_gen_dir, const char *label) {
    i64 mk = gs_sys_mkdir(out_gen_dir, 0700);
    if (mk < 0 && mk != -17) return 0;

    char src_atlas[256], dst_atlas[256];
    join_path(src_atlas, sizeof(src_atlas), in_gen_dir, "native-record-instruction-atlas.s32");
    join_path(dst_atlas, sizeof(dst_atlas), out_gen_dir, "native-record-instruction-atlas.s32");
    if (copy_file_nofollow(src_atlas, dst_atlas, 0600) < 0) return 0;

    char out_paths[5][256];
    i64 pids[5];
    for (int i = 0; i < 5; i++) {
        join_path(out_paths[i], sizeof(out_paths[i]), out_gen_dir, STAGES[i].bin);
        gs_sys_unlink(out_paths[i]);
        char *argv[14];
        argv[0]  = (char *)LAUNCHER_PATH;
        argv[1]  = (char *)STAGES[i].src;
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
        if (!wait_exit_ok(pids[i])) ok = 0;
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

static void cmd_bootstrap(const char *seed_dir) {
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

    int ok = build_gen_parallel(seed_dir, gen1, "gen1");
    if (ok) ok = build_gen_parallel(gen1, gen2, "gen2");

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

#define IMP_MAX_STD    256
#define IMP_MAX_MODS   256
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

static void emit_gs_err(const char *code, const char *file, u64 line, u64 col, const char *hint) {
    u8 ebuf[1024];
    Arena ea;
    gs_arena_init(&ea, ebuf, sizeof(ebuf));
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
    gs_sys_write_all(2, ea.base, ea.pos);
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

static int resolve_visit(const char *raw_path, const char *std_id,
                         const char *from_file, u64 from_line, u64 from_col,
                         int is_entry, int depth, const char *gen_dir, char **envp) {
    if (depth > IMP_MAX_DEPTH) {
        emit_gs_err("E_IMPORT_DEPTH", from_file, from_line, from_col, "reduce_import_nesting_depth");
        return -1;
    }
    char path[IMP_MAX_PATH];
    cstr_norm_path(path, sizeof(path), raw_path);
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
    while (pos < flen) {
        u64 ls = pos;
        while (pos < flen && g_file_buf[pos] != '\n') pos++;
        u64 le = pos;
        int has_nl = (pos < flen && g_file_buf[pos] == '\n');
        if (has_nl) pos++;

        if (strip_imports && parse_import_line(g_file_buf + ls, le - ls, tmp_spec, sizeof(tmp_spec), 0)) {
            /* Preserve line numbers by emitting an empty line */
            if (g_bundle_len + 1 >= IMP_BUNDLE_CAP) return -1;
            g_bundle_buf[g_bundle_len++] = '\n';
        } else {
            u64 ll = le - ls;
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

static void report_launcher_err(const char *src_path, const u8 *src_buf, u64 src_len, int is_bundled) {
    /* Null-terminate stage stderr tail */
    if (g_stage_err_len >= sizeof(g_stage_err)) g_stage_err_len = sizeof(g_stage_err) - 1;
    g_stage_err[g_stage_err_len] = 0;

    const char *code = "E_COMPILE";
    const char *hint = "check_syntax_or_compiler_flags";
    int is_s1 = 0;
    if (cstr_starts_with((const char *)g_stage_err, "ERR S1")) {
        code = "E_S1_PARSE"; hint = "check_syntax_or_function_signature"; is_s1 = 1;
    } else if (cstr_starts_with((const char *)g_stage_err, "ERR S2")) {
        code = "E_S2_RESOLVE"; hint = "check_undefined_symbols_or_geo_args";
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
    u64 rep_line = 1, rep_col = 1;
    if (is_s1 && src_buf && src_len > 0) {
        u64 ln = 1, co = 1;
        const char *sh = hint;
        scan_first_syntax_issue(src_buf, src_len, &ln, &co, &sh);
        hint = sh;
        if (is_bundled) {
            map_bundle_line(ln, &rep_file, &rep_line, src_path);
        } else {
            rep_line = ln;
        }
        rep_col = co;
    }
    emit_gs_err(code, rep_file, rep_line, rep_col, hint);
}

static int run_launcher_capture_err(char *const av[], char *const ep[]) {
    i32 pfds[2] = { -1, -1 };
    if (gs_sys_pipe2(pfds, O_CLOEXEC) < 0) return -1;
    i64 pid = gs_sys_fork();
    if (pid == 0) {
        gs_sys_close(pfds[0]);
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
        static const char u[] = "Usage: gs_driver_p3.elf --list-deps <src.gs>\n";
        gs_sys_write_all(2, u, sizeof(u) - 1);
        gs_sys_exit_group(2);
    }
    const char *src = argv[2];
    const char *gen_dir = env_find(envp, "GS_SELFHOST_GEN_DIR");
    if (!gen_dir || !gen_dir[0]) gen_dir = GEN_DIR;
    g_mod_cnt = 0;
    g_order_cnt = 0;
    g_entry_had_imports = 0;
    if (resolve_visit(src, "", src, 1, 1, 1, 0, gen_dir, envp) != 0) {
        gs_sys_exit_group(1);
    }
    char entry_norm[IMP_MAX_PATH];
    cstr_norm_path(entry_norm, sizeof(entry_norm), src);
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

static void cmd_compile(int argc, char **argv, char **envp) {
    if (argc < 4) {
        static const char u[] = "Usage: gs_driver_p3.elf --compile <src.gs> <out.elf> [flags...]\n";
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
    int resolve_imports = 1;
    const char *deps[256];
    int dep_cnt = 0;
    const char *gen_dir = env_find(envp, "GS_SELFHOST_GEN_DIR");
    if (!gen_dir || !gen_dir[0]) gen_dir = GEN_DIR;

    for (int i = 4; i < argc; i++) {
        if (str_eq(argv[i], "--ordinal") && i + 1 < argc) { ordinal = argv[++i]; }
        else if (str_eq(argv[i], "--regions") && i + 1 < argc) { regions = argv[++i]; }
        else if (str_eq(argv[i], "--scalars") && i + 1 < argc) { scalars = argv[++i]; }
        else if (str_eq(argv[i], "--bool-mask") && i + 1 < argc) { bool_mask = argv[++i]; }
        else if (str_eq(argv[i], "--geo") && i + 1 < argc) { geo = argv[++i]; }
        else if (str_eq(argv[i], "--scalar-result")) { result_scalar = 1; }
        else if (str_eq(argv[i], "--region-result")) { result_scalar = 0; }
        else if (str_eq(argv[i], "--zero-owned")) { zero_owned = 1; }
        else if (str_eq(argv[i], "--no-isolate")) { isolate = 0; }
        else if (str_eq(argv[i], "--no-imports")) { resolve_imports = 0; }
        else if (str_eq(argv[i], "--gen-dir") && i + 1 < argc) { gen_dir = argv[++i]; }
        else if (str_eq(argv[i], "--legacy-gen")) { gen_dir = "src/generated"; }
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

    /* Resolve direct `import std/<mod>` and local `import "./path.gs"` when enabled */
    g_mod_cnt = 0;
    g_order_cnt = 0;
    g_entry_had_imports = 0;
    g_bundle_len = 0;
    g_lmap_cnt = 0;
    int need_bundle = (dep_cnt > 0);
    if (resolve_imports) {
        if (resolve_visit(src, "", src, 1, 1, 1, 0, gen_dir, envp) != 0) {
            gs_sys_exit_group(1);
        }
        if (g_order_cnt > 1 || g_entry_had_imports) need_bundle = 1;
    }

    char bundle_path[IMP_MAX_PATH];
    const char *compile_src = src;
    int has_temp = 0;
    if (need_bundle) {
        u64 bline = 0;
        for (int i = 0; i < dep_cnt; i++) {
            if (append_file_stripped(deps[i], resolve_imports, &bline) != 0) {
                emit_gs_err("E_BUNDLE_OVERFLOW", deps[i], 1, 1, "reduce_bundle_size");
                gs_sys_exit_group(1);
            }
        }
        if (resolve_imports && g_order_cnt > 0) {
            for (int i = 0; i < g_order_cnt; i++) {
                const char *mp = g_mod_tab[g_order[i]].path;
                if (append_file_stripped(mp, 1, &bline) != 0) {
                    emit_gs_err("E_BUNDLE_OVERFLOW", mp, 1, 1, "reduce_bundle_size");
                    gs_sys_exit_group(1);
                }
            }
        } else {
            if (append_file_stripped(src, 0, &bline) != 0) {
                emit_gs_err("E_BUNDLE_OVERFLOW", src, 1, 1, "reduce_bundle_size");
                gs_sys_exit_group(1);
            }
        }

        i64 pid = gs_sys_getpid();
        Arena pa;
        gs_arena_init(&pa, (u8 *)bundle_path, sizeof(bundle_path) - 1);
        i64 mk = gs_sys_mkdir(CACHE_DIR, 0700);
        if (mk == 0 || mk == -17) {
            gs_arena_append_cstr(&pa, ".gs-cache/.driver_bundle_");
        } else {
            gs_arena_append_cstr(&pa, "/tmp/.gs_driver_bundle_");
        }
        gs_arena_append_i64_dec(&pa, pid);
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

    char *av[20];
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
    char cand[512];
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
    } else if (has_exe_parent) {
        join_path(cand, sizeof(cand), dir1, "gs_launcher_p2.elf");
        if (cand[0] && sys_access(cand, 1) == 0) {
            copy_cstr_lim(g_launcher_path, sizeof(g_launcher_path), cand);
        } else {
            join_path(cand, sizeof(cand), dir2, "bin/gs_launcher_p2.elf");
            if (cand[0] && sys_access(cand, 1) == 0) {
                copy_cstr_lim(g_launcher_path, sizeof(g_launcher_path), cand);
            } else if (sys_access(DEFAULT_LAUNCHER_PATH, 1) == 0) {
                copy_cstr_lim(g_launcher_path, sizeof(g_launcher_path), DEFAULT_LAUNCHER_PATH);
            } else {
                copy_cstr_lim(g_launcher_path, sizeof(g_launcher_path), cand);
            }
        }
    } else {
        copy_cstr_lim(g_launcher_path, sizeof(g_launcher_path), DEFAULT_LAUNCHER_PATH);
    }

    const char *env_gd = env_find(envp, "GS_SELFHOST_GEN_DIR");
    if (env_gd && env_gd[0]) {
        copy_cstr_lim(g_gen_dir, sizeof(g_gen_dir), env_gd);
    } else if (has_exe_parent) {
        join_path(cand, sizeof(cand), dir2, "gen");
        char probe[512];
        join_path(probe, sizeof(probe), cand, "native-source-inventory-builder-linux.elf");
        if (probe[0] && sys_access(probe, 0) == 0) {
            copy_cstr_lim(g_gen_dir, sizeof(g_gen_dir), cand);
        } else {
            copy_cstr_lim(g_gen_dir, sizeof(g_gen_dir), DEFAULT_GEN_DIR);
        }
    } else {
        copy_cstr_lim(g_gen_dir, sizeof(g_gen_dir), DEFAULT_GEN_DIR);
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

void gs_driver_main(int argc, char **argv, char **envp) {
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    init_runtime_paths(envp);
    int json_mode = 0;
    for (int i = 1; i < argc; i++) {
        if (str_eq(argv[i], "--json")) json_mode = 1;
    }
    if (argc < 2 || str_eq(argv[1], "--verify-stack") || str_eq(argv[1], "--json")) {
        cmd_verify_stack(json_mode);
    } else if (str_eq(argv[1], "--fixed-point")) {
        cmd_fixed_point(json_mode);
    } else if (str_eq(argv[1], "--doctor")) {
        const char *root = (argc >= 3) ? argv[2] : ".";
        cmd_doctor(root, envp);
    } else if (str_eq(argv[1], "--bootstrap")) {
        const char *seed = (argc >= 3) ? argv[2] : GEN_DIR;
        cmd_bootstrap(seed);
    } else if (str_eq(argv[1], "--list-deps")) {
        cmd_list_deps(argc, argv, envp);
    } else if (str_eq(argv[1], "--compile")) {
        cmd_compile(argc, argv, envp);
    } else if (str_eq(argv[1], "--det-compile")) {
        cmd_det_compile(argc, argv);
    } else if (str_eq(argv[1], "--sha256")) {
        if (argc < 3) {
            static const char u[] = "Usage: gs_driver_p3.elf --sha256 <file>\n";
            gs_sys_write_all(2, u, sizeof(u) - 1);
            gs_sys_exit_group(2);
        }
        cmd_sha256(argv[2]);
    } else if (str_eq(argv[1], "--check-elf64")) {
        if (argc < 3) {
            static const char u[] = "Usage: gs_driver_p3.elf --check-elf64 <file>\n";
            gs_sys_write_all(2, u, sizeof(u) - 1);
            gs_sys_exit_group(2);
        }
        cmd_check_elf64(argv[2]);
    } else if (str_eq(argv[1], "--version") || str_eq(argv[1], "-V")) {
        static const char v[] = "gs_driver_p3 v6 (zero-libc pure-gs + direct import + line:col diag)\n";
        gs_sys_write_all(1, v, sizeof(v) - 1);
        gs_sys_exit_group(0);
    } else if (str_eq(argv[1], "--help") || str_eq(argv[1], "-h")) {
        static const char u[] =
            "Usage: gs_driver_p3.elf [--verify-stack|--fixed-point] [--json]\n"
            "       gs_driver_p3.elf --doctor [root]\n"
            "       gs_driver_p3.elf --bootstrap [seed_gen_dir]\n"
            "       gs_driver_p3.elf --list-deps <src.gs>\n"
            "       gs_driver_p3.elf --compile <src.gs> <out.elf> [flags...]\n"
            "       gs_driver_p3.elf --det-compile <src.gs> <out.elf> [flags...]\n"
            "       gs_driver_p3.elf --sha256 <file>\n"
            "       gs_driver_p3.elf --check-elf64 <file>\n"
            "       gs_driver_p3.elf --version\n";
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
