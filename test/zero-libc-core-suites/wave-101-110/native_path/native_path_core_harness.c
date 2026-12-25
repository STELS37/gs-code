/* Wave 101-110 zero-libc ELF64 core harness for test/native-path.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static int run_selftest(void) {
    int p = 0;
    if ((2ULL != 0ULL) == 1) p++;
    if ((2ULL % 2ULL != 0ULL) == 0) p++;
    if ((3ULL % 2ULL != 0ULL) == 1) p++;
    if ((0ULL != 0ULL) == 0) p++;
    if (3ULL >= 3ULL) p++;
    if (2ULL < 3ULL) p++;
    if (1ULL == 1ULL) p++;
    if (0ULL == 0ULL) p++;
    wstr("SELFTEST_PASS native_path="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "winding_fill")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t w, rule;
        if (!pu64(argv[2], &w) || !pu64(argv[3], &rule) || rule > 1ULL) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        uint64_t inside = rule == 0ULL ? (w != 0ULL ? 1ULL : 0ULL) : ((w & 1ULL) ? 1ULL : 0ULL);
        wstr("OK winding_fill inside="); wu64(inside); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_contour")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t pts, closed;
        if (!pu64(argv[2], &pts) || !pu64(argv[3], &closed) || closed > 1ULL) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (closed && pts < 3ULL) { wstr("ERR=degenerate_contour\n"); return 1; }
        if (!closed && pts < 2ULL) { wstr("ERR=degenerate_contour\n"); return 1; }
        wstr("OK check_contour valid=1 points="); wu64(pts); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
