#include "gc_io_common.h"

/* Unified zero-libc suite gate: verifies SHA256SUMS entries in-process using gs_sha256 + O_NOFOLLOW */
static u8 g_sums[65536];
static u8 g_filebuf[1048576];

static int verify_one(const char *expected_hex64, const char *path) {
    if (!gc_is_hex64_lower(expected_hex64)) return 0;
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return 0;
    u64 total = 0;
    for (;;) {
        if (total >= sizeof(g_filebuf)) {
            (void)gs_sys_close(fd);
            return 0;
        }
        i64 n = gs_sys_read(fd, g_filebuf + total, sizeof(g_filebuf) - total);
        if (n < 0) {
            (void)gs_sys_close(fd);
            return 0;
        }
        if (n == 0) break;
        total += (u64)n;
    }
    (void)gs_sys_close(fd);
    u8 dig[32];
    char hex[65];
    gs_sha256(g_filebuf, total, dig);
    gs_hex_encode(dig, 32, hex);
    hex[64] = '\0';
    return gc_streq(hex, expected_hex64);
}

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        u8 dig[32];
        char hex[65];
        gs_sha256((const u8 *)"", 0, dig);
        gs_hex_encode(dig, 32, hex);
        hex[64] = '\0';
        if (!gc_streq(hex, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")) return 10;
        gc_puts(1, "OK selftest=greenchat_io_wave1_suite_gate\n");
        return 0;
    }
    const char *sums_path = (argc == 3 && gc_streq(argv[1], "--verify")) ? argv[2] : "SHA256SUMS";
    if (argc != 1 && !(argc == 3 && gc_streq(argv[1], "--verify"))) {
        gc_puts(2, "USAGE: --selftest | --verify <SHA256SUMS>\n");
        return 2;
    }
    i64 fd = gs_sys_openat(AT_FDCWD, sums_path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) {
        gc_puts(2, "GATE_FAIL open_sums\n");
        return 2;
    }
    u64 slen = 0;
    for (;;) {
        if (slen >= sizeof(g_sums) - 1) break;
        i64 n = gs_sys_read(fd, g_sums + slen, sizeof(g_sums) - 1 - slen);
        if (n <= 0) break;
        slen += (u64)n;
    }
    (void)gs_sys_close(fd);
    g_sums[slen] = '\0';

    u64 ok = 0, fail = 0;
    u64 pos = 0;
    while (pos < slen) {
        while (pos < slen && (g_sums[pos] == '\n' || g_sums[pos] == '\r')) pos++;
        if (pos >= slen) break;
        u64 line_start = pos;
        while (pos < slen && g_sums[pos] != '\n' && g_sums[pos] != '\r') pos++;
        u64 line_end = pos;
        if (pos < slen) pos++;
        g_sums[line_end] = '\0';
        const char *line = (const char *)(g_sums + line_start);
        if (line_end - line_start < 67 || line[64] != ' ' || line[65] != ' ') {
            fail++;
            continue;
        }
        g_sums[line_start + 64] = '\0';
        const char *hex = line;
        const char *fname = line + 66;
        if (verify_one(hex, fname)) {
            ok++;
        } else {
            gc_puts(2, "FAIL ");
            gc_puts(2, fname);
            gc_puts(2, "\n");
            fail++;
        }
    }
    gc_puts(1, fail == 0 && ok > 0 ? "GATE_PASS " : "GATE_FAIL ");
    gc_put_u64(1, ok);
    gc_puts(1, "/");
    gc_put_u64(1, ok + fail);
    gc_puts(1, "\n");
    return (fail == 0 && ok > 0) ? 0 : 1;
}

GC_DEFINE_START(gc_main)
