/* Zero-libc pure-GS S1-S5 fast compiler launcher (gs_launcher_p2).
 * Forwards Stage 2 pool.s32 (.rodata) into Stage 4 input matching
 * scripts/gs-selfhost-compile.sh byte-for-byte.
 */

typedef signed int i32;
typedef unsigned int u32;
typedef signed long i64;
typedef unsigned long u64;
typedef unsigned char u8;

#define SYS_read         0
#define SYS_write        1
#define SYS_close        3
#define SYS_lseek        8
#define SYS_mmap         9
#define SYS_munmap       11
#define SYS_dup2         33
#define SYS_fork         57
#define SYS_vfork        58
#define SYS_execve       59
#define SYS_exit         60
#define SYS_wait4        61
#define SYS_ftruncate    77
#define SYS_chmod        90
#define SYS_openat       257
#define SYS_memfd_create 319

#define AT_FDCWD     (-100)
#define O_RDONLY     0
#define O_WRONLY     1
#define O_CREAT      0100
#define O_TRUNC      01000
#define O_NOFOLLOW   0400000

#define PROT_READ    1
#define PROT_WRITE   2
#define MAP_SHARED   1
#define MAP_PRIVATE  2
#define MAP_ANON     0x20
#define SEEK_END     2
#define MFD_CLOEXEC  1U

static i64 sc1(i64 n, i64 a) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a) : "rcx", "r11", "memory");
    return r;
}

static i64 sc2(i64 n, i64 a, i64 b) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b) : "rcx", "r11", "memory");
    return r;
}

static i64 sc3(i64 n, i64 a, i64 b, i64 c) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b), "d"(c) : "rcx", "r11", "memory");
    return r;
}

static i64 sc4(i64 n, i64 a, i64 b, i64 c, i64 d) {
    i64 r;
    register i64 r10 __asm__("r10") = d;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b), "d"(c), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static i64 sc6(i64 n, i64 a, i64 b, i64 c, i64 d, i64 e, i64 f) {
    i64 r;
    register i64 r10 __asm__("r10") = d;
    register i64 r8 __asm__("r8") = e;
    register i64 r9 __asm__("r9") = f;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b), "d"(c), "r"(r10), "r"(r8), "r"(r9) : "rcx", "r11", "memory");
    return r;
}

static void die(const char *msg, i32 code) {
    u64 len = 0;
    while (msg[len]) len++;
    sc3(SYS_write, 2, (i64)msg, (i64)len);
    sc3(SYS_write, 2, (i64)"\n", 1);
    sc1(SYS_exit, code);
    for (;;) {}
}

static void *x_mmap(u64 sz) {
    u64 n = (sz + 4095UL) & ~4095UL;
    if (n == 0) n = 4096UL;
    i64 p = sc6(SYS_mmap, 0, (i64)n, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANON, -1, 0);
    if (p < 0 && p >= -4095L) die("ERR mmap", 1);
    return (void *)p;
}

static u64 s_len(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static i32 s_eq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static i32 s_prefix(const char *s, const char *p) {
    u64 i = 0;
    while (p[i]) {
        if (s[i] != p[i]) return 0;
        i++;
    }
    return 1;
}

static void join_path(char *dst, u64 cap, const char *dir, const char *name) {
    u64 dl = s_len(dir);
    u64 nl = s_len(name);
    if (dl + 1 + nl + 1 > cap) die("ERR path", 1);
    for (u64 i = 0; i < dl; i++) dst[i] = dir[i];
    dst[dl] = '/';
    for (u64 i = 0; i < nl; i++) dst[dl + 1 + i] = name[i];
    dst[dl + 1 + nl] = 0;
}

static void m_copy(u8 *dst, const u8 *src, u64 n) {
    u64 i = 0;
    while (i + 8UL <= n) {
        *(u64 *)(dst + i) = *(const u64 *)(src + i);
        i += 8UL;
    }
    while (i < n) {
        dst[i] = src[i];
        i++;
    }
}

static u8 *x_memfd_buf(u64 sz, i32 *out_fd) {
    i64 fd = sc2(SYS_memfd_create, (i64)"gs_io", (i64)MFD_CLOEXEC);
    if (fd < 0) die("ERR memfd", 1);
    if (sc2(SYS_ftruncate, fd, (i64)sz) != 0) die("ERR ftruncate", 1);
    u64 map_sz = (sz + 4095UL) & ~4095UL;
    if (map_sz == 0) map_sz = 4096UL;
    i64 p = sc6(SYS_mmap, 0, (i64)map_sz, PROT_READ | PROT_WRITE, MAP_SHARED, fd, 0);
    if (p < 0 && p >= -4095L) die("ERR mmap", 1);
    *out_fd = (i32)fd;
    return (u8 *)p;
}

static void w_u64(u8 *p, u64 v) {
    for (u32 i = 0; i < 8; i++) p[i] = (u8)((v >> (i * 8)) & 0xffU);
}

static void w_i32(u8 *p, i32 v) {
    u32 u = (u32)v;
    p[0] = (u8)(u & 0xffU);
    p[1] = (u8)((u >> 8) & 0xffU);
    p[2] = (u8)((u >> 16) & 0xffU);
    p[3] = (u8)((u >> 24) & 0xffU);
}

static i32 r_i32(const u8 *p) {
    u32 u = (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
    return (i32)u;
}

static i64 parse_i64(const char *s) {
    i64 neg = 0;
    u64 i = 0;
    if (s[0] == '-') {
        neg = 1;
        i = 1;
    }
    i64 v = 0;
    while (s[i] >= '0' && s[i] <= '9') {
        v = v * 10 + (s[i] - '0');
        i++;
    }
    return neg ? -v : v;
}

static i64 read_all_file(const char *path, u8 **out_buf) {
    i64 fd = sc4(SYS_openat, AT_FDCWD, (i64)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return -1;
    i64 sz = sc3(SYS_lseek, fd, 0, SEEK_END);
    if (sz < 0) {
        sc1(SYS_close, fd);
        return -1;
    }
    if (sz == 0) {
        sc1(SYS_close, fd);
        *out_buf = (u8 *)0;
        return 0;
    }
    i64 p = sc6(SYS_mmap, 0, sz, PROT_READ, MAP_PRIVATE, fd, 0);
    sc1(SYS_close, fd);
    if (p < 0 && p >= -4095L) return -1;
    *out_buf = (u8 *)p;
    return sz;
}

static i64 run_stage_memfd(const char *bin, i32 in_fd, u8 *in_buf, u64 in_len, u8 **out_buf) {
    i64 out_fd = sc2(SYS_memfd_create, (i64)"gs_out", (i64)MFD_CLOEXEC);
    if (out_fd < 0) {
        sc1(SYS_close, in_fd);
        return -1;
    }
    i64 pid = sc1(SYS_vfork, 0);
    if (pid < 0) {
        sc1(SYS_close, in_fd);
        sc1(SYS_close, out_fd);
        return -1;
    }
    if (pid == 0) {
        sc2(SYS_dup2, in_fd, 0);
        sc2(SYS_dup2, out_fd, 1);
        if (in_fd > 1) sc1(SYS_close, in_fd);
        if (out_fd > 1) sc1(SYS_close, out_fd);
        const char *argv[2] = { bin, 0 };
        const char *envp[1] = { 0 };
        sc3(SYS_execve, (i64)bin, (i64)argv, (i64)envp);
        sc1(SYS_exit, 127);
        for (;;) {}
    }
    sc1(SYS_close, in_fd);
    u64 map_sz = (in_len + 4095UL) & ~4095UL;
    if (map_sz == 0) map_sz = 4096UL;
    sc2(SYS_munmap, (i64)in_buf, (i64)map_sz);

    i32 status = 0;
    if (sc4(SYS_wait4, pid, (i64)&status, 0, 0) < 0) {
        sc1(SYS_close, out_fd);
        return -1;
    }
    if ((status & 0xff) != 0 || ((status >> 8) & 0xff) != 0) {
        sc1(SYS_close, out_fd);
        return -1;
    }
    i64 out_len = sc3(SYS_lseek, out_fd, 0, SEEK_END);
    if (out_len <= 0) {
        sc1(SYS_close, out_fd);
        return -1;
    }
    i64 p = sc6(SYS_mmap, 0, out_len, PROT_READ, MAP_SHARED, out_fd, 0);
    sc1(SYS_close, out_fd);
    if (p < 0 && p >= -4095L) return -1;
    *out_buf = (u8 *)p;
    return out_len;
}

i32 gs_main(i32 argc, char **argv, char **envp) {
    if (argc < 3) die("Usage: gs_compile_dropin <source.gs> <output.elf> [options]", 2);

    const char *src_path = argv[1];
    const char *out_path = argv[2];
    i64 ordinal = -1;
    i32 regions = 1;
    i32 scalars = 0;
    i32 bool_mask = 0;
    i32 result_scalar = 1;
    i32 zero_owned = 0;
    i32 isolate = 1;
    i32 effect_mask = 0;
    i32 cli_entry = 0;
    i32 wide_rpc = 0;
    i32 sys_fs_dir = 0;
    i32 sys_crypto = 0;
    u64 geo[8] = { 32, 0, 0, 0, 0, 0, 0, 0 };

    for (i32 i = 3; i < argc; i++) {
        const char *a = argv[i];
        if (s_eq(a, "--ordinal")) {
            if (i + 1 >= argc) die("Missing value for --ordinal", 1);
            ordinal = parse_i64(argv[++i]);
        } else if (s_eq(a, "--regions")) {
            if (i + 1 >= argc) die("Missing value for --regions", 1);
            regions = (i32)parse_i64(argv[++i]);
        } else if (s_eq(a, "--scalars")) {
            if (i + 1 >= argc) die("Missing value for --scalars", 1);
            scalars = (i32)parse_i64(argv[++i]);
        } else if (s_eq(a, "--bool-mask")) {
            if (i + 1 >= argc) die("Missing value for --bool-mask", 1);
            bool_mask = (i32)parse_i64(argv[++i]);
        } else if (s_eq(a, "--geo")) {
            if (i + 1 >= argc) die("Missing value for --geo", 1);
            const char *g = argv[++i];
            for (u32 k = 0; k < 8; k++) geo[k] = 0;
            u32 k = 0;
            while (*g && k < 8) {
                u64 v = 0;
                while (*g >= '0' && *g <= '9') {
                    v = v * 10UL + (u64)(*g - '0');
                    g++;
                }
                geo[k++] = v;
                if (*g != ',') break;
                g++;
            }
        } else if (s_eq(a, "--scalar-result")) {
            result_scalar = 1;
        } else if (s_eq(a, "--region-result")) {
            result_scalar = 0;
        } else if (s_eq(a, "--zero-owned")) {
            zero_owned = 1;
        } else if (s_eq(a, "--no-isolate")) {
            isolate = 0;
        } else if (s_eq(a, "--cli")) {
            cli_entry = 1;
        } else if (s_eq(a, "--wide-rpc")) {
            wide_rpc = 1;
        } else if (s_eq(a, "--sys-fs-dir")) {
            sys_fs_dir = 1;
        } else if (s_eq(a, "--sys-crypto")) {
            sys_crypto = 1;
        } else if (s_eq(a, "--effect-mask")) {
            if (i + 1 >= argc) die("Missing value for --effect-mask", 1);
            effect_mask = (i32)parse_i64(argv[++i]);
        } else {
            die("Unknown option", 2);
        }
    }

    const char *gen_dir = "/srv/projects/gs-code/src/generated";
    if (envp) {
        for (i32 i = 0; envp[i]; i++) {
            if (s_prefix(envp[i], "GS_SELFHOST_GEN_DIR=")) {
                gen_dir = envp[i] + 20;
                break;
            }
        }
    }

    char p_s1[512], p_s2[512], p_s3[512], p_s4[512], p_s5[512], p_atlas[512];
    join_path(p_s1, sizeof(p_s1), gen_dir, "native-source-inventory-builder-linux.elf");
    join_path(p_s2, sizeof(p_s2), gen_dir, "native-source-inventory-resolver-linux.elf");
    join_path(p_s3, sizeof(p_s3), gen_dir, "native-record-projector-linux.elf");
    join_path(p_s4, sizeof(p_s4), gen_dir, "native-record-emitter-linux.elf");
    join_path(p_s5, sizeof(p_s5), gen_dir, "native-record-elf-linker-linux.elf");
    join_path(p_atlas, sizeof(p_atlas), gen_dir, "native-record-instruction-atlas.s32");

    u8 *src_buf = 0;
    i64 src_len = read_all_file(src_path, &src_buf);
    if (src_len < 0) die("ERR read src", 1);

    u8 *atlas_buf = 0;
    i64 atlas_len = read_all_file(p_atlas, &atlas_buf);
    if (atlas_len < 0) die("ERR read atlas", 1);

    /* Stage 1 */
    i32 s1_fd = -1;
    u64 s1_in_len = 32UL + (u64)src_len * 4UL;
    u8 *s1_in = x_memfd_buf(s1_in_len, &s1_fd);
    u8 *s1_out = 0;
    w_u64(s1_in + 0, 0x100000UL);
    w_u64(s1_in + 8, (u64)src_len);
    w_u64(s1_in + 16, (u64)src_len);
    w_u64(s1_in + 24, (u64)ordinal);
    u32 *s1_src_w = (u32 *)(s1_in + 32);
    for (i64 i = 0; i < src_len; i++) s1_src_w[i] = (u32)src_buf[i];

    i64 s1_out_len = run_stage_memfd(p_s1, s1_fd, s1_in, s1_in_len, &s1_out);
    if (s1_out_len < 0x2000 || r_i32(s1_out) != 1 || r_i32(s1_out + 4) <= 0) die("ERR S1", 1);
    i32 s1_words = r_i32(s1_out + 4);

    /* Stage 2 */
    i32 s2_fd = -1;
    u64 s2_in_len = 80UL + (u64)s1_words * 4UL;
    u8 *s2_in = x_memfd_buf(s2_in_len, &s2_fd);
    u8 *s2_out = 0;
    w_u64(s2_in + 0, 0x100000UL);
    w_u64(s2_in + 8, (u64)s1_words);
    for (u32 k = 0; k < 8; k++) w_u64(s2_in + 16 + k * 8, geo[k]);
    m_copy(s2_in + 80, s1_out + 0x2000, (u64)s1_words * 4UL);

    i64 s2_out_len = run_stage_memfd(p_s2, s2_fd, s2_in, s2_in_len, &s2_out);
    i32 s2_words = (s2_out_len >= 0x2000) ? r_i32(s2_out + 4) : 0;
    if (s2_out_len < 0x2000 || r_i32(s2_out) != 1 || s2_words < 1 || s2_words > 0xb98c0) die("ERR S2", 1);

    /* Stage 2 pool.s32 (.rodata) extraction matching scripts/gs-selfhost-compile.sh */
    i32 s2_n = r_i32(s2_out + 0x2000 + 4);
    i32 s2_f = r_i32(s2_out + 0x2000 + 8);
    i32 s2_mode = r_i32(s2_out + 0x2000 + 16);
    i64 s2_ext = (s2_mode < -3 && s2_mode > -1000) ? 5 : 0;
    i64 s2_ln = 9 + 26 * (i64)s2_n + 44 * (i64)s2_f + s2_ext;
    i64 s2_pl = (s2_ln >= 0 && (i64)s2_words > s2_ln) ? ((i64)s2_words - s2_ln) : 0;
    u64 pool_bytes = 0;
    if (s2_pl > 0 && (u64)(0x2000L + (s2_ln + s2_pl) * 4L) <= (u64)s2_out_len) {
        pool_bytes = (u64)s2_pl * 4UL;
    }

    /* Stage 3 */
    i32 s3_fd = -1;
    u64 s3_in_len = 16UL + (u64)s2_words * 4UL;
    u8 *s3_in = x_memfd_buf(s3_in_len, &s3_fd);
    u8 *s3_out = 0;
    w_u64(s3_in + 0, 0x100000UL);
    w_u64(s3_in + 8, (u64)s2_words);
    m_copy(s3_in + 16, s2_out + 0x2000, (u64)s2_words * 4UL);

    i64 s3_out_len = run_stage_memfd(p_s3, s3_fd, s3_in, s3_in_len, &s3_out);
    if (s3_out_len < 0xac00 || r_i32(s3_out + 0xabf0) != 0x16379 || r_i32(s3_out + 0xabf4) <= 0) die("ERR S3", 1);
    i32 ir_count = r_i32(s3_out + 0xabf4);
    u64 ir_bytes = (u64)((i64)ir_count * 5 + 4) * 4UL;

    /* Stage 4: ir.s32 + atlas.s32 + optional pool.s32 (.rodata) */
    i32 s4_fd = -1;
    u64 loan_bytes = ir_bytes + (u64)atlas_len + pool_bytes;
    u64 s4_in_len = 16UL + loan_bytes;
    u8 *s4_in = x_memfd_buf(s4_in_len, &s4_fd);
    u8 *s4_out = 0;
    w_u64(s4_in + 0, 0x200000UL);
    w_u64(s4_in + 8, loan_bytes / 4UL);
    m_copy(s4_in + 16, s3_out + 0xabf0, ir_bytes);
    m_copy(s4_in + 16 + ir_bytes, atlas_buf, (u64)atlas_len);
    if (pool_bytes > 0) {
        m_copy(s4_in + 16 + ir_bytes + (u64)atlas_len, s2_out + 0x2000 + (u64)s2_ln * 4UL, pool_bytes);
    }

    i64 s4_out_len = run_stage_memfd(p_s4, s4_fd, s4_in, s4_in_len, &s4_out);
    if (s4_out_len < 0x100000 || r_i32(s4_out) != 1 || r_i32(s4_out + 12) != 1) die("ERR S4", 1);
    i32 s4_words = r_i32(s4_out + 4);
    i32 entry_off = r_i32(s4_out + 8);
    if (s4_words <= 0) die("ERR S4", 1);

    /* Stage 5 */
    i32 s5_fd = -1;
    if (sys_fs_dir && !(effect_mask & (16 | 32))) die("ERR -205: --sys-fs-dir requires effect(fs_ro|fs_rw)", 51);
    i32 s5_flags = zero_owned + 2 * result_scalar + 4 * isolate + (effect_mask & 0xF8) + 256 * cli_entry + 512 * wide_rpc + 1024 * sys_fs_dir + 2048 * sys_crypto;
    u64 s5_in_len = 48UL + (u64)s4_words * 4UL;
    u8 *s5_in = x_memfd_buf(s5_in_len, &s5_fd);
    u8 *s5_out = 0;
    w_u64(s5_in + 0, 0x200000UL);
    w_u64(s5_in + 8, (u64)s4_words + 8UL);
    w_i32(s5_in + 16, 0x16761);
    w_i32(s5_in + 20, s4_words);
    w_i32(s5_in + 24, entry_off);
    w_i32(s5_in + 28, regions);
    w_i32(s5_in + 32, scalars);
    w_i32(s5_in + 36, bool_mask);
    w_i32(s5_in + 40, s5_flags);
    w_i32(s5_in + 44, r_i32(s4_out + 16));
    m_copy(s5_in + 48, s4_out + 0x100000, (u64)s4_words * 4UL);

    i64 s5_out_len = run_stage_memfd(p_s5, s5_fd, s5_in, s5_in_len, &s5_out);
    i32 elf_len = (s5_out_len >= 0x3c0) ? r_i32(s5_out + 4) : 0;
    if (s5_out_len < 0x3c0 || r_i32(s5_out) != 1 || elf_len <= 0xb0) die("ERR S5", 1);

    u8 *elf_buf = (u8 *)x_mmap((u64)elf_len);
    for (i32 i = 0; i < elf_len; i++) elf_buf[i] = s5_out[0x100 + (u64)i * 4UL];

    i64 fd = sc4(SYS_openat, AT_FDCWD, (i64)out_path, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW, 0700);
    if (fd < 0) die("ERR open out", 1);
    u64 woff = 0;
    while (woff < (u64)elf_len) {
        i64 w = sc3(SYS_write, fd, (i64)(elf_buf + woff), (i64)((u64)elf_len - woff));
        if (w <= 0) die("ERR write out", 1);
        woff += (u64)w;
    }
    sc1(SYS_close, fd);
    if (sc2(SYS_chmod, (i64)out_path, 0700) != 0) die("ERR chmod out", 1);
    sc1(SYS_exit, 0);
    return 0;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %edi\n"
    "  lea 8(%rsp), %rsi\n"
    "  lea 16(%rsp,%rdi,8), %rdx\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %eax, %edi\n"
    "  mov $60, %eax\n"
    "  syscall\n"
);
