#include "gc_io_common.h"

/* Wave 3 #4: Strict binary media magic-bytes detector (anti-spoof) */
static int starts_with(const char *s, const char *prefix) {
    while (*prefix) {
        if (*s != *prefix) return 0;
        s++; prefix++;
    }
    return 1;
}

static const char *detect_magic(const char *hex_prefix) {
    if (starts_with(hex_prefix, "89504e470d0a1a0a")) return "PNG";
    if (starts_with(hex_prefix, "ffd8ff")) return "JPEG";
    if (starts_with(hex_prefix, "255044462d")) return "PDF";
    if (starts_with(hex_prefix, "504b0304")) return "ZIP";
    if (starts_with(hex_prefix, "52494646")) return "RIFF";
    return "UNKNOWN";
}

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        if (!gc_streq(detect_magic("89504e470d0a1a0a0000"), "PNG")) return 10;
        if (!gc_streq(detect_magic("ffd8ffe0"), "JPEG")) return 11;
        if (!gc_streq(detect_magic("255044462d31"), "PDF")) return 12;
        if (!gc_streq(detect_magic("4d5a9000"), "UNKNOWN")) return 13; /* MZ exe rejected */
        gc_puts(1, "OK selftest=gc_io3_media_header_magic_core\n");
        return 0;
    }
    if (argc == 3 && gc_streq(argv[1], "--detect")) {
        const char *m = detect_magic(argv[2]);
        gc_puts(1, m);
        gc_puts(1, "\n");
        return gc_streq(m, "UNKNOWN") ? 1 : 0;
    }
    gc_puts(2, "USAGE: --selftest | --detect <lower_hex_prefix>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
