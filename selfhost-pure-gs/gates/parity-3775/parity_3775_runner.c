/*
 * GS-Code Zero-Libc Parity Harness Runner (3,775 functions)
 * Standalone freestanding x86-64 ELF64 linked only against:
 *   selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena}.s
 *
 * Zero libc, zero Node.js, zero Python on the hot path.
 * Drives the 5-stage zero-seed native compiler chain (S1..S5),
 * validates ELF64 zero-libc headers (PT_INTERP=0, PT_DYNAMIC=0, SHT_DYNAMIC=0),
 * and executes each compiled ELF64 directly via fork+execve+wait4.
 */

typedef unsigned char      u8;
typedef unsigned short     u16;
typedef unsigned int       u32;
typedef unsigned long      u64;
typedef int                i32;
typedef long               i64;
typedef unsigned long      usize;

extern i64 gs_sys_openat(i64 dfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, usize count);
extern i64 gs_sys_write_all(i64 fd, const void *buf, usize count);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_unlink(const char *path);
extern i64 gs_sys_fork(void);
extern i64 gs_sys_pipe2(i32 fds[2], i64 flags);
extern i64 gs_sys_execve(const char *path, char *const argv[], char *const envp[]);
extern i64 gs_sys_wait4(i64 pid, i32 *wstatus, i64 options, void *rusage);
extern i64 gs_sys_clock_gettime(i64 clk_id, i64 tp[2]);
extern void gs_sys_exit_group(i64 status);

extern void gs_mem_copy(void *dst, const void *src, usize len);
extern u64  gs_cstr_len(const char *s);

#define AT_FDCWD         (-100)
#define O_RDONLY         0
#define O_WRONLY         1
#define O_CREAT          64
#define O_TRUNC          512
#define O_NOFOLLOW       0x20000
#define O_CLOEXEC        0x80000
#define CLOCK_MONOTONIC  1

static i64 sys_dup2(i64 oldfd, i64 newfd) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(33), "D"(oldfd), "S"(newfd) : "rcx", "r11", "memory");
    return ret;
}

static i64 sys_getpid(void) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(39) : "rcx", "r11", "memory");
    return ret;
}

static void mem_zero(void *dst, usize n) {
    u8 *p = (u8 *)dst;
    for (usize i = 0; i < n; i++) p[i] = 0;
}

static int cstr_eq(const char *a, const char *b) {
    while (*a && *a == *b) { a++; b++; }
    return *a == *b;
}

static u64 parse_u64(const char *s) {
    u64 v = 0;
    while (*s >= '0' && *s <= '9') {
        v = v * 10 + (u64)(*s - '0');
        s++;
    }
    return v;
}

static void write_cstr(i64 fd, const char *s) {
    gs_sys_write_all(fd, s, gs_cstr_len(s));
}

static void write_u64(i64 fd, u64 v) {
    char buf[32];
    int i = 0;
    if (v == 0) {
        buf[i++] = '0';
    } else {
        char rev[32];
        int r = 0;
        while (v > 0) { rev[r++] = (char)('0' + (v % 10)); v /= 10; }
        while (r > 0) buf[i++] = rev[--r];
    }
    gs_sys_write_all(fd, buf, (usize)i);
}

static int join_path(char *out, usize cap, const char *a, const char *b) {
    usize la = gs_cstr_len(a);
    usize lb = gs_cstr_len(b);
    int need_slash = (la > 0 && a[la - 1] != '/') ? 1 : 0;
    if (la + (usize)need_slash + lb + 1 > cap) return -1;
    gs_mem_copy(out, a, la);
    usize pos = la;
    if (need_slash) out[pos++] = '/';
    gs_mem_copy(out + pos, b, lb);
    out[pos + lb] = '\0';
    return 0;
}

static int fmt_worker_path(char *out, usize cap, const char *dir, const char *tag, i64 pid) {
    char num[32];
    int r = 0;
    u64 v = (u64)pid;
    if (v == 0) num[r++] = '0';
    else {
        char rev[32];
        int k = 0;
        while (v > 0) { rev[k++] = (char)('0' + (v % 10)); v /= 10; }
        while (k > 0) num[r++] = rev[--k];
    }
    num[r] = '\0';
    usize ld = gs_cstr_len(dir);
    usize lt = gs_cstr_len(tag);
    usize ln = (usize)r;
    if (ld + 1 + lt + ln + 1 > cap) return -1;
    gs_mem_copy(out, dir, ld);
    usize pos = ld;
    if (pos == 0 || out[pos - 1] != '/') out[pos++] = '/';
    gs_mem_copy(out + pos, tag, lt); pos += lt;
    gs_mem_copy(out + pos, num, ln); pos += ln;
    out[pos] = '\0';
    return 0;
}

static i64 read_file_into(const char *path, u8 *buf, usize cap) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return -1;
    usize total = 0;
    while (total < cap) {
        i64 n = gs_sys_read(fd, buf + total, cap - total);
        if (n < 0) { gs_sys_close(fd); return -1; }
        if (n == 0) break;
        total += (usize)n;
    }
    i64 extra_check = 0;
    if (total == cap) {
        u8 tmp;
        extra_check = gs_sys_read(fd, &tmp, 1);
    }
    gs_sys_close(fd);
    if (extra_check > 0) return -1;
    return (i64)total;
}

static int write_all_to_file(const char *path, const void *buf, usize len, i64 mode) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW, mode);
    if (fd < 0) return -1;
    i64 w = gs_sys_write_all(fd, buf, len);
    gs_sys_close(fd);
    return (w == 0) ? 0 : -1;
}

static int run_elf_files(const char *exe, const char *in_path, const char *out_path) {
    i64 pid = gs_sys_fork();
    if (pid < 0) return -1;
    if (pid == 0) {
        i64 in_fd = gs_sys_openat(AT_FDCWD, in_path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
        if (in_fd < 0) gs_sys_exit_group(126);
        i64 out_fd = gs_sys_openat(AT_FDCWD, out_path, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW, 0600);
        if (out_fd < 0) gs_sys_exit_group(126);
        i64 devnull = gs_sys_openat(AT_FDCWD, "/dev/null", O_WRONLY, 0);
        sys_dup2(in_fd, 0);
        sys_dup2(out_fd, 1);
        if (devnull >= 0) sys_dup2(devnull, 2);
        if (in_fd > 2) gs_sys_close(in_fd);
        if (out_fd > 2) gs_sys_close(out_fd);
        if (devnull > 2) gs_sys_close(devnull);
        char *argv[2] = { (char *)exe, (char *)0 };
        char *envp[1] = { (char *)0 };
        gs_sys_execve(exe, argv, envp);
        gs_sys_exit_group(127);
    }
    i32 st = 0;
    i64 r = gs_sys_wait4(pid, &st, 0, (void *)0);
    if (r != pid) return -1;
    if ((st & 0x7f) != 0) return -2;
    return (st >> 8) & 0xff;
}

static inline u16 rd_u16(const u8 *p) { return (u16)p[0] | ((u16)p[1] << 8); }
static inline u32 rd_u32(const u8 *p) {
    return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
}
static inline u64 rd_u64(const u8 *p) {
    return (u64)rd_u32(p) | ((u64)rd_u32(p + 4) << 32);
}

static int check_elf64_zero_libc(const u8 *b, usize len) {
    if (len < 64) return 0;
    if (b[0] != 0x7f || b[1] != 'E' || b[2] != 'L' || b[3] != 'F') return 0;
    if (b[4] != 2 || b[5] != 1) return 0;
    if (rd_u16(b + 18) != 62) return 0;
    u64 phoff = rd_u64(b + 32);
    u16 phentsize = rd_u16(b + 54);
    u16 phnum = rd_u16(b + 56);
    if (phoff == 0 || phentsize < 56 || phoff + (u64)phentsize * phnum > len) return 0;
    for (u16 i = 0; i < phnum; i++) {
        u32 ptype = rd_u32(b + phoff + (u64)i * phentsize);
        if (ptype == 3 || ptype == 2) return 0;
    }
    u64 shoff = rd_u64(b + 40);
    u16 shentsize = rd_u16(b + 58);
    u16 shnum = rd_u16(b + 60);
    if (shoff != 0 && shentsize >= 64 && shoff + (u64)shentsize * shnum <= len) {
        for (u16 i = 0; i < shnum; i++) {
            u32 shtype = rd_u32(b + shoff + (u64)i * shentsize + 4);
            if (shtype == 6) return 0;
        }
    }
    return 1;
}

#define MAX_MANIFEST_BYTES (2 * 1024 * 1024)
#define MAX_ENTRIES        4200
#define MAX_SRC_BYTES      (512 * 1024)
#define MAX_ATLAS_BYTES    (64 * 1024)
#define MAX_IO_BYTES       (12 * 1024 * 1024)
#define MAX_ELF_BYTES      (1024 * 1024)

struct Entry {
    u32 rel_off;
    u32 ordinal;
    u32 group; /* 0 = bl018, 1 = r0 */
    u32 regions;
    u32 scalars;
    u32 bool_mask;
    u32 result_scalar;
};

struct WorkerStats {
    u64 total;
    u64 pass;
    u64 fail;
    u64 bl018_total;
    u64 bl018_pass;
    u64 r0_total;
    u64 r0_pass;
    u64 zero_libc_ok;
};

static u8  g_manifest[MAX_MANIFEST_BYTES];
static char g_rel_pool[MAX_MANIFEST_BYTES];
static usize g_rel_pool_used = 0;
static struct Entry g_entries[MAX_ENTRIES];
static u32 g_entry_count = 0;

static u8  g_atlas[MAX_ATLAS_BYTES];
static usize g_atlas_bytes = 0;

static u8  g_src_buf[MAX_SRC_BYTES];
static char g_cached_rel[512];
static i64 g_cached_src_len = -1;

static u8  g_in_buf[MAX_IO_BYTES];
static u8  g_out_buf[MAX_IO_BYTES];
static u8  g_elf_buf[MAX_ELF_BYTES];

static char g_builder[512], g_resolver[512], g_projector[512], g_emitter[512], g_linker[512];

static int parse_manifest(usize mlen) {
    usize i = 0;
    while (i < mlen && g_entry_count < MAX_ENTRIES) {
        if (g_manifest[i] == '#' || g_manifest[i] == '\n') {
            while (i < mlen && g_manifest[i] != '\n') i++;
            if (i < mlen) i++;
            continue;
        }
        char *f[8];
        usize flen[8];
        int fc = 0;
        usize fs = i;
        while (i <= mlen) {
            if (i == mlen || g_manifest[i] == '\t' || g_manifest[i] == '\n') {
                if (fc < 8) {
                    f[fc] = (char *)&g_manifest[fs];
                    flen[fc] = i - fs;
                    fc++;
                }
                if (i == mlen || g_manifest[i] == '\n') {
                    if (i < mlen) i++;
                    break;
                }
                fs = i + 1;
            }
            i++;
        }
        if (fc < 8) continue;
        if (g_rel_pool_used + flen[0] + 1 >= sizeof(g_rel_pool)) return -1;
        u32 roff = (u32)g_rel_pool_used;
        gs_mem_copy(g_rel_pool + g_rel_pool_used, f[0], flen[0]);
        g_rel_pool[g_rel_pool_used + flen[0]] = '\0';
        g_rel_pool_used += flen[0] + 1;

        f[1][flen[1]] = '\0';
        f[3][flen[3]] = '\0';
        f[4][flen[4]] = '\0';
        f[5][flen[5]] = '\0';
        f[6][flen[6]] = '\0';
        f[7][flen[7]] = '\0';

        struct Entry *e = &g_entries[g_entry_count++];
        e->rel_off = roff;
        e->ordinal = (u32)parse_u64(f[1]);
        e->group = (f[3][0] == 'r' && f[3][1] == '0') ? 1 : 0;
        e->regions = (u32)parse_u64(f[4]);
        e->scalars = (u32)parse_u64(f[5]);
        e->bool_mask = (u32)parse_u64(f[6]);
        e->result_scalar = (u32)parse_u64(f[7]);
    }
    return 0;
}

static int run_one(const char *root, const struct Entry *e,
                   const char *in_p, const char *out_p, const char *elf_p,
                   int *zero_libc_ok) {
    const char *rel = g_rel_pool + e->rel_off;
    if (!cstr_eq(rel, g_cached_rel) || g_cached_src_len < 0) {
        char full[512];
        if (join_path(full, sizeof(full), root, rel) != 0) return -1;
        i64 slen = read_file_into(full, g_src_buf, sizeof(g_src_buf));
        if (slen <= 0) return -1;
        usize rl = gs_cstr_len(rel);
        if (rl >= sizeof(g_cached_rel)) return -1;
        gs_mem_copy(g_cached_rel, rel, rl + 1);
        g_cached_src_len = slen;
    }
    u64 slen = (u64)g_cached_src_len;
    if (32 + slen * 4 > sizeof(g_in_buf)) return -1;

    /* Stage 1: builder */
    u64 *h1 = (u64 *)g_in_buf;
    h1[0] = 1048576ULL;
    h1[1] = slen;
    h1[2] = slen;
    h1[3] = (u64)e->ordinal;
    i32 *w1 = (i32 *)(g_in_buf + 32);
    for (u64 k = 0; k < slen; k++) w1[k] = (i32)g_src_buf[k];
    if (write_all_to_file(in_p, g_in_buf, (usize)(32 + slen * 4), 0600) != 0) return -1;
    if (run_elf_files(g_builder, in_p, out_p) != 0) return -2;
    i64 o1 = read_file_into(out_p, g_out_buf, sizeof(g_out_buf));
    if (o1 < 8192 + 4) return -2;
    i32 s1_st = (i32)rd_u32(g_out_buf);
    i32 s1_len = (i32)rd_u32(g_out_buf + 4);
    if (s1_st != 1 || s1_len <= 0 || (i64)8192 + (i64)s1_len * 4 > o1) return -2;

    /* Stage 2: resolver */
    if (80 + (usize)s1_len * 4 > sizeof(g_in_buf)) return -3;
    u64 *h2 = (u64 *)g_in_buf;
    h2[0] = 1048576ULL;
    h2[1] = (u64)s1_len;
    u32 geo_n = (e->regions > 0) ? e->regions : 1U;
    if (geo_n > 8U) geo_n = 8U;
    for (u32 k = 0; k < 8U; k++) h2[2 + k] = (k < geo_n) ? 32ULL : 0ULL;
    gs_mem_copy(g_in_buf + 80, g_out_buf + 8192, (usize)s1_len * 4);
    if (write_all_to_file(in_p, g_in_buf, 80 + (usize)s1_len * 4, 0600) != 0) return -3;
    if (run_elf_files(g_resolver, in_p, out_p) != 0) return -3;
    i64 o2 = read_file_into(out_p, g_out_buf, sizeof(g_out_buf));
    if (o2 < 8192 + 4) return -3;
    i32 s2_st = (i32)rd_u32(g_out_buf);
    i32 s2_len = (i32)rd_u32(g_out_buf + 4);
    if (s2_st != 1 || s2_len <= 0 || s2_len > 760000 || (i64)8192 + (i64)s2_len * 4 > o2) return -3;

    /* Stage 3: projector */
    i64 s3_fd = gs_sys_openat(AT_FDCWD, in_p, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW, 0600);
    if (s3_fd < 0) return -4;
    u64 h3[2] = { 1048576ULL, 760000ULL };
    gs_sys_write_all(s3_fd, h3, 16);
    gs_sys_write_all(s3_fd, g_out_buf + 8192, (usize)s2_len * 4);
    usize pad_bytes = (usize)(760000 - s2_len) * 4;
    mem_zero(g_in_buf, 65536);
    while (pad_bytes > 0) {
        usize chunk = (pad_bytes > 65536) ? 65536 : pad_bytes;
        gs_sys_write_all(s3_fd, g_in_buf, chunk);
        pad_bytes -= chunk;
    }
    gs_sys_close(s3_fd);
    if (run_elf_files(g_projector, in_p, out_p) != 0) return -4;
    i64 o3 = read_file_into(out_p, g_out_buf, sizeof(g_out_buf));
    usize off3 = 11004 * 4;
    if ((i64)(off3 + 8) > o3) return -4;
    i32 magic = (i32)rd_u32(g_out_buf + off3);
    i32 n = (i32)rd_u32(g_out_buf + off3 + 4);
    if (magic != 91001 || n <= 0) return -4;
    usize ir_words = 4 + 5 * (usize)n;
    if ((i64)(off3 + ir_words * 4) > o3) return -4;

    /* Stage 4: emitter */
    usize atlas_words = g_atlas_bytes / 4;
    usize loan_words = ir_words + atlas_words;
    if (16 + loan_words * 4 > sizeof(g_in_buf)) return -5;
    u64 *h4 = (u64 *)g_in_buf;
    h4[0] = 2097152ULL;
    h4[1] = (u64)loan_words;
    gs_mem_copy(g_in_buf + 16, g_out_buf + off3, ir_words * 4);
    gs_mem_copy(g_in_buf + 16 + ir_words * 4, g_atlas, g_atlas_bytes);
    if (write_all_to_file(in_p, g_in_buf, 16 + loan_words * 4, 0600) != 0) return -5;
    if (run_elf_files(g_emitter, in_p, out_p) != 0) return -5;
    i64 o4 = read_file_into(out_p, g_out_buf, sizeof(g_out_buf));
    if (o4 < 16) return -5;
    i32 s4_st = (i32)rd_u32(g_out_buf);
    i32 s4_len = (i32)rd_u32(g_out_buf + 4);
    i32 s4_off = (i32)rd_u32(g_out_buf + 8);
    i32 s4_ok = (i32)rd_u32(g_out_buf + 12);
    usize moff = 262144 * 4;
    if (s4_st != 1 || s4_ok != 1 || s4_len <= 0 || (i64)(moff + (usize)s4_len * 4) > o4) return -5;

    /* Stage 5: linker */
    u32 flags = (e->result_scalar * 2) + 4;
    usize pay_words = 8 + (usize)s4_len;
    if (16 + pay_words * 4 > sizeof(g_in_buf)) return -6;
    u64 *h5 = (u64 *)g_in_buf;
    h5[0] = 2097152ULL;
    h5[1] = (u64)pay_words;
    i32 *p5 = (i32 *)(g_in_buf + 16);
    p5[0] = 92001;
    p5[1] = s4_len;
    p5[2] = s4_off;
    p5[3] = (i32)e->regions;
    p5[4] = (i32)e->scalars;
    p5[5] = (i32)e->bool_mask;
    p5[6] = (i32)flags;
    p5[7] = 0;
    gs_mem_copy(g_in_buf + 48, g_out_buf + moff, (usize)s4_len * 4);
    if (write_all_to_file(in_p, g_in_buf, 16 + pay_words * 4, 0600) != 0) return -6;
    if (run_elf_files(g_linker, in_p, out_p) != 0) return -6;
    i64 o5 = read_file_into(out_p, g_out_buf, sizeof(g_out_buf));
    if (o5 < 256) return -6;
    i32 s5_st = (i32)rd_u32(g_out_buf);
    i32 elf_words = (i32)rd_u32(g_out_buf + 4);
    if (s5_st != 1 || elf_words <= 176 || (usize)elf_words > sizeof(g_elf_buf)) return -6;
    if ((i64)(256 + (usize)elf_words * 4) > o5) return -6;
    for (i32 k = 0; k < elf_words; k++) {
        g_elf_buf[k] = (u8)(rd_u32(g_out_buf + 256 + (usize)k * 4) & 0xffU);
    }

    if (!check_elf64_zero_libc(g_elf_buf, (usize)elf_words)) return -7;
    *zero_libc_ok = 1;

    if (write_all_to_file(elf_p, g_elf_buf, (usize)elf_words, 0700) != 0) return -8;

    usize in_bytes = ((usize)e->regions * 32 + (usize)e->scalars) * 8;
    if (in_bytes > 0) mem_zero(g_in_buf, in_bytes);
    if (write_all_to_file(in_p, g_in_buf, in_bytes, 0600) != 0) return -8;
    int rc = run_elf_files(elf_p, in_p, out_p);
    return (rc == 0) ? 0 : -9;
}

__attribute__((used)) static void run_main(i64 argc, char **argv) {
    const char *root = ".";
    const char *manifest_rel = "selfhost-pure-gs/gates/parity-3775/manifest_3775.tsv";
    const char *tmp_dir = ".gs-cache";
    int quick_mode = 0;
    int json_mode = 0;
    int jobs = 8;

    for (i64 i = 1; i < argc; i++) {
        if (cstr_eq(argv[i], "--root") && i + 1 < argc) root = argv[++i];
        else if (cstr_eq(argv[i], "--manifest") && i + 1 < argc) manifest_rel = argv[++i];
        else if (cstr_eq(argv[i], "--tmp-dir") && i + 1 < argc) tmp_dir = argv[++i];
        else if (cstr_eq(argv[i], "--quick")) quick_mode = 1;
        else if (cstr_eq(argv[i], "--full")) quick_mode = 0;
        else if (cstr_eq(argv[i], "--json")) json_mode = 1;
        else if (cstr_eq(argv[i], "--jobs") && i + 1 < argc) {
            jobs = (int)parse_u64(argv[++i]);
            if (jobs < 1) jobs = 1;
            if (jobs > 16) jobs = 16;
        }
    }

    char mpath[512], gen_dir[512], atlas_p[512];
    if (manifest_rel[0] == '/') {
        usize ml = gs_cstr_len(manifest_rel);
        if (ml >= sizeof(mpath)) gs_sys_exit_group(2);
        gs_mem_copy(mpath, manifest_rel, ml + 1);
    } else if (join_path(mpath, sizeof(mpath), root, manifest_rel) != 0) {
        gs_sys_exit_group(2);
    }
    if (join_path(gen_dir, sizeof(gen_dir), root, "selfhost-pure-gs/gen") != 0) gs_sys_exit_group(2);
    if (join_path(g_builder, sizeof(g_builder), gen_dir, "native-source-inventory-builder-linux.elf") != 0) gs_sys_exit_group(2);
    if (join_path(g_resolver, sizeof(g_resolver), gen_dir, "native-source-inventory-resolver-linux.elf") != 0) gs_sys_exit_group(2);
    if (join_path(g_projector, sizeof(g_projector), gen_dir, "native-record-projector-linux.elf") != 0) gs_sys_exit_group(2);
    if (join_path(g_emitter, sizeof(g_emitter), gen_dir, "native-record-emitter-linux.elf") != 0) gs_sys_exit_group(2);
    if (join_path(g_linker, sizeof(g_linker), gen_dir, "native-record-elf-linker-linux.elf") != 0) gs_sys_exit_group(2);
    if (join_path(atlas_p, sizeof(atlas_p), gen_dir, "native-record-instruction-atlas.s32") != 0) gs_sys_exit_group(2);

    i64 mlen = read_file_into(mpath, g_manifest, sizeof(g_manifest));
    if (mlen <= 0) {
        write_cstr(2, "PARITY_3775_ERR: cannot read manifest\n");
        gs_sys_exit_group(2);
    }
    if (parse_manifest((usize)mlen) != 0 || g_entry_count == 0) {
        write_cstr(2, "PARITY_3775_ERR: manifest parse failed\n");
        gs_sys_exit_group(2);
    }
    i64 alen = read_file_into(atlas_p, g_atlas, sizeof(g_atlas));
    if (alen <= 0) {
        write_cstr(2, "PARITY_3775_ERR: cannot read atlas\n");
        gs_sys_exit_group(2);
    }
    g_atlas_bytes = (usize)alen;

    static u32 sel[MAX_ENTRIES];
    u32 sel_n = 0;
    if (quick_mode) {
        u32 q_bl = 0, q_r0 = 0;
        for (u32 i = 0; i < g_entry_count; i++) {
            if (g_entries[i].group == 0 && q_bl < 64) { sel[sel_n++] = i; q_bl++; }
            else if (g_entries[i].group == 1 && q_r0 < 64) { sel[sel_n++] = i; q_r0++; }
        }
    } else {
        for (u32 i = 0; i < g_entry_count; i++) sel[sel_n++] = i;
    }

    i64 t0[2] = {0, 0}, t1[2] = {0, 0};
    gs_sys_clock_gettime(CLOCK_MONOTONIC, t0);

    struct WorkerStats total;
    mem_zero(&total, sizeof(total));

    i32 pfds[16][2];
    i64 pids[16];
    for (int w = 0; w < jobs; w++) {
        if (gs_sys_pipe2(pfds[w], O_CLOEXEC) != 0) gs_sys_exit_group(3);
        i64 pid = gs_sys_fork();
        if (pid < 0) gs_sys_exit_group(3);
        if (pid == 0) {
            gs_sys_close(pfds[w][0]);
            i64 mypid = sys_getpid();
            char in_p[512], out_p[512], elf_p[512];
            fmt_worker_path(in_p, sizeof(in_p), tmp_dir, ".p3775_in_", mypid);
            fmt_worker_path(out_p, sizeof(out_p), tmp_dir, ".p3775_out_", mypid);
            fmt_worker_path(elf_p, sizeof(elf_p), tmp_dir, ".p3775_elf_", mypid);
            struct WorkerStats st;
            mem_zero(&st, sizeof(st));
            for (u32 idx = (u32)w; idx < sel_n; idx += (u32)jobs) {
                const struct Entry *e = &g_entries[sel[idx]];
                int zok = 0;
                int rc = run_one(root, e, in_p, out_p, elf_p, &zok);
                st.total++;
                if (e->group == 0) st.bl018_total++; else st.r0_total++;
                if (zok) st.zero_libc_ok++;
                if (rc == 0) {
                    st.pass++;
                    if (e->group == 0) st.bl018_pass++; else st.r0_pass++;
                } else {
                    if (st.fail == 0 && w == 0) {
                        write_cstr(2, "FIRST_FAIL rc=");
                        write_u64(2, (u64)(-rc));
                        write_cstr(2, " rel=");
                        write_cstr(2, g_rel_pool + e->rel_off);
                        write_cstr(2, "\n");
                    }
                    st.fail++;
                }
            }
            gs_sys_unlink(in_p);
            gs_sys_unlink(out_p);
            gs_sys_unlink(elf_p);
            gs_sys_write_all(pfds[w][1], &st, sizeof(st));
            gs_sys_close(pfds[w][1]);
            gs_sys_exit_group(0);
        }
        gs_sys_close(pfds[w][1]);
        pids[w] = pid;
    }

    for (int w = 0; w < jobs; w++) {
        struct WorkerStats st;
        mem_zero(&st, sizeof(st));
        usize got = 0;
        while (got < sizeof(st)) {
            i64 n = gs_sys_read(pfds[w][0], ((u8 *)&st) + got, sizeof(st) - got);
            if (n <= 0) break;
            got += (usize)n;
        }
        gs_sys_close(pfds[w][0]);
        i32 ws = 0;
        gs_sys_wait4(pids[w], &ws, 0, (void *)0);
        total.total += st.total;
        total.pass += st.pass;
        total.fail += st.fail;
        total.bl018_total += st.bl018_total;
        total.bl018_pass += st.bl018_pass;
        total.r0_total += st.r0_total;
        total.r0_pass += st.r0_pass;
        total.zero_libc_ok += st.zero_libc_ok;
    }

    gs_sys_clock_gettime(CLOCK_MONOTONIC, t1);
    u64 elapsed_ms = (u64)((t1[0] - t0[0]) * 1000LL + (t1[1] - t0[1]) / 1000000LL);

    if (json_mode) {
        write_cstr(1, "{\"mode\":\"");
        write_cstr(1, quick_mode ? "quick" : "full");
        write_cstr(1, "\",\"zero_libc_hot_path\":true,\"total\":");
        write_u64(1, total.total);
        write_cstr(1, ",\"pass\":");
        write_u64(1, total.pass);
        write_cstr(1, ",\"fail\":");
        write_u64(1, total.fail);
        write_cstr(1, ",\"bl018_total\":");
        write_u64(1, total.bl018_total);
        write_cstr(1, ",\"bl018_pass\":");
        write_u64(1, total.bl018_pass);
        write_cstr(1, ",\"r0_total\":");
        write_u64(1, total.r0_total);
        write_cstr(1, ",\"r0_pass\":");
        write_u64(1, total.r0_pass);
        write_cstr(1, ",\"zero_libc_ok\":");
        write_u64(1, total.zero_libc_ok);
        write_cstr(1, ",\"elapsed_ms\":");
        write_u64(1, elapsed_ms);
        write_cstr(1, ",\"jobs\":");
        write_u64(1, (u64)jobs);
        write_cstr(1, "}\n");
    } else {
        write_cstr(1, "PARITY_3775 mode=");
        write_cstr(1, quick_mode ? "quick" : "full");
        write_cstr(1, " total="); write_u64(1, total.total);
        write_cstr(1, " pass="); write_u64(1, total.pass);
        write_cstr(1, " fail="); write_u64(1, total.fail);
        write_cstr(1, " bl018="); write_u64(1, total.bl018_pass); write_cstr(1, "/"); write_u64(1, total.bl018_total);
        write_cstr(1, " r0="); write_u64(1, total.r0_pass); write_cstr(1, "/"); write_u64(1, total.r0_total);
        write_cstr(1, " zero_libc="); write_u64(1, total.zero_libc_ok);
        write_cstr(1, " elapsed_ms="); write_u64(1, elapsed_ms);
        write_cstr(1, "\n");
    }

    gs_sys_exit_group((total.fail == 0 && total.pass == total.total) ? 0 : 1);
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "movq (%rsp), %rdi\n"
        "leaq 8(%rsp), %rsi\n"
        "andq $-16, %rsp\n"
        "call run_main\n"
        "xorl %edi, %edi\n"
        "call gs_sys_exit_group\n"
    );
}
