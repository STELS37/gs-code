/*
 * gs_arena_dedup_scanner.c — Standalone Zero-Libc Evolution Dedup Scanner & ASC1 Scorecard Builder
 *
 * Linked directly with gs_rt_{fs,proc,arena,crypto}.o via:
 *   ld -static --no-dynamic-linker -s -nostdlib -e _start
 * Zero libc, zero Python, zero Node, zero shell forks, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Modes:
 *   gs_arena_dedup_scanner.elf scan-manifest <manifest.tsv> <max_dup_groups_or_neg1>
 *   gs_arena_dedup_scanner.elf build-scorecard <out.asc> <flags> <tasks> <passes> <retries> <compile_ms> <elf_bytes> <rss_kib> <tokens> <baseline_file> <payload_file>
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

#define AT_FDCWD          (-100L)
#define O_RDONLY          0L
#define O_WRONLY          1L
#define O_CREAT           0100L
#define O_TRUNC           01000L
#define ARENA_O_NOFOLLOW  0400000L
#define O_CLOEXEC         0x80000L

#define S_IFMT            0170000U
#define S_IFREG           0100000U
#define STAT_MODE_OFF     24UL
#define STAT_SIZE_OFF     48UL

#define FILE_MAX_BYTES    4194304UL /* 4 MiB cap */
#define MANIFEST_MAX      524288UL  /* 512 KiB manifest cap */
#define MAX_ENTRIES       1024UL
#define MAX_PATH_LEN      512UL
#define ASC_HDR_SIZE      128UL

typedef struct {
    u8  sha[32];
    u64 bytes;
    u32 pinned;
    u32 dup_of;   /* index of canonical entry, or self */
    u32 is_dup;
    u32 has_dup;
    u32 path_off;
    u32 path_len;
} Entry;

static u8    g_file_buf[FILE_MAX_BYTES + 1UL];
static u8    g_manifest_buf[MANIFEST_MAX + 1UL];
static char  g_path_pool[MAX_ENTRIES * 128UL];
static u64   g_path_pool_pos = 0;
static Entry g_entries[MAX_ENTRIES];
static u8    g_digest_input[MAX_ENTRIES * 32UL];

static u32 read_u32_le(const u8 *p) {
    return (u32)p[0]
         | ((u32)p[1] << 8)
         | ((u32)p[2] << 16)
         | ((u32)p[3] << 24);
}

static u64 read_u64_le(const u8 *p) {
    return (u64)read_u32_le(p) | ((u64)read_u32_le(p + 4) << 32);
}

static void write_u16_le(u8 *p, u16 v) {
    p[0] = (u8)(v & 0xFFU);
    p[1] = (u8)((v >> 8) & 0xFFU);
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

static void out_bytes(i64 fd, const char *s, u64 len) {
    (void)gs_sys_write_all(fd, s, len);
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

static i64 parse_u32_strict(const char *s, u32 *out) {
    if (!s || s[0] == '\0') return -1;
    u64 v = 0;
    for (u64 i = 0; s[i] != '\0'; i++) {
        u8 c = (u8)s[i];
        if (c < '0' || c > '9') return -1;
        v = v * 10UL + (u64)(c - '0');
        if (v > 0xFFFFFFFFUL) return -1;
    }
    *out = (u32)v;
    return 0;
}

static i64 parse_i64_limit(const char *s, i64 *out) {
    if (!s || s[0] == '\0') return -1;
    if (cstr_eq(s, "-1")) {
        *out = -1;
        return 0;
    }
    u32 u = 0;
    if (parse_u32_strict(s, &u) < 0) return -1;
    *out = (i64)u;
    return 0;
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

static i64 str_contains(const char *s, u64 slen, const char *needle) {
    u64 nlen = gs_cstr_len(needle);
    if (nlen == 0 || nlen > slen) return 0;
    for (u64 i = 0; i + nlen <= slen; i++) {
        if (gs_mem_eq((const u8 *)(s + i), (const u8 *)needle, nlen)) return 1;
    }
    return 0;
}

static i64 cmd_scan_manifest(const char *manifest_path, const char *max_dup_s) {
    i64 max_dup = -1;
    if (parse_i64_limit(max_dup_s, &max_dup) < 0) return fail("BAD_MAX_DUP", 2);

    u64 mlen = 0;
    i64 rc = read_regular_file(manifest_path, g_manifest_buf, MANIFEST_MAX, &mlen);
    if (rc == -2) return fail("MANIFEST_OPEN_OR_SYMLINK", 10);
    if (rc == -4) return fail("MANIFEST_NOT_REGULAR", 11);
    if (rc == -5) return fail("MANIFEST_TOO_LARGE", 12);
    if (rc < 0)   return fail("MANIFEST_READ_FAILED", 13);

    g_manifest_buf[mlen] = '\0';
    g_path_pool_pos = 0;
    u64 n_entries = 0;

    u64 pos = 0;
    while (pos < mlen) {
        u64 line_start = pos;
        while (pos < mlen && g_manifest_buf[pos] != '\n') pos++;
        u64 line_end = pos;
        if (pos < mlen && g_manifest_buf[pos] == '\n') pos++;
        if (line_end > line_start && g_manifest_buf[line_end - 1] == '\r') line_end--;
        if (line_end == line_start) continue;
        if (g_manifest_buf[line_start] == '#') continue;

        if (n_entries >= MAX_ENTRIES) return fail("TOO_MANY_ENTRIES", 20);

        u64 line_len = line_end - line_start;
        if (line_len < 3 || g_manifest_buf[line_start + 1] != '\t') {
            return fail("MALFORMED_MANIFEST_LINE", 21);
        }
        u8 pchar = g_manifest_buf[line_start];
        if (pchar != '0' && pchar != '1') return fail("BAD_PINNED_FLAG", 22);

        const char *p_src = (const char *)(g_manifest_buf + line_start + 2);
        u64 p_len = line_len - 2;
        if (p_len == 0 || p_len >= MAX_PATH_LEN) return fail("BAD_PATH_LEN", 23);
        if (g_path_pool_pos + p_len + 1UL > sizeof(g_path_pool)) {
            return fail("PATH_POOL_FULL", 24);
        }

        char *p_dst = g_path_pool + g_path_pool_pos;
        gs_mem_copy((u8 *)p_dst, (const u8 *)p_src, p_len);
        p_dst[p_len] = '\0';

        u64 flen = 0;
        i64 frc = read_regular_file(p_dst, g_file_buf, FILE_MAX_BYTES, &flen);
        if (frc == -2) return fail("ENTRY_OPEN_OR_SYMLINK", 30);
        if (frc == -4) return fail("ENTRY_NOT_REGULAR", 31);
        if (frc == -5) return fail("ENTRY_TOO_LARGE", 32);
        if (frc < 0)   return fail("ENTRY_READ_FAILED", 33);

        Entry *e = &g_entries[n_entries];
        gs_sha256(g_file_buf, flen, e->sha);
        gs_mem_copy(g_digest_input + n_entries * 32UL, e->sha, 32UL);
        e->bytes    = flen;
        e->pinned   = (u32)(pchar - '0');
        e->dup_of   = (u32)n_entries;
        e->is_dup   = 0;
        e->has_dup  = 0;
        e->path_off = (u32)g_path_pool_pos;
        e->path_len = (u32)p_len;

        g_path_pool_pos += p_len + 1UL;
        n_entries++;
    }

    if (n_entries == 0) return fail("EMPTY_MANIFEST", 25);

    /* Deduplicate exact SHA-256 matches, preferring evolution/catalog/ as canonical */
    u64 unique_count = 0;
    u64 dup_groups = 0;
    u64 dup_files = 0;
    u64 pinned_protected = 0;
    u64 reclaimable_bytes = 0;

    for (u64 i = 0; i < n_entries; i++) {
        Entry *ei = &g_entries[i];
        i64 match = -1;
        for (u64 j = 0; j < i; j++) {
            Entry *ej = &g_entries[j];
            if (ej->is_dup) continue;
            if (ej->bytes == ei->bytes && gs_mem_eq(ej->sha, ei->sha, 32UL)) {
                match = (i64)j;
                break;
            }
        }
        if (match < 0) {
            unique_count++;
            continue;
        }

        u64 canon_idx = (u64)match;
        u64 dup_idx = i;
        Entry *ec = &g_entries[canon_idx];
        Entry *ed = &g_entries[dup_idx];

        const char *cp = g_path_pool + ec->path_off;
        const char *dp = g_path_pool + ed->path_off;
        if (!str_contains(cp, ec->path_len, "evolution/catalog/") &&
             str_contains(dp, ed->path_len, "evolution/catalog/")) {
            /* Swap canonical preference into catalog/ */
            u64 tmp = canon_idx;
            canon_idx = dup_idx;
            dup_idx = tmp;
            ec = &g_entries[canon_idx];
            ed = &g_entries[dup_idx];
        }

        if (!ec->has_dup) {
            ec->has_dup = 1;
            dup_groups++;
        }
        ed->is_dup = 1;
        ed->dup_of = (u32)canon_idx;
        dup_files++;

        if (ec->pinned || ed->pinned) {
            pinned_protected++;
            out_str(1, "DUP action=KEEP_PINNED sha256=");
            out_hex32(1, ed->sha);
            out_str(1, " bytes=");
            out_u64_dec(1, ed->bytes);
            out_str(1, " canon=");
            out_bytes(1, g_path_pool + ec->path_off, ec->path_len);
            out_str(1, " dup=");
            out_bytes(1, g_path_pool + ed->path_off, ed->path_len);
            out_str(1, "\n");
        } else {
            reclaimable_bytes += ed->bytes;
            out_str(1, "DUP action=PRUNE_CANDIDATE sha256=");
            out_hex32(1, ed->sha);
            out_str(1, " saved_bytes=");
            out_u64_dec(1, ed->bytes);
            out_str(1, " canon=");
            out_bytes(1, g_path_pool + ec->path_off, ec->path_len);
            out_str(1, " dup=");
            out_bytes(1, g_path_pool + ed->path_off, ed->path_len);
            out_str(1, "\n");
        }
    }

    u8 corpus_digest[32];
    gs_sha256(g_digest_input, n_entries * 32UL, corpus_digest);

    out_str(1, "SCAN_OK files=");
    out_u64_dec(1, n_entries);
    out_str(1, " unique=");
    out_u64_dec(1, unique_count);
    out_str(1, " dup_groups=");
    out_u64_dec(1, dup_groups);
    out_str(1, " dup_files=");
    out_u64_dec(1, dup_files);
    out_str(1, " pinned_protected=");
    out_u64_dec(1, pinned_protected);
    out_str(1, " reclaimable_bytes=");
    out_u64_dec(1, reclaimable_bytes);
    out_str(1, " corpus_digest=");
    out_hex32(1, corpus_digest);
    out_str(1, "\n");

    if (max_dup >= 0 && (i64)dup_groups > max_dup) {
        return fail("DUP_LIMIT_EXCEEDED", 41);
    }
    return 0;
}

static i64 cmd_build_scorecard(i64 argc, char **argv) {
    if (argc != 13) return fail("USAGE_BUILD_SCORECARD", 2);
    const char *out_path = argv[2];
    u32 flags, task_count, pass_count, retry_count, compile_ms, elf_bytes, peak_rss_kib, total_tokens;
    if (parse_u32_strict(argv[3], &flags) < 0 ||
        parse_u32_strict(argv[4], &task_count) < 0 ||
        parse_u32_strict(argv[5], &pass_count) < 0 ||
        parse_u32_strict(argv[6], &retry_count) < 0 ||
        parse_u32_strict(argv[7], &compile_ms) < 0 ||
        parse_u32_strict(argv[8], &elf_bytes) < 0 ||
        parse_u32_strict(argv[9], &peak_rss_kib) < 0 ||
        parse_u32_strict(argv[10], &total_tokens) < 0) {
        return fail("BAD_NUMERIC_ARG", 50);
    }

    u64 blen = 0;
    if (read_regular_file(argv[11], g_file_buf, FILE_MAX_BYTES, &blen) < 0) {
        return fail("BASELINE_READ_FAILED", 51);
    }
    u8 baseline_sha[32];
    gs_sha256(g_file_buf, blen, baseline_sha);

    u64 plen = 0;
    if (read_regular_file(argv[12], g_file_buf, FILE_MAX_BYTES, &plen) < 0) {
        return fail("PAYLOAD_READ_FAILED", 52);
    }
    u8 payload_sha[32];
    gs_sha256(g_file_buf, plen, payload_sha);

    u8 hdr[ASC_HDR_SIZE];
    for (u64 i = 0; i < ASC_HDR_SIZE; i++) hdr[i] = 0;
    hdr[0] = 'A'; hdr[1] = 'S'; hdr[2] = 'C'; hdr[3] = '1';
    write_u16_le(hdr + 4, 1U);
    write_u16_le(hdr + 6, (u16)(flags & 0xFFFFU));
    write_u32_le(hdr + 8, task_count);
    write_u32_le(hdr + 12, pass_count);
    write_u32_le(hdr + 16, retry_count);
    write_u32_le(hdr + 20, compile_ms);
    write_u32_le(hdr + 24, elf_bytes);
    write_u32_le(hdr + 28, peak_rss_kib);
    write_u32_le(hdr + 32, total_tokens);
    write_u32_le(hdr + 36, (u32)plen);
    gs_mem_copy(hdr + 40, payload_sha, 32UL);
    gs_mem_copy(hdr + 72, baseline_sha, 32UL);

    i64 ofd = gs_sys_openat(AT_FDCWD, out_path, O_WRONLY | O_CREAT | O_TRUNC | ARENA_O_NOFOLLOW | O_CLOEXEC, 0644);
    if (ofd < 0) return fail("OUT_OPEN_FAILED", 53);
    if (gs_sys_write_all(ofd, hdr, ASC_HDR_SIZE) < 0 ||
        (plen > 0 && gs_sys_write_all(ofd, g_file_buf, plen) < 0)) {
        (void)gs_sys_close(ofd);
        return fail("OUT_WRITE_FAILED", 54);
    }
    (void)gs_sys_close(ofd);

    out_str(1, "BUILD_OK bytes=");
    out_u64_dec(1, ASC_HDR_SIZE + plen);
    out_str(1, " baseline_sha256=");
    out_hex32(1, baseline_sha);
    out_str(1, " payload_sha256=");
    out_hex32(1, payload_sha);
    out_str(1, "\n");
    return 0;
}

i64 gs_main(i64 argc, char **argv) {
    if (argc < 2) return fail("USAGE", 2);
    if (cstr_eq(argv[1], "scan-manifest") && argc == 4) {
        return cmd_scan_manifest(argv[2], argv[3]);
    }
    if (cstr_eq(argv[1], "build-scorecard")) {
        return cmd_build_scorecard(argc, argv);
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
