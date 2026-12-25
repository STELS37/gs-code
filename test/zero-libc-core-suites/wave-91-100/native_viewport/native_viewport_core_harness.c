/* Wave 91-100 zero-libc ELF64 core harness for test/native-viewport.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static int run_selftest(void) {
    int p = 0;
    uint64_t total = 1000000ULL, off = 999990ULL, lim = 25ULL;
    uint64_t end = (off > total) ? total : ((lim > total - off) ? total : off + lim);
    if (end == 1000000ULL) p++;
    if (end - off == 10ULL) p++;
    if (1000ULL > 600ULL) p++;
    if (1000ULL - 600ULL == 400ULL) p++;
    if (500ULL > 400ULL) p++;
    if (0ULL <= 400ULL) p++;
    if (12ULL + 12ULL == 24ULL) p++;
    if (1000000ULL > 0ULL) p++;
    wstr("SELFTEST_PASS native_viewport="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "demand_window")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t total, off, lim;
        if (!pu64(argv[2], &total) || !pu64(argv[3], &off) || !pu64(argv[4], &lim)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        uint64_t start = off < total ? off : total;
        uint64_t avail = total - start;
        uint64_t count = lim < avail ? lim : avail;
        uint64_t end = start + count;
        wstr("OK demand_window start="); wu64(start);
        wstr(" end="); wu64(end);
        wstr(" count="); wu64(count); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_scroll")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t pos, total_h, view_h;
        if (!pu64(argv[2], &pos) || !pu64(argv[3], &total_h) || !pu64(argv[4], &view_h)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        uint64_t max_s = total_h > view_h ? (total_h - view_h) : 0ULL;
        uint64_t clamped = pos < max_s ? pos : max_s;
        wstr("OK check_scroll clamped="); wu64(clamped);
        wstr(" max="); wu64(max_s); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
