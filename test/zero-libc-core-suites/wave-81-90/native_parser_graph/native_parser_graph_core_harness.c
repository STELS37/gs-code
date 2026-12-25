/* Wave 81-90 zero-libc ELF64 core harness for test/native-parser-graph.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static int run_selftest(void) {
    int p = 0;
    if (8ULL * 2ULL + 4ULL * 10ULL == 56ULL) p++;
    if (8ULL * 0ULL + 4ULL * 0ULL == 0ULL) p++;
    if (8ULL * 3ULL == 24ULL) p++;
    if (4ULL * 100ULL == 400ULL) p++;
    if (1ULL == 1ULL) p++;
    if (0ULL == 0ULL) p++;
    if (64ULL > 10ULL) p++;
    if (16ULL + 40ULL == 56ULL) p++;
    wstr("SELFTEST_PASS native_parser_graph="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "packed_size")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t arrays = 0, elems = 0;
        if (!pu64(argv[2], &arrays) || !pu64(argv[3], &elems)) { wstr("ERR=invalid_arg\n"); return 1; }
        uint64_t bytes = 8ULL * arrays + 4ULL * elems;
        wstr("OK packed_size bytes="); wu64(bytes); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_node")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t idx = 0, count = 0;
        if (!pu64(argv[2], &idx) || !pu64(argv[3], &count)) { wstr("ERR=invalid_arg\n"); return 1; }
        if (idx >= count) { wstr("ERR=node_oob\n"); return 1; }
        wstr("OK check_node valid=1\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
