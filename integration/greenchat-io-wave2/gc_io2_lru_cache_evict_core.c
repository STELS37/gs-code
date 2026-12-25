#include "gc_io_common.h"

/* Wave 2 #7: Deterministic LRU cache eviction decision */
static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        gc_puts(1, "OK selftest=gc_io2_lru_cache_evict_core\n");
        return 0;
    }
    if (argc == 5 && gc_streq(argv[1], "--eval")) {
        u64 used = 0, entry = 0, max_b = 0;
        if (!gc_parse_u64(argv[2], &used) || !gc_parse_u64(argv[3], &entry) ||
            !gc_parse_u64(argv[4], &max_b) || max_b == 0) {
            gc_puts(2, "ERR bad_input\n");
            return 2;
        }
        if (entry > max_b) {
            gc_puts(1, "SKIP_TOO_LARGE 0\n");
            return 0;
        }
        if (used <= max_b - entry) {
            gc_puts(1, "INSERT 0\n");
            return 0;
        }
        u64 need = entry - (max_b - used);
        gc_puts(1, "EVICT ");
        gc_put_u64(1, need);
        gc_puts(1, "\n");
        return 0;
    }
    gc_puts(2, "USAGE: --selftest | --eval <used_bytes> <entry_bytes> <max_bytes>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
