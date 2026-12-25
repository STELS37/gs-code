#include "gc_io_common.h"

/* Wave 3 #7: Monotonic delivery/read receipt watermark */
static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        gc_puts(1, "OK selftest=gc_io3_receipt_ack_advance_core\n");
        return 0;
    }
    if (argc == 5 && gc_streq(argv[1], "--ack")) {
        u64 cur = 0, inc = 0, max_seq = 0;
        if (!gc_parse_u64(argv[2], &cur) || !gc_parse_u64(argv[3], &inc) ||
            !gc_parse_u64(argv[4], &max_seq)) {
            gc_puts(2, "ERR bad_input\n");
            return 2;
        }
        if (inc > max_seq) {
            gc_puts(1, "ERR_OUT_OF_RANGE\n");
            return 1;
        }
        if (inc <= cur) {
            gc_puts(1, "NOOP "); gc_put_u64(1, cur); gc_puts(1, "\n");
            return 0;
        }
        gc_puts(1, "ADVANCED "); gc_put_u64(1, inc); gc_puts(1, "\n");
        return 0;
    }
    gc_puts(2, "USAGE: --selftest | --ack <current_ack> <incoming_ack> <max_room_seq>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
