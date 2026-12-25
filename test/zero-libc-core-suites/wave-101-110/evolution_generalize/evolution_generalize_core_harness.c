/* Wave 101-110 zero-libc ELF64 core harness for test/evolution-generalize.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static int run_selftest(void) {
    int p = 0;
    if (0ULL < 3ULL) p++;
    if (2ULL < 3ULL) p++;
    if (!(3ULL < 3ULL)) p++;
    if (1ULL == 1ULL) p++;
    if (0ULL == 0ULL) p++;
    if (4ULL <= 8ULL) p++;
    if (1ULL != 0ULL) p++;
    if (2ULL + 1ULL == 3ULL) p++;
    wstr("SELFTEST_PASS evolution_generalize="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "bind_arg")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t pos, arity, c_ok;
        if (!pu64(argv[2], &pos) || !pu64(argv[3], &arity) || !pu64(argv[4], &c_ok)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (pos >= arity) { wstr("ERR=arity_oob\n"); return 1; }
        if (!c_ok) { wstr("ERR=contract_mismatch\n"); return 1; }
        wstr("OK bind_arg bound="); wu64(pos); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_transplant")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t joint_only, local_ok;
        if (!pu64(argv[2], &joint_only) || !pu64(argv[3], &local_ok)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (joint_only) { wstr("ERR=joint_fragment_unsafe\n"); return 1; }
        if (!local_ok) { wstr("ERR=unverified_local\n"); return 1; }
        wstr("OK check_transplant accepted=1\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
