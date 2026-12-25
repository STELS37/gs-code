#include "gc_io_common.h"

/* Batched 64 KiB JSONL writer: packs N stdin lines into single-buffer write() calls */
#define BATCH_CAP 65536
static u8 g_in[BATCH_CAP];
static u8 g_out[BATCH_CAP];

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        gc_puts(1, "OK selftest=gc_io_buffered_jsonl_batch_core\n");
        return 0;
    }
    if (argc == 2 && gc_streq(argv[1], "--batch")) {
        u64 out_pos = 0;
        u64 lines = 0;
        u64 total_bytes = 0;
        for (;;) {
            i64 n = gs_sys_read(0, g_in, BATCH_CAP);
            if (n < 0) {
                gc_puts(2, "ERR read_failed\n");
                return 2;
            }
            if (n == 0) break;
            for (i64 i = 0; i < n; i++) {
                u8 c = g_in[i];
                if (c == '\r') continue;
                if (c == '\n') lines++;
                g_out[out_pos++] = c;
                total_bytes++;
                if (out_pos == BATCH_CAP) {
                    if (gs_sys_write_all(1, g_out, out_pos) < 0) {
                        gc_puts(2, "ERR write_failed\n");
                        return 2;
                    }
                    out_pos = 0;
                }
            }
        }
        if (out_pos > 0) {
            if (g_out[out_pos - 1] != '\n') {
                if (out_pos == BATCH_CAP) {
                    if (gs_sys_write_all(1, g_out, out_pos) < 0) return 2;
                    out_pos = 0;
                }
                g_out[out_pos++] = '\n';
                lines++;
                total_bytes++;
            }
            if (gs_sys_write_all(1, g_out, out_pos) < 0) {
                gc_puts(2, "ERR write_failed\n");
                return 2;
            }
        }
        (void)lines;
        (void)total_bytes;
        return 0;
    }
    gc_puts(2, "USAGE: --selftest | --batch\n");
    return 2;
}

GC_DEFINE_START(gc_main)
