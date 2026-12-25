#include "gc_io_common.h"

/* Wave 2 #3: Session token validator & SHA-256 lookup key derivation */
static int is_valid_token(const char *s, u64 len) {
    if (len < 16 || len > 256) return 0;
    for (u64 i = 0; i < len; i++) {
        u8 c = (u8)s[i];
        int ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
                 (c >= '0' && c <= '9') || c == '-' || c == '_' || c == '.';
        if (!ok) return 0;
    }
    return 1;
}

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        if (is_valid_token("short", 5)) return 10;
        if (!is_valid_token("gc_sess_0123456789abcdef", 24)) return 11;
        if (is_valid_token("bad token with space!!", 22)) return 12;
        gc_puts(1, "OK selftest=gc_io2_session_token_hash_core\n");
        return 0;
    }
    if (argc == 3 && gc_streq(argv[1], "--derive")) {
        const char *tok = argv[2];
        u64 len = gc_strlen(tok);
        if (!is_valid_token(tok, len)) {
            gc_puts(2, "ERR invalid_token\n");
            return 2;
        }
        u8 dig[32];
        char hex[65];
        gs_sha256((const u8 *)tok, len, dig);
        gs_hex_encode(dig, 32, hex);
        hex[64] = '\0';
        gc_puts(1, hex);
        gc_puts(1, "\n");
        return 0;
    }
    gc_puts(2, "USAGE: --selftest | --derive <token>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
