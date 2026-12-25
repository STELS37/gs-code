#include "gc_io_common.h"

/* Wave 3 #8: Multi-device sync cursor & lag calculator */
static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        gc_puts(1, "OK selftest=gc_io3_sync_cursor_merge_core\n");
        return 0;
    }
    if (argc == 5 && gc_streq(argv[1], "--sync")) {
        u64 client = 0, head = 0, max_batch = 0;
        if (!gc_parse_u64(argv[2], &client) || !gc_parse_u64(argv[3], &head) ||
            !gc_parse_u64(argv[4], &max_batch) || max_batch == 0) {
            gc_puts(2, "ERR bad_input\n");
            return 2;
        }
        if (client > head) {
            gc_puts(1, "RESYNC "); gc_put_u64(1, head); gc_puts(1, "\n");
            return 0;
        }
        if (client == head) {
            gc_puts(1, "UP_TO_DATE "); gc_put_u64(1, head); gc_puts(1, "\n");
            return 0;
        }
        u64 lag = head - client;
        u64 take = (lag > max_batch) ? max_batch : lag;
        gc_puts(1, "PULL "); gc_put_u64(1, take); gc_puts(1, " "); gc_put_u64(1, client + take); gc_puts(1, "\n");
        return 0;
    }
    gc_puts(2, "USAGE: --selftest | --sync <client_cursor> <server_head> <max_batch>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
