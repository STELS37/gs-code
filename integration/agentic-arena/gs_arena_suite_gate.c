/*
 * gs_arena_suite_gate.c — Unified Zero-Libc Suite Gate pinning P1 + P2 Agentic Arena ELFs
 *
 * Linked directly with gs_rt_{fs,proc,arena,crypto}.o via:
 *   ld -static --no-dynamic-linker -s -nostdlib -e _start
 * Zero libc, zero Python, zero Node, zero shell forks, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Modes:
 *   gs_arena_suite_gate.elf verify-pins <gs_arena_dedup_gate.elf> <gs_arena_dedup_scanner.elf>
 *   gs_arena_suite_gate.elf verify-suite <gs_arena_dedup_gate.elf> <gs_arena_dedup_scanner.elf> <scorecard.asc>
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
#define ARENA_O_NOFOLLOW  0400000L
#define O_CLOEXEC         0x80000L

#define S_IFMT            0170000U
#define S_IFREG           0100000U
#define STAT_MODE_OFF     24UL
#define STAT_SIZE_OFF     48UL

#define FILE_MAX_BYTES    4194304UL /* 4 MiB cap */
#define ASC_HDR_SIZE      128UL
#define ASC_VERSION       1U
#define ASC_FLAG_PARITY_OK      0x0001U
#define ASC_FLAG_DETERMINISTIC  0x0002U
#define ASC_FLAG_SMOKE_MODE     0x0010U
#define ASC_FLAGS_ALLOWED       0x001FU

/* Pinned P1: gs_arena_dedup_gate.elf (14,656 B, ea1593e2) */
#define PIN_P1_BYTES 14656UL
static const u8 PIN_P1_SHA256[32] = {
    0xea, 0x15, 0x93, 0xe2, 0x21, 0xa0, 0xb6, 0x29,
    0x37, 0xb9, 0xdd, 0xda, 0x6f, 0x46, 0x64, 0xd1,
    0x3b, 0x83, 0x15, 0xcd, 0x05, 0x81, 0x0b, 0xcf,
    0xdf, 0x75, 0x0a, 0xb0, 0x8b, 0x5d, 0x1d, 0x9e
};

/* Pinned P2: gs_arena_dedup_scanner.elf (14,384 B, 65e15fc2) */
#define PIN_P2_BYTES 14384UL
static const u8 PIN_P2_SHA256[32] = {
    0x74, 0x5e, 0xab, 0x6a, 0x31, 0x03, 0xde, 0x63,
    0x5c, 0x95, 0x8a, 0x86, 0xc8, 0x2a, 0x9d, 0x43,
    0x68, 0x9f, 0x9b, 0xde, 0x65, 0x85, 0x8d, 0x58,
    0x6e, 0x69, 0x94, 0xc0, 0x01, 0x89, 0x51, 0x08
};

static u8 g_buf[FILE_MAX_BYTES + 1UL];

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
    if ((read_u32_le(st + STAT_MODE_OFF) & S_IFMT) != S_IFREG) {
        (void)gs_sys_close(fd);
        return -4;
    }
    if (read_u64_le(st + STAT_SIZE_OFF) > cap) {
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

static i64 verify_pin(const char *label, const char *path, u64 expected_bytes, const u8 expected_sha[32], i64 err_base) {
    u64 flen = 0;
    i64 rc = read_regular_file(path, g_buf, FILE_MAX_BYTES, &flen);
    if (rc == -2) return fail("PIN_OPEN_OR_SYMLINK", err_base);
    if (rc == -4) return fail("PIN_NOT_REGULAR", err_base + 1);
    if (rc < 0)   return fail("PIN_READ_FAILED", err_base + 2);
    if (flen != expected_bytes) return fail("PIN_SIZE_MISMATCH", err_base + 3);

    u8 sha[32];
    gs_sha256(g_buf, flen, sha);
    if (!gs_mem_eq(sha, expected_sha, 32UL)) return fail("PIN_SHA256_MISMATCH", err_base + 4);

    out_str(1, "PIN_OK ");
    out_str(1, label);
    out_str(1, " bytes=");
    out_u64_dec(1, flen);
    out_str(1, " sha256=");
    out_hex32(1, sha);
    out_str(1, "\n");
    return 0;
}

static i64 verify_scorecard(const char *path) {
    u64 fsize = 0;
    i64 rc = read_regular_file(path, g_buf, FILE_MAX_BYTES, &fsize);
    if (rc == -2) return fail("ASC_OPEN_OR_SYMLINK", 30);
    if (rc == -4) return fail("ASC_NOT_REGULAR", 31);
    if (rc < 0)   return fail("ASC_READ_FAILED", 32);
    if (fsize < ASC_HDR_SIZE) return fail("ASC_TRUNCATED", 33);

    const u8 *h = g_buf;
    if (h[0] != 'A' || h[1] != 'S' || h[2] != 'C' || h[3] != '1') return fail("ASC_BAD_MAGIC", 34);
    if (read_u16_le(h + 4) != ASC_VERSION) return fail("ASC_BAD_VERSION", 35);
    u16 flags = read_u16_le(h + 6);
    if ((flags & (u16)(~ASC_FLAGS_ALLOWED)) != 0U) return fail("ASC_UNKNOWN_FLAGS", 36);
    if (!is_all_zero(h + 104, 24UL)) return fail("ASC_NONZERO_RESERVED", 37);
    if ((flags & ASC_FLAG_PARITY_OK) == 0U) return fail("ASC_PARITY_NOT_OK", 38);
    if ((flags & ASC_FLAG_DETERMINISTIC) == 0U) return fail("ASC_NOT_DETERMINISTIC", 39);

    u32 task_count = read_u32_le(h + 8);
    u32 pass_count = read_u32_le(h + 12);
    u32 compile_ms = read_u32_le(h + 20);
    u32 elf_bytes  = read_u32_le(h + 24);
    u32 peak_rss   = read_u32_le(h + 28);
    u32 payload_len = read_u32_le(h + 36);

    if ((flags & ASC_FLAG_SMOKE_MODE) != 0U) {
        if (task_count == 0U || task_count > 50U) return fail("ASC_BAD_TASK_COUNT", 40);
    } else {
        if (task_count < 30U || task_count > 50U) return fail("ASC_ARENA_TASK_RANGE", 41);
    }
    if (pass_count != task_count) return fail("ASC_PASS_MISMATCH", 42);
    if (compile_ms == 0U || elf_bytes == 0U || peak_rss == 0U) return fail("ASC_ZERO_METRIC", 43);
    if ((u64)payload_len != fsize - ASC_HDR_SIZE) return fail("ASC_PAYLOAD_LEN", 44);
    if (is_all_zero(h + 72, 32UL)) return fail("ASC_ZERO_BASELINE", 45);

    u8 calc[32];
    gs_sha256(g_buf + ASC_HDR_SIZE, (u64)payload_len, calc);
    if (!gs_mem_eq(calc, h + 40, 32UL)) return fail("ASC_PAYLOAD_SHA256", 46);

    out_str(1, "SCORECARD_OK task_count=");
    out_u64_dec(1, task_count);
    out_str(1, " pass_count=");
    out_u64_dec(1, pass_count);
    out_str(1, " payload_sha256=");
    out_hex32(1, calc);
    out_str(1, "\n");
    return 0;
}

i64 gs_main(i64 argc, char **argv) {
    if (argc == 4 && cstr_eq(argv[1], "verify-pins")) {
        i64 r1 = verify_pin("p1_gate", argv[2], PIN_P1_BYTES, PIN_P1_SHA256, 10);
        if (r1 != 0) return r1;
        i64 r2 = verify_pin("p2_scanner", argv[3], PIN_P2_BYTES, PIN_P2_SHA256, 20);
        if (r2 != 0) return r2;
        out_str(1, "SUITE_PINS_OK=2/2\n");
        return 0;
    }
    if (argc == 5 && cstr_eq(argv[1], "verify-suite")) {
        i64 r1 = verify_pin("p1_gate", argv[2], PIN_P1_BYTES, PIN_P1_SHA256, 10);
        if (r1 != 0) return r1;
        i64 r2 = verify_pin("p2_scanner", argv[3], PIN_P2_BYTES, PIN_P2_SHA256, 20);
        if (r2 != 0) return r2;
        i64 r3 = verify_scorecard(argv[4]);
        if (r3 != 0) return r3;
        out_str(1, "SUITE_GATE_OK=3/3\n");
        return 0;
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
