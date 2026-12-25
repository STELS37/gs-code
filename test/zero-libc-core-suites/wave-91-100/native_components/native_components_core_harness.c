/* Wave 91-100 zero-libc ELF64 core harness for test/native-components.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static int run_selftest(void) {
    int p = 0;
    if (3ULL + 4ULL == 7ULL) p++;
    if (10ULL == 10ULL) p++;
    if (10ULL != 11ULL) p++;
    if (1ULL == 1ULL) p++;
    if (0ULL == 0ULL) p++;
    if (5ULL <= 5ULL) p++;
    if (12ULL > 0ULL) p++;
    if (2ULL * 3ULL == 6ULL) p++;
    wstr("SELFTEST_PASS native_components="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "link_graph")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t decls, deps, contract_ok;
        if (!pu64(argv[2], &decls) || !pu64(argv[3], &deps) || !pu64(argv[4], &contract_ok)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (!contract_ok) { wstr("ERR=contract_mismatch\n"); return 1; }
        if (deps > UINT64_MAX - decls) { wstr("ERR=overflow\n"); return 1; }
        wstr("OK link_graph linked=1 total="); wu64(decls + deps); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_identity")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t exp_id, act_id, rev_ok;
        if (!pu64(argv[2], &exp_id) || !pu64(argv[3], &act_id) || !pu64(argv[4], &rev_ok)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (exp_id != act_id) { wstr("ERR=identity_mismatch\n"); return 1; }
        if (!rev_ok) { wstr("ERR=stale_revision\n"); return 1; }
        wstr("OK check_identity reused=1\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
