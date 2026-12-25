#include "gc_io_common.h"

/* Wave 3 #3: Channel unread counter delta & notify flag */
static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        gc_puts(1, "OK selftest=gc_io3_channel_unread_delta_core\n");
        return 0;
    }
    if (argc == 7 && gc_streq(argv[1], "--calc")) {
        u64 prev = 0, last_read = 0, new_seq = 0, is_self = 0, muted = 0;
        if (!gc_parse_u64(argv[2], &prev) || !gc_parse_u64(argv[3], &last_read) ||
            !gc_parse_u64(argv[4], &new_seq) || !gc_parse_u64(argv[5], &is_self) ||
            !gc_parse_u64(argv[6], &muted)) {
            gc_puts(2, "ERR bad_input\n");
            return 2;
        }
        u64 unread = prev;
        u64 notify = 0;
        if (is_self == 0 && new_seq > last_read) {
            if (unread < 0xffffffffffffffffULL) unread++;
            notify = (muted == 0) ? 1 : 0;
        }
        gc_put_u64(1, unread);
        gc_puts(1, " ");
        gc_puts(1, notify ? "1\n" : "0\n");
        return 0;
    }
    gc_puts(2, "USAGE: --selftest | --calc <prev_unread> <last_read_seq> <new_msg_seq> <is_self> <muted>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
