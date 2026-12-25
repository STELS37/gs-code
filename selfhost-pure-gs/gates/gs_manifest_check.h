/*
 * gs_manifest_check.h — Single-source-of-truth zero-libc SHA256SUMS verifier.
 *
 * Eliminates duplicate hardcoded (size, sha256) pin tables across suite gates.
 * Expects the including TU to provide:
 *   u8, u32, u64, i64
 *   gs_sys_openat, gs_sys_fstat, gs_sys_read, gs_sys_close
 *   gs_sha256, gs_hex_encode, gs_mem_eq, gs_cstr_len
 *
 * Return codes:
 *    0 : verified exact 64-hex SHA-256 match against <dir>/SHA256SUMS
 *  -20 : SHA-256 digest mismatch (tampered file)
 *  -21 : <dir>/SHA256SUMS missing or symlink (O_NOFOLLOW)
 *  -22 : <dir>/SHA256SUMS invalid stat / unreadable / exceeds buffer
 *  -23 : target basename not found in <dir>/SHA256SUMS
 *  -24 : path buffer overflow
 */
#ifndef GS_MANIFEST_CHECK_H
#define GS_MANIFEST_CHECK_H

#ifndef GS_MC_AT_FDCWD
#define GS_MC_AT_FDCWD   (-100)
#endif
#ifndef GS_MC_O_RDONLY
#define GS_MC_O_RDONLY   0
#endif
#ifndef GS_MC_O_NOFOLLOW
#define GS_MC_O_NOFOLLOW 0400000
#endif

static inline int gs_mc_is_hex(u8 c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
}

static inline u32 gs_mc_rd32(const u8 *p) {
    return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
}

static inline u64 gs_mc_rd64(const u8 *p) {
    return (u64)gs_mc_rd32(p) | ((u64)gs_mc_rd32(p + 4) << 32);
}

static inline int gs_manifest_lookup_sha256(
    const char *full_path,
    u8 *mbuf,
    u64 mbuf_cap,
    char out_hex[65]
) {
    u64 plen = gs_cstr_len(full_path);
    if (plen == 0 || plen >= 480) return -24;

    u64 slash = 0;
    int has_slash = 0;
    for (u64 i = 0; i < plen; i++) {
        if (full_path[i] == '/') { slash = i; has_slash = 1; }
    }
    const char *base = has_slash ? (full_path + slash + 1) : full_path;
    u64 blen = gs_cstr_len(base);
    if (blen == 0) return -24;

    char mpath[512];
    u64 pos = 0;
    if (has_slash) {
        if (slash == 0) {
            mpath[pos++] = '/';
        } else {
            for (u64 i = 0; i < slash; i++) mpath[pos++] = full_path[i];
            mpath[pos++] = '/';
        }
    }
    static const char k_sums[] = "SHA256SUMS";
    for (u64 i = 0; i < 10; i++) mpath[pos++] = k_sums[i];
    mpath[pos] = 0;

    i64 fd = gs_sys_openat(GS_MC_AT_FDCWD, mpath, GS_MC_O_RDONLY | GS_MC_O_NOFOLLOW, 0);
    if (fd < 0) return -21;

    u8 st[144];
    if (gs_sys_fstat(fd, st) < 0) { (void)gs_sys_close(fd); return -22; }
    u32 st_mode = gs_mc_rd32(st + 24);
    i64 st_size = (i64)gs_mc_rd64(st + 48);
    if ((st_mode & 0170000U) != 0100000U) { (void)gs_sys_close(fd); return -21; }
    if (st_size <= 0 || (u64)st_size >= mbuf_cap) { (void)gs_sys_close(fd); return -22; }

    u64 got = 0;
    while (got < (u64)st_size) {
        i64 n = gs_sys_read(fd, mbuf + got, (u64)st_size - got);
        if (n <= 0) break;
        got += (u64)n;
    }
    (void)gs_sys_close(fd);
    if (got != (u64)st_size) return -22;
    mbuf[got] = 0;

    u64 i = 0;
    int found = 0;
    while (i < got) {
        u64 nl = i;
        while (nl < got && mbuf[nl] != '\n') nl++;
        u64 line_len = nl - i;
        /* Strip trailing CR */
        if (line_len > 0 && mbuf[i + line_len - 1] == '\r') line_len--;
        /* Format: <64-hex>  <filename>  or  <64-hex> *<filename> */
        if (line_len > 66 && mbuf[i + 64] == ' ' && (mbuf[i + 65] == ' ' || mbuf[i + 65] == '*')) {
            int hex_ok = 1;
            for (u64 k = 0; k < 64; k++) {
                if (!gs_mc_is_hex(mbuf[i + k])) { hex_ok = 0; break; }
            }
            if (hex_ok) {
                const u8 *name = mbuf + i + 66;
                u64 nlen = line_len - 66;
                /* Allow leading "./" in manifest entry */
                if (nlen >= 2 && name[0] == '.' && name[1] == '/') {
                    name += 2;
                    nlen -= 2;
                }
                if (nlen == blen && gs_mem_eq(name, (const u8 *)base, blen)) {
                    for (u64 k = 0; k < 64; k++) out_hex[k] = (char)mbuf[i + k];
                    out_hex[64] = 0;
                    found++;
                }
            }
        }
        i = nl + 1;
    }
    return (found == 1) ? 0 : -23;
}

static inline int gs_manifest_verify_file(
    const char *full_path,
    const u8 *file_buf,
    u64 file_len,
    u8 *mbuf,
    u64 mbuf_cap
) {
    char exp_hex[65];
    int rc = gs_manifest_lookup_sha256(full_path, mbuf, mbuf_cap, exp_hex);
    if (rc != 0) return rc;
    u8 digest[32], got_hex[65];
    gs_sha256(file_buf, file_len, digest);
    gs_hex_encode(digest, 32, got_hex);
    got_hex[64] = 0;
    return gs_mem_eq(got_hex, (const u8 *)exp_hex, 64) ? 0 : -20;
}

#endif /* GS_MANIFEST_CHECK_H */
