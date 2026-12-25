/* Wave 101-110 zero-libc ELF64 core harness for test/native-crypto.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static uint64_t rotl64(uint64_t x, uint64_t r) {
    r &= 63ULL;
    return r ? ((x << r) | (x >> (64ULL - r))) : x;
}
static uint64_t rotr64(uint64_t x, uint64_t r) {
    r &= 63ULL;
    return r ? ((x >> r) | (x << (64ULL - r))) : x;
}

static int run_selftest(void) {
    int p = 0;
    uint64_t x = 0x0123456789abcdefULL;
    if (rotl64(x, 0) == x) p++;
    if (rotl64(x, 64) == x) p++;
    if (rotr64(rotl64(x, 17), 17) == x) p++;
    if (rotl64(rotr64(x, 29), 29) == x) p++;
    if (rotl64(rotl64(x, 13), 51) == x) p++;
    if (rotl64(1ULL, 63) == (1ULL << 63)) p++;
    if (rotr64(1ULL, 1) == (1ULL << 63)) p++;
    if (rotl64(0ULL, 37) == 0ULL) p++;
    wstr("SELFTEST_PASS native_crypto="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "rotl64")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t x, r;
        if (!pu64(argv[2], &x) || !pu64(argv[3], &r)) { wstr("ERR=invalid_arg\n"); return 1; }
        wstr("OK rotl64 val="); wu64(rotl64(x, r)); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "rotr64")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t x, r;
        if (!pu64(argv[2], &x) || !pu64(argv[3], &r)) { wstr("ERR=invalid_arg\n"); return 1; }
        wstr("OK rotr64 val="); wu64(rotr64(x, r)); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
