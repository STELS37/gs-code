#include "gc_io_common.h"

/* Wave 2 #4: Attachment extension/size fail-closed admission */
static int ext_allowed(const char *ext) {
    return gc_streq(ext, "png") || gc_streq(ext, "jpg") || gc_streq(ext, "jpeg") ||
           gc_streq(ext, "webp") || gc_streq(ext, "pdf") || gc_streq(ext, "mp4") ||
           gc_streq(ext, "ogg") || gc_streq(ext, "txt") || gc_streq(ext, "zip");
}

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        if (!ext_allowed("png") || !ext_allowed("pdf")) return 10;
        if (ext_allowed("exe") || ext_allowed("sh") || ext_allowed("php")) return 11;
        gc_puts(1, "OK selftest=gc_io2_attachment_mime_allow_core\n");
        return 0;
    }
    if (argc == 5 && gc_streq(argv[1], "--check")) {
        const char *ext = argv[2];
        u64 sz = 0, max_b = 0;
        if (!gc_parse_u64(argv[3], &sz) || !gc_parse_u64(argv[4], &max_b) || max_b == 0) {
            gc_puts(2, "ERR bad_input\n");
            return 2;
        }
        if (!ext_allowed(ext)) {
            gc_puts(1, "DENY_EXT\n");
            return 1;
        }
        if (sz == 0) {
            gc_puts(1, "DENY_EMPTY\n");
            return 1;
        }
        if (sz > max_b) {
            gc_puts(1, "DENY_SIZE\n");
            return 1;
        }
        gc_puts(1, "ALLOW\n");
        return 0;
    }
    gc_puts(2, "USAGE: --selftest | --check <ext> <size_bytes> <max_bytes>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
