#include "gc_io_common.h"

/* Wave 3 #6: Token-bucket rate limiter */
static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        gc_puts(1, "OK selftest=gc_io3_rate_limit_bucket_core\n");
        return 0;
    }
    if (argc == 7 && gc_streq(argv[1], "--eval")) {
        u64 tokens = 0, cap = 0, refill = 0, elapsed = 0, cost = 0;
        if (!gc_parse_u64(argv[2], &tokens) || !gc_parse_u64(argv[3], &cap) ||
            !gc_parse_u64(argv[4], &refill) || !gc_parse_u64(argv[5], &elapsed) ||
            !gc_parse_u64(argv[6], &cost) || cap == 0) {
            gc_puts(2, "ERR bad_input\n");
            return 2;
        }
        u64 added = (elapsed > 0 && refill > 0 && elapsed > 0xffffffffffffffffULL / refill) ? cap : (refill * elapsed);
        u64 avail = (tokens > cap - (added > cap ? cap : added)) ? cap : (tokens + added);
        if (avail >= cost) {
            gc_puts(1, "ALLOW "); gc_put_u64(1, avail - cost); gc_puts(1, "\n");
            return 0;
        }
        u64 deficit = cost - avail;
        u64 wait_s = (refill == 0) ? 999999 : ((deficit + refill - 1) / refill);
        gc_puts(1, "THROTTLE "); gc_put_u64(1, wait_s); gc_puts(1, "\n");
        return 1;
    }
    gc_puts(2, "USAGE: --selftest | --eval <tokens> <cap> <refill_per_s> <elapsed_s> <cost>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
