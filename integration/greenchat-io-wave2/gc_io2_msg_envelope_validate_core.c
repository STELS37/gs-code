#include "gc_io_common.h"

/* Wave 2 #5: Message envelope bounds & monotonic seq validator */
static const char *validate_env(u64 room_len, u64 body_b, u64 max_b, u64 att, u64 max_att, u64 prev_seq, u64 cur_seq) {
    if (room_len == 0 || room_len > 128) return "ERR_ROOM_ID";
    if (body_b == 0 && att == 0) return "ERR_EMPTY";
    if (body_b > max_b) return "ERR_BODY_SIZE";
    if (att > max_att) return "ERR_ATTACH_COUNT";
    if (cur_seq <= prev_seq) return "ERR_SEQ_REPLAY";
    return "OK";
}

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        if (!gc_streq(validate_env(16, 128, 4096, 1, 10, 5, 6), "OK")) return 10;
        if (!gc_streq(validate_env(0, 128, 4096, 0, 10, 5, 6), "ERR_ROOM_ID")) return 11;
        if (!gc_streq(validate_env(16, 0, 4096, 0, 10, 5, 6), "ERR_EMPTY")) return 12;
        if (!gc_streq(validate_env(16, 128, 4096, 0, 10, 6, 6), "ERR_SEQ_REPLAY")) return 13;
        gc_puts(1, "OK selftest=gc_io2_msg_envelope_validate_core\n");
        return 0;
    }
    if (argc == 9 && gc_streq(argv[1], "--check")) {
        u64 a[7];
        for (int i = 0; i < 7; i++) {
            if (!gc_parse_u64(argv[2 + i], &a[i])) {
                gc_puts(2, "ERR bad_input\n");
                return 2;
            }
        }
        const char *res = validate_env(a[0], a[1], a[2], a[3], a[4], a[5], a[6]);
        gc_puts(1, res);
        gc_puts(1, "\n");
        return gc_streq(res, "OK") ? 0 : 1;
    }
    gc_puts(2, "USAGE: --selftest | --check <room_len> <body_b> <max_b> <att> <max_att> <prev_seq> <cur_seq>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
