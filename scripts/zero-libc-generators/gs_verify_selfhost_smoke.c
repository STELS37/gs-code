/*
 * gs_verify_selfhost_smoke.c — Standalone Zero-Libc Self-Host S1+S2 Merged Smoke Verifier
 *
 * Replaces scripts/verify-selfhost-merged-smoke.mjs with a deterministic static zero-libc ELF64
 * binary linked against /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_*.o.
 * Zero libc, zero Node.js, zero Python, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Usage:
 *   gs_verify_selfhost_smoke.elf [--root <dir>] [--gen-dir <dir>]
 *   gs_verify_selfhost_smoke.elf --check-elf64 <file>
 *   gs_verify_selfhost_smoke.elf --sha256 <file>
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

#define AT_FDCWD        (-100)
#define O_RDONLY        0
#define O_CLOEXEC       0x80000
#define O_NOFOLLOW        0x20000
#define S_IFMT          0170000
#define S_IFREG         0100000
#define STAT_MODE_OFF   24
#define STAT_SIZE_OFF   48

#define MAX_PATH        1024
#define MAX_FILE_BYTES  (4U * 1024U * 1024U)
#define MAX_SRC_BYTES   (256U * 1024U)
#define MAX_FNS         1024
#define MAX_NAME        128
#define MAX_FRAME_IN    (2U * 1024U * 1024U)
#define MAX_STAGE_OUT   (4U * 1024U * 1024U)

#define PT_LOAD         1U
#define PT_DYNAMIC      2U
#define PT_INTERP       3U

static inline i64 sys_dup2(i64 oldfd, i64 newfd) {
    i64 ret;
    __asm__ volatile ("syscall" : "=a"(ret) : "a"(33), "D"(oldfd), "S"(newfd) : "rcx", "r11", "memory");
    return ret;
}

typedef struct {
    char name[MAX_NAME];
    u64 name_len;
    i64 index;
    i64 regions;
} FnInfo;

static u8 g_file_buf[MAX_FILE_BYTES];
static u8 g_deps_buf[MAX_SRC_BYTES];
static u8 g_target_buf[MAX_SRC_BYTES];
static u8 g_merged_buf[MAX_SRC_BYTES];
static u8 g_frame_buf[MAX_FRAME_IN];
static u8 g_s1_out[MAX_STAGE_OUT];
static u8 g_s2_out[MAX_STAGE_OUT];
static u8 g_stat[144];
static char g_path_buf[MAX_PATH];
static char g_builder_path[MAX_PATH];
static char g_resolver_path[MAX_PATH];
static u8 g_out_buf[16384];
static Arena g_out;

static FnInfo g_target_fns[MAX_FNS];
static FnInfo g_merged_fns[MAX_FNS];

static const char *const DEP_FILES[3] = {
    "src/selfhost/frontend.gs",
    "src/selfhost/parser-graph.gs",
    "src/selfhost/symbols.gs"
};

static const char *const EXTRA_FILES[5] = {
    "src/selfhost/x86-codegen.gs",
    "src/selfhost/x86-codegen.gs",
    "src/selfhost/x86-codegen.gs",
    "src/selfhost/x86-codegen.gs",
    "src/selfhost/x86-control.gs"
};

static const char *const EXTRA_NAMES[5] = {
    "xc_zero",
    "xc_digit",
    "xc_arity",
    "xc_scalar_capacity",
    "cc_arg_register"
};

static const char *const TARGET_FILES[2] = {
    "src/selfhost/source-arithmetic.gs",
    "src/selfhost/source-context.gs"
};

static const i64 TARGET_EXPECTED_REG[2] = { 22, 8 };

static u16 rd_u16(const u8 *p) { return (u16)((u16)p[0] | ((u16)p[1] << 8)); }
static u32 rd_u32(const u8 *p) {
    return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
}
static i32 rd_i32(const u8 *p) { return (i32)rd_u32(p); }
static u64 rd_u64(const u8 *p) {
    return (u64)rd_u32(p) | ((u64)rd_u32(p + 4) << 32);
}

static void wr_i32(u8 *p, i32 v) {
    u32 u = (u32)v;
    p[0] = (u8)(u & 0xffU);
    p[1] = (u8)((u >> 8) & 0xffU);
    p[2] = (u8)((u >> 16) & 0xffU);
    p[3] = (u8)((u >> 24) & 0xffU);
}

static void wr_i64(u8 *p, i64 v) {
    u64 u = (u64)v;
    for (int i = 0; i < 8; i++) p[i] = (u8)((u >> (8 * i)) & 0xffU);
}

static int str_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return (int)gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}

static int is_ident_start(u8 c) {
    return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || c == '_';
}

static int is_ident_char(u8 c) {
    return is_ident_start(c) || (c >= '0' && c <= '9');
}

static int is_ws(u8 c) {
    return c == ' ' || c == '\t' || c == '\r' || c == '\n';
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

static int extract_fn(const u8 *src, u64 slen, const char *name, Arena *dst) {
    u64 nlen = gs_cstr_len(name);
    u64 i = 0;
    while (i < slen) {
        u64 ls = i;
        if (ls + 3 + nlen + 1 <= slen &&
            src[ls] == 'f' && src[ls + 1] == 'n' && is_ws(src[ls + 2])) {
            u64 p = ls + 2;
            while (p < slen && is_ws(src[p])) p++;
            if (p + nlen < slen && gs_mem_eq(src + p, (const u8 *)name, nlen) && src[p + nlen] == '(') {
                u64 q = p + nlen;
                while (q < slen && src[q] != ';') q++;
                if (q < slen) {
                    if (gs_arena_append_bytes(dst, src + ls, q - ls + 1) != 0) return -1;
                    if (gs_arena_append_u8(dst, '\n') != 0) return -1;
                    return 0;
                }
            }
        }
        while (i < slen && src[i] != '\n') i++;
        if (i < slen) i++;
    }
    return -1;
}

static i64 count_ints_regions(const u8 *p, u64 len) {
    i64 count = 0;
    u64 i = 0;
    while (i < len) {
        if (p[i] == ':') {
            u64 q = i + 1;
            while (q < len && is_ws(p[q])) q++;
            if (q + 4 <= len &&
                p[q] == 'i' && p[q + 1] == 'n' && p[q + 2] == 't' && p[q + 3] == 's' &&
                (q + 4 == len || !is_ident_char(p[q + 4]))) {
                count++;
                i = q + 4;
                continue;
            }
        }
        i++;
    }
    return count;
}

static i64 parse_fns(const u8 *src, u64 slen, FnInfo *out, i64 max_fns) {
    i64 cnt = 0;
    u64 i = 0;
    while (i < slen && cnt < max_fns) {
        u64 ls = i;
        if (ls + 3 < slen && src[ls] == 'f' && src[ls + 1] == 'n' && is_ws(src[ls + 2])) {
            u64 p = ls + 2;
            while (p < slen && is_ws(src[p])) p++;
            u64 ns = p;
            if (p < slen && is_ident_start(src[p])) {
                p++;
                while (p < slen && is_ident_char(src[p])) p++;
                u64 nl = p - ns;
                while (p < slen && is_ws(src[p])) p++;
                if (p < slen && src[p] == '(' && nl > 0 && nl < MAX_NAME) {
                    u64 ps = p + 1;
                    u64 pe = ps;
                    while (pe < slen && src[pe] != ')') pe++;
                    if (pe < slen) {
                        u64 q = pe + 1;
                        while (q < slen && is_ws(src[q])) q++;
                        if (q + 2 < slen && src[q] == '-' && src[q + 1] == '>') {
                            q += 2;
                            while (q < slen && is_ws(src[q])) q++;
                            if (q < slen && is_ident_start(src[q])) {
                                gs_mem_copy((u8 *)out[cnt].name, src + ns, nl);
                                out[cnt].name[nl] = '\0';
                                out[cnt].name_len = nl;
                                out[cnt].index = cnt;
                                out[cnt].regions = count_ints_regions(src + ps, pe - ps);
                                cnt++;
                            }
                        }
                    }
                }
            }
        }
        while (i < slen && src[i] != '\n') i++;
        if (i < slen) i++;
    }
    return cnt;
}

static i64 find_fn_idx(const FnInfo *fns, i64 count, const char *name, u64 nlen) {
    for (i64 i = 0; i < count; i++) {
        if (fns[i].name_len == nlen && gs_mem_eq((const u8 *)fns[i].name, (const u8 *)name, nlen)) {
            return fns[i].index;
        }
    }
    return -1;
}

static i64 run_elf_piped(const char *bin, const u8 *in_buf, u64 in_len, u8 *out_buf, u64 out_cap, i32 *out_status) {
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
        char *argv[2] = { (char *)bin, (char *)0 };
        char *envp[1] = { (char *)0 };
        gs_sys_execve(bin, argv, envp);
        gs_sys_exit_group(127);
    }
    gs_sys_close(p_in[0]);
    gs_sys_close(p_out[1]);

    /* Fork writer helper to avoid stdin/stdout pipe deadlocks on large frames. */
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
        i64 wr = gs_sys_write_all(p_in[1], in_buf, in_len);
        gs_sys_close(p_in[1]);
        gs_sys_exit_group(wr == 0 ? 0 : 1);
    }
    gs_sys_close(p_in[1]);

    u64 got = 0;
    while (got < out_cap) {
        i64 n = gs_sys_read(p_out[0], out_buf + got, out_cap - got);
        if (n <= 0) break;
        got += (u64)n;
    }
    gs_sys_close(p_out[0]);

    i32 wst = 0, cst = 0;
    gs_sys_wait4(wpid, &wst, 0, (void *)0);
    gs_sys_wait4(pid, &cst, 0, (void *)0);
    *out_status = (cst & 0x7f) == 0 ? ((cst >> 8) & 0xff) : -1;
    return (i64)got;
}

static int run_s1_s2(const u8 *src_bytes, u64 src_len, i64 fn_idx, i64 regions) {
    if (32 + 4 * src_len > MAX_FRAME_IN) return -1;
    wr_i64(g_frame_buf + 0,  1048576);
    wr_i64(g_frame_buf + 8,  (i64)src_len);
    wr_i64(g_frame_buf + 16, (i64)src_len);
    wr_i64(g_frame_buf + 24, fn_idx);
    for (u64 i = 0; i < src_len; i++) {
        wr_i32(g_frame_buf + 32 + 4 * i, (i32)src_bytes[i]);
    }
    i32 status = -1;
    i64 out1 = run_elf_piped(g_builder_path, g_frame_buf, 32 + 4 * src_len, g_s1_out, MAX_STAGE_OUT, &status);
    if (status != 0 || out1 < 8) return -1;
    i32 stB = rd_i32(g_s1_out + 0);
    i32 lenB = rd_i32(g_s1_out + 4);
    if (stB != 1 || lenB <= 0 || lenB > 262144) return 1;
    u64 inv_off = 2048U * 4U;
    u64 inv_len = (u64)lenB * 4U;
    if ((u64)out1 < inv_off + inv_len || 80 + inv_len > MAX_FRAME_IN) return -1;

    wr_i64(g_frame_buf + 0, 1048576);
    wr_i64(g_frame_buf + 8, (i64)lenB);
    i64 max_r = regions < 8 ? regions : 8;
    for (i64 k = 0; k < 8; k++) {
        i64 g = (k == 0 || k < max_r) ? 16 : 0;
        wr_i64(g_frame_buf + 16 + (u64)k * 8U, g);
    }
    gs_mem_copy(g_frame_buf + 80, g_s1_out + inv_off, inv_len);
    status = -1;
    i64 out2 = run_elf_piped(g_resolver_path, g_frame_buf, 80 + inv_len, g_s2_out, MAX_STAGE_OUT, &status);
    if (status != 0 || out2 < 8) return 2;
    i32 stR = rd_i32(g_s2_out + 0);
    i32 lenR = rd_i32(g_s2_out + 4);
    if (stR != 1 || lenR <= 0 || lenR > 760000) return 2;
    return 0; /* OK */
}

static int cmd_smoke(const char *root, const char *gen_dir) {
    if (join_path(g_builder_path, sizeof(g_builder_path), gen_dir, "native-source-inventory-builder-linux.elf") != 0 ||
        join_path(g_resolver_path, sizeof(g_resolver_path), gen_dir, "native-source-inventory-resolver-linux.elf") != 0) {
        return 1;
    }
    /* Fail-closed: verify both stage binaries exist and are zero-libc ELF64. */
    i64 lc = 0, ic = 0, dc = 0;
    i64 nb = read_file_all(g_builder_path, g_file_buf, MAX_FILE_BYTES);
    if (nb <= 0 || !check_elf64_buf(g_file_buf, (u64)nb, &lc, &ic, &dc)) {
        const char *m = "{\"ok\":false,\"error\":\"invalid_builder_elf\"}\n";
        gs_sys_write_all(1, m, gs_cstr_len(m));
        return 1;
    }
    i64 nr = read_file_all(g_resolver_path, g_file_buf, MAX_FILE_BYTES);
    if (nr <= 0 || !check_elf64_buf(g_file_buf, (u64)nr, &lc, &ic, &dc)) {
        const char *m = "{\"ok\":false,\"error\":\"invalid_resolver_elf\"}\n";
        gs_sys_write_all(1, m, gs_cstr_len(m));
        return 1;
    }

    Arena deps;
    gs_arena_init(&deps, g_deps_buf, sizeof(g_deps_buf));
    for (int i = 0; i < 3; i++) {
        if (join_path(g_path_buf, sizeof(g_path_buf), root, DEP_FILES[i]) != 0) return 1;
        i64 n = read_file_all(g_path_buf, g_file_buf, MAX_FILE_BYTES);
        if (n <= 0) return 1;
        if (gs_arena_append_bytes(&deps, g_file_buf, (u64)n) != 0) return 1;
        if (gs_arena_append_u8(&deps, '\n') != 0) return 1;
    }
    for (int i = 0; i < 5; i++) {
        if (join_path(g_path_buf, sizeof(g_path_buf), root, EXTRA_FILES[i]) != 0) return 1;
        i64 n = read_file_all(g_path_buf, g_file_buf, MAX_FILE_BYTES);
        if (n <= 0) return 1;
        if (extract_fn(g_file_buf, (u64)n, EXTRA_NAMES[i], &deps) != 0) return 1;
    }
    if (gs_arena_append_u8(&deps, '\n') != 0) return 1;

    int all_ok = 1;
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_append_cstr(&g_out, "{\"ok\":");
    u64 ok_patch_pos = g_out.pos;
    gs_arena_append_cstr(&g_out, "true ,\"targets\":[");

    for (int t = 0; t < 2; t++) {
        if (t > 0) gs_arena_append_u8(&g_out, ',');
        if (join_path(g_path_buf, sizeof(g_path_buf), root, TARGET_FILES[t]) != 0) return 1;
        i64 nt = read_file_all(g_path_buf, g_target_buf, MAX_SRC_BYTES);
        if (nt <= 0 || deps.pos + (u64)nt > MAX_SRC_BYTES) return 1;
        gs_mem_copy(g_merged_buf, deps.base, deps.pos);
        gs_mem_copy(g_merged_buf + deps.pos, g_target_buf, (u64)nt);
        u64 merged_len = deps.pos + (u64)nt;

        i64 tcnt = parse_fns(g_target_buf, (u64)nt, g_target_fns, MAX_FNS);
        i64 mcnt = parse_fns(g_merged_buf, merged_len, g_merged_fns, MAX_FNS);

        i64 s1_all = 0, s2_all = 0, tot_reg = 0, s1_reg = 0, s2_reg = 0;
        for (i64 fi = 0; fi < tcnt; fi++) {
            i64 midx = find_fn_idx(g_merged_fns, mcnt, g_target_fns[fi].name, g_target_fns[fi].name_len);
            if (midx < 0) continue;
            int is_reg = (g_target_fns[fi].regions >= 4);
            if (is_reg) tot_reg++;
            int rc = run_s1_s2(g_merged_buf, merged_len, midx, g_target_fns[fi].regions);
            if (rc == 0) {
                s1_all++; s2_all++;
                if (is_reg) { s1_reg++; s2_reg++; }
            } else if (rc == 2) {
                s1_all++;
                if (is_reg) s1_reg++;
            }
        }
        int pass = (tot_reg == TARGET_EXPECTED_REG[t] && s1_reg == tot_reg && s2_reg == tot_reg);
        if (!pass) all_ok = 0;
        gs_arena_append_cstr(&g_out, "{\"file\":\"");
        gs_arena_append_cstr(&g_out, TARGET_FILES[t]);
        gs_arena_append_cstr(&g_out, "\",\"mergedBytes\":");
        gs_arena_append_i64_dec(&g_out, (i64)merged_len);
        gs_arena_append_cstr(&g_out, ",\"totalFns\":");
        gs_arena_append_i64_dec(&g_out, tcnt);
        gs_arena_append_cstr(&g_out, ",\"s1All\":");
        gs_arena_append_i64_dec(&g_out, s1_all);
        gs_arena_append_cstr(&g_out, ",\"s2All\":");
        gs_arena_append_i64_dec(&g_out, s2_all);
        gs_arena_append_cstr(&g_out, ",\"totReg\":");
        gs_arena_append_i64_dec(&g_out, tot_reg);
        gs_arena_append_cstr(&g_out, ",\"s1Reg\":");
        gs_arena_append_i64_dec(&g_out, s1_reg);
        gs_arena_append_cstr(&g_out, ",\"s2Reg\":");
        gs_arena_append_i64_dec(&g_out, s2_reg);
        gs_arena_append_cstr(&g_out, pass ? ",\"pass\":true}" : ",\"pass\":false}");
    }
    gs_arena_append_cstr(&g_out, "]}\n");
    if (!all_ok) {
        gs_mem_copy(g_out.base + ok_patch_pos, (const u8 *)"false", 5);
    }
    gs_sys_write_all(1, g_out.base, g_out.pos);
    return all_ok ? 0 : 1;
}

static i64 gs_main(i64 argc, char **argv) {
    const char *root = ".";
    const char *gen_dir = (const char *)0;
    for (i64 i = 1; i < argc; i++) {
        if (str_eq(argv[i], "--check-elf64") && i + 1 < argc) {
            return cmd_check_elf64(argv[i + 1]);
        } else if (str_eq(argv[i], "--sha256") && i + 1 < argc) {
            return cmd_sha256(argv[i + 1]);
        } else if (str_eq(argv[i], "--root") && i + 1 < argc) {
            root = argv[++i];
        } else if (str_eq(argv[i], "--gen-dir") && i + 1 < argc) {
            gen_dir = argv[++i];
        } else {
            const char *msg = "ERR: unknown argument\n";
            gs_sys_write_all(2, msg, gs_cstr_len(msg));
            return 2;
        }
    }
    char default_gen[MAX_PATH];
    if (!gen_dir) {
        if (join_path(default_gen, sizeof(default_gen), root, "selfhost-pure-gs/gen") != 0) return 1;
        gen_dir = default_gen;
    }
    return cmd_smoke(root, gen_dir);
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
