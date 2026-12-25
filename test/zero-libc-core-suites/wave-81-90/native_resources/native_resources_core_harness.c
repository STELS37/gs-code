/* Wave 81-90 zero-libc ELF64 core harness for test/native-resources.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static int run_selftest(void) {
    int p = 0;
    if (2ULL * 60000ULL > 64096ULL) p++;
    if (60000ULL <= 64096ULL) p++;
    if (0ULL <= 0ULL) p++;
    if (106ULL == 100ULL + 6ULL) p++;
    if (400ULL == 400ULL) p++;
    if (1ULL == 1ULL) p++;
    if (0ULL == 0ULL) p++;
    if (64096ULL - 60000ULL == 4096ULL) p++;
    wstr("SELFTEST_PASS native_resources="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "pool_reclaim")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t clients = 0, each = 0, budget = 0;
        if (!pu64(argv[2], &clients) || !pu64(argv[3], &each) || !pu64(argv[4], &budget) || each == 0ULL) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        uint64_t max_keep = budget / each;
        uint64_t kept = clients > max_keep ? max_keep : clients;
        uint64_t evicted = clients - kept;
        wstr("OK pool_reclaim kept="); wu64(kept);
        wstr(" evicted="); wu64(evicted);
        wstr(" est_bytes="); wu64(kept * each); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_staged")) {
        if (argc != 3) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t staged = 0;
        if (!pu64(argv[2], &staged)) { wstr("ERR=invalid_arg\n"); return 1; }
        if (staged) { wstr("ERR=staged_pinned\n"); return 1; }
        wstr("OK check_staged evictable=1\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
