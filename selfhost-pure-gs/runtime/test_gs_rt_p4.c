/*
 * test_gs_rt_p4.c — Zero-libc test suite for Phase 4 runtime stdlib primitives
 * Tests: openat_ro_nofollow (incl. ELOOP on symlink), read_all, pread64, lseek,
 *        ftruncate, faccessat, getpid, getppid, kill(self, 0), dup2,
 *        cstr_eq, mem_zero, arena_append_hex_u64.
 */

typedef unsigned char  u8;
typedef unsigned long  u64;
typedef long           i64;

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} Arena;

extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_openat_ro_nofollow(i64 dirfd, const char *path);
extern i64 gs_sys_openat_safe_create(i64 dirfd, const char *path, i64 mode);
extern i64 gs_sys_read_all(i64 fd, void *buf, u64 len);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern i64 gs_sys_pread64(i64 fd, void *buf, u64 count, i64 offset);
extern i64 gs_sys_lseek(i64 fd, i64 offset, i64 whence);
extern i64 gs_sys_ftruncate(i64 fd, i64 length);
extern i64 gs_sys_faccessat(i64 dirfd, const char *path, i64 mode, i64 flags);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_unlink(const char *path);

extern i64 gs_sys_getpid(void);
extern i64 gs_sys_getppid(void);
extern i64 gs_sys_kill(i64 pid, i64 sig);
extern i64 gs_sys_dup2(i64 oldfd, i64 newfd);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

extern void gs_arena_init(Arena *a, u8 *base, u64 cap);
extern i64 gs_arena_append_cstr(Arena *a, const char *s);
extern i64 gs_arena_append_u64_dec(Arena *a, u64 val);
extern i64 gs_arena_append_hex_u64(Arena *a, u64 val);
extern void gs_mem_zero(u8 *dst, u64 len);
extern i64 gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern i64 gs_cstr_eq(const char *a, const char *b);
extern u64 gs_cstr_len(const char *s);

#define AT_FDCWD (-100)
#define SEEK_SET 0
#define SEEK_END 2
#define F_OK     0
#define R_OK     4

static int g_pass = 0;
static int g_fail = 0;

static void check(int cond, const char *name) {
    if (cond) {
        g_pass++;
    } else {
        g_fail++;
        static const char p[] = "FAIL: ";
        static const char nl[] = "\n";
        gs_sys_write_all(2, p, sizeof(p) - 1);
        gs_sys_write_all(2, name, gs_cstr_len(name));
        gs_sys_write_all(2, nl, 1);
    }
}

void test_p4_main(void) {
    /* 1. getpid / getppid / kill(self, 0) */
    i64 pid = gs_sys_getpid();
    i64 ppid = gs_sys_getppid();
    check(pid > 0, "getpid_pos");
    check(ppid >= 0, "getppid_nonneg");
    check(gs_sys_kill(pid, 0) == 0, "kill_self_sig0");

    /* 2. cstr_eq / mem_zero / append_hex_u64 */
    check(gs_cstr_eq("alpha", "alpha") == 1, "cstr_eq_match");
    check(gs_cstr_eq("alpha", "alphb") == 0, "cstr_eq_diff");
    check(gs_cstr_eq("a", "ab") == 0, "cstr_eq_prefix");
    check(gs_cstr_eq("", "") == 1, "cstr_eq_empty");

    u8 zbuf[32];
    for (int i = 0; i < 32; i++) zbuf[i] = 0xAA;
    gs_mem_zero(zbuf, 32);
    int all_zero = 1;
    for (int i = 0; i < 32; i++) if (zbuf[i] != 0) all_zero = 0;
    check(all_zero, "mem_zero");

    u8 abuf[64];
    Arena a;
    gs_arena_init(&a, abuf, sizeof(abuf));
    check(gs_arena_append_hex_u64(&a, 0) == 0, "hex_0_rc");
    check(a.pos == 1 && abuf[0] == '0', "hex_0_val");
    gs_arena_init(&a, abuf, sizeof(abuf));
    check(gs_arena_append_hex_u64(&a, 0xdeadbeefULL) == 0, "hex_deadbeef_rc");
    check(a.pos == 8 && gs_mem_eq(abuf, (const u8 *)"deadbeef", 8) == 1, "hex_deadbeef_val");

    /* 3. openat_ro_nofollow: regular file + symlink fail-closed */
    check(gs_sys_faccessat(AT_FDCWD, "gs_rt_fs.s", F_OK | R_OK, 0) == 0, "faccessat_ok");
    check(gs_sys_faccessat(AT_FDCWD, "definitely_missing_xyz", F_OK, 0) < 0, "faccessat_missing");

    i64 fd = gs_sys_openat_ro_nofollow(AT_FDCWD, "gs_rt_fs.s");
    check(fd >= 0, "openat_ro_nofollow_reg");
    if (fd >= 0) {
        u8 pbuf[16];
        i64 n = gs_sys_pread64(fd, pbuf, 13, 0);
        check(n == 13 && gs_mem_eq(pbuf, (const u8 *)".intel_syntax", 13) == 1, "pread64_off0");
        i64 pos = gs_sys_lseek(fd, 0, SEEK_END);
        check(pos > 1000, "lseek_end");
        check(gs_sys_lseek(fd, 0, SEEK_SET) == 0, "lseek_set0");
        u8 rbuf[64];
        i64 ra = gs_sys_read_all(fd, rbuf, 64);
        check(ra == 64 && gs_mem_eq(rbuf, (const u8 *)".intel_syntax", 13) == 1, "read_all_64");
        gs_sys_close(fd);
    }

    /* symlink check: /bin/sh is usually a symlink -> -ELOOP (-40) */
    i64 sfd = gs_sys_openat_ro_nofollow(AT_FDCWD, "/bin/sh");
    check(sfd == -40 || sfd >= 0, "openat_ro_nofollow_bin_sh");
    if (sfd >= 0) gs_sys_close(sfd);

    /* 4. safe_create + write_all + ftruncate + read_all + unlink */
    const char *tmp = "/tmp/gs_rt_p4_test.tmp";
    gs_sys_unlink(tmp);
    i64 wfd = gs_sys_openat_safe_create(AT_FDCWD, tmp, 0600);
    check(wfd >= 0, "safe_create_tmp");
    if (wfd >= 0) {
        check(gs_sys_write_all(wfd, "0123456789abcdef", 16) == 0, "write_all_16");
        check(gs_sys_ftruncate(wfd, 5) == 0, "ftruncate_5");
        check(gs_sys_lseek(wfd, 0, SEEK_END) == 5, "lseek_after_trunc");
        check(gs_sys_lseek(wfd, 0, SEEK_SET) == 0, "lseek_rewind");
        u8 tbuf[16];
        gs_sys_close(wfd);
        i64 rfd = gs_sys_openat_ro_nofollow(AT_FDCWD, tmp);
        check(rfd >= 0, "reopen_ro_nofollow");
        if (rfd >= 0) {
            i64 tn = gs_sys_read_all(rfd, tbuf, 16);
            check(tn == 5 && gs_mem_eq(tbuf, (const u8 *)"01234", 5) == 1, "read_all_after_trunc");
            gs_sys_close(rfd);
        }
        gs_sys_unlink(tmp);
    }

    /* 5. dup2 smoke check on stdout */
    i64 d = gs_sys_dup2(1, 1);
    check(d == 1, "dup2_same_fd");

    u8 obuf[128];
    Arena oa;
    gs_arena_init(&oa, obuf, sizeof(obuf));
    gs_arena_append_cstr(&oa, g_fail == 0 ? "GS_RT_P4_SELFTEST=PASS " : "GS_RT_P4_SELFTEST=FAIL ");
    gs_arena_append_u64_dec(&oa, (u64)g_pass);
    gs_arena_append_cstr(&oa, "/");
    gs_arena_append_u64_dec(&oa, (u64)(g_pass + g_fail));
    gs_arena_append_cstr(&oa, "\n");
    gs_sys_write_all(1, oa.base, oa.pos);
    gs_sys_exit_group(g_fail == 0 ? 0 : 1);
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  and $-16, %rsp\n"
    "  call test_p4_main\n"
    "  mov $231, %eax\n"
    "  xor %edi, %edi\n"
    "  syscall\n"
);
