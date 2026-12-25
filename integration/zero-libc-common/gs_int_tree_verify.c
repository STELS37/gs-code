/* Pure-GS zero-libc directory SHA256SUMS + ELF64 + zero-Python cutover verifier.
 * Reuses integration/zero-libc-common/gs_int_common.h (O_NOFOLLOW=0400000, gs_sha256,
 * gs_ct_eq, gs_audit_elf64_file). Replaces legacy verify_parity.py / verify_gate.py
 * / verify_*_contract.py scripts across integration/ subtrees.
 */
#include "gs_int_common.h"

static uint8_t g_manifest[65536];
static uint8_t g_filebuf[524288];

static int ends_with(const char *s, uint64_t slen, const char *suf) {
    uint64_t n = c_strlen(suf);
    if (slen < n) return 0;
    for (uint64_t i = 0; i < n; i++) {
        if (s[slen - n + i] != suf[i]) return 0;
    }
    return 1;
}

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

static int join_path(char *dst, uint64_t cap, const char *dir, const char *name, uint64_t nlen) {
    uint64_t p = 0;
    for (uint64_t i = 0; dir[i] && p + 2 < cap; i++) dst[p++] = dir[i];
    if (p > 0 && dst[p - 1] != '/' && p + 2 < cap) dst[p++] = '/';
    for (uint64_t i = 0; i < nlen && p + 1 < cap; i++) dst[p++] = name[i];
    if (p + 1 >= cap) return 0;
    dst[p] = '\0';
    return 1;
}

static int verify_manifest_dir(const char *dir) {
    char mpath[1024];
    if (!join_path(mpath, sizeof(mpath), dir, "SHA256SUMS", 10)) return 2;

    int64_t fd = gs_open_nofollow_ro(mpath);
    if (fd < 0) {
        print_err("ERR_OPEN_SHA256SUMS "); print_err(mpath); print_err("\n");
        return 3;
    }
    uint64_t mlen = 0;
    while (mlen + 1 < sizeof(g_manifest)) {
        int64_t r = gs_sys_read(fd, g_manifest + mlen, sizeof(g_manifest) - 1 - mlen);
        if (r < 0) { (void)gs_sys_close(fd); return 4; }
        if (r == 0) break;
        mlen += (uint64_t)r;
    }
    (void)gs_sys_close(fd);
    g_manifest[mlen] = '\0';

    uint64_t ok = 0, elf_ok = 0, py_bad = 0, fail = 0, pos = 0;
    while (pos < mlen) {
        uint64_t end = pos;
        while (end < mlen && g_manifest[end] != '\n') end++;
        uint64_t llen = end - pos;
        if (llen > 0 && g_manifest[pos + llen - 1] == '\r') llen--;
        if (llen >= 67 && g_manifest[pos + 64] == ' ' &&
            (g_manifest[pos + 65] == ' ' || g_manifest[pos + 65] == '*')) {
            uint8_t exp[32], got[32];
            if (!parse_hex32((const char *)(g_manifest + pos), exp)) {
                fail++;
                pos = end + 1;
                continue;
            }
            const char *name = (const char *)(g_manifest + pos + 66);
            uint64_t nlen = llen - 66;
            if (ends_with(name, nlen, ".py")) {
                py_bad++;
                fail++;
                pos = end + 1;
                continue;
            }
            char full[1024];
            if (!join_path(full, sizeof(full), dir, name, nlen)) {
                fail++;
                pos = end + 1;
                continue;
            }
            if (!hash_file_nofollow(full, got) || gs_ct_eq(exp, got, 32) != 1) {
                print_err("ERR_HASH "); print_err(full); print_err("\n");
                fail++;
                pos = end + 1;
                continue;
            }
            if (ends_with(name, nlen, ".elf")) {
                int interp = 0, dyn = 0, nx_ok = 0;
                if (gs_audit_elf64_file(full, &interp, &dyn, &nx_ok) != 0) {
                    print_err("ERR_ELF64 "); print_err(full); print_err("\n");
                    fail++;
                    pos = end + 1;
                    continue;
                }
                elf_ok++;
            }
            ok++;
        } else if (llen > 0) {
            fail++;
        }
        pos = end + 1;
    }

    if (ok > 0 && fail == 0 && py_bad == 0) {
        print_str("GS_INT_TREE_OK dir="); print_str(dir);
        print_str(" sha_ok="); print_u64(ok);
        print_str(" elf_ok="); print_u64(elf_ok);
        print_str(" py_entries=0\n");
        return 0;
    }
    print_err("GS_INT_TREE_FAIL dir="); print_err(dir);
    print_err(" py_bad=");
    print_err(py_bad > 0 ? "nonzero" : "0");
    print_err("\n");
    return 1;
}

static int run_selftest(void) {
    int pass = 0;
    if (O_NOFOLLOW_VAL == 0x20000L) pass++;

    uint8_t d1[32], d2[32];
    gs_sha256((const uint8_t *)"", 0, d1);
    gs_sha256((const uint8_t *)"abc", 3, d2);
    if (d1[0] == 0xe3 && d1[1] == 0xb0 && d1[31] == 0x55 &&
        d2[0] == 0xba && d2[1] == 0x78 && d2[31] == 0xad &&
        gs_ct_eq(d1, d1, 32) == 1 && gs_ct_eq(d1, d2, 32) == 0) pass++;

    if (ends_with("verify_parity.py", 16, ".py") &&
        ends_with("gate.elf", 8, ".elf") &&
        !ends_with("gate.elf", 8, ".py")) pass++;

    /* Negative fail-closed: nonexistent directory must fail non-zero */
    if (verify_manifest_dir("/nonexistent-gs-tree-verify") != 0) pass++;

    if (pass == 4) {
        print_str("GS_INT_TREE_VERIFY_SELFTEST PASS 4/4 O_NOFOLLOW=0400000 sha256=OK ct_eq=OK neg=OK\n");
        return 0;
    }
    print_err("GS_INT_TREE_VERIFY_SELFTEST FAIL\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && c_streq(argv[1], "--selftest")) return run_selftest();
    if (argc >= 3 && c_streq(argv[1], "--verify-tree")) {
        int fail = 0;
        for (int i = 2; i < argc; i++) {
            if (verify_manifest_dir(argv[i]) != 0) fail++;
        }
        return fail == 0 ? 0 : 1;
    }
    print_err("USAGE: gs_int_tree_verify.elf --selftest | --verify-tree <dir>...\n");
    return 2;
}

GS_ENTRY_START
