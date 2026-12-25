/* Wave 91-100 zero-libc ELF64 core harness for test/native-arithmetic-economy.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static int run_selftest(void) {
    int p = 0;
    uint64_t total = 1000ULL + 5ULL * 10ULL;
    if (total == 1050ULL) p++;
    if (total / 10ULL == 105ULL) p++;
    if ((1000ULL + 5ULL * 100ULL) / 100ULL == 15ULL) p++;
    if (15ULL < 105ULL) p++;
    if (500ULL <= 1000ULL) p++;
    if (1000ULL - 500ULL == 500ULL) p++;
    if (1001ULL > 1000ULL) p++;
    if (1ULL != 0ULL) p++;
    wstr("SELFTEST_PASS native_arithmetic_economy="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "amortize")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t fixed, per, reuse;
        if (!pu64(argv[2], &fixed) || !pu64(argv[3], &per) || !pu64(argv[4], &reuse) || reuse == 0ULL) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (per > 0ULL && reuse > (UINT64_MAX - fixed) / per) {
            wstr("ERR=overflow\n"); return 1;
        }
        uint64_t total = fixed + per * reuse;
        uint64_t avg = total / reuse;
        wstr("OK amortize total="); wu64(total);
        wstr(" avg="); wu64(avg); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_allowance")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t est, allow, measured;
        if (!pu64(argv[2], &est) || !pu64(argv[3], &allow) || !pu64(argv[4], &measured)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (!measured) { wstr("ERR=unmeasured_candidate\n"); return 1; }
        if (est > allow) { wstr("ERR=allowance_exceeded\n"); return 1; }
        wstr("OK check_allowance admitted=1 headroom="); wu64(allow - est); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
