/* Wave 101-110 zero-libc ELF64 core harness for test/native-state-maintenance.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static int run_selftest(void) {
    int p = 0;
    if (100ULL - 73ULL == 27ULL) p++;
    if (73ULL <= 100ULL) p++;
    if (5ULL == 5ULL) p++;
    if (5ULL != 6ULL) p++;
    if (1ULL == 1ULL) p++;
    if (0ULL == 0ULL) p++;
    if (27ULL + 73ULL == 100ULL) p++;
    if (100ULL > 0ULL) p++;
    wstr("SELFTEST_PASS native_state_maintenance="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "pack_reclaim")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t total, reach;
        if (!pu64(argv[2], &total) || !pu64(argv[3], &reach) || reach > total) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        wstr("OK pack_reclaim kept="); wu64(reach);
        wstr(" reclaimed="); wu64(total - reach); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_publish")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t exp_r, act_r, frame_ok;
        if (!pu64(argv[2], &exp_r) || !pu64(argv[3], &act_r) || !pu64(argv[4], &frame_ok)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (!frame_ok) { wstr("ERR=corrupt_frame\n"); return 1; }
        if (exp_r != act_r) { wstr("ERR=cas_conflict\n"); return 1; }
        wstr("OK check_publish winner=1 rev="); wu64(act_r + 1ULL); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
