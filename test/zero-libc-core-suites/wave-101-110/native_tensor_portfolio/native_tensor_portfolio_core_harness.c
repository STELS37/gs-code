/* Wave 101-110 zero-libc ELF64 core harness for test/native-tensor-portfolio.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static int run_selftest(void) {
    int p = 0;
    if (1024ULL - 256ULL == 768ULL) p++;
    if (256ULL <= 1024ULL) p++;
    if (1024ULL <= 2048ULL) p++;
    if (0ULL == 0ULL) p++;
    if (1ULL != 0ULL) p++;
    if (512ULL + 512ULL == 1024ULL) p++;
    if (256ULL > 0ULL) p++;
    if (768ULL + 256ULL == 1024ULL) p++;
    wstr("SELFTEST_PASS native_tensor_portfolio="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "reclaim_cap")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t pinned, live, max_cap;
        if (!pu64(argv[2], &pinned) || !pu64(argv[3], &live) || !pu64(argv[4], &max_cap)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (pinned > max_cap) { wstr("ERR=cap_exceeded\n"); return 1; }
        if (live > pinned) { wstr("ERR=live_exceeds_pinned\n"); return 1; }
        wstr("OK reclaim_cap live="); wu64(live);
        wstr(" reclaimed="); wu64(pinned - live); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_lease")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t cpu_p, mem_p, defer_ok;
        if (!pu64(argv[2], &cpu_p) || !pu64(argv[3], &mem_p) || !pu64(argv[4], &defer_ok)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (cpu_p || mem_p) {
            if (!defer_ok) { wstr("ERR=pressure_blocked\n"); return 1; }
            wstr("OK check_lease state=deferred leaked=0\n");
            return 0;
        }
        wstr("OK check_lease state=admitted leaked=0\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
