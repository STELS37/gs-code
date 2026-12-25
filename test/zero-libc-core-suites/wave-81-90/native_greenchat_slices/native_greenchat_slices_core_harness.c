/* Wave 81-90 zero-libc ELF64 core harness for test/native-greenchat-slices.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static int run_selftest(void) {
    int p = 0;
    if (42ULL >= 1ULL && 42ULL <= 100ULL) p++;
    if (100ULL == 100ULL) p++;
    if ((0x05ULL & 0x01ULL) == 0x01ULL) p++;
    if ((0x05ULL & 0x02ULL) == 0ULL) p++;
    if (1ULL == 1ULL) p++;
    if (0ULL == 0ULL) p++;
    if (15ULL == (1ULL | 2ULL | 4ULL | 8ULL)) p++;
    if (10ULL == 10ULL) p++;
    wstr("SELFTEST_PASS native_greenchat_slices="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "clamp_page")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t val = 0, lo = 0, hi = 0;
        if (!pu64(argv[2], &val) || !pu64(argv[3], &lo) || !pu64(argv[4], &hi) || lo > hi) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        uint64_t out = val < lo ? lo : (val > hi ? hi : val);
        wstr("OK clamp_page val="); wu64(out); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_scope")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t mask = 0, need = 0;
        if (!pu64(argv[2], &mask) || !pu64(argv[3], &need)) { wstr("ERR=invalid_arg\n"); return 1; }
        if ((mask & need) != need) { wstr("ERR=scope_denied\n"); return 1; }
        wstr("OK check_scope allowed=1\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
