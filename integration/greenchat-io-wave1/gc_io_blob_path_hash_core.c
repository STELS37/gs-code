#include "gc_io_common.h"

/* green_chat/server/src/modules/files.ts: strict sha256 blob key validation & shard path */
static int emit_blob_path(const char *sha_hex, char out[72]) {
    if (!gc_is_hex64_lower(sha_hex)) return 0;
    out[0] = sha_hex[0];
    out[1] = sha_hex[1];
    out[2] = '/';
    out[3] = sha_hex[2];
    out[4] = sha_hex[3];
    out[5] = '/';
    for (int i = 0; i < 64; i++) out[6 + i] = sha_hex[i];
    out[70] = '\0';
    return 1;
}

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        char p[72];
        const char *good = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
        if (!emit_blob_path(good, p)) return 10;
        if (p[0] != '0' || p[1] != '1' || p[2] != '/' || p[3] != '2' || p[4] != '3' || p[5] != '/') return 11;
        if (emit_blob_path("../../etc/passwd", p)) return 12;
        if (emit_blob_path("0123456789ABCDEF0123456789abcdef0123456789abcdef0123456789abcdef", p)) return 13;
        gc_puts(1, "OK selftest=gc_io_blob_path_hash_core\n");
        return 0;
    }
    if (argc == 3 && gc_streq(argv[1], "--shard")) {
        char p[72];
        if (!emit_blob_path(argv[2], p)) {
            gc_puts(2, "ERR invalid_sha256_hex\n");
            return 2;
        }
        gc_puts(1, p);
        gc_puts(1, "\n");
        return 0;
    }
    if (argc == 3 && gc_streq(argv[1], "--hash-cstr")) {
        u8 dig[32];
        char hex[65];
        gs_sha256((const u8 *)argv[2], gc_strlen(argv[2]), dig);
        gs_hex_encode(dig, 32, hex);
        hex[64] = '\0';
        char p[72];
        (void)emit_blob_path(hex, p);
        gc_puts(1, hex);
        gc_puts(1, " ");
        gc_puts(1, p);
        gc_puts(1, "\n");
        return 0;
    }
    gc_puts(2, "USAGE: --selftest | --shard <sha256_hex64> | --hash-cstr <text>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
