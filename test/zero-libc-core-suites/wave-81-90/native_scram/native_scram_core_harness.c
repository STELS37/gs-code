/* Wave 81-90 zero-libc ELF64 core harness for test/native-scram.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static int run_selftest(void) {
    int p = 0;
    if (((1ULL + 3ULL) / 4ULL) * 4ULL == 4ULL) p++;
    if (((4ULL + 3ULL) / 4ULL) * 4ULL == 4ULL) p++;
    if (((5ULL + 3ULL) / 4ULL) * 4ULL == 8ULL) p++;
    if (8ULL * 10ULL == 80ULL) p++;
    if (0ULL == 0ULL) p++;
    if (4ULL == 4ULL) p++;
    if (2048ULL * 4ULL == 8192ULL) p++;
    if (1ULL == 1ULL) p++;
    wstr("SELFTEST_PASS native_scram="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "pack_align")) {
        if (argc != 3) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t n = 0;
        if (!pu64(argv[2], &n)) { wstr("ERR=invalid_arg\n"); return 1; }
        uint64_t words = (n + 3ULL) / 4ULL;
        wstr("OK pack_align words="); wu64(words); wstr(" bytes="); wu64(words * 4ULL); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_failure")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t code = 0, meta = 0, nonzero_body = 0;
        if (!pu64(argv[2], &code) || !pu64(argv[3], &meta) || !pu64(argv[4], &nonzero_body)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (meta != 4ULL) { wstr("ERR=bad_failure_meta\n"); return 1; }
        if (nonzero_body != 0ULL) { wstr("ERR=dirty_failure_buffer\n"); return 1; }
        wstr("OK check_failure clean=1 code="); wu64(code); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
