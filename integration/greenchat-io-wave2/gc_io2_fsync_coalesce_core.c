#include "gc_io_common.h"

/* Wave 2 #8: Write-coalescing / fsync batching policy */
static const char *coalesce(u64 pend_b, u64 pend_ops, u64 age_ms, u64 max_b, u64 max_ops, u64 max_ms) {
    if (pend_ops == 0 && pend_b == 0) return "DEFER";
    if (pend_b >= max_b) return "FLUSH_BYTES";
    if (pend_ops >= max_ops) return "FLUSH_OPS";
    if (age_ms >= max_ms) return "FLUSH_AGE";
    return "DEFER";
}

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        if (!gc_streq(coalesce(0, 0, 9999, 65536, 64, 100), "DEFER")) return 10;
        if (!gc_streq(coalesce(65536, 1, 0, 65536, 64, 100), "FLUSH_BYTES")) return 11;
        if (!gc_streq(coalesce(100, 64, 0, 65536, 64, 100), "FLUSH_OPS")) return 12;
        if (!gc_streq(coalesce(100, 1, 100, 65536, 64, 100), "FLUSH_AGE")) return 13;
        if (!gc_streq(coalesce(100, 1, 50, 65536, 64, 100), "DEFER")) return 14;
        gc_puts(1, "OK selftest=gc_io2_fsync_coalesce_core\n");
        return 0;
    }
    if (argc == 8 && gc_streq(argv[1], "--decide")) {
        u64 a[6];
        for (int i = 0; i < 6; i++) {
            if (!gc_parse_u64(argv[2 + i], &a[i])) {
                gc_puts(2, "ERR bad_input\n");
                return 2;
            }
        }
        gc_puts(1, coalesce(a[0], a[1], a[2], a[3], a[4], a[5]));
        gc_puts(1, "\n");
        return 0;
    }
    gc_puts(2, "USAGE: --selftest | --decide <pend_b> <pend_ops> <age_ms> <max_b> <max_ops> <max_ms>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
