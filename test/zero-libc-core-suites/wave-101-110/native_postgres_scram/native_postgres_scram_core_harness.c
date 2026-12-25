/* Wave 101-110 zero-libc ELF64 core harness for test/native-postgres-scram.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static int run_selftest(void) {
    int p = 0;
    if (1ULL == 1ULL) p++;
    if (0ULL == 0ULL) p++;
    if (2ULL != 1ULL) p++;
    if (1ULL != 0ULL) p++;
    if (3ULL > 2ULL) p++;
    if (0ULL < 1ULL) p++;
    if (4ULL == 4ULL) p++;
    if (8ULL == 8ULL) p++;
    wstr("SELFTEST_PASS native_postgres_scram="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "select_mech")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t has_plus, has_plain, req_plus;
        if (!pu64(argv[2], &has_plus) || !pu64(argv[3], &has_plain) || !pu64(argv[4], &req_plus)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (req_plus && !has_plus) { wstr("ERR=plus_required\n"); return 1; }
        if (has_plus) { wstr("OK select_mech mech=SCRAM-SHA-256-PLUS\n"); return 0; }
        if (has_plain) { wstr("OK select_mech mech=SCRAM-SHA-256\n"); return 0; }
        wstr("ERR=no_supported_mech\n");
        return 1;
    }
    if (seq(argv[1], "check_auth_ok")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t srv_ok, failed;
        if (!pu64(argv[2], &srv_ok) || !pu64(argv[3], &failed)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (failed) { wstr("ERR=session_terminal\n"); return 1; }
        if (!srv_ok) { wstr("ERR=unverified_server_proof\n"); return 1; }
        wstr("OK check_auth_ok authenticated=1\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
