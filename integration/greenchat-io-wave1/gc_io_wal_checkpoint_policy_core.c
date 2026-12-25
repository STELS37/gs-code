#include "gc_io_common.h"

/* green_chat/server/src/core/db.ts: SQLite WAL checkpoint & backpressure policy */
#define BYTES_PER_MB (1024ULL * 1024ULL)

static const char *wal_policy(u64 wal_b, u64 busy_frames, u64 readers, u64 soft_mb, u64 hard_mb) {
    if (soft_mb > 0xffffffffffffffffULL / BYTES_PER_MB) return "ERR";
    if (hard_mb > 0xffffffffffffffffULL / BYTES_PER_MB) return "ERR";
    u64 soft_b = soft_mb * BYTES_PER_MB;
    u64 hard_b = hard_mb * BYTES_PER_MB;
    if (hard_b < soft_b) return "ERR";
    if (wal_b >= hard_b) {
        if (readers == 0 && busy_frames == 0) return "TRUNCATE";
        return "RESTART";
    }
    if (wal_b >= soft_b) {
        if (readers == 0) return "PASSIVE";
        return "PASSIVE_DEFERRED";
    }
    return "NONE";
}

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        if (!gc_streq(wal_policy(100, 0, 0, 64, 256), "NONE")) return 10;
        if (!gc_streq(wal_policy(64 * BYTES_PER_MB, 0, 0, 64, 256), "PASSIVE")) return 11;
        if (!gc_streq(wal_policy(64 * BYTES_PER_MB, 0, 2, 64, 256), "PASSIVE_DEFERRED")) return 12;
        if (!gc_streq(wal_policy(256 * BYTES_PER_MB, 0, 0, 64, 256), "TRUNCATE")) return 13;
        if (!gc_streq(wal_policy(256 * BYTES_PER_MB, 1, 0, 64, 256), "RESTART")) return 14;
        gc_puts(1, "OK selftest=gc_io_wal_checkpoint_policy_core\n");
        return 0;
    }
    if (argc == 7 && gc_streq(argv[1], "--decide")) {
        u64 wal_b = 0, busy = 0, readers = 0, soft_mb = 0, hard_mb = 0;
        if (!gc_parse_u64(argv[2], &wal_b) || !gc_parse_u64(argv[3], &busy) ||
            !gc_parse_u64(argv[4], &readers) || !gc_parse_u64(argv[5], &soft_mb) ||
            !gc_parse_u64(argv[6], &hard_mb)) {
            gc_puts(2, "ERR bad_input\n");
            return 2;
        }
        const char *p = wal_policy(wal_b, busy, readers, soft_mb, hard_mb);
        if (gc_streq(p, "ERR")) {
            gc_puts(2, "ERR bad_thresholds\n");
            return 3;
        }
        gc_puts(1, p);
        gc_puts(1, "\n");
        return 0;
    }
    gc_puts(2, "USAGE: --selftest | --decide <wal_bytes> <busy_frames> <readers> <soft_mb> <hard_mb>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
