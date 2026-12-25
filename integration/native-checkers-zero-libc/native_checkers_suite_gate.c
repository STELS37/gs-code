/*
 * Standalone zero-libc ELF64 unified acceptance gate for
 * integration/native-checkers-zero-libc/
 * Refactored onto shared selfhost-pure-gs/gates/gs_gate_common.h.
 */
#include "../../selfhost-pure-gs/gates/gs_gate_common.h"

#define GS_SYS_NEWFSTATAT 262
#define GS_AT_SYMLINK_NOFOLLOW 0x100
#define GS_ELOOP 40

#define MAX_MANIFEST_BYTES (1024 * 1024)
#define MAX_PATH_BYTES     4096
#define READ_CHUNK         65536
#define ELF_HDR_BUF        4096

static uint8_t g_manifest[MAX_MANIFEST_BYTES];
static uint8_t g_chunk[READ_CHUNK];
static uint8_t g_elfhdr[ELF_HDR_BUF];
static char    g_pathbuf[MAX_PATH_BYTES];

static void write_bytes(int fd, const char *s, uint64_t n) {
    if (n > 0) (void)gs_sys_write_all(fd, s, n);
}

static void my_memcpy(void *dst, const void *src, uint64_t n) {
    uint8_t *d = (uint8_t *)dst;
    const uint8_t *s = (const uint8_t *)src;
    for (uint64_t i = 0; i < n; i++) d[i] = s[i];
}

static int is_lower_hex64(const char *s, uint64_t len) {
    if (len != 64u) return 0;
    for (uint64_t i = 0; i < 64u; i++) {
        char c = s[i];
        if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return 0;
    }
    return 1;
}

static int is_safe_relpath(const char *rel, uint64_t rlen) {
    if (rlen == 0u || rel[0] == '/') return 0;
    uint64_t i = 0;
    while (i < rlen) {
        uint64_t start = i;
        while (i < rlen && rel[i] != '/') i++;
        uint64_t seg_len = i - start;
        if (seg_len == 0u) return 0;
        if (seg_len == 1u && rel[start] == '.') return 0;
        if (seg_len == 2u && rel[start] == '.' && rel[start + 1u] == '.') return 0;
        if (i < rlen) i++;
    }
    return 1;
}

static int join_path_len(const char *base, uint64_t blen, const char *rel, uint64_t rlen, char *out, uint64_t cap) {
    while (blen > 1u && base[blen - 1u] == '/') blen--;
    if (blen + 1u + rlen + 1u > cap) return 0;
    my_memcpy(out, base, blen);
    uint64_t pos = blen;
    if (!(blen == 1u && base[0] == '/')) out[pos++] = '/';
    my_memcpy(out + pos, rel, rlen);
    out[pos + rlen] = '\0';
    return 1;
}

/* Returns 0=ok, 3=symlink/non-regular, 4=missing/io, 5=bad ELF64/interp/dyn */
static int verify_entry(const char *path, const char *exp_hex, int is_elf,
                        uint64_t *out_interp, uint64_t *out_dyn) {
    uint8_t st[144];
    long rc = gs_sc4(GS_SYS_NEWFSTATAT, GS_AT_FDCWD, (long)path, (long)st, GS_AT_SYMLINK_NOFOLLOW);
    if (rc < 0) return 4;
    if ((gs_rd32(st + 24) & GS_S_IFMT) != GS_S_IFREG) return 3;

    long fd = gs_sys_openat(GS_AT_FDCWD, path, GS_O_RDONLY | GS_O_NOFOLLOW, 0);
    if (fd < 0) return (fd == -GS_ELOOP) ? 3 : 4;

    gs_sha256_ctx s;
    gs_sha256_init(&s);
    uint64_t hdr_have = 0;
    for (;;) {
        long n = gs_sys_read(fd, g_chunk, READ_CHUNK);
        if (n < 0) { (void)gs_sys_close(fd); return 4; }
        if (n == 0) break;
        if (is_elf && hdr_have < ELF_HDR_BUF) {
            uint64_t take = ELF_HDR_BUF - hdr_have;
            if (take > (uint64_t)n) take = (uint64_t)n;
            my_memcpy(g_elfhdr + hdr_have, g_chunk, take);
            hdr_have += take;
        }
        gs_sha256_update(&s, g_chunk, (uint64_t)n);
    }
    (void)gs_sys_close(fd);

    uint8_t dig[32];
    char actual[65];
    gs_sha256_final(&s, dig);
    gs_bytes_to_hex32(dig, actual);
    if (!gs_mem_eq(actual, exp_hex, 64u)) return 4;

    if (is_elf) {
        if (hdr_have < 64u) return 5;
        if (g_elfhdr[0] != 0x7fu || g_elfhdr[1] != 'E' || g_elfhdr[2] != 'L' || g_elfhdr[3] != 'F') return 5;
        if (g_elfhdr[4] != 2u || g_elfhdr[5] != 1u) return 5;
        if (gs_rd16(g_elfhdr + 18) != 62u) return 5; /* EM_X86_64 */
        uint64_t phoff = gs_rd64(g_elfhdr + 32);
        uint16_t phentsize = gs_rd16(g_elfhdr + 54);
        uint16_t phnum = gs_rd16(g_elfhdr + 56);
        if (phentsize < 56u || phnum == 0u) return 5;
        if (phoff + (uint64_t)phnum * (uint64_t)phentsize > hdr_have) return 5;
        for (uint16_t i = 0; i < phnum; i++) {
            uint32_t ptype = gs_rd32(g_elfhdr + phoff + (uint64_t)i * phentsize);
            if (ptype == 3u) (*out_interp)++; /* PT_INTERP */
            if (ptype == 2u) (*out_dyn)++;    /* PT_DYNAMIC */
        }
    }
    return 0;
}

int gs_main(int argc, char **argv) {
    const char *dir = ".";
    int has_exp_entries = 0, has_exp_elfs = 0;
    uint64_t exp_entries = 0, exp_elfs = 0;

    for (int i = 1; i < argc; i++) {
        if (gs_cstr_eq(argv[i], "--expect-entries")) {
            if (++i >= argc || !gs_parse_u64(argv[i], &exp_entries)) return 1;
            has_exp_entries = 1;
        } else if (gs_cstr_eq(argv[i], "--expect-elfs")) {
            if (++i >= argc || !gs_parse_u64(argv[i], &exp_elfs)) return 1;
            has_exp_elfs = 1;
        } else if (argv[i][0] == '-') {
            gs_write_cstr(2, "ERR unknown flag\n");
            return 1;
        } else {
            dir = argv[i];
        }
    }

    uint64_t dlen = gs_cstr_len(dir);
    if (!join_path_len(dir, dlen, "SHA256SUMS", 10u, g_pathbuf, MAX_PATH_BYTES)) return 1;

    uint8_t mst[144];
    if (gs_sc4(GS_SYS_NEWFSTATAT, GS_AT_FDCWD, (long)g_pathbuf, (long)mst, GS_AT_SYMLINK_NOFOLLOW) < 0) {
        gs_write_cstr(2, "ERR SHA256SUMS missing\n");
        return 1;
    }
    if ((gs_rd32(mst + 24) & GS_S_IFMT) != GS_S_IFREG) {
        gs_write_cstr(2, "ERR SHA256SUMS is not a regular file\n");
        return 3;
    }
    long mfd = gs_sys_openat(GS_AT_FDCWD, g_pathbuf, GS_O_RDONLY | GS_O_NOFOLLOW, 0);
    if (mfd < 0) return (mfd == -GS_ELOOP) ? 3 : 1;
    uint64_t mlen = 0;
    for (;;) {
        if (mlen >= MAX_MANIFEST_BYTES) { (void)gs_sys_close(mfd); return 1; }
        long n = gs_sys_read(mfd, g_manifest + mlen, MAX_MANIFEST_BYTES - mlen);
        if (n < 0) { (void)gs_sys_close(mfd); return 1; }
        if (n == 0) break;
        mlen += (uint64_t)n;
    }
    (void)gs_sys_close(mfd);
    if (mlen == 0u) {
        gs_write_cstr(2, "ERR empty SHA256SUMS\n");
        return 1;
    }

    uint64_t entries = 0, elfs = 0, interp_cnt = 0, dyn_cnt = 0, pos = 0;
    while (pos < mlen) {
        uint64_t eol = pos;
        while (eol < mlen && g_manifest[eol] != '\n') eol++;
        uint64_t llen = eol - pos;
        const char *line = (const char *)(g_manifest + pos);
        pos = (eol < mlen) ? (eol + 1u) : mlen;
        if (llen == 0u) continue;

        if (llen < 67u || !is_lower_hex64(line, 64u) || line[64] != ' ' || (line[65] != ' ' && line[65] != '*')) {
            gs_write_cstr(2, "ERR malformed SHA256SUMS line\n");
            return 2;
        }
        const char *rel = line + 66;
        uint64_t rlen = llen - 66u;
        if (!is_safe_relpath(rel, rlen)) {
            gs_write_cstr(2, "ERR unsafe path in SHA256SUMS\n");
            return 2;
        }
        if (!join_path_len(dir, dlen, rel, rlen, g_pathbuf, MAX_PATH_BYTES)) return 2;

        int is_elf = (rlen >= 4u && gs_mem_eq(rel + rlen - 4u, ".elf", 4u));
        int rc = verify_entry(g_pathbuf, line, is_elf, &interp_cnt, &dyn_cnt);
        if (rc != 0) {
            gs_write_cstr(2, "ERR failed entry: ");
            write_bytes(2, rel, rlen);
            gs_write_cstr(2, "\n");
            return rc;
        }
        entries++;
        if (is_elf) elfs++;
    }

    if (entries == 0u) return 1;
    if (interp_cnt != 0u || dyn_cnt != 0u) {
        gs_write_cstr(2, "ERR ELF64 not strictly zero-libc (INTERP/DYNAMIC present)\n");
        return 5;
    }
    if (has_exp_entries && entries != exp_entries) {
        gs_write_cstr(2, "ERR entry count mismatch\n");
        return 4;
    }
    if (has_exp_elfs && elfs != exp_elfs) {
        gs_write_cstr(2, "ERR elf count mismatch\n");
        return 4;
    }

    gs_write_cstr(1, "{\"status\":\"PASS\",\"sha_entries\":");
    gs_write_u64(1, entries);
    gs_write_cstr(1, ",\"elf_count\":");
    gs_write_u64(1, elfs);
    gs_write_cstr(1, ",\"interp\":");
    gs_write_u64(1, interp_cnt);
    gs_write_cstr(1, ",\"dyn_sec\":");
    gs_write_u64(1, dyn_cnt);
    gs_write_cstr(1, "}\n");
    return 0;
}

GS_GATE_ENTRY_START;
