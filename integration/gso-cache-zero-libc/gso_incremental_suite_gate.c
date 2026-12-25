/*
 * gso_incremental_suite_gate.c — Unified Zero-Libc .gso Incremental Compile Suite Gate
 *
 * Linked directly with gs_rt_{fs,proc,arena,crypto}.o via:
 *   ld -static --no-dynamic-linker -s -nostdlib -e _start
 * Zero libc, zero Python, zero Node, zero shell forks, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Usage:
 *   gso_incremental_suite_gate.elf <manifest.txt> <chunk_mod.gso> <out_a.bin> <out_b.bin> <expected_abi_epoch>
 */

typedef unsigned char      u8;
typedef unsigned short     u16;
typedef unsigned int       u32;
typedef unsigned long      u64;
typedef int                i32;
typedef long               i64;

/* Runtime imports: gs_rt_fs.s */
extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);

/* Runtime imports: gs_rt_proc.s */
extern i64 gs_sys_fork(void);
extern i64 gs_sys_execve(const char *path, char *const argv[], char *const envp[]);
extern i64 gs_sys_wait4(i64 pid, i32 *wstatus, i64 options, void *rusage);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

/* Runtime imports: gs_rt_arena.s */
extern i64 gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64 gs_cstr_len(const char *s);

/* Runtime imports: gs_rt_crypto.s */
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD        (-100L)
#define O_RDONLY        0L
#define GSO_O_NOFOLLOW  0400000L  /* Linux x86_64 octal */
#define O_CLOEXEC       0x80000L

#define S_IFMT          0170000U
#define S_IFREG         0100000U
#define STAT_MODE_OFF   24UL
#define STAT_SIZE_OFF   48UL

#define MAX_FILE_BYTES  4194304UL /* 4 MiB cap */

static const char *CACHE_GATE_PATH = "/srv/projects/gs-code/integration/gso-cache-zero-libc/gs_gso_cache_gate.elf";
static const char *LINKER_PATH     = "/srv/projects/gs-code/integration/gso-cache-zero-libc/gs_gso_linker_core.elf";

static const char *EXPECTED_CACHE_GATE_SHA = "d7000e04e921362c32651d822594dba5493962f5809df39ff8210e6f6d699d62";
static const char *EXPECTED_LINKER_SHA     = "2dec4d843f7ac241afe9024304413a7a1e9ee9934f359eba495904572b5401fb";

static u8 g_buf_a[MAX_FILE_BYTES];
static u8 g_buf_b[MAX_FILE_BYTES];

static u32 read_u32_le(const u8 *p) {
    return (u32)p[0]
         | ((u32)p[1] << 8)
         | ((u32)p[2] << 16)
         | ((u32)p[3] << 24);
}

static void out_str(i64 fd, const char *s) {
    (void)gs_sys_write_all(fd, s, gs_cstr_len(s));
}

static void out_u64_dec(i64 fd, u64 v) {
    u8 buf[32];
    u64 pos = sizeof(buf);
    if (v == 0) {
        buf[--pos] = '0';
    } else {
        while (v > 0) {
            buf[--pos] = (u8)('0' + (v % 10UL));
            v /= 10UL;
        }
    }
    (void)gs_sys_write_all(fd, buf + pos, sizeof(buf) - pos);
}

static i64 fail(const char *code, i64 exit_code) {
    out_str(2, "ERR ");
    out_str(2, code);
    out_str(2, "\n");
    return exit_code;
}

static i64 read_and_sha256_nofollow(const char *path, u8 *buf, u64 *out_size, u8 out_sha[32]) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | GSO_O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -10;

    u8 st[144];
    for (u64 i = 0; i < sizeof(st); i++) st[i] = 0;
    if (gs_sys_fstat(fd, st) < 0) {
        (void)gs_sys_close(fd);
        return -11;
    }
    u32 mode = read_u32_le(st + STAT_MODE_OFF);
    if ((mode & S_IFMT) != S_IFREG) {
        (void)gs_sys_close(fd);
        return -12;
    }
    u64 size = (u64)read_u32_le(st + STAT_SIZE_OFF)
             | ((u64)read_u32_le(st + STAT_SIZE_OFF + 4UL) << 32);
    if (size == 0 || size > MAX_FILE_BYTES) {
        (void)gs_sys_close(fd);
        return -13;
    }
    u64 total = 0;
    while (total < size) {
        i64 n = gs_sys_read(fd, buf + total, size - total);
        if (n <= 0) {
            (void)gs_sys_close(fd);
            return -14;
        }
        total += (u64)n;
    }
    (void)gs_sys_close(fd);
    gs_sha256(buf, total, out_sha);
    *out_size = total;
    return 0;
}

static i64 run_child(const char *exe, char *const argv[]) {
    char *const envp[] = { (char *)0 };
    i64 pid = gs_sys_fork();
    if (pid < 0) return -1;
    if (pid == 0) {
        (void)gs_sys_execve(exe, argv, envp);
        gs_sys_exit_group(127);
    }
    i32 status = 0;
    if (gs_sys_wait4(pid, &status, 0, (void *)0) < 0) return -2;
    if ((status & 0x7F) != 0) return -3;
    return (i64)((status >> 8) & 0xFF);
}

static i64 verify_pinned_sha(const char *path, const char *expected_hex, const char *err_open, const char *err_sha) {
    u64 sz = 0;
    u8 sha[32];
    if (read_and_sha256_nofollow(path, g_buf_a, &sz, sha) != 0) {
        return fail(err_open, 10);
    }
    u8 hex[64];
    gs_hex_encode(sha, 32UL, hex);
    if (gs_mem_eq(hex, (const u8 *)expected_hex, 64UL) != 1) {
        return fail(err_sha, 11);
    }
    return 0;
}

i64 suite_main(i64 argc, char **argv) {
    if (argc != 6) {
        return fail("USAGE_ARGC", 2);
    }
    const char *manifest_path = argv[1];
    const char *chunk_mod     = argv[2];
    const char *out_a         = argv[3];
    const char *out_b         = argv[4];
    const char *epoch_str     = argv[5];

    /* 1. Verify pinned SHA-256 of both standalone ELF tools (O_NOFOLLOW) */
    i64 rc = verify_pinned_sha(CACHE_GATE_PATH, EXPECTED_CACHE_GATE_SHA, "CACHE_GATE_OPEN", "CACHE_GATE_SHA_MISMATCH");
    if (rc != 0) return rc;
    rc = verify_pinned_sha(LINKER_PATH, EXPECTED_LINKER_SHA, "LINKER_OPEN", "LINKER_SHA_MISMATCH");
    if (rc != 0) return rc;

    /* 2. Run gs_gso_cache_gate.elf verify on modified chunk */
    char *const gate_argv[] = {
        (char *)CACHE_GATE_PATH,
        (char *)"verify",
        (char *)chunk_mod,
        (char *)epoch_str,
        (char *)0
    };
    i64 gate_rc = run_child(CACHE_GATE_PATH, gate_argv);
    if (gate_rc != 0) return fail("CACHE_GATE_VERIFY_FAILED", 20);

    /* 3. Run gs_gso_linker_core.elf link twice for deterministic GSL1 check */
    char *const link_argv_a[] = {
        (char *)LINKER_PATH,
        (char *)"link",
        (char *)manifest_path,
        (char *)out_a,
        (char *)epoch_str,
        (char *)"4194304",
        (char *)0
    };
    if (run_child(LINKER_PATH, link_argv_a) != 0) return fail("LINKER_RUN_A_FAILED", 30);

    char *const link_argv_b[] = {
        (char *)LINKER_PATH,
        (char *)"link",
        (char *)manifest_path,
        (char *)out_b,
        (char *)epoch_str,
        (char *)"4194304",
        (char *)0
    };
    if (run_child(LINKER_PATH, link_argv_b) != 0) return fail("LINKER_RUN_B_FAILED", 31);

    /* 4. Verify both GSL1 outputs are regular non-symlinks, byte-identical, SHA-256 matched */
    u64 sz_a = 0, sz_b = 0;
    u8 sha_a[32], sha_b[32];
    if (read_and_sha256_nofollow(out_a, g_buf_a, &sz_a, sha_a) != 0) return fail("OUT_A_OPEN", 40);
    if (read_and_sha256_nofollow(out_b, g_buf_b, &sz_b, sha_b) != 0) return fail("OUT_B_OPEN", 41);

    if (sz_a < 32UL || g_buf_a[0] != 'G' || g_buf_a[1] != 'S' || g_buf_a[2] != 'L' || g_buf_a[3] != '1') {
        return fail("OUT_BAD_GSL1_MAGIC", 42);
    }
    if (sz_a != sz_b || gs_mem_eq(sha_a, sha_b, 32UL) != 1 || gs_mem_eq(g_buf_a, g_buf_b, sz_a) != 1) {
        return fail("OUT_NONDETERMINISTIC", 43);
    }

    u8 hex[64];
    gs_hex_encode(sha_a, 32UL, hex);
    out_str(1, "OK gate_sha=MATCH linker_sha=MATCH cache_gate=PASS det_link=MATCH bundle_sha256=");
    (void)gs_sys_write_all(1, hex, 64UL);
    out_str(1, " bytes=");
    out_u64_dec(1, sz_a);
    out_str(1, "\n");
    return 0;
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call suite_main\n"
    "  mov %rax, %rdi\n"
    "  call gs_sys_exit_group\n"
);
