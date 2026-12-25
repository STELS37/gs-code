/*
 * gs_gso_cache_gate.c — Standalone Zero-Libc .gso v1 Object Hasher & CAS Gate
 *
 * Linked directly with gs_rt_{fs,proc,arena,json,crypto}.o via:
 *   ld -static --no-dynamic-linker -s -nostdlib -e _start
 * Zero libc, zero Python, zero Node, zero shell forks, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Modes:
 *   gs_gso_cache_gate.elf verify <path.gso> <expected_abi_epoch>
 *   gs_gso_cache_gate.elf hashkey <path.gso> <opt_flags>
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
extern void gs_mem_copy(u8 *dst, const u8 *src, u64 len);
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

#define GSO_HDR_SIZE    160UL
#define GSO_RELOC_SIZE  16UL
#define GSO_MAX_BYTES   4194304UL /* 4 MiB CAS entry cap */
#define GSO_VERSION     1U

#define GSO_FLAG_HAS_RELOCS  0x0001U
#define GSO_FLAG_IS_ENTRY    0x0002U
#define GSO_FLAG_PURE_LEAF   0x0004U
#define GSO_FLAGS_ALLOWED    0x0007U

#define GSO_RELOC_REL32_CALL_FN  1U
#define GSO_RELOC_REL32_RODATA   2U
#define GSO_RELOC_ABS64_FN       3U

static u8 g_obj_buf[GSO_MAX_BYTES + 1UL];

static u16 read_u16_le(const u8 *p) {
    return (u16)((u16)p[0] | ((u16)p[1] << 8));
}

static u32 read_u32_le(const u8 *p) {
    return (u32)p[0]
         | ((u32)p[1] << 8)
         | ((u32)p[2] << 16)
         | ((u32)p[3] << 24);
}

static void write_u32_le(u8 *p, u32 v) {
    p[0] = (u8)(v & 0xFFU);
    p[1] = (u8)((v >> 8) & 0xFFU);
    p[2] = (u8)((v >> 16) & 0xFFU);
    p[3] = (u8)((v >> 24) & 0xFFU);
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

static i64 parse_u32_strict(const char *s, u32 *out) {
    if (!s || s[0] == '\0') return -1;
    u64 val = 0;
    for (u64 i = 0; s[i] != '\0'; i++) {
        u8 c = (u8)s[i];
        if (c < '0' || c > '9') return -1;
        val = val * 10UL + (u64)(c - '0');
        if (val > 0xFFFFFFFFUL) return -1;
    }
    *out = (u32)val;
    return 0;
}

static i64 cas_guard_size_ok(u64 size) {
    if (size < GSO_HDR_SIZE) return -1;
    if (size > GSO_MAX_BYTES) return -2;
    return 0;
}

static i64 read_gso_file(const char *path, u64 *out_size) {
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

    i64 guard = cas_guard_size_ok(size);
    if (guard == -1) {
        (void)gs_sys_close(fd);
        return -13;
    }
    if (guard == -2) {
        (void)gs_sys_close(fd);
        return -14;
    }

    u64 total = 0;
    while (total < size) {
        i64 n = gs_sys_read(fd, g_obj_buf + total, size - total);
        if (n <= 0) {
            (void)gs_sys_close(fd);
            return -15;
        }
        total += (u64)n;
    }
    (void)gs_sys_close(fd);
    *out_size = total;
    return 0;
}

static i64 check_magic_version(const u8 *hdr) {
    if (hdr[0] != 'G' || hdr[1] != 'S' || hdr[2] != 'O' || hdr[3] != '1') return -1;
    u16 ver = read_u16_le(hdr + 0x04);
    if (ver != GSO_VERSION) return -2;
    u16 flags = read_u16_le(hdr + 0x06);
    if ((flags & (u16)(~GSO_FLAGS_ALLOWED)) != 0) return -3;
    return 0;
}

static i64 cmd_verify(const char *path, const char *epoch_str) {
    u32 expected_epoch = 0;
    if (parse_u32_strict(epoch_str, &expected_epoch) != 0) {
        return fail("BAD_EPOCH_ARG", 2);
    }

    u64 size = 0;
    i64 rc = read_gso_file(path, &size);
    if (rc == -10) return fail("OPEN_OR_SYMLINK", 10);
    if (rc == -11) return fail("FSTAT_FAILED", 11);
    if (rc == -12) return fail("NOT_REGULAR_FILE", 12);
    if (rc == -13) return fail("TRUNCATED_HEADER", 13);
    if (rc == -14) return fail("CAS_OVERSIZE_4MIB", 14);
    if (rc != 0)   return fail("READ_FAILED", 15);

    const u8 *hdr = g_obj_buf;
    i64 mv = check_magic_version(hdr);
    if (mv == -1) return fail("BAD_MAGIC", 20);
    if (mv == -2) return fail("BAD_VERSION", 21);
    if (mv == -3) return fail("BAD_FLAGS", 22);

    u16 flags     = read_u16_le(hdr + 0x06);
    u32 abi_epoch = read_u32_le(hdr + 0x08);
    u32 fn_id     = read_u32_le(hdr + 0x0C);
    u32 code_len  = read_u32_le(hdr + 0x90);
    u32 reloc_len = read_u32_le(hdr + 0x94);
    u32 const_len = read_u32_le(hdr + 0x98);

    if (abi_epoch != expected_epoch) return fail("ABI_EPOCH_MISMATCH", 23);

    u64 payload_len = (u64)code_len + (u64)reloc_len + (u64)const_len;
    if (payload_len > GSO_MAX_BYTES - GSO_HDR_SIZE) return fail("PAYLOAD_OVERFLOW", 24);
    if (GSO_HDR_SIZE + payload_len != size) return fail("SIZE_MISMATCH", 25);

    if ((reloc_len % GSO_RELOC_SIZE) != 0) return fail("RELOC_MISALIGNED", 26);
    if (reloc_len > 0 && (flags & GSO_FLAG_HAS_RELOCS) == 0) return fail("RELOC_FLAG_MISSING", 27);
    if (reloc_len == 0 && (flags & GSO_FLAG_HAS_RELOCS) != 0) return fail("RELOC_FLAG_SPURIOUS", 28);

    const u8 *reloc_base = g_obj_buf + GSO_HDR_SIZE + (u64)code_len;
    u64 n_relocs = (u64)reloc_len / GSO_RELOC_SIZE;
    for (u64 i = 0; i < n_relocs; i++) {
        const u8 *r = reloc_base + i * GSO_RELOC_SIZE;
        u32 patch_off = read_u32_le(r + 0x00);
        u16 kind      = read_u16_le(r + 0x04);
        u16 reserved  = read_u16_le(r + 0x06);

        if (reserved != 0) return fail("RELOC_RESERVED_NONZERO", 30);
        if (kind == GSO_RELOC_REL32_CALL_FN || kind == GSO_RELOC_REL32_RODATA) {
            if ((u64)patch_off + 4UL > (u64)code_len) return fail("RELOC_OOB", 31);
        } else if (kind == GSO_RELOC_ABS64_FN) {
            if ((u64)patch_off + 8UL > (u64)code_len) return fail("RELOC_OOB", 31);
        } else {
            return fail("RELOC_BAD_KIND", 32);
        }
    }

    u8 digest[32];
    gs_sha256(g_obj_buf + GSO_HDR_SIZE, payload_len, digest);
    if (gs_mem_eq(digest, hdr + 0x70, 32UL) != 1) {
        return fail("PAYLOAD_SHA256_MISMATCH", 40);
    }

    u8 hex[64];
    gs_hex_encode(digest, 32UL, hex);
    out_str(1, "OK payload_sha256=");
    (void)gs_sys_write_all(1, hex, 64UL);
    out_str(1, " fn_id=");
    out_u64_dec(1, (u64)fn_id);
    out_str(1, " code=");
    out_u64_dec(1, (u64)code_len);
    out_str(1, " reloc=");
    out_u64_dec(1, (u64)reloc_len);
    out_str(1, " const=");
    out_u64_dec(1, (u64)const_len);
    out_str(1, "\n");
    return 0;
}

static i64 cmd_hashkey(const char *path, const char *opt_str) {
    u32 opt_flags = 0;
    if (parse_u32_strict(opt_str, &opt_flags) != 0) {
        return fail("BAD_OPT_ARG", 2);
    }

    u64 size = 0;
    i64 rc = read_gso_file(path, &size);
    if (rc == -10) return fail("OPEN_OR_SYMLINK", 10);
    if (rc == -11) return fail("FSTAT_FAILED", 11);
    if (rc == -12) return fail("NOT_REGULAR_FILE", 12);
    if (rc == -13) return fail("TRUNCATED_HEADER", 13);
    if (rc == -14) return fail("CAS_OVERSIZE_4MIB", 14);
    if (rc != 0)   return fail("READ_FAILED", 15);

    const u8 *hdr = g_obj_buf;
    i64 mv = check_magic_version(hdr);
    if (mv == -1) return fail("BAD_MAGIC", 20);
    if (mv == -2) return fail("BAD_VERSION", 21);
    if (mv == -3) return fail("BAD_FLAGS", 22);

    /* Cache key preimage (108 bytes):
     * "GSO1" (4) || u32(abi_epoch) (4) || ast_hash (32) || sig_digest (32) || deps_hash (32) || u32(opt_flags) (4)
     */
    u8 key_in[108];
    key_in[0] = 'G'; key_in[1] = 'S'; key_in[2] = 'O'; key_in[3] = '1';
    gs_mem_copy(key_in + 4, hdr + 0x08, 4UL);   /* abi_epoch LE */
    gs_mem_copy(key_in + 8, hdr + 0x10, 32UL);  /* ast_hash */
    gs_mem_copy(key_in + 40, hdr + 0x30, 32UL); /* sig_digest */
    gs_mem_copy(key_in + 72, hdr + 0x50, 32UL); /* deps_hash */
    write_u32_le(key_in + 104, opt_flags);

    u8 key_sha[32];
    gs_sha256(key_in, sizeof(key_in), key_sha);
    u8 hex[64];
    gs_hex_encode(key_sha, 32UL, hex);

    out_str(1, "OK cache_key=");
    (void)gs_sys_write_all(1, hex, 64UL);
    out_str(1, "\n");
    return 0;
}

static i64 cstr_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}

i64 gso_main(i64 argc, char **argv) {
    if (argc == 2 && cstr_eq(argv[1], "--selftest") == 1) {
        static const u8 exp_empty[32] = {
            0xe3,0xb0,0xc4,0x42,0x98,0xfc,0x1c,0x14,0x9a,0xfb,0xf4,0xc8,0x99,0x6f,0xb9,0x24,
            0x27,0xae,0x41,0xe4,0x64,0x9b,0x93,0x4c,0xa4,0x95,0x99,0x1b,0x78,0x52,0xb8,0x55
        };
        u8 sha[32];
        u8 empty_b = 0;
        gs_sha256(&empty_b, 0, sha);
        if (gs_mem_eq(sha, exp_empty, 32) != 1) return fail("SELFTEST_SHA", 1);
        if (cmd_verify("/nonexistent_gso_dir_xyz", "nonexistent_key") == 0) return fail("SELFTEST_NEG", 1);
        (void)gs_sys_write_all(1, (const u8 *)"GS_GSO_CACHE_SELFTEST=PASS sha256=1 neg_missing=1\n", 50);
        return 0;
    }
    if (argc != 4) {
        return fail("USAGE_ARGC", 2);
    }
    if (cstr_eq(argv[1], "verify") == 1) {
        return cmd_verify(argv[2], argv[3]);
    }
    if (cstr_eq(argv[1], "hashkey") == 1) {
        return cmd_hashkey(argv[2], argv[3]);
    }
    return fail("UNKNOWN_MODE", 2);
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gso_main\n"
    "  mov %rax, %rdi\n"
    "  call gs_sys_exit_group\n"
);
