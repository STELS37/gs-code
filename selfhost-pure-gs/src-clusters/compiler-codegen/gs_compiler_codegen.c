/*
 * gs_compiler_codegen.c — Pure zero-libc ELF64 behavioral engine for gs-code
 * Cluster #1: compiler_codegen_machine (53 root src .mjs files, 713,619 B).
 *
 * Reuses: gs_core_runtime.h, gs_validate.h, gs_rt_arena.s, gs_rt_fs.s, gs_rt_crypto.s.
 * Ports real deterministic ISA/ABI/encoding & ELF64 inspection logic from:
 *   - src/native-machine-targets.mjs  (x86_64-sysv, armv7m-thumb, riscv32-ilp32)
 *   - src/native-machine-values.mjs   (SMT-LIB fixed-width bit-vector ops 1..64)
 *   - src/native-machine-x86.mjs      (REX, ModR/M, mov, const, leaOffset)
 *   - src/native-machine-riscv.mjs    (RV32IM I/R/S-type, move, constant)
 *   - src/native-machine-thumb.mjs    (Thumb/Thumb-2 move, constant, stack access)
 *   - src/migration-elf-scanner.mjs   (O_NOFOLLOW ELF64 header scanner + gs_sha256)
 */

#include <stdint.h>
#define GS_CORE_RUNTIME_NO_U128_DIV
#include "gs_core_runtime.h"
#include "gs_validate.h"

#define AT_FDCWD (-100L)
#define S_IFMT   0170000U
#define S_IFREG  0100000U

extern long gs_sys_openat_ro_nofollow(long dirfd, const char *path);
extern long gs_sys_read_all(long fd, void *buf, unsigned long count);
extern long gs_sys_close(long fd);
extern long gs_sys_fstat(long fd, void *st);
extern void gs_sha256(const unsigned char *data, unsigned long len, unsigned char out[32]);
extern void gs_hex_encode(const unsigned char *in, unsigned long len, char *out);
extern void gs_arena_init(void *arena, void *buf, unsigned long cap);
extern void gs_arena_reset(void *arena);
extern unsigned long gs_arena_append_bytes(void *arena, const void *src, unsigned long len);

struct gs_arena_hdr {
    unsigned char *base;
    unsigned long  cap;
    unsigned long  pos;
};

struct linux_stat_min {
    uint64_t st_dev;
    uint64_t st_ino;
    uint64_t st_nlink;
    uint32_t st_mode;
    uint32_t st_uid;
    uint32_t st_gid;
    uint32_t __pad0;
    uint64_t st_rdev;
    int64_t  st_size;
    int64_t  st_blksize;
    int64_t  st_blocks;
    uint64_t pad[9];
};

static unsigned char g_arena_buf[65536];
static unsigned char g_file_buf[131072];

static int parse_i64_dec(const char *s, int64_t *out) {
    if (!s || !s[0]) return 0;
    int neg = 0;
    unsigned long i = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    else if (s[0] == '+') { i = 1; }
    if (!s[i]) return 0;
    uint64_t v = 0;
    if (!parse_u64_strict(s + i, &v)) return 0;
    if (neg) {
        if (v > 9223372036854775808ULL) return 0;
        *out = (v == 9223372036854775808ULL) ? (-9223372036854775807LL - 1LL) : -(int64_t)v;
    } else {
        if (v > 9223372036854775807ULL) return 0;
        *out = (int64_t)v;
    }
    return 1;
}

static void out_i64(int64_t v) {
    if (v < 0) {
        out_str("-");
        uint64_t uv = (v == (-9223372036854775807LL - 1LL))
            ? 9223372036854775808ULL : (uint64_t)(-v);
        out_u64((unsigned long)uv);
    } else {
        out_u64((unsigned long)v);
    }
}

static void out_hex_bytes(const uint8_t *b, uint64_t n) {
    static const char H[] = "0123456789abcdef";
    char buf[2];
    for (uint64_t i = 0; i < n; i++) {
        if (i) out_str(" ");
        buf[0] = H[(b[i] >> 4) & 0xf];
        buf[1] = H[b[i] & 0xf];
        (void)gs_sys_write_all(1, buf, 2);
    }
}

static void out_hex_u32(uint32_t v) {
    uint8_t b[4];
    b[0] = (uint8_t)(v & 0xffU);
    b[1] = (uint8_t)((v >> 8) & 0xffU);
    b[2] = (uint8_t)((v >> 16) & 0xffU);
    b[3] = (uint8_t)((v >> 24) & 0xffU);
    out_hex_bytes(b, 4);
}

static void out_hex_u16(uint16_t v) {
    uint8_t b[2];
    b[0] = (uint8_t)(v & 0xffU);
    b[1] = (uint8_t)((v >> 8) & 0xffU);
    out_hex_bytes(b, 2);
}

/* --- 1. native-machine-targets.mjs --- */
static int cmd_target_info(const char *id) {
    if (c_streq(id, "x86_64-sysv")) {
        out_str("id=x86_64-sysv abiWidth=64 addressWidth=64 codeAlignment=1 stackAlignment=16 entryStackOffset=8 returnAddressBytes=8 maxStackBytes=2147483632 resultRegister=0 abi=sysv-amd64-signed-i64-arguments/conditional-on-gs-requires\n");
        return 0;
    }
    if (c_streq(id, "armv7m-thumb")) {
        out_str("id=armv7m-thumb abiWidth=32 addressWidth=32 codeAlignment=2 stackAlignment=8 entryStackOffset=0 returnAddressBytes=0 maxStackBytes=4096 resultRegister=0 abi=aapcs32-signed-i32-arguments/word-result/conditional-on-gs-requires\n");
        return 0;
    }
    if (c_streq(id, "riscv32-ilp32")) {
        out_str("id=riscv32-ilp32 abiWidth=32 addressWidth=32 codeAlignment=4 stackAlignment=16 entryStackOffset=0 returnAddressBytes=0 maxStackBytes=2032 resultRegister=10 abi=riscv-rv32im-ilp32-signed-i32-arguments/word-result/conditional-on-gs-requires\n");
        return 0;
    }
    err_str("ERR: unknown machine target\n");
    return 1;
}

/* --- 2. native-machine-values.mjs (1..64-bit SMT-LIB bit-vector ops) --- */
static uint64_t bv_mask(uint64_t w) {
    return (w >= 64) ? ~0ULL : ((1ULL << w) - 1ULL);
}

static uint64_t bv_signbit(uint64_t w) {
    return 1ULL << (w - 1ULL);
}

static int64_t bv_signed(uint64_t x, uint64_t w) {
    uint64_t m = bv_mask(w);
    uint64_t u = x & m;
    if (w == 64) return (int64_t)u;
    uint64_t s = bv_signbit(w);
    if (u & s) {
        return (int64_t)(u | ~m);
    }
    return (int64_t)u;
}

static int parse_u64_or_i64(const char *s, uint64_t *out) {
    if (parse_u64_strict(s, out)) return 1;
    int64_t sv = 0;
    if (parse_i64_dec(s, &sv)) { *out = (uint64_t)sv; return 1; }
    return 0;
}

static int cmd_word(int argc, char **argv) {
    if (argc < 5) {
        err_str("ERR: usage word <width> <op> <a> [b]\n");
        return 2;
    }
    uint64_t w = 0, a = 0, b = 0;
    if (!parse_u64_strict(argv[2], &w) || w < 1 || w > 64) {
        err_str("ERR: width must be 1..64\n");
        return 1;
    }
    const char *op = argv[3];
    if (!parse_u64_or_i64(argv[4], &a)) {
        err_str("ERR: invalid operand a\n");
        return 1;
    }
    if (argc >= 6 && !parse_u64_or_i64(argv[5], &b)) {
        err_str("ERR: invalid operand b\n");
        return 1;
    }
    uint64_t m = bv_mask(w);
    uint64_t ua = a & m, ub = b & m;
    if (c_streq(op, "unsigned")) { out_u64((unsigned long)ua); out_str("\n"); return 0; }
    if (c_streq(op, "signed")) { out_i64(bv_signed(ua, w)); out_str("\n"); return 0; }
    if (c_streq(op, "neg")) { out_u64((unsigned long)((0ULL - ua) & m)); out_str("\n"); return 0; }
    if (c_streq(op, "not")) { out_u64((unsigned long)((~ua) & m)); out_str("\n"); return 0; }
    if (argc < 6) { err_str("ERR: binary op requires b\n"); return 2; }
    if (c_streq(op, "add")) { out_u64((unsigned long)((ua + ub) & m)); out_str("\n"); return 0; }
    if (c_streq(op, "sub")) { out_u64((unsigned long)((ua - ub) & m)); out_str("\n"); return 0; }
    if (c_streq(op, "mul")) { out_u64((unsigned long)((ua * ub) & m)); out_str("\n"); return 0; }
    if (c_streq(op, "and")) { out_u64((unsigned long)((ua & ub) & m)); out_str("\n"); return 0; }
    if (c_streq(op, "or"))  { out_u64((unsigned long)((ua | ub) & m)); out_str("\n"); return 0; }
    if (c_streq(op, "xor")) { out_u64((unsigned long)((ua ^ ub) & m)); out_str("\n"); return 0; }
    if (c_streq(op, "shl")) {
        uint64_t r = (ub >= w) ? 0ULL : ((ua << ub) & m);
        out_u64((unsigned long)r); out_str("\n"); return 0;
    }
    if (c_streq(op, "lshr")) {
        uint64_t r = (ub >= w) ? 0ULL : (ua >> ub);
        out_u64((unsigned long)r); out_str("\n"); return 0;
    }
    if (c_streq(op, "ashr")) {
        int64_t sa = bv_signed(ua, w);
        uint64_t r = (ub >= w) ? ((sa < 0) ? m : 0ULL) : ((uint64_t)(sa >> ub) & m);
        out_u64((unsigned long)r); out_str("\n"); return 0;
    }
    if (c_streq(op, "ult")) { out_str(ua < ub ? "true\n" : "false\n"); return 0; }
    if (c_streq(op, "slt")) { out_str(bv_signed(ua, w) < bv_signed(ub, w) ? "true\n" : "false\n"); return 0; }
    err_str("ERR: unknown word op\n");
    return 1;
}

/* --- 3. native-machine-x86.mjs --- */
static uint64_t x86_rex(uint64_t width, uint64_t r, uint64_t b, uint64_t x, uint8_t *out) {
    uint8_t p = (uint8_t)(0x40U + (width == 64 ? 8U : 0U) + (r >= 8 ? 4U : 0U) + (b >= 8 ? 1U : 0U) + (x >= 8 ? 2U : 0U));
    if (p == 0x40U) return 0;
    out[0] = p;
    return 1;
}

static uint8_t x86_modrm(uint64_t r, uint64_t b) {
    return (uint8_t)(0xc0U + ((r & 7U) << 3) + (b & 7U));
}

static int cmd_x86_mov(uint64_t width, uint64_t dst, uint64_t src) {
    if ((width != 32 && width != 64) || dst > 15 || src > 15) return 1;
    if (dst == src) { out_str("\n"); return 0; }
    uint8_t b[4];
    uint64_t n = x86_rex(width, src, dst, 0, b);
    b[n++] = 0x89;
    b[n++] = x86_modrm(src, dst);
    out_hex_bytes(b, n);
    out_str("\n");
    return 0;
}

static int cmd_x86_const(uint64_t width, uint64_t dst, uint64_t val) {
    if ((width != 32 && width != 64) || dst > 15) return 1;
    uint8_t b[12];
    uint64_t n = x86_rex(width, 0, dst, 0, b);
    b[n++] = (uint8_t)(0xb8U + (dst & 7U));
    uint64_t imm_bytes = width / 8;
    for (uint64_t i = 0; i < imm_bytes; i++) {
        b[n++] = (uint8_t)((val >> (i * 8)) & 0xffU);
    }
    out_hex_bytes(b, n);
    out_str("\n");
    return 0;
}

static int cmd_x86_lea_off(uint64_t width, uint64_t dst, uint64_t base, int64_t disp) {
    if ((width != 32 && width != 64) || dst > 15 || base > 15) return 1;
    if (disp < -2147483648LL || disp > 2147483647LL) return 1;
    uint8_t b[8];
    uint64_t n = x86_rex(width, dst, base, 0, b);
    uint8_t mode = (disp == 0) ? 0U : (disp >= -128 && disp <= 127) ? 1U : 2U;
    b[n++] = 0x8d;
    b[n++] = (uint8_t)((mode << 6) + (x86_modrm(dst, base) & 0x3fU));
    uint64_t ib = (mode == 0) ? 0 : (mode == 1) ? 1 : 4;
    uint64_t ud = (uint64_t)disp;
    for (uint64_t i = 0; i < ib; i++) b[n++] = (uint8_t)((ud >> (i * 8)) & 0xffU);
    out_hex_bytes(b, n);
    out_str("\n");
    return 0;
}

/* --- 4. native-machine-riscv.mjs --- */
static uint32_t rv_itype(uint32_t opcode, uint32_t funct, uint32_t rd, uint32_t rs, int32_t imm) {
    return (uint32_t)((((uint32_t)imm & 4095U) << 20) | (rs << 15) | (funct << 12) | (rd << 7) | opcode);
}

static uint32_t rv_rtype(uint32_t funct7, uint32_t rd, uint32_t rs1, uint32_t rs2) {
    return (funct7 << 25) | (rs2 << 20) | (rs1 << 15) | (rd << 7) | 0x33U;
}

static int cmd_rv32_const(uint32_t dst, int64_t val) {
    if (dst > 31) return 1;
    int32_t v = (int32_t)(uint32_t)val;
    if (v >= -2048 && v <= 2047) {
        out_hex_u32(rv_itype(0x13, 0, dst, 0, v));
        out_str("\n");
        return 0;
    }
    int64_t high = ((int64_t)v + 2048LL) >> 12;
    int32_t low = (int32_t)((int64_t)v - (high << 12));
    uint32_t lui = (uint32_t)((((uint32_t)high & 0xfffffU) << 12) | (dst << 7) | 0x37U);
    out_hex_u32(lui);
    if (low != 0) {
        out_str(" ");
        out_hex_u32(rv_itype(0x13, 0, dst, dst, low));
    }
    out_str("\n");
    return 0;
}

/* --- 5. native-machine-thumb.mjs --- */
static uint16_t thumb_move_hw(uint32_t dst, uint32_t src) {
    return (uint16_t)(0x4600U | ((dst & 8U) << 4) | (src << 3) | (dst & 7U));
}

static int cmd_thumb_const(uint32_t r, uint32_t v) {
    if (r > 15) return 1;
    if (r < 8 && v <= 255U) {
        out_hex_u16((uint16_t)(0x2000U | (r << 8) | v));
        out_str("\n");
        return 0;
    }
    uint32_t lo = v & 0xffffU;
    uint16_t w1 = (uint16_t)(0xf240U | (((lo >> 11) & 1U) << 10) | ((lo >> 12) & 15U));
    uint16_t w2 = (uint16_t)((((lo >> 8) & 7U) << 12) | (r << 8) | (lo & 255U));
    out_hex_u16(w1); out_str(" "); out_hex_u16(w2);
    uint32_t hi = v >> 16;
    if (hi != 0) {
        uint16_t w3 = (uint16_t)(0xf2c0U | (((hi >> 11) & 1U) << 10) | ((hi >> 12) & 15U));
        uint16_t w4 = (uint16_t)((((hi >> 8) & 7U) << 12) | (r << 8) | (hi & 255U));
        out_str(" "); out_hex_u16(w3); out_str(" "); out_hex_u16(w4);
    }
    out_str("\n");
    return 0;
}

/* --- 6. migration-elf-scanner.mjs (O_NOFOLLOW ELF64 header + gs_sha256) --- */
static uint16_t le16(const uint8_t *p) { return (uint16_t)p[0] | ((uint16_t)p[1] << 8); }
static uint32_t le32(const uint8_t *p) {
    return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}
static uint64_t le64(const uint8_t *p) {
    return (uint64_t)le32(p) | ((uint64_t)le32(p + 4) << 32);
}

static int cmd_elf_scan(const char *path) {
    long fd = gs_sys_openat_ro_nofollow(AT_FDCWD, path);
    if (fd < 0) { err_str("ERR: open failed (missing or symlink blocked by O_NOFOLLOW)\n"); return 1; }
    struct linux_stat_min st;
    if (gs_sys_fstat(fd, &st) < 0 || (st.st_mode & S_IFMT) != S_IFREG || st.st_size < 64) {
        (void)gs_sys_close(fd);
        err_str("ERR: not a regular ELF64 file (>=64B)\n");
        return 1;
    }
    if ((uint64_t)st.st_size > sizeof(g_file_buf)) {
        (void)gs_sys_close(fd);
        err_str("ERR: file exceeds 128 KiB scan limit\n");
        return 1;
    }
    uint64_t sz = (uint64_t)st.st_size;
    if (gs_sys_read_all(fd, g_file_buf, sz) != (long)sz) {
        (void)gs_sys_close(fd);
        err_str("ERR: read failed\n");
        return 1;
    }
    (void)gs_sys_close(fd);
    if (g_file_buf[0] != 0x7f || g_file_buf[1] != 'E' || g_file_buf[2] != 'L' || g_file_buf[3] != 'F') {
        err_str("ERR: bad ELF magic\n");
        return 1;
    }
    if (g_file_buf[4] != 2 || g_file_buf[5] != 1) {
        err_str("ERR: expected ELF64 little-endian\n");
        return 1;
    }
    uint8_t dig[32];
    char hex[65];
    gs_sha256(g_file_buf, sz, dig);
    gs_hex_encode(dig, 32, hex);
    hex[64] = '\0';
    out_str("ELF64_SCAN=OK size="); out_u64((unsigned long)sz);
    out_str(" type="); out_u64((unsigned long)le16(g_file_buf + 16));
    out_str(" machine="); out_u64((unsigned long)le16(g_file_buf + 18));
    out_str(" entry="); out_u64((unsigned long)le64(g_file_buf + 24));
    out_str(" phnum="); out_u64((unsigned long)le16(g_file_buf + 56));
    out_str(" shnum="); out_u64((unsigned long)le16(g_file_buf + 60));
    out_str(" sha256="); out_str(hex);
    out_str("\n");
    return 0;
}

static int cmd_selftest(void) {
    struct gs_arena_hdr a;
    gs_arena_init(&a, g_arena_buf, sizeof(g_arena_buf));
    gs_arena_reset(&a);
    const char *tag = "GS_CC_ARENA";
    if (gs_arena_append_bytes(&a, tag, 11) != 0 || a.pos != 11) return 1;
    if (bv_signed(0xffffffffULL, 32) != -1LL) return 2;
    if (bv_signed(0x7fULL, 8) != 127LL) return 3;
    if (bv_signed(0x80ULL, 8) != -128LL) return 4;
    if (x86_modrm(6, 7) != 0xf7U) return 5;
    if (rv_rtype(0, 10, 11, 12) != 0x00c58533U) return 6;
    if (thumb_move_hw(0, 1) != 0x4608U) return 7;
    if (!is_sha256_lower("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")) return 8;
    out_str("GS_COMPILER_CODEGEN_SELFTEST=PASS checks=8/8\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        err_str("usage: gs_compiler_codegen <target-info|word|x86-mov|x86-const|x86-lea-off|rv32-const|thumb-const|thumb-mov|elf-scan|selftest> [args...]\n");
        return 2;
    }
    const char *cmd = argv[1];
    if (c_streq(cmd, "selftest")) return cmd_selftest();
    if (c_streq(cmd, "target-info") && argc >= 3) return cmd_target_info(argv[2]);
    if (c_streq(cmd, "word")) return cmd_word(argc, argv);
    if (c_streq(cmd, "x86-mov") && argc >= 5) {
        uint64_t w = 0, d = 0, s = 0;
        if (!parse_u64_strict(argv[2], &w) || !parse_u64_strict(argv[3], &d) || !parse_u64_strict(argv[4], &s)) return 1;
        return cmd_x86_mov(w, d, s);
    }
    if (c_streq(cmd, "x86-const") && argc >= 5) {
        uint64_t w = 0, d = 0, v = 0;
        if (!parse_u64_strict(argv[2], &w) || !parse_u64_strict(argv[3], &d) || !parse_u64_or_i64(argv[4], &v)) return 1;
        return cmd_x86_const(w, d, v);
    }
    if (c_streq(cmd, "x86-lea-off") && argc >= 6) {
        uint64_t w = 0, d = 0, b = 0; int64_t disp = 0;
        if (!parse_u64_strict(argv[2], &w) || !parse_u64_strict(argv[3], &d) || !parse_u64_strict(argv[4], &b) || !parse_i64_dec(argv[5], &disp)) return 1;
        return cmd_x86_lea_off(w, d, b, disp);
    }
    if (c_streq(cmd, "rv32-const") && argc >= 4) {
        uint64_t dst = 0; int64_t v = 0;
        if (!parse_u64_strict(argv[2], &dst) || !parse_i64_dec(argv[3], &v)) return 1;
        return cmd_rv32_const((uint32_t)dst, v);
    }
    if (c_streq(cmd, "thumb-const") && argc >= 4) {
        uint64_t r = 0, v = 0;
        if (!parse_u64_strict(argv[2], &r) || !parse_u64_or_i64(argv[3], &v)) return 1;
        return cmd_thumb_const((uint32_t)r, (uint32_t)v);
    }
    if (c_streq(cmd, "thumb-mov") && argc >= 4) {
        uint64_t d = 0, s = 0;
        if (!parse_u64_strict(argv[2], &d) || !parse_u64_strict(argv[3], &s) || d > 15 || s > 15) return 1;
        out_hex_u16(thumb_move_hw((uint32_t)d, (uint32_t)s));
        out_str("\n");
        return 0;
    }
    if (c_streq(cmd, "elf-scan") && argc >= 3) return cmd_elf_scan(argv[2]);
    err_str("ERR: unknown subcommand or missing args\n");
    return 2;
}
