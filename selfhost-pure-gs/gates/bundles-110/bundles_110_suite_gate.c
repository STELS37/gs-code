#include "../gs_gate_common.h"

/* Unified zero-libc ELF64 acceptance gate for all 110 pure-GS core bundles
 * under selfhost-pure-gs/cores-bundle-1..110.
 * Refactored onto shared gs_gate_common.h (O_NOFOLLOW=0400000 enforced).
 */

#define BUNDLE_COUNT 110u

static int build_bundle_dir(const char *root, uint64_t idx, char *out, uint64_t cap) {
    const char *mid = "cores-bundle-";
    uint64_t lr = gs_cstr_len(root);
    uint64_t lm = gs_cstr_len(mid);
    char num[32];
    uint64_t ln = gs_u64_to_buf(idx, num);
    if (lr + 1u + lm + ln + 1u > cap) return 0;
    uint64_t p = 0;
    for (uint64_t i = 0; i < lr; i++) out[p++] = root[i];
    if (p > 0 && out[p - 1u] != '/') out[p++] = '/';
    for (uint64_t i = 0; i < lm; i++) out[p++] = mid[i];
    for (uint64_t i = 0; i < ln; i++) out[p++] = num[i];
    out[p] = '\0';
    return 1;
}

static uint8_t SUMS_BUF[32768];
static uint8_t FILE_BUF[65536];

static int verify_file_sha256(const char *path, const char *exp_hex, int is_elf) {
    int64_t total = gs_read_file_nofollow(path, FILE_BUF, sizeof(FILE_BUF));
    if (total < 0) return 191;
    if (is_elf && !gs_elf64_check_static(FILE_BUF, (uint64_t)total)) return 192;
    char hex[65];
    gs_sha256_hex(FILE_BUF, (uint64_t)total, hex);
    if (!gs_cstr_eq(hex, exp_hex)) return 193;
    if (is_elf && gs_exec_selftest_rc(path, 1, 0) != 0) return 194;
    return 0;
}

static int verify_bundle(const char *root, uint64_t idx, uint64_t *out_files, uint64_t *out_elfs) {
    char bdir[512], spath[512], fpath[512];
    if (!build_bundle_dir(root, idx, bdir, sizeof(bdir))) return 191;
    if (!gs_join_path(bdir, "SHA256SUMS", spath, sizeof(spath))) return 191;

    int64_t slen_i = gs_read_file_nofollow(spath, SUMS_BUF, sizeof(SUMS_BUF) - 1u);
    if (slen_i <= 0) return 191;
    uint64_t slen = (uint64_t)slen_i;
    SUMS_BUF[slen] = '\0';

    uint64_t pos = 0, files = 0, elfs = 0;
    while (pos < slen) {
        while (pos < slen && (SUMS_BUF[pos] == '\n' || SUMS_BUF[pos] == '\r')) pos++;
        if (pos >= slen) break;
        uint64_t start = pos;
        while (pos < slen && SUMS_BUF[pos] != '\n' && SUMS_BUF[pos] != '\r') pos++;
        uint64_t llen = pos - start;
        if (llen < 67u) return 191;
        char exp_hex[65];
        for (int i = 0; i < 64; i++) {
            char c = (char)SUMS_BUF[start + (uint64_t)i];
            if (!gs_is_hex(c)) return 191;
            exp_hex[i] = gs_to_lower_hex(c);
        }
        exp_hex[64] = '\0';
        uint64_t foff = 64u;
        if (SUMS_BUF[start + foff] != ' ') return 191;
        foff++;
        if (SUMS_BUF[start + foff] == ' ' || SUMS_BUF[start + foff] == '*') foff++;
        if (foff >= llen) return 191;
        char rel[256];
        uint64_t rlen = llen - foff;
        if (rlen == 0u || rlen >= sizeof(rel)) return 191;
        for (uint64_t i = 0; i < rlen; i++) rel[i] = (char)SUMS_BUF[start + foff + i];
        rel[rlen] = '\0';
        if (!gs_join_path(bdir, rel, fpath, sizeof(fpath))) return 191;
        int is_elf = gs_ends_with(rel, ".elf");
        int rc = verify_file_sha256(fpath, exp_hex, is_elf);
        if (rc != 0) return rc;
        files++;
        if (is_elf) elfs++;
    }
    if (files == 0u || elfs == 0u) return 191;
    *out_files += files;
    *out_elfs += elfs;
    return 0;
}

static int run_selftest(void) {
    char h[65];
    gs_sha256_hex((const u8 *)"", 0u, h);
    if (!gs_cstr_eq(h, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")) return 30;
    gs_sha256_hex((const u8 *)"abc", 3u, h);
    if (!gs_cstr_eq(h, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")) return 30;
    uint8_t bad_elf[64] = {0};
    if (gs_elf64_check_static(bad_elf, sizeof(bad_elf)) != 0) return 30;
    gs_write_cstr(1, "SELFTEST_OK sha256_vectors=2 elf_guard=1 bundles=110\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    const char *cmd = argv[1];

    if (gs_cstr_eq(cmd, "--selftest") && argc == 2) return run_selftest();

    if (gs_cstr_eq(cmd, "--verify-one") && argc == 4) {
        uint64_t bid = 0, files = 0, elfs = 0;
        if (!gs_parse_u64(argv[3], &bid) || bid < 1u || bid > BUNDLE_COUNT) return 2;
        int rc = verify_bundle(argv[2], bid, &files, &elfs);
        if (rc != 0) {
            gs_write_cstr(1, "FAIL bundle="); gs_write_u64(1, bid);
            gs_write_cstr(1, " rc="); gs_write_u64(1, (uint64_t)rc);
            gs_write_cstr(1, "\n");
            return rc;
        }
        gs_write_cstr(1, "PASS bundle="); gs_write_u64(1, bid);
        gs_write_cstr(1, " files="); gs_write_u64(1, files);
        gs_write_cstr(1, " elfs="); gs_write_u64(1, elfs);
        gs_write_cstr(1, "\n");
        return 0;
    }

    if (gs_cstr_eq(cmd, "--verify") && argc == 3) {
        uint64_t pass = 0, fail = 0, files = 0, elfs = 0;
        int first_rc = 0;
        for (uint64_t i = 1u; i <= BUNDLE_COUNT; i++) {
            int rc = verify_bundle(argv[2], i, &files, &elfs);
            if (rc == 0) {
                pass++;
            } else {
                fail++;
                if (first_rc == 0) first_rc = rc;
                gs_write_cstr(2, "FAIL bundle="); gs_write_u64(2, i);
                gs_write_cstr(2, " rc="); gs_write_u64(2, (uint64_t)rc);
                gs_write_cstr(2, "\n");
            }
        }
        gs_write_cstr(1, "BUNDLES_110_SUITE_GATE=PASS:");
        gs_write_u64(1, pass);
        gs_write_cstr(1, "/110 FILES:");
        gs_write_u64(1, files);
        gs_write_cstr(1, " ELFS:");
        gs_write_u64(1, elfs);
        gs_write_cstr(1, " FAIL:");
        gs_write_u64(1, fail);
        gs_write_cstr(1, "\n");
        return (fail == 0u) ? 0 : first_rc;
    }

    return 2;
}

GS_GATE_ENTRY_START;
