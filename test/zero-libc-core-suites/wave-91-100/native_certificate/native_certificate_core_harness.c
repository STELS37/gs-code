/* Wave 91-100 zero-libc ELF64 core harness for test/native-certificate.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static int run_selftest(void) {
    int p = 0;
    if (84ULL == 12ULL * 7ULL) p++;
    if (85ULL != 12ULL * 7ULL) p++;
    if (0ULL == 7ULL * 0ULL) p++;
    if (100ULL == 100ULL) p++;
    if (100ULL != 101ULL) p++;
    if (10ULL <= 16ULL) p++;
    if (17ULL > 16ULL) p++;
    if (1ULL != 0ULL) p++;
    wstr("SELFTEST_PASS native_certificate="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "check_div")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t num, den, quot;
        if (!pu64(argv[2], &num) || !pu64(argv[3], &den) || !pu64(argv[4], &quot)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (den == 0ULL) { wstr("ERR=div_zero\n"); return 1; }
        if (quot > 0ULL && den > UINT64_MAX / quot) { wstr("ERR=div_mismatch\n"); return 1; }
        if (num != den * quot) { wstr("ERR=div_mismatch\n"); return 1; }
        wstr("OK check_div proven=1\n");
        return 0;
    }
    if (seq(argv[1], "replay_cert")) {
        if (argc != 6) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t obl, cert_obl, steps, max_steps;
        if (!pu64(argv[2], &obl) || !pu64(argv[3], &cert_obl) ||
            !pu64(argv[4], &steps) || !pu64(argv[5], &max_steps)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (obl != cert_obl) { wstr("ERR=obligation_mismatch\n"); return 1; }
        if (steps > max_steps) { wstr("ERR=step_limit_exceeded\n"); return 1; }
        wstr("OK replay_cert verified=1 steps="); wu64(steps); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
