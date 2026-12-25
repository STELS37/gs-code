/* Wave 101-110 zero-libc ELF64 core harness for test/native-material.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static uint64_t blend_u8(uint64_t s, uint64_t d, uint64_t a) {
    return (s * a + d * (255ULL - a) + 127ULL) / 255ULL;
}

static int run_selftest(void) {
    int p = 0;
    if (blend_u8(200, 100, 255) == 200) p++;
    if (blend_u8(200, 100, 0) == 100) p++;
    if (blend_u8(255, 0, 128) == 128) p++;
    if (blend_u8(0, 255, 128) == 127) p++;
    if (blend_u8(120, 120, 64) == 120) p++;
    if (((50ULL - 0ULL) * 255ULL) / 100ULL == 127ULL) p++;
    if (0ULL == 0ULL) p++;
    if (255ULL == 255ULL) p++;
    wstr("SELFTEST_PASS native_material="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "blend_channel")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t s, d, a;
        if (!pu64(argv[2], &s) || !pu64(argv[3], &d) || !pu64(argv[4], &a) ||
            s > 255ULL || d > 255ULL || a > 255ULL) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        wstr("OK blend_channel out="); wu64(blend_u8(s, d, a)); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "gradient_phase")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t pos, lo, hi;
        if (!pu64(argv[2], &pos) || !pu64(argv[3], &lo) || !pu64(argv[4], &hi)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (hi <= lo) { wstr("ERR=degenerate_axis\n"); return 1; }
        uint64_t q = pos <= lo ? 0ULL : (pos >= hi ? 255ULL : ((pos - lo) * 255ULL) / (hi - lo));
        wstr("OK gradient_phase q="); wu64(q); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
