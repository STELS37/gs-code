#include "gc_io_common.h"

/* green_chat/server/src/core/storage.ts: quota & byte-exact disk-free guard */
#define BYTES_PER_MB (1024ULL * 1024ULL)

static int check_quota(u64 used, u64 incoming, u64 quota_mb, int *exceeds, u64 *quota_bytes) {
    if (used > 0xffffffffffffffffULL - incoming) return 0; /* overflow fail-closed */
    if (quota_mb > 0xffffffffffffffffULL / BYTES_PER_MB) return 0;
    u64 qb = quota_mb * BYTES_PER_MB;
    *quota_bytes = qb;
    if (quota_mb == 0) {
        *exceeds = 0;
    } else {
        *exceeds = (used + incoming > qb) ? 1 : 0;
    }
    return 1;
}

static int check_disk_admit(u64 free_b, u64 reserved_b, u64 incoming_b, u64 min_free_mb, int *admit, u64 *remaining_b) {
    if (min_free_mb > 0xffffffffffffffffULL / BYTES_PER_MB) return 0;
    u64 floor_b = min_free_mb * BYTES_PER_MB;
    if (reserved_b > 0xffffffffffffffffULL - incoming_b) {
        *admit = 0; *remaining_b = 0; return 1;
    }
    u64 need = reserved_b + incoming_b;
    if (free_b < need) {
        *admit = 0; *remaining_b = 0; return 1;
    }
    u64 rem = free_b - need;
    *remaining_b = rem;
    *admit = (rem >= floor_b) ? 1 : 0;
    return 1;
}

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        int ex = 0, ad = 0;
        u64 qb = 0, rem = 0;
        if (!check_quota(100, 50, 0, &ex, &qb) || ex != 0 || qb != 0) return 10;
        if (!check_quota(1048576, 1, 1, &ex, &qb) || ex != 1 || qb != 1048576) return 11;
        if (!check_quota(1048575, 1, 1, &ex, &qb) || ex != 0) return 12;
        if (!check_disk_admit(2097152, 524288, 524288, 1, &ad, &rem) || ad != 1 || rem != 1048576) return 13;
        if (!check_disk_admit(2097152, 524288, 524289, 1, &ad, &rem) || ad != 0) return 14;
        gc_puts(1, "OK selftest=gc_io_storage_quota_core\n");
        return 0;
    }
    if (argc == 5 && gc_streq(argv[1], "--quota")) {
        u64 used = 0, incoming = 0, qmb = 0, qb = 0;
        int ex = 0;
        if (!gc_parse_u64(argv[2], &used) || !gc_parse_u64(argv[3], &incoming) || !gc_parse_u64(argv[4], &qmb)) {
            gc_puts(2, "ERR bad_input\n");
            return 2;
        }
        if (!check_quota(used, incoming, qmb, &ex, &qb)) {
            gc_puts(2, "ERR overflow\n");
            return 3;
        }
        gc_puts(1, ex ? "EXCEEDED " : "OK ");
        gc_put_u64(1, used + incoming);
        gc_puts(1, " ");
        gc_put_u64(1, qb);
        gc_puts(1, "\n");
        return ex ? 1 : 0;
    }
    if (argc == 6 && gc_streq(argv[1], "--disk")) {
        u64 fb = 0, rb = 0, inc = 0, minmb = 0, rem = 0;
        int ad = 0;
        if (!gc_parse_u64(argv[2], &fb) || !gc_parse_u64(argv[3], &rb) ||
            !gc_parse_u64(argv[4], &inc) || !gc_parse_u64(argv[5], &minmb)) {
            gc_puts(2, "ERR bad_input\n");
            return 2;
        }
        if (!check_disk_admit(fb, rb, inc, minmb, &ad, &rem)) {
            gc_puts(2, "ERR overflow\n");
            return 3;
        }
        gc_puts(1, ad ? "ADMIT " : "DENY ");
        gc_put_u64(1, rem);
        gc_puts(1, "\n");
        return ad ? 0 : 1;
    }
    gc_puts(2, "USAGE: --selftest | --quota <used> <inc> <quota_mb> | --disk <free> <res> <inc> <min_mb>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
