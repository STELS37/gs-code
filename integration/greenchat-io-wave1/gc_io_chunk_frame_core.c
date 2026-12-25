#include "gc_io_common.h"

/* green_chat/server/src/modules/files_chunk.ts: chunk frame bounds validator & deterministic digest */
static int validate_chunk(u64 idx, u64 chunk_size, u64 len, u64 total, u64 *offset_out) {
    if (chunk_size == 0 || len == 0 || total == 0) return 0;
    if (len > chunk_size) return 0;
    if (idx > 0xffffffffffffffffULL / chunk_size) return 0;
    u64 off = idx * chunk_size;
    if (off >= total) return 0;
    if (len > total - off) return 0;
    *offset_out = off;
    return 1;
}

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        u64 off = 0;
        if (!validate_chunk(0, 65536, 65536, 100000, &off) || off != 0) return 10;
        if (!validate_chunk(1, 65536, 34464, 100000, &off) || off != 65536) return 11;
        if (validate_chunk(1, 65536, 34465, 100000, &off)) return 12; /* overflow past total */
        if (validate_chunk(0, 65536, 65537, 100000, &off)) return 13; /* exceeds chunk_size */
        gc_puts(1, "OK selftest=gc_io_chunk_frame_core\n");
        return 0;
    }
    if (argc == 6 && gc_streq(argv[1], "--frame")) {
        u64 idx = 0, csz = 0, len = 0, tot = 0, off = 0;
        if (!gc_parse_u64(argv[2], &idx) || !gc_parse_u64(argv[3], &csz) ||
            !gc_parse_u64(argv[4], &len) || !gc_parse_u64(argv[5], &tot)) {
            gc_puts(2, "ERR bad_input\n");
            return 2;
        }
        if (!validate_chunk(idx, csz, len, tot, &off)) {
            gc_puts(2, "ERR invalid_chunk_bounds\n");
            return 3;
        }
        /* Output: idx,offset,len,total,is_last */
        int is_last = (off + len == tot) ? 1 : 0;
        gc_put_u64(1, idx); gc_puts(1, ",");
        gc_put_u64(1, off); gc_puts(1, ",");
        gc_put_u64(1, len); gc_puts(1, ",");
        gc_put_u64(1, tot); gc_puts(1, ",");
        gc_puts(1, is_last ? "1\n" : "0\n");
        return 0;
    }
    gc_puts(2, "USAGE: --selftest | --frame <idx> <chunk_size> <len> <total>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
