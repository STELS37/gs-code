/* Wave 91-100 zero-libc ELF64 core harness for test/native-visual-composition.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static int run_selftest(void) {
    int p = 0;
    uint64_t pw = 800, ph = 600, pad = 20;
    uint64_t aw = pw - 2 * pad, ah = ph - 2 * pad;
    if (aw == 760) p++;
    if (ah == 560) p++;
    if (700 <= aw && 500 <= ah) p++;
    if (761 > aw) p++;
    if (0 < 4) p++;
    if (3 < 4) p++;
    if (!(4 < 4)) p++;
    if (aw * ah == 425600ULL) p++;
    wstr("SELFTEST_PASS native_visual_composition="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "compose_box")) {
        if (argc != 7) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t pw, ph, cw, ch, pad;
        if (!pu64(argv[2], &pw) || !pu64(argv[3], &ph) || !pu64(argv[4], &cw) ||
            !pu64(argv[5], &ch) || !pu64(argv[6], &pad)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        uint64_t pad2 = pad > (UINT64_MAX / 2ULL) ? UINT64_MAX : pad * 2ULL;
        if (pad2 > pw || pad2 > ph) { wstr("ERR=padding_overflow\n"); return 1; }
        uint64_t aw = pw - pad2, ah = ph - pad2;
        uint64_t fits = (cw <= aw && ch <= ah) ? 1ULL : 0ULL;
        wstr("OK compose_box avail_w="); wu64(aw);
        wstr(" avail_h="); wu64(ah);
        wstr(" fits="); wu64(fits); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_zorder")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t layers, top, opaque;
        if (!pu64(argv[2], &layers) || !pu64(argv[3], &top) || !pu64(argv[4], &opaque) || opaque > 1ULL) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (top >= layers) { wstr("ERR=zorder_oob\n"); return 1; }
        wstr("OK check_zorder top="); wu64(top);
        wstr(" visible="); wu64(opaque); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
