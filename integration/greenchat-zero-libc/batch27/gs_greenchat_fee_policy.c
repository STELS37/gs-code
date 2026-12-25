/*
 * Standalone zero-libc ELF64 kernel for GreenChat fee_policy.ts
 * (batch27 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/fee-policy.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;
typedef unsigned __int128 u128;

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out_str(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static void out_u64(u64 v) {
    char buf[32];
    int i = 0;
    if (v == 0) { buf[i++] = '0'; }
    else { while (v > 0) { buf[i++] = (char)('0' + (v % 10)); v /= 10; } }
    char rev[32];
    for (int j = 0; j < i; j++) rev[j] = buf[i - 1 - j];
    gs_sys_write_all(1, rev, (u64)i);
}
static int streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}
static int parse_u64(const char *s, u64 *out) {
    if (!s || !s[0]) return 0;
    u64 v = 0;
    for (u64 i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 d = (u64)(s[i] - '0');
        if (v > ((~0ULL) - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    *out = v;
    return 1;
}
static int parse_u32(const char *s, u32 *out) {
    u64 v = 0;
    if (!parse_u64(s, &v) || v > 0xFFFFFFFFULL) return 0;
    *out = (u32)v;
    return 1;
}

/* Asset classes: 1=gcoin, 2=stable|gfiat, 3=demo, 4=other */
static u32 fee_asset_class(const char *s) {
    if (streq(s, "gcoin")) return 1;
    if (streq(s, "stable") || streq(s, "gfiat")) return 2;
    if (streq(s, "demo")) return 3;
    return 4;
}

static u32 withdraw_markup_bp(u32 cls, u32 exempt, u32 cfg_bp) {
    if (cls == 3 || exempt != 0) return 0;
    if (cls == 1) return 5000;
    return cfg_bp;
}

/* Exact 96-bit (a * m + add) / d -> 64-bit quotient, zero libgcc helpers */
static u64 mul_add_div_u32(u64 a, u32 m, u32 add, u32 d) {
    u64 a_lo = (u32)a;
    u64 a_hi = a >> 32;
    u64 p0 = a_lo * (u64)m;
    u64 p1 = a_hi * (u64)m;
    u64 w0 = (u32)p0;
    u64 w1 = (p0 >> 32) + (u32)p1;
    u64 w2 = (p1 >> 32) + (w1 >> 32);
    w1 = (u32)w1;
    w0 += (u64)add;
    if (w0 > 0xFFFFFFFFULL) { w0 &= 0xFFFFFFFFULL; w1++; if (w1 > 0xFFFFFFFFULL) { w1 &= 0xFFFFFFFFULL; w2++; } }
    u64 rem = 0, q_lo = 0, q_hi = 0;
    for (int bitPos = 95; bitPos >= 0; bitPos--) {
        u64 limb = (bitPos >= 64) ? w2 : (bitPos >= 32) ? w1 : w0;
        int sh = (bitPos >= 64) ? (bitPos - 64) : (bitPos >= 32) ? (bitPos - 32) : bitPos;
        rem = (rem << 1) | ((limb >> sh) & 1ULL);
        if (rem >= (u64)d) {
            rem -= (u64)d;
            if (bitPos >= 32 && bitPos < 64) q_hi |= (1ULL << (bitPos - 32));
            else if (bitPos < 32) q_lo |= (1ULL << bitPos);
        }
    }
    return (q_hi << 32) | q_lo;
}

static u64 withdrawal_fee_total(u64 cost, u32 markup_bp, u64 floor_val) {
    u64 add = mul_add_div_u32(cost, markup_bp, 0, 10000);
    u64 tot = cost + add;
    return tot > floor_val ? tot : floor_val;
}

static void split_fee(u32 cls, u64 fee, u64 *to_fees, u64 *to_rev) {
    if (fee == 0) { *to_fees = 0; *to_rev = 0; return; }
    if (cls == 3) { *to_fees = fee; *to_rev = 0; return; }
    u32 num = (cls == 1) ? 2500U : 2000U;
    u32 den = (cls == 1) ? 15000U : 10000U;
    u64 rev = mul_add_div_u32(fee, num, 0, den);
    *to_rev = rev;
    *to_fees = fee - rev;
}

static void split_withdrawal_fee(
    u32 cls, u64 total, u32 markup_bp,
    u64 *out_cov, u64 *out_fees, u64 *out_rev, u64 *out_bb
) {
    if (total == 0) { *out_cov = 0; *out_fees = 0; *out_rev = 0; *out_bb = 0; return; }
    if (cls == 3) { *out_cov = 0; *out_fees = total; *out_rev = 0; *out_bb = 0; return; }
    u32 denom = 10000U + markup_bp;
    u64 cov = mul_add_div_u32(total, 10000U, denom - 1U, denom);
    u64 margin = (total > cov) ? (total - cov) : 0;
    u64 rev = margin >> 1;
    u64 bb = margin - rev;
    *out_cov = cov;
    *out_fees = 0;
    *out_rev = rev;
    *out_bb = bb;
}

static int run_selftest(void) {
    int p = 0;
    if (fee_asset_class("gcoin") == 1 && fee_asset_class("stable") == 2 &&
        fee_asset_class("gfiat") == 2 && fee_asset_class("demo") == 3 &&
        fee_asset_class("btc") == 4) p++;
    if (withdraw_markup_bp(1, 0, 2000) == 5000 && withdraw_markup_bp(3, 0, 2000) == 0 &&
        withdraw_markup_bp(2, 1, 2000) == 0 && withdraw_markup_bp(2, 0, 2500) == 2500) p++;
    if (withdrawal_fee_total(10000, 5000, 100) == 15000 &&
        withdrawal_fee_total(10, 5000, 500) == 500) p++;
    u64 tf = 0, tr = 0;
    split_fee(1, 15000, &tf, &tr);
    if (tf == 12500 && tr == 2500 && tf + tr == 15000) p++;
    u64 cov = 0, fee = 0, rev = 0, bb = 0;
    split_withdrawal_fee(1, 15001, 5000, &cov, &fee, &rev, &bb);
    if (cov + rev + bb == 15001 && fee == 0 && rev <= bb && (bb - rev) <= 1) p++;
    if (p == 5) { out_str("SELFTEST_OK=5/5\n"); return 0; }
    out_str("SELFTEST_FAIL\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { out_str("ERR_USAGE\n"); return 2; }
    if (streq(argv[1], "--selftest")) return run_selftest();

    if (streq(argv[1], "class")) {
        if (argc != 3) { out_str("ERR_ARGS\n"); return 2; }
        out_u64(fee_asset_class(argv[2])); out_str("\n"); return 0;
    }
    if (streq(argv[1], "markup")) {
        u32 cls = 0, ex = 0, bp = 0;
        if (argc != 5 || !parse_u32(argv[2], &cls) || !parse_u32(argv[3], &ex) || !parse_u32(argv[4], &bp)) {
            out_str("ERR_ARGS\n"); return 2;
        }
        out_u64(withdraw_markup_bp(cls, ex, bp)); out_str("\n"); return 0;
    }
    if (streq(argv[1], "wtot")) {
        u64 cost = 0, fl = 0; u32 bp = 0;
        if (argc != 5 || !parse_u64(argv[2], &cost) || !parse_u32(argv[3], &bp) || !parse_u64(argv[4], &fl)) {
            out_str("ERR_ARGS\n"); return 2;
        }
        out_u64(withdrawal_fee_total(cost, bp, fl)); out_str("\n"); return 0;
    }
    if (streq(argv[1], "split")) {
        u32 cls = 0; u64 fee = 0, tf = 0, tr = 0;
        if (argc != 4 || !parse_u32(argv[2], &cls) || !parse_u64(argv[3], &fee)) {
            out_str("ERR_ARGS\n"); return 2;
        }
        split_fee(cls, fee, &tf, &tr);
        out_u64(tf); out_str(","); out_u64(tr); out_str("\n"); return 0;
    }
    if (streq(argv[1], "wsplit")) {
        u32 cls = 0, bp = 0; u64 tot = 0, cov = 0, tf = 0, tr = 0, bb = 0;
        if (argc != 5 || !parse_u32(argv[2], &cls) || !parse_u64(argv[3], &tot) || !parse_u32(argv[4], &bp)) {
            out_str("ERR_ARGS\n"); return 2;
        }
        split_withdrawal_fee(cls, tot, bp, &cov, &tf, &tr, &bb);
        out_u64(tot); out_str(","); out_u64(cov); out_str(",");
        out_u64(tf); out_str(","); out_u64(tr); out_str(",");
        out_u64(bb); out_str("\n"); return 0;
    }
    if (streq(argv[1], "payable")) {
        u32 ex = 0, bp = 0;
        if (argc != 4 || !parse_u32(argv[2], &ex) || !parse_u32(argv[3], &bp)) {
            out_str("ERR_ARGS\n"); return 2;
        }
        out_u64(ex != 0 ? 0 : bp); out_str("\n"); return 0;
    }
    if (streq(argv[1], "gcoin-share")) {
        out_str("1666\n"); return 0;
    }
    out_str("ERR_OP\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %eax, %edi\n"
        "call gs_sys_exit_group\n"
    );
}
