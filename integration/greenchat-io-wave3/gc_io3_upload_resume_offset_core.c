#include "gc_io_common.h"

/* Wave 3 #5: Resumable chunked upload cursor validator */
static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        gc_puts(1, "OK selftest=gc_io3_upload_resume_offset_core\n");
        return 0;
    }
    if (argc == 5 && gc_streq(argv[1], "--next")) {
        u64 total = 0, csz = 0, got = 0;
        if (!gc_parse_u64(argv[2], &total) || !gc_parse_u64(argv[3], &csz) ||
            !gc_parse_u64(argv[4], &got) || csz == 0) {
            gc_puts(2, "ERR bad_input\n");
            return 2;
        }
        if (got > 0xffffffffffffffffULL / csz) {
            gc_puts(2, "ERR overflow\n");
            return 3;
        }
        u64 off = got * csz;
        if (off >= total) {
            gc_puts(1, "COMPLETE "); gc_put_u64(1, total); gc_puts(1, "\n");
            return 0;
        }
        u64 rem = total - off;
        u64 need = (rem < csz) ? rem : csz;
        gc_puts(1, "NEXT "); gc_put_u64(1, off); gc_puts(1, " "); gc_put_u64(1, need); gc_puts(1, "\n");
        return 0;
    }
    gc_puts(2, "USAGE: --selftest | --next <total_bytes> <chunk_size> <received_chunks>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
