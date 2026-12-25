/*
 * gs_gc_batch2_validators.c — Standalone zero-libc ELF64 replacement for
 * GreenChat pure-logic core validators (Batch 2):
 *   1. green_assets.ts:  greenAssetIssuanceMode(assetId, kind)
 *   2. asset_network.ts: walletLegacyChain(assetId, chain) + isInternalLedgerGusd
 *   3. call_id.ts:       callIdFromEntropy(16-byte stdin)
 *   4. client_op_id.ts:  exactClientOperationId(raw, maxLen, minLen)
 *
 * Links selfhost-pure-gs/runtime/gs_rt_fs.s and gs_rt_arena.s.
 * No libc, no dynamic linker, no heap allocations.
 */

typedef unsigned char      u8;
typedef unsigned int       u32;
typedef signed long long   i64;
typedef unsigned long long u64;

extern long gs_sys_read(long fd, void *buf, unsigned long count);
extern long gs_sys_write_all(long fd, const void *buf, unsigned long count);
extern void gs_arena_init(void *a, void *buf, unsigned long cap);
extern void gs_arena_append_bytes(void *a, const void *src, unsigned long len);
extern void gs_arena_append_cstr(void *a, const char *s);
extern void gs_arena_append_u64_dec(void *a, unsigned long val);

#define OUT_CAP 4096
#define I64_MAX 9223372036854775807LL

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} GsArena;

static u8 g_out[OUT_CAP];

static int cstr_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static u64 cstr_len(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int is_ecma_ws(u32 cp) {
    if (cp == 0x09 || cp == 0x0A || cp == 0x0B || cp == 0x0C || cp == 0x0D || cp == 0x20) return 1;
    if (cp == 0xA0 || cp == 0x1680 || cp == 0x2028 || cp == 0x2029 || cp == 0x202F || cp == 0x205F || cp == 0x3000 || cp == 0xFEFF) return 1;
    if (cp >= 0x2000 && cp <= 0x200A) return 1;
    return 0;
}

/* Decode next UTF-8 codepoint; returns byte count (>=1), sets *cp. */
static u64 utf8_next(const u8 *s, u64 len, u32 *cp) {
    u8 b0 = s[0];
    if (b0 < 0x80) { *cp = b0; return 1; }
    if ((b0 & 0xE0) == 0xC0 && len >= 2) {
        *cp = ((u32)(b0 & 0x1F) << 6) | (u32)(s[1] & 0x3F);
        return 2;
    }
    if ((b0 & 0xF0) == 0xE0 && len >= 3) {
        *cp = ((u32)(b0 & 0x0F) << 12) | ((u32)(s[1] & 0x3F) << 6) | (u32)(s[2] & 0x3F);
        return 3;
    }
    if ((b0 & 0xF8) == 0xF0 && len >= 4) {
        *cp = ((u32)(b0 & 0x07) << 18) | ((u32)(s[1] & 0x3F) << 12) | ((u32)(s[2] & 0x3F) << 6) | (u32)(s[3] & 0x3F);
        return 4;
    }
    *cp = b0;
    return 1;
}

static int is_all_ecma_ws(const char *str) {
    const u8 *s = (const u8 *)str;
    u64 len = cstr_len(str);
    u64 i = 0;
    while (i < len) {
        u32 cp = 0;
        u64 step = utf8_next(s + i, len - i, &cp);
        if (!is_ecma_ws(cp)) return 0;
        i += step;
    }
    return 1;
}

static int has_boundary_ws_and_utf16_len(const char *str, u64 *utf16_len) {
    const u8 *s = (const u8 *)str;
    u64 len = cstr_len(str);
    if (len == 0) { *utf16_len = 0; return 0; }
    u32 first = 0, last = 0;
    u64 i = 0, units = 0;
    int first_set = 0;
    while (i < len) {
        u32 cp = 0;
        u64 step = utf8_next(s + i, len - i, &cp);
        if (!first_set) { first = cp; first_set = 1; }
        last = cp;
        units += (cp > 0xFFFF) ? 2 : 1;
        i += step;
    }
    *utf16_len = units;
    return is_ecma_ws(first) || is_ecma_ws(last);
}

static void append_json_escaped(GsArena *a, const char *s) {
    static const char hex[] = "0123456789abcdef";
    gs_arena_append_cstr(a, "\"");
    for (u64 i = 0; s[i]; i++) {
        u8 c = (u8)s[i];
        if (c == '"' || c == '\\') {
            char buf[2] = { '\\', (char)c };
            gs_arena_append_bytes(a, buf, 2);
        } else if (c == '\n') {
            gs_arena_append_cstr(a, "\\n");
        } else if (c == '\r') {
            gs_arena_append_cstr(a, "\\r");
        } else if (c == '\t') {
            gs_arena_append_cstr(a, "\\t");
        } else if (c < 0x20) {
            char buf[6] = { '\\', 'u', '0', '0', hex[(c >> 4) & 0xF], hex[c & 0xF] };
            gs_arena_append_bytes(a, buf, 6);
        } else {
            gs_arena_append_bytes(a, &c, 1);
        }
    }
    gs_arena_append_cstr(a, "\"");
}

static int parse_i64_strict(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') { neg = 1; s++; }
    if (!*s) return 0;
    u64 limit = neg ? ((u64)I64_MAX + 1ULL) : (u64)I64_MAX;
    u64 v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        u64 d = (u64)(*s - '0');
        if (v > (limit - d) / 10ULL) return 0;
        v = v * 10ULL + d;
        s++;
    }
    *out = neg ? -(i64)v : (i64)v;
    return 1;
}

int main_entry(int argc, char **argv) {
    GsArena a;
    gs_arena_init(&a, g_out, OUT_CAP);

    if (argc < 2) {
        gs_arena_append_cstr(&a, "{\"error\":\"missing_command\"}\n");
        gs_sys_write_all(1, g_out, a.pos);
        return 2;
    }

    const char *cmd = argv[1];

    /* 1. issuance-mode <assetId> <kind> */
    if (cstr_eq(cmd, "issuance-mode")) {
        if (argc != 4) {
            gs_arena_append_cstr(&a, "{\"error\":\"bad_args\"}\n");
            gs_sys_write_all(1, g_out, a.pos);
            return 2;
        }
        const char *asset = argv[2];
        const char *kind = argv[3];
        const char *mode = "external";
        if (cstr_eq(asset, "GCN")) {
            mode = "fixed";
        } else if (cstr_eq(asset, "GUSD")) {
            mode = "expandable";
        } else if (asset[0] == 'G' && cstr_eq(kind, "gfiat")) {
            mode = "expandable";
        }
        gs_arena_append_cstr(&a, "{\"mode\":\"");
        gs_arena_append_cstr(&a, mode);
        gs_arena_append_cstr(&a, "\"}\n");
        gs_sys_write_all(1, g_out, a.pos);
        return 0;
    }

    /* 2. legacy-chain <assetId> <chain> */
    if (cstr_eq(cmd, "legacy-chain")) {
        if (argc != 4) {
            gs_arena_append_cstr(&a, "{\"error\":\"bad_args\"}\n");
            gs_sys_write_all(1, g_out, a.pos);
            return 2;
        }
        const char *asset = argv[2];
        const char *chain = argv[3];
        int is_gusd = cstr_eq(asset, "GUSD");
        int keep = (!is_gusd && chain[0] != '\0' && !is_all_ecma_ws(chain));
        gs_arena_append_cstr(&a, "{\"chain\":");
        if (keep) {
            append_json_escaped(&a, chain);
        } else {
            gs_arena_append_cstr(&a, "null");
        }
        gs_arena_append_cstr(&a, ",\"internal_gusd\":");
        gs_arena_append_u64_dec(&a, is_gusd ? 1 : 0);
        gs_arena_append_cstr(&a, "}\n");
        gs_sys_write_all(1, g_out, a.pos);
        return 0;
    }

    /* 3. call-id (reads raw bytes from stdin; requires exactly 16 bytes) */
    if (cstr_eq(cmd, "call-id")) {
        u8 ent[32];
        u64 got = 0;
        while (got < sizeof(ent)) {
            long n = gs_sys_read(0, ent + got, sizeof(ent) - got);
            if (n < 0) return 3;
            if (n == 0) break;
            got += (u64)n;
        }
        if (got != 16) {
            gs_arena_append_cstr(&a, "{\"error\":\"range_error\",\"reason\":\"call id entropy must be exactly 16 bytes\"}\n");
            gs_sys_write_all(1, g_out, a.pos);
            return 3;
        }
        static const char hex[] = "0123456789abcdef";
        char id[34];
        id[0] = 'c';
        for (int i = 0; i < 16; i++) {
            id[1 + i * 2] = hex[(ent[i] >> 4) & 0xF];
            id[2 + i * 2] = hex[ent[i] & 0xF];
        }
        id[33] = '\0';
        gs_arena_append_cstr(&a, "{\"id\":\"");
        gs_arena_append_bytes(&a, id, 33);
        gs_arena_append_cstr(&a, "\"}\n");
        gs_sys_write_all(1, g_out, a.pos);
        return 0;
    }

    /* 4. client-op-id <raw> <maxLen> <minLen> */
    if (cstr_eq(cmd, "client-op-id")) {
        if (argc != 5) {
            gs_arena_append_cstr(&a, "{\"error\":\"bad_args\"}\n");
            gs_sys_write_all(1, g_out, a.pos);
            return 2;
        }
        i64 max_len = 0, min_len = 0;
        if (!parse_i64_strict(argv[3], &max_len) || !parse_i64_strict(argv[4], &min_len) ||
            min_len < 1 || max_len < min_len || max_len > 9007199254740991LL) {
            gs_arena_append_cstr(&a, "{\"error\":\"invalid_bounds\"}\n");
            gs_sys_write_all(1, g_out, a.pos);
            return 2;
        }
        const char *raw = argv[2];
        u64 u16len = 0;
        int bad_ws = has_boundary_ws_and_utf16_len(raw, &u16len);
        int ok = (!bad_ws && u16len >= (u64)min_len && u16len <= (u64)max_len);
        gs_arena_append_cstr(&a, "{\"ok\":");
        gs_arena_append_u64_dec(&a, (u64)ok);
        gs_arena_append_cstr(&a, ",\"value\":");
        if (ok) {
            append_json_escaped(&a, raw);
        } else {
            gs_arena_append_cstr(&a, "null");
        }
        gs_arena_append_cstr(&a, "}\n");
        gs_sys_write_all(1, g_out, a.pos);
        return 0;
    }

    gs_arena_append_cstr(&a, "{\"error\":\"unknown_command\"}\n");
    gs_sys_write_all(1, g_out, a.pos);
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "xor %%rbp, %%rbp\n\t"
        "mov (%%rsp), %%edi\n\t"
        "lea 8(%%rsp), %%rsi\n\t"
        "and $-16, %%rsp\n\t"
        "call main_entry\n\t"
        "mov %%eax, %%edi\n\t"
        "mov $60, %%eax\n\t"
        "syscall\n\t"
        :
        :
        : "memory"
    );
}
