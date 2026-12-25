/*
 * gs_pure_compile.c — Standalone Zero-Libc Pure-GS Native Compiler CLI
 *
 * Replaces scripts/pure-gs-compile.mjs with a deterministic static zero-libc ELF64 binary
 * linked against /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_*.o.
 * Compiles a .gs file (or stdin) directly via src/generated/gs-native-linux.elf in empty env,
 * verifies 2x bit-for-bit determinism, audits ELF64 zero-libc invariants, optionally writes
 * --out <file.elf> (0755), and emits a JSON receipt.
 * Zero libc, zero Node.js, zero Python, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Usage:
 *   gs_pure_compile.elf <source.gs|-> --entry <fn> [--out <file.elf>] [--compiler <elf>]
 *   gs_pure_compile.elf --check-elf64 <file>
 *   gs_pure_compile.elf --sha256 <file>
 */

typedef unsigned char      u8;
typedef unsigned short     u16;
typedef unsigned int       u32;
typedef int                i32;
typedef unsigned long      u64;
typedef long               i64;

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} Arena;

extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_openat_safe_create(i64 dirfd, const char *path, i64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);
extern i64 gs_sys_fork(void);
extern i64 gs_sys_pipe2(i32 fds[2], i64 flags);
extern i64 gs_sys_execve(const char *path, char *const argv[], char *const envp[]);
extern i64 gs_sys_wait4(i64 pid, i32 *wstatus, i64 options, void *rusage);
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
#define MAX_ELF_OUT    (4U * 1024U * 1024U)
#define PT_LOAD        1U
#define PT_DYNAMIC     2U
#define PT_INTERP      3U

static inline i64 sys_dup2(i64 oldfd, i64 newfd) {
    i64 ret;
    __asm__ volatile ("syscall" : "=a"(ret) : "a"(33), "D"(oldfd), "S"(newfd) : "rcx", "r11", "memory");
    return ret;
}

static u8 g_src_buf[MAX_FILE_BYTES];
static u8 g_run1_buf[MAX_ELF_OUT];
static u8 g_run2_buf[MAX_ELF_OUT];
static u8 g_stat[144];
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

static i64 read_fd_all(i64 fd, u8 *buf, u64 max_len) {
    u64 got = 0;
    while (got < max_len) {
        i64 n = gs_sys_read(fd, buf + got, max_len - got);
        if (n <= 0) break;
        got += (u64)n;
    }
    return (i64)got;
}

static int check_elf64_buf(const u8 *b, u64 len, i64 *out_load, i64 *out_interp, i64 *out_dyn) {
    *out_load = 0; *out_interp = 0; *out_dyn = 0;
    if (len < 64) return 0;
    if (b[0] != 0x7f || b[1] != 'E' || b[2] != 'L' || b[3] != 'F') return 0;
    if (b[4] != 2 || b[5] != 1) return 0;
    if (rd_u16(b + 16) != 2) return 0;   /* ET_EXEC */
    if (rd_u16(b + 18) != 62) return 0;  /* EM_X86_64 */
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
    i64 n = read_file_all(path, g_run1_buf, MAX_ELF_OUT);
    i64 lc = 0, ic = 0, dc = 0;
    int ok = (n > 0) && check_elf64_buf(g_run1_buf, (u64)n, &lc, &ic, &dc);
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
    i64 n = read_file_all(path, g_run1_buf, MAX_ELF_OUT);
    if (n < 0) return 1;
    u8 digest[32], hex[64];
    gs_sha256(g_run1_buf, (u64)n, digest);
    gs_hex_encode(digest, 32, hex);
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_append_bytes(&g_out, hex, 64);
    gs_arena_append_cstr(&g_out, "  ");
    gs_arena_append_cstr(&g_out, path);
    gs_arena_append_u8(&g_out, '\n');
    gs_sys_write_all(1, g_out.base, g_out.pos);
    return 0;
}

static i64 run_compiler_once(const char *compiler, const char *entry, const u8 *src, u64 src_len,
                             u8 *out_buf, u64 out_cap, i32 *out_status) {
    i32 p_in[2], p_out[2];
    if (gs_sys_pipe2(p_in, 0) != 0) return -1;
    if (gs_sys_pipe2(p_out, 0) != 0) {
        gs_sys_close(p_in[0]); gs_sys_close(p_in[1]);
        return -1;
    }
    i64 pid = gs_sys_fork();
    if (pid < 0) {
        gs_sys_close(p_in[0]); gs_sys_close(p_in[1]);
        gs_sys_close(p_out[0]); gs_sys_close(p_out[1]);
        return -1;
    }
    if (pid == 0) {
        gs_sys_close(p_in[1]);
        gs_sys_close(p_out[0]);
        sys_dup2(p_in[0], 0);
        sys_dup2(p_out[1], 1);
        gs_sys_close(p_in[0]);
        gs_sys_close(p_out[1]);
        char *argv[4] = { (char *)compiler, (char *)"-", (char *)entry, (char *)0 };
        char *envp[1] = { (char *)0 };
        gs_sys_execve(compiler, argv, envp);
        gs_sys_exit_group(127);
    }
    gs_sys_close(p_in[0]);
    gs_sys_close(p_out[1]);

    i64 wpid = gs_sys_fork();
    if (wpid < 0) {
        gs_sys_close(p_in[1]);
        gs_sys_close(p_out[0]);
        i32 st = 0;
        gs_sys_wait4(pid, &st, 0, (void *)0);
        return -1;
    }
    if (wpid == 0) {
        gs_sys_close(p_out[0]);
        i64 wr = gs_sys_write_all(p_in[1], src, src_len);
        gs_sys_close(p_in[1]);
        gs_sys_exit_group(wr == 0 ? 0 : 1);
    }
    gs_sys_close(p_in[1]);

    i64 got = read_fd_all(p_out[0], out_buf, out_cap);
    gs_sys_close(p_out[0]);

    i32 wst = 0, cst = 0;
    gs_sys_wait4(wpid, &wst, 0, (void *)0);
    gs_sys_wait4(pid, &cst, 0, (void *)0);
    *out_status = (cst & 0x7f) == 0 ? ((cst >> 8) & 0xff) : -1;
    return got;
}

static i64 gs_main(i64 argc, char **argv) {
    const char *src_arg = (const char *)0;
    const char *entry = (const char *)0;
    const char *out_path = (const char *)0;
    const char *compiler = "src/generated/gs-native-linux.elf";

    for (i64 i = 1; i < argc; i++) {
        if (str_eq(argv[i], "--check-elf64") && i + 1 < argc) {
            return cmd_check_elf64(argv[i + 1]);
        } else if (str_eq(argv[i], "--sha256") && i + 1 < argc) {
            return cmd_sha256(argv[i + 1]);
        } else if (str_eq(argv[i], "--entry") && i + 1 < argc) {
            entry = argv[++i];
        } else if ((str_eq(argv[i], "--out") || str_eq(argv[i], "-o")) && i + 1 < argc) {
            out_path = argv[++i];
        } else if (str_eq(argv[i], "--compiler") && i + 1 < argc) {
            compiler = argv[++i];
        } else if (!src_arg && (argv[i][0] != '-' || argv[i][1] == '\0')) {
            src_arg = argv[i];
        } else {
            const char *msg = "ERR: invalid arguments\n";
            gs_sys_write_all(2, msg, gs_cstr_len(msg));
            return 2;
        }
    }

    if (!src_arg || !entry) {
        const char *msg = "ERR: <source.gs|-> and --entry <fn> required\n";
        gs_sys_write_all(2, msg, gs_cstr_len(msg));
        return 2;
    }

    /* Audit compiler binary before executing. */
    i64 comp_bytes = read_file_all(compiler, g_run1_buf, MAX_ELF_OUT);
    i64 clc = 0, cic = 0, cdc = 0;
    if (comp_bytes <= 0 || !check_elf64_buf(g_run1_buf, (u64)comp_bytes, &clc, &cic, &cdc)) {
        const char *msg = "{\"ok\":false,\"error\":\"invalid_compiler_elf\"}\n";
        gs_sys_write_all(1, msg, gs_cstr_len(msg));
        return 1;
    }

    i64 src_len = str_eq(src_arg, "-")
        ? read_fd_all(0, g_src_buf, MAX_FILE_BYTES)
        : read_file_all(src_arg, g_src_buf, MAX_FILE_BYTES);
    if (src_len <= 0) {
        const char *msg = "{\"ok\":false,\"error\":\"empty_or_missing_source\"}\n";
        gs_sys_write_all(1, msg, gs_cstr_len(msg));
        return 1;
    }

    i32 st1 = -1, st2 = -1;
    i64 n1 = run_compiler_once(compiler, entry, g_src_buf, (u64)src_len, g_run1_buf, MAX_ELF_OUT, &st1);
    if (st1 != 0 || n1 < 64) {
        const char *msg = "{\"ok\":false,\"error\":\"compile_failed_run1\"}\n";
        gs_sys_write_all(1, msg, gs_cstr_len(msg));
        return 1;
    }
    i64 n2 = run_compiler_once(compiler, entry, g_src_buf, (u64)src_len, g_run2_buf, MAX_ELF_OUT, &st2);
    if (st2 != 0 || n2 != n1 || !gs_mem_eq(g_run1_buf, g_run2_buf, (u64)n1)) {
        const char *msg = "{\"ok\":false,\"error\":\"non_deterministic_compile\"}\n";
        gs_sys_write_all(1, msg, gs_cstr_len(msg));
        return 1;
    }

    i64 olc = 0, oic = 0, odc = 0;
    int zero_dep = check_elf64_buf(g_run1_buf, (u64)n1, &olc, &oic, &odc);
    if (!zero_dep) {
        const char *msg = "{\"ok\":false,\"error\":\"output_not_zero_libc_elf64\"}\n";
        gs_sys_write_all(1, msg, gs_cstr_len(msg));
        return 1;
    }

    if (out_path) {
        i64 fd = gs_sys_openat_safe_create(AT_FDCWD, out_path, 0755);
        if (fd < 0) {
            const char *msg = "{\"ok\":false,\"error\":\"out_open_failed\"}\n";
            gs_sys_write_all(1, msg, gs_cstr_len(msg));
            return 1;
        }
        i64 wr = gs_sys_write_all(fd, g_run1_buf, (u64)n1);
        gs_sys_close(fd);
        if (wr != 0) {
            const char *msg = "{\"ok\":false,\"error\":\"out_write_failed\"}\n";
            gs_sys_write_all(1, msg, gs_cstr_len(msg));
            return 1;
        }
    }

    u8 digest[32], hex[64];
    gs_sha256(g_run1_buf, (u64)n1, digest);
    gs_hex_encode(digest, 32, hex);

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_append_cstr(&g_out, "{\"schema\":\"gs-code/pure-gs-compile-receipt-v1\",\"status\":\"verified\",\"entry\":\"");
    gs_arena_append_cstr(&g_out, entry);
    gs_arena_append_cstr(&g_out, "\",\"compilerBytes\":");
    gs_arena_append_i64_dec(&g_out, comp_bytes);
    gs_arena_append_cstr(&g_out, ",\"elfBytes\":");
    gs_arena_append_i64_dec(&g_out, n1);
    gs_arena_append_cstr(&g_out, ",\"deterministic\":true,\"zeroDependency\":true,\"ptLoad\":");
    gs_arena_append_i64_dec(&g_out, olc);
    gs_arena_append_cstr(&g_out, ",\"sha256\":\"");
    gs_arena_append_bytes(&g_out, hex, 64);
    gs_arena_append_cstr(&g_out, "\"}\n");
    gs_sys_write_all(1, g_out.base, g_out.pos);
    return 0;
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
