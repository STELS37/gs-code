#include "gc_io_common.h"

/* Wave 2 #6: Zero-alloc search query normalizer + SHA-256 cache key */
static u64 norm_query(const char *in, char *out, u64 cap) {
    u64 n = 0;
    int prev_sp = 1;
    for (u64 i = 0; in[i] && n + 1 < cap; i++) {
        u8 c = (u8)in[i];
        if (c == ' ' || c == '\t' || c == '\r' || c == '\n') {
            if (!prev_sp) { out[n++] = ' '; prev_sp = 1; }
            continue;
        }
        if (c >= 'A' && c <= 'Z') c = (u8)(c + 32);
        out[n++] = (char)c;
        prev_sp = 0;
    }
    while (n > 0 && out[n - 1] == ' ') n--;
    out[n] = '\0';
    return n;
}

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        char buf[64];
        u64 n = norm_query("  Hello   WORLD\t ", buf, sizeof(buf));
        if (n != 11 || !gc_streq(buf, "hello world")) return 10;
        gc_puts(1, "OK selftest=gc_io2_search_tok_norm_core\n");
        return 0;
    }
    if (argc == 3 && gc_streq(argv[1], "--norm")) {
        char buf[1024];
        u64 n = norm_query(argv[2], buf, sizeof(buf));
        u8 dig[32];
        char hex[65];
        gs_sha256((const u8 *)buf, n, dig);
        gs_hex_encode(dig, 32, hex);
        hex[64] = '\0';
        gc_puts(1, hex);
        gc_puts(1, " ");
        gc_puts(1, buf);
        gc_puts(1, "\n");
        return 0;
    }
    gc_puts(2, "USAGE: --selftest | --norm <query>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
