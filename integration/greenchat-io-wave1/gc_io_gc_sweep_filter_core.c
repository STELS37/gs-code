#include "gc_io_common.h"

/* green_chat/server/src/core/file_gc.ts: retention/GC sweep decision kernel */
static const char *gc_decision(u64 age_sec, u64 grace_sec, u64 ref_count, u64 pinned) {
    if (pinned != 0) return "KEEP_PINNED";
    if (ref_count > 0) return "KEEP_REFERENCED";
    if (age_sec < grace_sec) return "KEEP_GRACE";
    return "DELETE";
}

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        if (!gc_streq(gc_decision(9999, 600, 0, 1), "KEEP_PINNED")) return 10;
        if (!gc_streq(gc_decision(9999, 600, 1, 0), "KEEP_REFERENCED")) return 11;
        if (!gc_streq(gc_decision(599, 600, 0, 0), "KEEP_GRACE")) return 12;
        if (!gc_streq(gc_decision(600, 600, 0, 0), "DELETE")) return 13;
        gc_puts(1, "OK selftest=gc_io_gc_sweep_filter_core\n");
        return 0;
    }
    if (argc == 7 && gc_streq(argv[1], "--eval")) {
        u64 age = 0, grace = 0, refs = 0, pinned = 0, size_b = 0;
        if (!gc_parse_u64(argv[2], &age) || !gc_parse_u64(argv[3], &grace) ||
            !gc_parse_u64(argv[4], &refs) || !gc_parse_u64(argv[5], &pinned) ||
            !gc_parse_u64(argv[6], &size_b)) {
            gc_puts(2, "ERR bad_input\n");
            return 2;
        }
        const char *d = gc_decision(age, grace, refs, pinned);
        u64 reclaim = gc_streq(d, "DELETE") ? size_b : 0;
        gc_puts(1, d);
        gc_puts(1, " ");
        gc_put_u64(1, reclaim);
        gc_puts(1, "\n");
        return 0;
    }
    gc_puts(2, "USAGE: --selftest | --eval <age_sec> <grace_sec> <ref_count> <pinned> <size_bytes>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
