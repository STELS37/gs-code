/*
 * gs_gc_batch13_validators.c — Standalone zero-libc ELF64 replacement for:
 *   1. fee-policy.gs       (asset class, withdraw markup, fee total, splitFee, splitWithdrawalFee, payableFeeBp)
 *   2. message-contract.gs (physical_message_kind, assert_kind_mime, request_text_bounds, positive_integer_body)
 *   3. pow.gs              (SHA-256 leading-zero-bit Proof-of-Work verifier)
 *
 * Links /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_fs.s and gs_rt_arena.s.
 * No libc, no dynamic linker, no heap allocation.
 */

typedef unsigned long       u64;
typedef unsigned int        u32;
typedef unsigned char       u8;
typedef long                i64;
typedef unsigned __int128   u128;

/* Raw Linux x86_64 syscalls */
static inline i64 sys_write(int fd, const void *buf, u64 len) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(1), "D"(fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static u64 cstr_len(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int cstr_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static void write_str(int fd, const char *s) {
    (void)sys_write(fd, s, cstr_len(s));
}

static void write_u64(int fd, u64 v) {
    char rev[24];
    int r = 0;
    if (v == 0) {
        rev[r++] = '0';
    } else {
        while (v > 0) {
            rev[r++] = (char)('0' + (v % 10ULL));
            v /= 10ULL;
        }
    }
    char buf[24];
    for (int i = 0; i < r; i++) buf[i] = rev[r - 1 - i];
    (void)sys_write(fd, buf, (u64)r);
}

static void write_i64(int fd, i64 v) {
    if (v < 0) {
        write_str(fd, "-");
        write_u64(fd, (u64)(-(v + 1)) + 1ULL);
    } else {
        write_u64(fd, (u64)v);
    }
}

static int parse_u64_strict(const char *s, u64 *out) {
    if (!s || !*s) return 0;
    u64 acc = 0;
    for (u64 i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 d = (u64)(s[i] - '0');
        if (acc > (~0ULL - d) / 10ULL) return 0;
        acc = acc * 10ULL + d;
    }
    *out = acc;
    return 1;
}

static int parse_i64_strict(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    u64 i = 0;
    if (s[0] == '-') {
        neg = 1;
        i = 1;
    } else if (s[0] == '+') {
        i = 1;
    }
    if (!s[i]) return 0;
    u64 acc = 0;
    u64 limit = neg ? (1ULL << 63) : ((1ULL << 63) - 1ULL);
    while (s[i]) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 d = (u64)(s[i] - '0');
        if (acc > (limit - d) / 10ULL) return 0;
        acc = acc * 10ULL + d;
        i++;
    }
    *out = neg ? (acc == (1ULL << 63) ? (i64)(1ULL << 63) : -(i64)acc) : (i64)acc;
    return 1;
}

static u8 ascii_lower(u8 c) {
    return (c >= 'A' && c <= 'Z') ? (u8)(c + 32) : c;
}

/* =====================================================================
 * 1. fee-policy.gs (exact u64/u128 arithmetic, zero float)
 * ===================================================================== */
static int fp_asset_class(const char *kind) {
    if (cstr_eq(kind, "gcoin")) return 1;
    if (cstr_eq(kind, "stable") || cstr_eq(kind, "gfiat")) return 2;
    if (cstr_eq(kind, "demo")) return 3;
    return 4;
}

static u64 fp_withdraw_markup(u64 cls, u64 exempt, u64 cfg_bp) {
    if (cls == 3) return 0;
    if (exempt != 0) return 0;
    if (cls == 1) return 5000;
    return cfg_bp;
}

static u64 u128_div_u64(u128 n, u64 d) {
    u64 hi = (u64)(n >> 64);
    u64 lo = (u64)n;
    u64 q_hi = 0;
    if (hi >= d) {
        q_hi = hi / d;
        hi %= d;
    }
    u64 q_lo;
    __asm__("divq %2" : "=a"(q_lo) : "d"(hi), "r"(d), "0"(lo));
    (void)q_hi;
    return q_lo;
}

static u64 fp_withdrawal_total(u64 cost, u64 markup_bp, u64 floor_val) {
    u64 add = u128_div_u64((u128)cost * (u128)markup_bp, 10000ULL);
    u64 m = cost + add;
    return m > floor_val ? m : floor_val;
}

static void fp_split_fee(u64 cls, u64 fee, u64 *to_fees, u64 *to_rev) {
    if (fee == 0) {
        *to_fees = 0;
        *to_rev = 0;
        return;
    }
    if (cls == 3) {
        *to_fees = fee;
        *to_rev = 0;
        return;
    }
    u64 num = (cls == 1) ? 2500ULL : 2000ULL;
    u64 den = (cls == 1) ? 15000ULL : 10000ULL;
    u64 rev = u128_div_u64((u128)fee * (u128)num, den);
    *to_rev = rev;
    *to_fees = fee - rev;
}

static void fp_split_withdrawal(u64 cls, u64 total, u64 markup_bp,
                                u64 *cov, u64 *to_fees, u64 *to_rev, u64 *to_bb) {
    if (total == 0) {
        *cov = *to_fees = *to_rev = *to_bb = 0;
        return;
    }
    if (cls == 3) {
        *cov = 0;
        *to_fees = total;
        *to_rev = 0;
        *to_bb = 0;
        return;
    }
    u64 denom = 10000ULL + markup_bp;
    u64 c = u128_div_u64((u128)total * 10000U + (u128)(denom - 1ULL), denom);
    u64 margin = (total > c) ? (total - c) : 0;
    u64 rev = margin >> 1;
    u64 bb = margin - rev;
    *cov = c;
    *to_fees = 0;
    *to_rev = rev;
    *to_bb = bb;
}

/* =====================================================================
 * 2. message-contract.gs
 * ===================================================================== */
static const char *mc_physical_kind(const char *kind) {
    if (cstr_eq(kind, "note") || cstr_eq(kind, "contact") || cstr_eq(kind, "location")) return "text";
    if (cstr_eq(kind, "audio")) return "file";
    return kind;
}

static int starts_with_ci(const char *s, const char *prefix) {
    while (*prefix) {
        if (!*s || ascii_lower((u8)*s) != ascii_lower((u8)*prefix)) return 0;
        s++;
        prefix++;
    }
    return 1;
}

static int mc_assert_kind_mime(const char *kind, const char *mime) {
    if (cstr_eq(kind, "photo") && !starts_with_ci(mime, "image/")) return 1;
    if (cstr_eq(kind, "video") && !starts_with_ci(mime, "video/")) return 2;
    if ((cstr_eq(kind, "voice") || cstr_eq(kind, "audio")) && !starts_with_ci(mime, "audio/")) return 3;
    return 0;
}

static int mc_is_ws(u32 c) {
    return (c >= 9 && c <= 13) || c == 32 || c == 160 || c == 5760 ||
           (c >= 8192 && c <= 8202) || c == 8232 || c == 8233 ||
           c == 8239 || c == 8287 || c == 12288 || c == 65279;
}

static i64 mc_request_text_bounds(const char *s, i64 kind, i64 tag) {
    if (kind < 0 || kind > 2 || tag < 0 || tag > 2) return -4;
    if (tag == 0) return (kind == 1) ? -2 : 0;
    if (tag == 2) return -1;
    const u8 *p = (const u8 *)s;
    i64 a = 0, b = 0, len = 0;
    int seen_non_ws = 0;
    while (*p) {
        u32 cp = 0;
        if (p[0] < 0x80) { cp = p[0]; p += 1; }
        else if ((p[0] & 0xE0) == 0xC0 && (p[1] & 0xC0) == 0x80) {
            cp = ((u32)(p[0] & 0x1F) << 6) | (u32)(p[1] & 0x3F); p += 2;
        } else if ((p[0] & 0xF0) == 0xE0 && (p[1] & 0xC0) == 0x80 && (p[2] & 0xC0) == 0x80) {
            cp = ((u32)(p[0] & 0x0F) << 12) | ((u32)(p[1] & 0x3F) << 6) | (u32)(p[2] & 0x3F); p += 3;
        } else if ((p[0] & 0xF8) == 0xF0 && (p[1] & 0xC0) == 0x80 &&
                   (p[2] & 0xC0) == 0x80 && (p[3] & 0xC0) == 0x80) {
            cp = ((u32)(p[0] & 0x07) << 18) | ((u32)(p[1] & 0x3F) << 12) |
                 ((u32)(p[2] & 0x3F) << 6) | (u32)(p[3] & 0x3F); p += 4;
        } else {
            return -4;
        }
        i64 ulen = (cp > 0xFFFFU) ? 2 : 1;
        if (!mc_is_ws(cp)) {
            if (!seen_non_ws) { a = len; seen_non_ws = 1; }
            b = len + ulen;
        }
        len += ulen;
        if (len > 2147483647LL) return -4;
    }
    if (kind == 2) return len;
    if (kind == 1 && (!seen_non_ws || b > a + 64)) return -3;
    if (!seen_non_ws) return 0;
    return (a & 0x7FFFFFFFLL) * 2147483648LL + (b & 0x7FFFFFFFLL);
}

static int mc_pos_int_body(u64 tag, u64 a, u64 b, u64 c, u64 d) {
    if (tag != 1 || a > 65535 || b > 65535 || c > 65535 || d > 65535) return 0;
    u32 hi = (u32)((d << 16) | c);
    u32 lo = (u32)((b << 16) | a);
    u32 sign = hi >> 31;
    u32 exp = (hi >> 20) & 2047U;
    if (sign != 0 || exp < 1023U || exp > 1075U) return 0;
    u32 frac_bits = 1075U - exp;
    if (frac_bits >= 32U) {
        u32 mask = (frac_bits == 32U) ? 0U : ((1U << (frac_bits - 32U)) - 1U);
        return (lo == 0 && (hi & mask) == 0) ? 1 : 0;
    }
    u32 mask = (1U << frac_bits) - 1U;
    return (lo & mask) == 0 ? 1 : 0;
}

/* =====================================================================
 * 3. pow.gs (SHA-256 leading-zero-bit Proof-of-Work verifier)
 * ===================================================================== */
static const u32 k_sha256[64] = {
    0x428a2f98U,0x71374491U,0xb5c0fbcfU,0xe9b5dba5U,0x3956c25bU,0x59f111f1U,0x923f82a4U,0xab1c5ed5U,
    0xd807aa98U,0x12835b01U,0x243185beU,0x550c7dc3U,0x72be5d74U,0x80deb1feU,0x9bdc06a7U,0xc19bf174U,
    0xe49b69c1U,0xefbe4786U,0x0fc19dc6U,0x240ca1ccU,0x2de92c6fU,0x4a7484aaU,0x5cb0a9dcU,0x76f988daU,
    0x983e5152U,0xa831c66dU,0xb00327c8U,0xbf597fc7U,0xc6e00bf3U,0xd5a79147U,0x06ca6351U,0x14292967U,
    0x27b70a85U,0x2e1b2138U,0x4d2c6dfcU,0x53380d13U,0x650a7354U,0x766a0abbU,0x81c2c92eU,0x92722c85U,
    0xa2bfe8a1U,0xa81a664bU,0xc24b8b70U,0xc76c51a3U,0xd192e819U,0xd6990624U,0xf40e3585U,0x106aa070U,
    0x19a4c116U,0x1e376c08U,0x2748774cU,0x34b0bcb5U,0x391c0cb3U,0x4ed8aa4aU,0x5b9cca4fU,0x682e6ff3U,
    0x748f82eeU,0x78a5636fU,0x84c87814U,0x8cc70208U,0x90befffaU,0xa4506cebU,0xbef9a3f7U,0xc67178f2U
};

static inline u32 rotr32(u32 x, u32 n) { return (x >> n) | (x << (32U - n)); }

static void sha256_compress(u32 h[8], const u8 blk[64]) {
    u32 w[64];
    for (int i = 0; i < 16; i++) {
        w[i] = ((u32)blk[i*4] << 24) | ((u32)blk[i*4+1] << 16) |
               ((u32)blk[i*4+2] << 8) | (u32)blk[i*4+3];
    }
    for (int i = 16; i < 64; i++) {
        u32 s0 = rotr32(w[i-15], 7) ^ rotr32(w[i-15], 18) ^ (w[i-15] >> 3);
        u32 s1 = rotr32(w[i-2], 17) ^ rotr32(w[i-2], 19) ^ (w[i-2] >> 10);
        w[i] = w[i-16] + s0 + w[i-7] + s1;
    }
    u32 a=h[0], b=h[1], c=h[2], d=h[3], e=h[4], f=h[5], g=h[6], hh=h[7];
    for (int i = 0; i < 64; i++) {
        u32 S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
        u32 ch = (e & f) ^ ((~e) & g);
        u32 t1 = hh + S1 + ch + k_sha256[i] + w[i];
        u32 S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
        u32 maj = (a & b) ^ (a & c) ^ (b & c);
        u32 t2 = S0 + maj;
        hh=g; g=f; f=e; e=d+t1; d=c; c=b; b=a; a=t1+t2;
    }
    h[0]+=a; h[1]+=b; h[2]+=c; h[3]+=d; h[4]+=e; h[5]+=f; h[6]+=g; h[7]+=hh;
}

static u32 clz32(u32 x) {
    if (x == 0) return 32;
    u32 n = 0;
    if ((x >> 16) == 0) { n += 16; x <<= 16; }
    if ((x >> 24) == 0) { n += 8;  x <<= 8; }
    if ((x >> 28) == 0) { n += 4;  x <<= 4; }
    if ((x >> 30) == 0) { n += 2;  x <<= 2; }
    if ((x >> 31) == 0) { n += 1; }
    return n;
}

static int pow_verify(const char *salt, const char *nonce, u64 bits, int *out_ok, u32 *out_lz) {
    u64 slen = cstr_len(salt);
    u64 nlen = cstr_len(nonce);
    if (slen != 16 || nlen < 1 || nlen > 64 || bits < 1 || bits > 256) return 0;
    for (u64 i = 0; i < 16; i++) {
        u8 c = (u8)salt[i];
        if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return 0;
    }
    u8 msg[128];
    for (int i = 0; i < 128; i++) msg[i] = 0;
    for (u64 i = 0; i < 16; i++) msg[i] = (u8)salt[i];
    msg[16] = ':';
    for (u64 i = 0; i < nlen; i++) msg[17 + i] = (u8)nonce[i];
    u64 total = 17 + nlen;
    msg[total] = 0x80;
    u64 bit_len = total * 8ULL;
    u32 h[8] = {
        0x6a09e667U, 0xbb67ae85U, 0x3c6ef372U, 0xa54ff53aU,
        0x510e527fU, 0x9b05688cU, 0x1f83d9abU, 0x5be0cd19U
    };
    if (total <= 55) {
        msg[62] = (u8)((bit_len >> 8) & 0xFFU);
        msg[63] = (u8)(bit_len & 0xFFU);
        sha256_compress(h, msg);
    } else {
        sha256_compress(h, msg);
        msg[126] = (u8)((bit_len >> 8) & 0xFFU);
        msg[127] = (u8)(bit_len & 0xFFU);
        sha256_compress(h, msg + 64);
    }
    u32 lz = 0;
    for (int i = 0; i < 8; i++) {
        if (h[i] == 0) lz += 32;
        else { lz += clz32(h[i]); break; }
    }
    *out_lz = lz;
    *out_ok = (lz >= bits) ? 1 : 0;
    return 1;
}

static int usage_err(void) {
    write_str(2, "ERR_ARGS\n");
    return 2;
}

int c_main(int argc, char **argv) {
    if (argc < 2) return usage_err();
    const char *cmd = argv[1];

    if (cstr_eq(cmd, "fp-class")) {
        if (argc != 3) return usage_err();
        write_i64(1, fp_asset_class(argv[2]));
        write_str(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "fp-markup")) {
        if (argc != 5) return usage_err();
        u64 cls, ex, cfg;
        if (!parse_u64_strict(argv[2], &cls) || !parse_u64_strict(argv[3], &ex) ||
            !parse_u64_strict(argv[4], &cfg)) return usage_err();
        write_u64(1, fp_withdraw_markup(cls, ex, cfg));
        write_str(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "fp-total")) {
        if (argc != 5) return usage_err();
        u64 cost, bp, fl;
        if (!parse_u64_strict(argv[2], &cost) || !parse_u64_strict(argv[3], &bp) ||
            !parse_u64_strict(argv[4], &fl)) return usage_err();
        write_u64(1, fp_withdrawal_total(cost, bp, fl));
        write_str(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "fp-split-fee")) {
        if (argc != 4) return usage_err();
        u64 cls, fee, to_fees, to_rev;
        if (!parse_u64_strict(argv[2], &cls) || !parse_u64_strict(argv[3], &fee)) return usage_err();
        fp_split_fee(cls, fee, &to_fees, &to_rev);
        write_u64(1, to_fees); write_str(1, " "); write_u64(1, to_rev); write_str(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "fp-split-withdraw")) {
        if (argc != 5) return usage_err();
        u64 cls, total, bp, cov, tf, tr, tb;
        if (!parse_u64_strict(argv[2], &cls) || !parse_u64_strict(argv[3], &total) ||
            !parse_u64_strict(argv[4], &bp)) return usage_err();
        fp_split_withdrawal(cls, total, bp, &cov, &tf, &tr, &tb);
        write_u64(1, cov); write_str(1, " ");
        write_u64(1, tf);  write_str(1, " ");
        write_u64(1, tr);  write_str(1, " ");
        write_u64(1, tb);  write_str(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "mc-phys-kind")) {
        if (argc != 3) return usage_err();
        write_str(1, mc_physical_kind(argv[2]));
        write_str(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "mc-kind-mime")) {
        if (argc != 4) return usage_err();
        write_i64(1, mc_assert_kind_mime(argv[2], argv[3]));
        write_str(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "mc-text-bounds")) {
        if (argc != 5) return usage_err();
        i64 kind, tag;
        if (!parse_i64_strict(argv[3], &kind) || !parse_i64_strict(argv[4], &tag)) return usage_err();
        write_i64(1, mc_request_text_bounds(argv[2], kind, tag));
        write_str(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "mc-pos-int")) {
        if (argc != 7) return usage_err();
        u64 tag, a, b, c, d;
        if (!parse_u64_strict(argv[2], &tag) || !parse_u64_strict(argv[3], &a) ||
            !parse_u64_strict(argv[4], &b) || !parse_u64_strict(argv[5], &c) ||
            !parse_u64_strict(argv[6], &d)) return usage_err();
        write_i64(1, mc_pos_int_body(tag, a, b, c, d));
        write_str(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "pow-verify")) {
        if (argc != 5) return usage_err();
        u64 bits;
        if (!parse_u64_strict(argv[4], &bits)) return usage_err();
        int ok = 0;
        u32 lz = 0;
        if (!pow_verify(argv[2], argv[3], bits, &ok, &lz)) {
            write_str(1, "0 -1\n");
        } else {
            write_i64(1, ok); write_str(1, " "); write_u64(1, lz); write_str(1, "\n");
        }
        return 0;
    }

    write_str(2, "ERR_UNKNOWN_CMD\n");
    return 2;
}

__attribute__((naked, noreturn)) void _start(void) {
    __asm__ volatile(
        "xor %%rbp, %%rbp\n"
        "mov (%%rsp), %%rdi\n"
        "lea 8(%%rsp), %%rsi\n"
        "and $-16, %%rsp\n"
        "call c_main\n"
        "mov %%eax, %%edi\n"
        "mov $60, %%eax\n"
        "syscall\n"
        ::: "memory"
    );
}
