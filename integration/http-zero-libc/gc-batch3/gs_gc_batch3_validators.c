/*
 * gs_gc_batch3_validators.c — Standalone zero-libc ELF64 replacement for
 * GreenChat pure-logic core validators (Batch 3):
 *   1. privacy-policy.gs:  privacy-default <key>, privacy-effective <key> <stored> <state>
 *   2. telegram-compat.gs: telegram-id <s> (positive decimal <= 2^53-1)
 *   3. sticker-cutout.gs:  alpha-blend <alpha> <mask> (branch-free integer round(a*m/255))
 *   4. utxo.gs:            utxo-fee <inputs> <outputs> <feeRate> <inVb> <outVb> <overheadVb>
 *
 * Links selfhost-pure-gs/runtime/gs_rt_fs.s and gs_rt_arena.s.
 * No libc, no dynamic linker, no heap allocations.
 */

typedef unsigned char      u8;
typedef signed long long   i64;
typedef unsigned long long u64;

extern long gs_sys_write_all(long fd, const void *buf, unsigned long count);
extern void gs_arena_init(void *a, void *buf, unsigned long cap);
extern void gs_arena_append_cstr(void *a, const char *s);
extern void gs_arena_append_u64_dec(void *a, unsigned long val);
extern void gs_arena_append_i64_dec(void *a, long val);

#define OUT_CAP 4096
#define I64_MAX 9223372036854775807LL
#define JS_MAX_SAFE_INT 9007199254740991LL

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

/* 1. privacy-policy.gs */
static int is_toggle_key(const char *k) {
    return cstr_eq(k, "read_receipts") || cstr_eq(k, "typing_indicator") ||
           cstr_eq(k, "forward_privacy") || cstr_eq(k, "incognito_mode");
}

static int is_reach_key(const char *k) {
    return cstr_eq(k, "who_can_message");
}

static int is_allowed_value(const char *k, const char *v) {
    if (is_toggle_key(k)) return cstr_eq(v, "on") || cstr_eq(v, "off");
    if (is_reach_key(k))  return cstr_eq(v, "everyone") || cstr_eq(v, "contacts");
    return cstr_eq(v, "everyone") || cstr_eq(v, "contacts") || cstr_eq(v, "nobody");
}

static int privacy_default_code(const char *k) {
    if (cstr_eq(k, "last_seen") || cstr_eq(k, "profile_photo") || cstr_eq(k, "group_invite") ||
        cstr_eq(k, "find_by_name") || cstr_eq(k, "who_can_message") || cstr_eq(k, "calls"))
        return 1;
    if (cstr_eq(k, "find_by_phone") || cstr_eq(k, "find_by_email") || cstr_eq(k, "birthday"))
        return 2;
    if (cstr_eq(k, "read_receipts") || cstr_eq(k, "typing_indicator"))
        return 4;
    if (cstr_eq(k, "forward_privacy") || cstr_eq(k, "incognito_mode"))
        return 5;
    return 0;
}

static int privacy_effective_stored(const char *k, const char *stored, i64 state) {
    if (state == 0) return 0;
    if (state == 1 && is_allowed_value(k, stored)) return 1;
    if (cstr_eq(k, "who_can_message")) return 2;
    if (cstr_eq(k, "read_receipts") || cstr_eq(k, "typing_indicator")) return 3;
    if (cstr_eq(k, "forward_privacy") || cstr_eq(k, "incognito_mode")) return 4;
    return 5;
}

/* 2. telegram-compat.gs */
static i64 telegram_identity_parse(const char *s) {
    u64 n = cstr_len(s);
    if (n < 1 || n > 16) return 0;
    i64 acc = 0;
    for (u64 i = 0; i < n; i++) {
        u8 ch = (u8)s[i];
        int d = (int)ch - 48;
        if (i == 0) {
            if (ch < 49 || ch > 57) return 0;
            acc = d;
        } else {
            if (ch < 48 || ch > 57) return 0;
            if (acc < 900719925474099LL || (acc == 900719925474099LL && d <= 1)) {
                acc = acc * 10LL + d;
            } else {
                return 0;
            }
        }
    }
    return (acc > 0 && acc <= JS_MAX_SAFE_INT) ? acc : 0;
}

/* 3. sticker-cutout.gs */
static i64 div510_u8(i64 x) {
    i64 b7 = x >= 65280 ? 128 : 0, r7 = x - b7 * 510;
    i64 b6 = r7 >= 32640 ? 64 : 0, r6 = r7 - b6 * 510;
    i64 b5 = r6 >= 16320 ? 32 : 0, r5 = r6 - b5 * 510;
    i64 b4 = r5 >= 8160 ? 16 : 0,  r4 = r5 - b4 * 510;
    i64 b3 = r4 >= 4080 ? 8 : 0,   r3 = r4 - b3 * 510;
    i64 b2 = r3 >= 2040 ? 4 : 0,   r2 = r3 - b2 * 510;
    i64 b1 = r2 >= 1020 ? 2 : 0,   r1 = r2 - b1 * 510;
    i64 b0 = r1 >= 510 ? 1 : 0;
    return b7 + b6 + b5 + b4 + b3 + b2 + b1 + b0;
}

static i64 alpha_blend(i64 alpha, i64 m) {
    i64 a = (alpha >= 0 && alpha <= 255) ? alpha : 0;
    i64 mv = (m >= 0 && m <= 255) ? m : 0;
    return div510_u8(a * mv * 2 + 255);
}

/* 4. utxo.gs */
static i64 utxo_tx_fee(i64 inputs, i64 outputs, i64 fee_rate, i64 in_vb, i64 out_vb, i64 overhead_vb) {
    if (inputs < 1 || inputs > 100000) return -1;
    if (outputs < 1 || outputs > 100000) return -1;
    if (fee_rate < 1 || fee_rate > 100000000) return -1;
    if (in_vb < 1 || in_vb > 10000) return -1;
    if (out_vb < 1 || out_vb > 10000) return -1;
    if (overhead_vb < 1 || overhead_vb > 10000) return -1;
    return fee_rate * (overhead_vb + inputs * in_vb + outputs * out_vb);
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

    if (cstr_eq(cmd, "privacy-default")) {
        if (argc != 3) {
            gs_arena_append_cstr(&a, "{\"error\":\"bad_args\"}\n");
            gs_sys_write_all(1, g_out, a.pos);
            return 2;
        }
        gs_arena_append_cstr(&a, "{\"code\":");
        gs_arena_append_u64_dec(&a, (u64)privacy_default_code(argv[2]));
        gs_arena_append_cstr(&a, "}\n");
        gs_sys_write_all(1, g_out, a.pos);
        return 0;
    }

    if (cstr_eq(cmd, "privacy-effective")) {
        i64 st = 0;
        if (argc != 5 || !parse_i64_strict(argv[4], &st) || st < 0 || st > 2) {
            gs_arena_append_cstr(&a, "{\"error\":\"bad_args\"}\n");
            gs_sys_write_all(1, g_out, a.pos);
            return 2;
        }
        gs_arena_append_cstr(&a, "{\"code\":");
        gs_arena_append_u64_dec(&a, (u64)privacy_effective_stored(argv[2], argv[3], st));
        gs_arena_append_cstr(&a, "}\n");
        gs_sys_write_all(1, g_out, a.pos);
        return 0;
    }

    if (cstr_eq(cmd, "telegram-id")) {
        if (argc != 3) {
            gs_arena_append_cstr(&a, "{\"error\":\"bad_args\"}\n");
            gs_sys_write_all(1, g_out, a.pos);
            return 2;
        }
        i64 v = telegram_identity_parse(argv[2]);
        gs_arena_append_cstr(&a, "{\"id\":");
        gs_arena_append_i64_dec(&a, (long)v);
        gs_arena_append_cstr(&a, "}\n");
        gs_sys_write_all(1, g_out, a.pos);
        return 0;
    }

    if (cstr_eq(cmd, "alpha-blend")) {
        i64 alpha = 0, mask = 0;
        if (argc != 4 || !parse_i64_strict(argv[2], &alpha) || !parse_i64_strict(argv[3], &mask)) {
            gs_arena_append_cstr(&a, "{\"error\":\"bad_args\"}\n");
            gs_sys_write_all(1, g_out, a.pos);
            return 2;
        }
        gs_arena_append_cstr(&a, "{\"alpha\":");
        gs_arena_append_u64_dec(&a, (u64)alpha_blend(alpha, mask));
        gs_arena_append_cstr(&a, "}\n");
        gs_sys_write_all(1, g_out, a.pos);
        return 0;
    }

    if (cstr_eq(cmd, "utxo-fee")) {
        i64 p[6];
        if (argc != 8) {
            gs_arena_append_cstr(&a, "{\"error\":\"bad_args\"}\n");
            gs_sys_write_all(1, g_out, a.pos);
            return 2;
        }
        for (int i = 0; i < 6; i++) {
            if (!parse_i64_strict(argv[2 + i], &p[i])) {
                gs_arena_append_cstr(&a, "{\"error\":\"bad_args\"}\n");
                gs_sys_write_all(1, g_out, a.pos);
                return 2;
            }
        }
        i64 fee = utxo_tx_fee(p[0], p[1], p[2], p[3], p[4], p[5]);
        gs_arena_append_cstr(&a, "{\"fee\":");
        gs_arena_append_i64_dec(&a, (long)fee);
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
