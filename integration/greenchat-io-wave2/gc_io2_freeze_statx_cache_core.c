#include "gc_io_common.h"

/* Wave 2 #1: FREEZE marker statx TTL-cache decision (fixes 15/75 ENOENT statx/0.6s polling) */
static const char *statx_cache_decision(u64 now_ms, u64 last_check_ms, u64 ttl_ms, u64 last_exists) {
    if (last_exists != 0) return "FROZEN_BYPASS_CACHE"; /* never hide an active freeze */
    if (now_ms < last_check_ms) return "STATX_NEEDED";
    if (now_ms - last_check_ms < ttl_ms) return "CACHE_HIT_MISS";
    return "STATX_NEEDED";
}

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        if (!gc_streq(statx_cache_decision(1000, 500, 1000, 0), "CACHE_HIT_MISS")) return 10;
        if (!gc_streq(statx_cache_decision(1500, 500, 1000, 0), "STATX_NEEDED")) return 11;
        if (!gc_streq(statx_cache_decision(600, 500, 1000, 1), "FROZEN_BYPASS_CACHE")) return 12;
        if (!gc_streq(statx_cache_decision(400, 500, 1000, 0), "STATX_NEEDED")) return 13;
        gc_puts(1, "OK selftest=gc_io2_freeze_statx_cache_core\n");
        return 0;
    }
    if (argc == 6 && gc_streq(argv[1], "--eval")) {
        u64 now_ms = 0, last_ms = 0, ttl_ms = 0, last_ex = 0;
        if (!gc_parse_u64(argv[2], &now_ms) || !gc_parse_u64(argv[3], &last_ms) ||
            !gc_parse_u64(argv[4], &ttl_ms) || !gc_parse_u64(argv[5], &last_ex)) {
            gc_puts(2, "ERR bad_input\n");
            return 2;
        }
        gc_puts(1, statx_cache_decision(now_ms, last_ms, ttl_ms, last_ex));
        gc_puts(1, "\n");
        return 0;
    }
    gc_puts(2, "USAGE: --selftest | --eval <now_ms> <last_check_ms> <ttl_ms> <last_exists>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
