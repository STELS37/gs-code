/*
 * gs_gso_linker_core.c — Standalone Zero-Libc .gso v1 Multi-Chunk Linker Core
 *
 * Linked directly with gs_rt_{fs,proc,arena,crypto}.o via:
 *   ld -static --no-dynamic-linker -s -nostdlib -e _start
 * Zero libc, zero Python, zero Node, zero shell forks, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Usage:
 *   gs_gso_linker_core.elf link <manifest.txt> <out.bin> <expected_abi_epoch> [base_vaddr_dec]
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
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

/* Runtime imports: gs_rt_arena.s */
extern void gs_mem_copy(u8 *dst, const u8 *src, u64 len);
extern i64 gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64 gs_cstr_len(const char *s);

/* Runtime imports: gs_rt_crypto.s */
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD            (-100L)
#define O_RDONLY            0L
#define O_WRONLY            1L
#define O_CREAT             0100L
#define O_TRUNC             01000L
#define GSO_O_NOFOLLOW      0400000L  /* Linux x86_64 octal */
#define O_CLOEXEC           0x80000L

#define S_IFMT              0170000U
#define S_IFREG             0100000U
#define STAT_MODE_OFF       24UL
#define STAT_SIZE_OFF       48UL

#define GSO_HDR_SIZE        160UL
#define GSO_RELOC_SIZE      16UL
#define GSO_MAX_CHUNK_BYTES 4194304UL /* 4 MiB CAS entry cap */
#define GSO_VERSION         1U

#define GSO_FLAG_HAS_RELOCS 0x0001U
#define GSO_FLAG_IS_ENTRY   0x0002U
#define GSO_FLAG_PURE_LEAF  0x0004U
#define GSO_FLAGS_ALLOWED   0x0007U

#define GSO_RELOC_REL32_CALL_FN 1U
#define GSO_RELOC_REL32_RODATA  2U
#define GSO_RELOC_ABS64_FN      3U

#define GSL_HDR_SIZE        32UL
#define GSL_MAX_CHUNKS      256UL
#define GSL_MAX_MANIFEST    65536UL
#define GSL_MAX_CODE_BYTES  2097152UL
#define GSL_MAX_CONST_BYTES 2097152UL
#define GSL_MAX_RELOCS      4096UL

typedef struct {
    u32 fn_id;
    u32 code_off;
    u32 code_len;
    u32 const_off;
    u32 const_len;
    u16 flags;
    u16 _pad;
} ChunkMeta;

typedef struct {
    u32 chunk_idx;
    u32 patch_off;
    u16 kind;
    u16 reserved;
    u32 target_id;
    i32 addend;
} RelocItem;

static u8 g_manifest_buf[GSL_MAX_MANIFEST + 1UL];
static u8 g_chunk_buf[GSO_MAX_CHUNK_BYTES];
static u8 g_out_hdr[GSL_HDR_SIZE];
static u8 g_out_code[GSL_MAX_CODE_BYTES];
static u8 g_out_const[GSL_MAX_CONST_BYTES];
static u8 g_hash_tmp[GSL_HDR_SIZE + GSL_MAX_CODE_BYTES + GSL_MAX_CONST_BYTES];

static ChunkMeta g_chunks[GSL_MAX_CHUNKS];
static RelocItem g_relocs[GSL_MAX_RELOCS];

static u16 read_u16_le(const u8 *p) {
    return (u16)((u16)p[0] | ((u16)p[1] << 8));
}

static u32 read_u32_le(const u8 *p) {
    return (u32)p[0]
         | ((u32)p[1] << 8)
         | ((u32)p[2] << 16)
         | ((u32)p[3] << 24);
}

static i32 read_i32_le(const u8 *p) {
    return (i32)read_u32_le(p);
}

static void write_u32_le(u8 *p, u32 v) {
    p[0] = (u8)(v & 0xFFU);
    p[1] = (u8)((v >> 8) & 0xFFU);
    p[2] = (u8)((v >> 16) & 0xFFU);
    p[3] = (u8)((v >> 24) & 0xFFU);
}

static void write_u64_le(u8 *p, u64 v) {
    write_u32_le(p, (u32)(v & 0xFFFFFFFFUL));
    write_u32_le(p + 4, (u32)((v >> 32) & 0xFFFFFFFFUL));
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

static i64 parse_u64_strict(const char *s, u64 *out) {
    if (!s || s[0] == '\0') return -1;
    u64 val = 0;
    for (u64 i = 0; s[i] != '\0'; i++) {
        u8 c = (u8)s[i];
        if (c < '0' || c > '9') return -1;
        u64 d = (u64)(c - '0');
        if (val > (0xFFFFFFFFFFFFFFFFUL - d) / 10UL) return -1;
        val = val * 10UL + d;
    }
    *out = val;
    return 0;
}

static i64 cstr_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}

static i64 read_regular_nofollow(const char *path, u8 *dst, u64 min_bytes, u64 max_bytes, u64 *out_size) {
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

    if (size < min_bytes) {
        (void)gs_sys_close(fd);
        return -13;
    }
    if (size > max_bytes) {
        (void)gs_sys_close(fd);
        return -14;
    }

    u64 total = 0;
    while (total < size) {
        i64 n = gs_sys_read(fd, dst + total, size - total);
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

static i64 find_chunk_by_fn_id(u64 chunk_count, u32 fn_id) {
    for (u64 i = 0; i < chunk_count; i++) {
        if (g_chunks[i].fn_id == fn_id) return (i64)i;
    }
    return -1;
}

static i64 cmd_link(const char *manifest_path, const char *out_path, const char *epoch_str, const char *base_str) {
    u64 epoch_u64 = 0;
    if (parse_u64_strict(epoch_str, &epoch_u64) != 0 || epoch_u64 > 0xFFFFFFFFUL) {
        return fail("BAD_EPOCH_ARG", 2);
    }
    u32 expected_epoch = (u32)epoch_u64;

    u64 base_vaddr = 0x400000UL;
    if (base_str != (const char *)0) {
        if (parse_u64_strict(base_str, &base_vaddr) != 0) {
            return fail("BAD_BASE_ARG", 2);
        }
    }

    u64 man_size = 0;
    i64 mrc = read_regular_nofollow(manifest_path, g_manifest_buf, 1UL, GSL_MAX_MANIFEST, &man_size);
    if (mrc == -10) return fail("MANIFEST_OPEN_OR_SYMLINK", 10);
    if (mrc == -12) return fail("MANIFEST_NOT_REGULAR", 12);
    if (mrc == -13) return fail("MANIFEST_EMPTY", 13);
    if (mrc == -14) return fail("MANIFEST_TOO_LARGE", 14);
    if (mrc != 0)   return fail("MANIFEST_READ_FAILED", 15);
    g_manifest_buf[man_size] = '\0';

    u64 chunk_count = 0;
    u64 reloc_count = 0;
    u64 total_code = 0;
    u64 total_const = 0;
    u32 entry_fn_id = 0;

    /* Pass 1: parse manifest, validate each .gso chunk, copy code & const */
    u64 pos = 0;
    while (pos < man_size) {
        while (pos < man_size && (g_manifest_buf[pos] == ' ' || g_manifest_buf[pos] == '\t' || g_manifest_buf[pos] == '\r' || g_manifest_buf[pos] == '\n')) {
            pos++;
        }
        if (pos >= man_size) break;
        if (g_manifest_buf[pos] == '#') {
            while (pos < man_size && g_manifest_buf[pos] != '\n') pos++;
            continue;
        }
        u64 line_start = pos;
        while (pos < man_size && g_manifest_buf[pos] != '\n' && g_manifest_buf[pos] != '\r') pos++;
        u64 line_end = pos;
        while (line_end > line_start && (g_manifest_buf[line_end - 1] == ' ' || g_manifest_buf[line_end - 1] == '\t')) {
            line_end--;
        }
        g_manifest_buf[line_end] = '\0';
        if (pos < man_size) pos++;
        const char *chunk_path = (const char *)(g_manifest_buf + line_start);

        if (chunk_count >= GSL_MAX_CHUNKS) return fail("TOO_MANY_CHUNKS", 16);

        u64 csize = 0;
        i64 crc = read_regular_nofollow(chunk_path, g_chunk_buf, GSO_HDR_SIZE, GSO_MAX_CHUNK_BYTES, &csize);
        if (crc == -10) return fail("CHUNK_OPEN_OR_SYMLINK", 10);
        if (crc == -12) return fail("CHUNK_NOT_REGULAR", 12);
        if (crc == -13) return fail("CHUNK_TRUNCATED_HEADER", 13);
        if (crc == -14) return fail("CHUNK_CAS_OVERSIZE_4MIB", 14);
        if (crc != 0)   return fail("CHUNK_READ_FAILED", 15);

        const u8 *hdr = g_chunk_buf;
        if (hdr[0] != 'G' || hdr[1] != 'S' || hdr[2] != 'O' || hdr[3] != '1') return fail("BAD_MAGIC", 20);
        if (read_u16_le(hdr + 0x04) != GSO_VERSION) return fail("BAD_VERSION", 21);
        u16 flags = read_u16_le(hdr + 0x06);
        if ((flags & (u16)(~GSO_FLAGS_ALLOWED)) != 0) return fail("BAD_FLAGS", 22);
        if (read_u32_le(hdr + 0x08) != expected_epoch) return fail("ABI_EPOCH_MISMATCH", 23);

        u32 fn_id     = read_u32_le(hdr + 0x0C);
        u32 code_len  = read_u32_le(hdr + 0x90);
        u32 reloc_len = read_u32_le(hdr + 0x94);
        u32 const_len = read_u32_le(hdr + 0x98);

        u64 payload_len = (u64)code_len + (u64)reloc_len + (u64)const_len;
        if (payload_len > GSO_MAX_CHUNK_BYTES - GSO_HDR_SIZE) return fail("PAYLOAD_OVERFLOW", 24);
        if (GSO_HDR_SIZE + payload_len != csize) return fail("SIZE_MISMATCH", 25);
        if ((reloc_len % GSO_RELOC_SIZE) != 0) return fail("RELOC_MISALIGNED", 26);
        if (reloc_len > 0 && (flags & GSO_FLAG_HAS_RELOCS) == 0) return fail("RELOC_FLAG_MISSING", 27);
        if (reloc_len == 0 && (flags & GSO_FLAG_HAS_RELOCS) != 0) return fail("RELOC_FLAG_SPURIOUS", 28);

        u8 digest[32];
        gs_sha256(g_chunk_buf + GSO_HDR_SIZE, payload_len, digest);
        if (gs_mem_eq(digest, hdr + 0x70, 32UL) != 1) return fail("PAYLOAD_SHA256_MISMATCH", 40);

        if (find_chunk_by_fn_id(chunk_count, fn_id) >= 0) return fail("DUPLICATE_FN_ID", 33);

        if (total_code + (u64)code_len > GSL_MAX_CODE_BYTES) return fail("OUT_CODE_OVERFLOW", 41);
        if (total_const + (u64)const_len > GSL_MAX_CONST_BYTES) return fail("OUT_CONST_OVERFLOW", 42);

        ChunkMeta *cm = &g_chunks[chunk_count];
        cm->fn_id = fn_id;
        cm->code_off = (u32)total_code;
        cm->code_len = code_len;
        cm->const_off = (u32)total_const;
        cm->const_len = const_len;
        cm->flags = flags;
        cm->_pad = 0;

        if ((flags & GSO_FLAG_IS_ENTRY) != 0 && entry_fn_id == 0) {
            entry_fn_id = fn_id;
        }

        if (code_len > 0) {
            gs_mem_copy(g_out_code + total_code, g_chunk_buf + GSO_HDR_SIZE, (u64)code_len);
        }
        const u8 *reloc_base = g_chunk_buf + GSO_HDR_SIZE + (u64)code_len;
        u64 n_rel = (u64)reloc_len / GSO_RELOC_SIZE;
        for (u64 r = 0; r < n_rel; r++) {
            if (reloc_count >= GSL_MAX_RELOCS) return fail("TOO_MANY_RELOCS", 43);
            const u8 *rp = reloc_base + r * GSO_RELOC_SIZE;
            RelocItem *ri = &g_relocs[reloc_count++];
            ri->chunk_idx = (u32)chunk_count;
            ri->patch_off = read_u32_le(rp + 0x00);
            ri->kind      = read_u16_le(rp + 0x04);
            ri->reserved  = read_u16_le(rp + 0x06);
            ri->target_id = read_u32_le(rp + 0x08);
            ri->addend    = read_i32_le(rp + 0x0C);
        }
        if (const_len > 0) {
            gs_mem_copy(g_out_const + total_const, reloc_base + (u64)reloc_len, (u64)const_len);
        }

        total_code += (u64)code_len;
        total_const += (u64)const_len;
        chunk_count++;
    }

    if (chunk_count == 0) return fail("MANIFEST_NO_CHUNKS", 13);

    /* Pass 2: resolve & apply relocations */
    for (u64 i = 0; i < reloc_count; i++) {
        const RelocItem *ri = &g_relocs[i];
        if (ri->reserved != 0) return fail("RELOC_RESERVED_NONZERO", 30);

        const ChunkMeta *src = &g_chunks[ri->chunk_idx];
        i64 tidx = find_chunk_by_fn_id(chunk_count, ri->target_id);
        if (tidx < 0) return fail("UNRESOLVED_SYMBOL", 34);
        const ChunkMeta *tgt = &g_chunks[tidx];

        u64 site_off = (u64)src->code_off + (u64)ri->patch_off;
        if (ri->kind == GSO_RELOC_REL32_CALL_FN) {
            if ((u64)ri->patch_off + 4UL > (u64)src->code_len) return fail("RELOC_OOB", 31);
            i64 disp = (i64)tgt->code_off + (i64)ri->addend - (i64)(site_off + 4UL);
            if (disp < -2147483648LL || disp > 2147483647LL) return fail("RELOC_DISP_OVERFLOW", 35);
            write_u32_le(g_out_code + site_off, (u32)(i32)disp);
        } else if (ri->kind == GSO_RELOC_REL32_RODATA) {
            if ((u64)ri->patch_off + 4UL > (u64)src->code_len) return fail("RELOC_OOB", 31);
            u64 target_off = total_code + (u64)tgt->const_off;
            i64 disp = (i64)target_off + (i64)ri->addend - (i64)(site_off + 4UL);
            if (disp < -2147483648LL || disp > 2147483647LL) return fail("RELOC_DISP_OVERFLOW", 35);
            write_u32_le(g_out_code + site_off, (u32)(i32)disp);
        } else if (ri->kind == GSO_RELOC_ABS64_FN) {
            if ((u64)ri->patch_off + 8UL > (u64)src->code_len) return fail("RELOC_OOB", 31);
            u64 addr = (u64)((i64)(base_vaddr + (u64)tgt->code_off) + (i64)ri->addend);
            write_u64_le(g_out_code + site_off, addr);
        } else {
            return fail("RELOC_BAD_KIND", 32);
        }
    }

    /* Assemble deterministic GSL1 bundle */
    g_out_hdr[0] = 'G'; g_out_hdr[1] = 'S'; g_out_hdr[2] = 'L'; g_out_hdr[3] = '1';
    write_u32_le(g_out_hdr + 0x04, 1U);
    write_u32_le(g_out_hdr + 0x08, expected_epoch);
    write_u32_le(g_out_hdr + 0x0C, (u32)chunk_count);
    write_u32_le(g_out_hdr + 0x10, (u32)total_code);
    write_u32_le(g_out_hdr + 0x14, (u32)total_const);
    write_u32_le(g_out_hdr + 0x18, (u32)reloc_count);
    write_u32_le(g_out_hdr + 0x1C, entry_fn_id);

    u64 total_out = GSL_HDR_SIZE + total_code + total_const;
    gs_mem_copy(g_hash_tmp, g_out_hdr, GSL_HDR_SIZE);
    if (total_code > 0) gs_mem_copy(g_hash_tmp + GSL_HDR_SIZE, g_out_code, total_code);
    if (total_const > 0) gs_mem_copy(g_hash_tmp + GSL_HDR_SIZE + total_code, g_out_const, total_const);

    u8 out_sha[32];
    gs_sha256(g_hash_tmp, total_out, out_sha);

    i64 ofd = gs_sys_openat(AT_FDCWD, out_path, O_WRONLY | O_CREAT | O_TRUNC | GSO_O_NOFOLLOW | O_CLOEXEC, 0644L);
    if (ofd < 0) return fail("OUT_OPEN_OR_SYMLINK", 50);
    if (gs_sys_write_all(ofd, g_hash_tmp, total_out) < 0) {
        (void)gs_sys_close(ofd);
        return fail("OUT_WRITE_FAILED", 51);
    }
    (void)gs_sys_close(ofd);

    u8 hex[64];
    gs_hex_encode(out_sha, 32UL, hex);
    out_str(1, "OK chunks=");
    out_u64_dec(1, chunk_count);
    out_str(1, " code=");
    out_u64_dec(1, total_code);
    out_str(1, " const=");
    out_u64_dec(1, total_const);
    out_str(1, " relocs=");
    out_u64_dec(1, reloc_count);
    out_str(1, " sha256=");
    (void)gs_sys_write_all(1, hex, 64UL);
    out_str(1, " bytes=");
    out_u64_dec(1, total_out);
    out_str(1, "\n");
    return 0;
}

i64 gsl_main(i64 argc, char **argv) {
    if (argc != 5 && argc != 6) {
        return fail("USAGE_ARGC", 2);
    }
    if (cstr_eq(argv[1], "link") == 1) {
        const char *base_str = (argc == 6) ? argv[5] : (const char *)0;
        return cmd_link(argv[2], argv[3], argv[4], base_str);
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
    "  call gsl_main\n"
    "  mov %rax, %rdi\n"
    "  call gs_sys_exit_group\n"
);
