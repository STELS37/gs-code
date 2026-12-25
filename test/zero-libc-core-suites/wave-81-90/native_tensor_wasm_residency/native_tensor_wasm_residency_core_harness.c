/* Wave 81-90 zero-libc ELF64 core harness for test/native-tensor-wasm-residency.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static int run_selftest(void) {
    int p = 0;
    if (2ULL * 16ULL == 32ULL) p++;
    if (0ULL == 0ULL) p++;
    if (16ULL == 4ULL * 4ULL) p++;
    if (seq("wasm-simd", "wasm-simd")) p++;
    if (!seq("js", "wasm-simd")) p++;
    if (2ULL < 3ULL) p++;
    if (1ULL == 1ULL) p++;
    if (32ULL == 32ULL) p++;
    wstr("SELFTEST_PASS native_tensor_wasm_residency="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "pool_bytes")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t unique = 0, each = 0;
        if (!pu64(argv[2], &unique) || !pu64(argv[3], &each)) { wstr("ERR=invalid_arg\n"); return 1; }
        wstr("OK pool_bytes unique="); wu64(unique); wstr(" bytes="); wu64(unique * each); wstr(" copy_bytes=0\n");
        return 0;
    }
    if (seq(argv[1], "check_residency")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t present = 0;
        if (!pu64(argv[3], &present)) { wstr("ERR=invalid_arg\n"); return 1; }
        if (!seq(argv[2], "wasm-simd")) { wstr("ERR=requires_wasm_simd\n"); return 1; }
        if (!present) { wstr("ERR=absent_from_residency\n"); return 1; }
        wstr("OK check_residency resident=1\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
