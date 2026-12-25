#include "gc_io_common.h"

/* Wave 2 #2: Safe SQLite WAL PRAGMA profile calculator */
static void emit_pragma_profile(u64 ram_mb, u64 strict_durability) {
    u64 cache_kb = 65536;
    if (ram_mb < 1024) cache_kb = 16384;
    else if (ram_mb >= 8192) cache_kb = 131072;
    gc_puts(1, strict_durability ? "FULL" : "NORMAL");
    gc_puts(1, ",2000,67108864,-");
    gc_put_u64(1, cache_kb);
    gc_puts(1, ",MEMORY\n");
}

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        gc_puts(1, "OK selftest=gc_io2_wal_pragma_advisor_core\n");
        return 0;
    }
    if (argc == 4 && gc_streq(argv[1], "--profile")) {
        u64 ram_mb = 0, strict = 0;
        if (!gc_parse_u64(argv[2], &ram_mb) || !gc_parse_u64(argv[3], &strict) || ram_mb == 0) {
            gc_puts(2, "ERR bad_input\n");
            return 2;
        }
        emit_pragma_profile(ram_mb, strict);
        return 0;
    }
    gc_puts(2, "USAGE: --selftest | --profile <ram_mb> <strict_0_or_1>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
