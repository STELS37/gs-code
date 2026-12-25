/*
 * gs_arena_dedup_gate.c — Standalone Zero-Libc Agentic Arena Scorecard & Evolution Dedup Gate
 *
 * Linked directly with gs_rt_{fs,proc,arena,crypto}.o via:
 *   ld -static --no-dynamic-linker -s -nostdlib -e _start
 * Zero libc, zero Python, zero Node, zero shell forks, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Modes:
 *   gs_arena_dedup_gate.elf verify-scorecard <path.asc>
 *   gs_arena_dedup_gate.elf check-dedup <file_a> <file_b> <pinned_flag_0_or_1>
 *   gs_arena_dedup_gate.elf hash-file <path>
 */

typedef unsigned char      u8;
typedef unsigned short     u16;
typedef unsigned int       u32;
typedef unsigned long      u64;
typedef long               i64;

/* Runtime imports: gs_rt_fs.s */
extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);

/* Runtime imports: gs_rt_proc.s */
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

/* Runtime imports: gs_rt_arena.s */
extern i64 gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64 gs_cstr_len(const char *s);

/* Runtime imports: gs_rt_crypto.s */
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD          (-100L)
#define O_RDONLY          0L
#define ARENA_O_NOFOLLOW  0400000L  /* Linux x86_64 octal */
#define O_CLOEXEC         0x80000L

#define S_IFMT            0170000U
#define S_IFREG           0100000U
#define STAT_MODE_OFF     24UL
#define STAT_SIZE_OFF     48UL

#define ASC_HDR_SIZE      128UL
#define ASC_MAX_BYTES     4194304UL /* 4 MiB cap */
#define ASC_VERSION       1U

#define ASC_FLAG_PARITY_OK      0x0001U
#define ASC_FLAG_DETERMINISTIC  0x0002U
#define ASC_FLAG_ZERO_LIBC      0x0004U
#define ASC_FLAG_PINNED_RELEASE 0x0008U
#define ASC_FLAG_SMOKE_MODE     0x0010U
#define ASC_FLAGS_ALLOWED       0x001FU

static u8 g_buf_a[ASC_MAX_BYTES + 1UL];
static u8 g_buf_b[ASC_MAX_BYTES + 1UL];

static u16 read_u16_le(const u8 *p) {
    return (u16)((u16)p[0] | ((u16)p[1] << 8));
}

static u32 read_u32_le(const u8 *p) {
    return (u32)p[0]
         | ((u32)p[1] << 8)
         | ((u32)p[2] << 16)
         | ((u32)p[3] << 24);
}

static u64 read_u64_le(const u8 *p) {
    return (u64)read_u32_le(p) | ((u64)read_u32_le(p + 4) << 32);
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

static void out_hex32(i64 fd, const u8 h[32]) {
    u8 hex[64];
    gs_hex_encode(h, 32UL, hex);
    (void)gs_sys_write_all(fd, hex, 64UL);
}

static i64 fail(const char *code, i64 exit_code) {
    out_str(2, "ERR ");
    out_str(2, code);
    out_str(2, "\n");
    return exit_code;
}

static i64 cstr_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}

static i64 is_all_zero(const u8 *p, u64 len) {
    for (u64 i = 0; i < len; i++) {
        if (p[i] != 0) return 0;
    }
    return 1;
}

static i64 read_regular_file(const char *path, u8 *dst, u64 cap, u64 *out_len) {
    if (!path || path[0] == '\0') return -1;
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | ARENA_O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return -2;

    u8 st[256];
    for (u64 i = 0; i < sizeof(st); i++) st[i] = 0;
    if (gs_sys_fstat(fd, st) < 0) {
        (void)gs_sys_close(fd);
        return -3;
    }

    u32 mode = read_u32_le(st + STAT_MODE_OFF);
    if ((mode & S_IFMT) != S_IFREG) {
        (void)gs_sys_close(fd);
        return -4;
    }

    u64 st_size = read_u64_le(st + STAT_SIZE_OFF);
    if (st_size > cap) {
        (void)gs_sys_close(fd);
        return -5;
    }

    u64 total = 0;
    while (total < cap + 1UL) {
        i64 n = gs_sys_read(fd, dst + total, (cap + 1UL) - total);
        if (n < 0) {
            (void)gs_sys_close(fd);
            return -6;
        }
        if (n == 0) break;
        total += (u64)n;
    }
    (void)gs_sys_close(fd);

    if (total > cap) return -5;
    *out_len = total;
    return 0;
}

static i64 cmd_verify_scorecard(const char *path) {
    u64 fsize = 0;
    i64 rc = read_regular_file(path, g_buf_a, ASC_MAX_BYTES, &fsize);
    if (rc == -2) return fail("OPEN_OR_SYMLINK", 10);
    if (rc == -4) return fail("NOT_REGULAR_FILE", 11);
    if (rc == -5) return fail("FILE_TOO_LARGE", 12);
    if (rc < 0)   return fail("READ_FAILED", 13);

    if (fsize < ASC_HDR_SIZE) return fail("TRUNCATED_HEADER", 20);

    const u8 *h = g_buf_a;
    if (h[0] != 'A' || h[1] != 'S' || h[2] != 'C' || h[3] != '1') {
        return fail("BAD_MAGIC", 21);
    }

    u16 version = read_u16_le(h + 4);
    if (version != ASC_VERSION) return fail("BAD_VERSION", 22);

    u16 flags = read_u16_le(h + 6);
    if ((flags & (u16)(~ASC_FLAGS_ALLOWED)) != 0U) return fail("UNKNOWN_FLAGS", 23);

    if (!is_all_zero(h + 104, 24UL)) return fail("NONZERO_RESERVED", 24);

    if ((flags & ASC_FLAG_PARITY_OK) == 0U)     return fail("PARITY_NOT_OK", 30);
    if ((flags & ASC_FLAG_DETERMINISTIC) == 0U) return fail("NOT_DETERMINISTIC", 31);

    u32 task_count   = read_u32_le(h + 8);
    u32 pass_count   = read_u32_le(h + 12);
    u32 retry_count  = read_u32_le(h + 16);
    u32 compile_ms   = read_u32_le(h + 20);
    u32 elf_bytes    = read_u32_le(h + 24);
    u32 peak_rss_kib = read_u32_le(h + 28);
    u32 total_tokens = read_u32_le(h + 32);
    u32 payload_len  = read_u32_le(h + 36);

    if ((flags & ASC_FLAG_SMOKE_MODE) != 0U) {
        if (task_count == 0U || task_count > 50U) return fail("BAD_TASK_COUNT", 32);
    } else {
        if (task_count < 30U || task_count > 50U) return fail("ARENA_TASK_COUNT_RANGE", 33);
    }

    if (pass_count != task_count) return fail("PASS_COUNT_MISMATCH", 34);
    if (compile_ms == 0U)         return fail("ZERO_COMPILE_MS", 35);
    if (elf_bytes == 0U)          return fail("ZERO_ELF_BYTES", 36);
    if (peak_rss_kib == 0U)       return fail("ZERO_PEAK_RSS", 37);

    if ((u64)payload_len != fsize - ASC_HDR_SIZE) return fail("PAYLOAD_LEN_MISMATCH", 38);

    if (is_all_zero(h + 72, 32UL)) return fail("ZERO_BASELINE_SHA256", 39);

    u8 calc_sha[32];
    gs_sha256(g_buf_a + ASC_HDR_SIZE, (u64)payload_len, calc_sha);
    if (!gs_mem_eq(calc_sha, h + 40, 32UL)) return fail("PAYLOAD_SHA256_MISMATCH", 40);

    out_str(1, "OK scorecard=ASC1 task_count=");
    out_u64_dec(1, task_count);
    out_str(1, " pass_count=");
    out_u64_dec(1, pass_count);
    out_str(1, " retry_count=");
    out_u64_dec(1, retry_count);
    out_str(1, " compile_ms=");
    out_u64_dec(1, compile_ms);
    out_str(1, " elf_bytes=");
    out_u64_dec(1, elf_bytes);
    out_str(1, " peak_rss_kib=");
    out_u64_dec(1, peak_rss_kib);
    out_str(1, " total_tokens=");
    out_u64_dec(1, total_tokens);
    out_str(1, " payload_sha256=");
    out_hex32(1, calc_sha);
    out_str(1, "\n");
    return 0;
}

static i64 cmd_check_dedup(const char *path_a, const char *path_b, const char *pinned_s) {
    u64 pinned = 0;
    if (cstr_eq(pinned_s, "1")) {
        pinned = 1;
    } else if (!cstr_eq(pinned_s, "0")) {
        return fail("BAD_PINNED_FLAG", 50);
    }

    u64 len_a = 0, len_b = 0;
    i64 rc_a = read_regular_file(path_a, g_buf_a, ASC_MAX_BYTES, &len_a);
    if (rc_a < 0) return fail("READ_A_FAILED", 51);
    i64 rc_b = read_regular_file(path_b, g_buf_b, ASC_MAX_BYTES, &len_b);
    if (rc_b < 0) return fail("READ_B_FAILED", 52);

    u8 sha_a[32], sha_b[32];
    gs_sha256(g_buf_a, len_a, sha_a);
    gs_sha256(g_buf_b, len_b, sha_b);

    i64 same = (len_a == len_b) && gs_mem_eq(sha_a, sha_b, 32UL);
    if (pinned) {
        out_str(1, same ? "DEDUP=true" : "DEDUP=false");
        out_str(1, " action=KEEP_PINNED sha_a=");
        out_hex32(1, sha_a);
        out_str(1, " sha_b=");
        out_hex32(1, sha_b);
        out_str(1, "\n");
        return 0;
    }

    if (same) {
        out_str(1, "DEDUP=true action=PRUNE_DUPLICATE sha256=");
        out_hex32(1, sha_a);
        out_str(1, " saved_bytes=");
        out_u64_dec(1, len_b);
        out_str(1, "\n");
    } else {
        out_str(1, "DEDUP=false action=KEEP_DISTINCT sha_a=");
        out_hex32(1, sha_a);
        out_str(1, " sha_b=");
        out_hex32(1, sha_b);
        out_str(1, "\n");
    }
    return 0;
}

static i64 cmd_hash_file(const char *path) {
    u64 len = 0;
    i64 rc = read_regular_file(path, g_buf_a, ASC_MAX_BYTES, &len);
    if (rc < 0) return fail("READ_FAILED", 60);
    u8 sha[32];
    gs_sha256(g_buf_a, len, sha);
    out_str(1, "sha256=");
    out_hex32(1, sha);
    out_str(1, " bytes=");
    out_u64_dec(1, len);
    out_str(1, "\n");
    return 0;
}

i64 gs_main(i64 argc, char **argv) {
    if (argc < 2) return fail("USAGE", 2);
    const char *mode = argv[1];
    if (cstr_eq(mode, "--selftest") && argc == 2) {
        static const u8 abc[3] = { 'a', 'b', 'c' };
        static const u8 exp[32] = {
            0xba,0x78,0x16,0xbf,0x8f,0x01,0xcf,0xea,0x41,0x41,0x40,0xde,0x5d,0xae,0x22,0x23,
            0xb0,0x03,0x61,0xa3,0x96,0x17,0x7a,0x9c,0xb4,0x10,0xff,0x61,0xf2,0x00,0x15,0xad
        };
        u8 sha[32];
        gs_sha256(abc, 3, sha);
        for (i64 i = 0; i < 32; i++) {
            if (sha[i] != exp[i]) return fail("SELFTEST_SHA", 1);
        }
        if (cmd_verify_scorecard("/nonexistent_gs_scorecard_xyz") == 0) return fail("SELFTEST_NEG", 1);
        out_str(1, "GS_ARENA_DEDUP_SELFTEST=PASS sha256=1 neg_missing=1\n");
        return 0;
    }
    if (cstr_eq(mode, "verify-scorecard") && argc == 3) {
        return cmd_verify_scorecard(argv[2]);
    }
    if (cstr_eq(mode, "check-dedup") && argc == 5) {
        return cmd_check_dedup(argv[2], argv[3], argv[4]);
    }
    if (cstr_eq(mode, "hash-file") && argc == 3) {
        return cmd_hash_file(argv[2]);
    }
    return fail("USAGE", 2);
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "xor %%rbp, %%rbp\n"
        "mov (%%rsp), %%rdi\n"
        "lea 8(%%rsp), %%rsi\n"
        "and $-16, %%rsp\n"
        "call gs_main\n"
        "mov %%rax, %%rdi\n"
        "call gs_sys_exit_group\n"
        :
        :
        : "memory"
    );
}
