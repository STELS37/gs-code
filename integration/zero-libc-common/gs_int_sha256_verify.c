/* Pure-GS zero-libc SHA256SUMS verifier with O_NOFOLLOW=0400000 and constant-time compare. */
#include "gs_int_common.h"

static uint8_t g_manifest[65536];
static uint8_t g_filebuf[262144];

static int hash_file_nofollow(const char *path, uint8_t out[32]) {
    int64_t fd = gs_open_nofollow_ro(path);
    if (fd < 0) return 0;
    uint64_t total = 0;
    while (total < sizeof(g_filebuf)) {
        int64_t r = gs_sys_read(fd, g_filebuf + total, sizeof(g_filebuf) - total);
        if (r < 0) { (void)gs_sys_close(fd); return 0; }
        if (r == 0) break;
        total += (uint64_t)r;
    }
    (void)gs_sys_close(fd);
    if (total == sizeof(g_filebuf)) return 0; /* fail closed on oversized file */
    gs_sha256(g_filebuf, total, out);
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc != 2) { print_err("ERR_ARGC\n"); return 2; }
    const char *mpath = argv[1];
    int64_t fd = gs_open_nofollow_ro(mpath);
    if (fd < 0) { print_err("ERR_OPEN_NOFOLLOW\n"); return 3; }
    uint64_t mlen = 0;
    while (mlen + 1 < sizeof(g_manifest)) {
        int64_t r = gs_sys_read(fd, g_manifest + mlen, sizeof(g_manifest) - 1 - mlen);
        if (r < 0) { (void)gs_sys_close(fd); print_err("ERR_READ\n"); return 4; }
        if (r == 0) break;
        mlen += (uint64_t)r;
    }
    (void)gs_sys_close(fd);
    g_manifest[mlen] = '\0';

    /* Extract directory prefix of manifest */
    char dir[512];
    uint64_t last_slash = 0;
    int has_slash = 0;
    for (uint64_t i = 0; mpath[i]; i++) if (mpath[i] == '/') { last_slash = i; has_slash = 1; }
    uint64_t dlen = 0;
    if (has_slash) {
        for (uint64_t i = 0; i <= last_slash && dlen + 1 < sizeof(dir); i++) dir[dlen++] = mpath[i];
    }
    dir[dlen] = '\0';

    uint64_t ok = 0, fail = 0, pos = 0;
    while (pos < mlen) {
        uint64_t end = pos;
        while (end < mlen && g_manifest[end] != '\n') end++;
        uint64_t llen = end - pos;
        if (llen > 0 && g_manifest[pos + llen - 1] == '\r') llen--;
        if (llen >= 67 && (g_manifest[pos + 64] == ' ' && (g_manifest[pos + 65] == ' ' || g_manifest[pos + 65] == '*'))) {
            uint8_t exp[32], got[32];
            if (!parse_hex32((const char *)(g_manifest + pos), exp)) { fail++; pos = end + 1; continue; }
            char full[1024];
            uint64_t fl = 0;
            for (uint64_t i = 0; i < dlen && fl + 1 < sizeof(full); i++) full[fl++] = dir[i];
            for (uint64_t i = 66; i < llen && fl + 1 < sizeof(full); i++) full[fl++] = (char)g_manifest[pos + i];
            full[fl] = '\0';
            if (hash_file_nofollow(full, got) && gs_ct_eq(exp, got, 32) == 1) ok++;
            else fail++;
        } else if (llen > 0) {
            fail++;
        }
        pos = end + 1;
    }

    if (ok > 0 && fail == 0) {
        print_str("SHA256SUMS_OK="); print_u64(ok); print_ch('\n');
        return 0;
    }
    print_err("SHA256SUMS_FAIL ok="); print_err(fail > 0 ? "partial\n" : "empty\n");
    return 1;
}

GS_ENTRY_START
