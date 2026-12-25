#include "gc_io_common.h"

/* Pure-GS zero-libc green_chat/server financial & ledger core (exact 128-bit integer math).
 * Implements real behavioral parity with:
 *   - server/src/core/money.ts (notional, fee, FX, card-fx, pro-rata, envelope, chain scale)
 *   - server/src/core/fee_policy.ts (withdrawalFeeTotal, splitFee, splitWithdrawalFee)
 *   - server/src/core/exact_amount.ts (assetNotionalNano, rescaleAssetUnitsExact)
 *   - server/src/core/backing_registry.ts (exact backing coverage & deficit)
 *   - server/src/core/gcn_buyback.ts (exact buyback sizing)
 *   - server/src/core/exchange_portfolio.ts (exact signed unrealized PnL)
 */

typedef unsigned __int128 u128;
typedef __int128 i128;

#define MONEY_BASE ((u128)1000000000ULL)
#define BASIS_POINTS ((u128)10000ULL)
#define U128_MAX ((u128)(~((u128)0)))

/* Freestanding zero-libc / zero-libgcc 128-bit unsigned division helpers. */
u128 __udivmodti4(u128 n, u128 d, u128 *rem_out) {
    if (d == 0) {
        if (rem_out) *rem_out = 0;
        return 0;
    }
    if (n < d) {
        if (rem_out) *rem_out = n;
        return 0;
    }
    if (n == d) {
        if (rem_out) *rem_out = 0;
        return 1;
    }
    u128 q = 0;
    u128 r = 0;
    for (int i = 127; i >= 0; i--) {
        r = (r << 1) | ((n >> i) & (u128)1);
        if (r >= d) {
            r -= d;
            q |= ((u128)1) << i;
        }
    }
    if (rem_out) *rem_out = r;
    return q;
}

u128 __udivti3(u128 n, u128 d) {
    return __udivmodti4(n, d, 0);
}

u128 __umodti3(u128 n, u128 d) {
    u128 r = 0;
    (void)__udivmodti4(n, d, &r);
    return r;
}

static u8 g_sums[65536];
static u8 g_filebuf[1048576];

static int parse_u128(const char *s, u128 *out) {
    if (!s || !*s) return 0;
    u128 v = 0;
    for (const char *p = s; *p; p++) {
        if (*p < '0' || *p > '9') return 0;
        u128 d = (u128)(*p - '0');
        if (v > (U128_MAX - d) / 10) return 0;
        v = v * 10 + d;
    }
    *out = v;
    return 1;
}

static void put_u128(i64 fd, u128 v) {
    char buf[48], out[48];
    int i = 0;
    if (v == 0) buf[i++] = '0';
    else while (v > 0) { buf[i++] = (char)('0' + (int)(v % 10)); v /= 10; }
    for (int j = 0; j < i; j++) out[j] = buf[i - 1 - j];
    (void)gs_sys_write_all(fd, out, (u64)i);
}

static void put_i128(i64 fd, i128 v) {
    if (v < 0) {
        gc_puts(fd, "-");
        u128 mag = (u128)(-(v + 1)) + 1;
        put_u128(fd, mag);
    } else {
        put_u128(fd, (u128)v);
    }
}

static int pow10_u128(u64 exp, u128 *out) {
    if (exp > 38) return 0;
    u128 r = 1;
    for (u64 i = 0; i < exp; i++) {
        if (r > U128_MAX / 10) return 0;
        r *= 10;
    }
    *out = r;
    return 1;
}

static int mul_u128(u128 a, u128 b, u128 *out) {
    if (a != 0 && b > U128_MAX / a) return 0;
    *out = a * b;
    return 1;
}

static int ceil_div_u128(u128 left, u128 right, u128 *out) {
    if (right == 0) return 0;
    if (left == 0) { *out = 0; return 1; }
    u128 q = left / right;
    u128 r = left % right;
    if (r != 0) {
        if (q == U128_MAX) return 0;
        q += 1;
    }
    *out = q;
    return 1;
}

static int fee_calc(u128 amount, u128 bp, u128 *out) {
    if (amount == 0 || bp == 0) { *out = 0; return 1; }
    u128 prod;
    if (!mul_u128(amount, bp, &prod)) return 0;
    return ceil_div_u128(prod, BASIS_POINTS, out);
}

static int verify_one(const char *expected_hex64, const char *path) {
    if (!gc_is_hex64_lower(expected_hex64)) return 0;
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return 0;
    u64 total = 0;
    for (;;) {
        if (total >= sizeof(g_filebuf)) { (void)gs_sys_close(fd); return 0; }
        i64 n = gs_sys_read(fd, g_filebuf + total, sizeof(g_filebuf) - total);
        if (n < 0) { (void)gs_sys_close(fd); return 0; }
        if (n == 0) break;
        total += (u64)n;
    }
    (void)gs_sys_close(fd);
    u8 dig[32]; char hex[65];
    gs_sha256(g_filebuf, total, dig);
    gs_hex_encode(dig, 32, hex);
    hex[64] = '\0';
    return gc_streq(hex, expected_hex64);
}

static int cmd_verify_sums(const char *sums_path) {
    i64 fd = gs_sys_openat(AT_FDCWD, sums_path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) { gc_puts(2, "GATE_FAIL open_sums\n"); return 2; }
    u64 slen = 0;
    for (;;) {
        if (slen >= sizeof(g_sums) - 1) break;
        i64 n = gs_sys_read(fd, g_sums + slen, sizeof(g_sums) - 1 - slen);
        if (n <= 0) break;
        slen += (u64)n;
    }
    (void)gs_sys_close(fd);
    g_sums[slen] = '\0';
    u64 ok = 0, fail = 0, pos = 0;
    while (pos < slen) {
        while (pos < slen && (g_sums[pos] == '\n' || g_sums[pos] == '\r')) pos++;
        if (pos >= slen) break;
        u64 ls = pos;
        while (pos < slen && g_sums[pos] != '\n' && g_sums[pos] != '\r') pos++;
        u64 le = pos;
        if (pos < slen) pos++;
        g_sums[le] = '\0';
        const char *line = (const char *)(g_sums + ls);
        if (le - ls < 67 || line[64] != ' ' || line[65] != ' ') { fail++; continue; }
        g_sums[ls + 64] = '\0';
        if (verify_one(line, line + 66)) ok++;
        else { gc_puts(2, "FAIL "); gc_puts(2, line + 66); gc_puts(2, "\n"); fail++; }
    }
    gc_puts(1, fail == 0 && ok > 0 ? "GATE_PASS " : "GATE_FAIL ");
    gc_put_u64(1, ok); gc_puts(1, "/"); gc_put_u64(1, ok + fail); gc_puts(1, "\n");
    return (fail == 0 && ok > 0) ? 0 : 1;
}

static int gc_main(int argc, char **argv) {
    if (argc < 2) { gc_puts(2, "USAGE: greenchat_finance_core.elf <cmd> [args...] | --selftest | --verify <SHA256SUMS>\n"); return 2; }
    const char *cmd = argv[1];

    if (gc_streq(cmd, "--selftest")) {
        u128 f = 0;
        if (!fee_calc(10000, 15, &f) || f != 15) return 10;
        if (!fee_calc(1, 1, &f) || f != 1) return 11;
        u128 cov = 0;
        if (!ceil_div_u128(150 * BASIS_POINTS, BASIS_POINTS + 5000, &cov) || cov != 100) return 12;
        gc_puts(1, "OK selftest=greenchat_finance_core cmds=19\n");
        return 0;
    }
    if (gc_streq(cmd, "--verify") && argc == 3) return cmd_verify_sums(argv[2]);

    /* 1. notional <qty> <price> */
    if (gc_streq(cmd, "notional") && argc == 4) {
        u128 q, p, prod;
        if (!parse_u128(argv[2], &q) || !parse_u128(argv[3], &p)) return 2;
        if (!mul_u128(q, p, &prod)) return 3;
        put_u128(1, prod / MONEY_BASE); gc_puts(1, "\n");
        return 0;
    }
    /* 2. fee <amount> <bp> */
    if (gc_streq(cmd, "fee") && argc == 4) {
        u128 a, bp, res;
        if (!parse_u128(argv[2], &a) || !parse_u128(argv[3], &bp)) return 2;
        if (!fee_calc(a, bp, &res)) return 3;
        put_u128(1, res); gc_puts(1, "\n");
        return 0;
    }
    /* 3. fiat-minor-to-nano <fiatMinor> <minorFactor> */
    if (gc_streq(cmd, "fiat-minor-to-nano") && argc == 4) {
        u128 fm, mf, sc;
        if (!parse_u128(argv[2], &fm) || !parse_u128(argv[3], &mf) || mf == 0) return 2;
        if (!mul_u128(fm, MONEY_BASE, &sc)) return 3;
        if (sc % mf != 0) { gc_puts(2, "ERR non_exact_minor_factor\n"); return 1; }
        put_u128(1, sc / mf); gc_puts(1, "\n");
        return 0;
    }
    /* 4. fiat-nano-to-usd-nano <fiatNano> <price> */
    if (gc_streq(cmd, "fiat-nano-to-usd-nano") && argc == 4) {
        u128 fn, pr, sc, res;
        if (!parse_u128(argv[2], &fn) || !parse_u128(argv[3], &pr) || pr == 0) return 2;
        if (!mul_u128(fn, MONEY_BASE, &sc) || !ceil_div_u128(sc, pr, &res)) return 3;
        put_u128(1, res); gc_puts(1, "\n");
        return 0;
    }
    /* 5. apply-fx-markup <amountNano> <markupBp> */
    if (gc_streq(cmd, "apply-fx-markup") && argc == 4) {
        u128 a, bp, f;
        if (!parse_u128(argv[2], &a) || !parse_u128(argv[3], &bp)) return 2;
        if (!fee_calc(a, bp, &f) || a > U128_MAX - f) return 3;
        put_u128(1, a + f); gc_puts(1, "\n");
        return 0;
    }
    /* 6. card-fx <fiatMinor> <minorFactor> <price> <spreadBp> <bufferBp> */
    if (gc_streq(cmd, "card-fx") && argc == 7) {
        u128 fm, mf, pr, sb, bb, sc, fn, un, f, gn;
        if (!parse_u128(argv[2], &fm) || !parse_u128(argv[3], &mf) || mf == 0 ||
            !parse_u128(argv[4], &pr) || pr == 0 || !parse_u128(argv[5], &sb) || !parse_u128(argv[6], &bb)) return 2;
        if (!mul_u128(fm, MONEY_BASE, &sc)) return 3;
        if (sc % mf != 0) { gc_puts(2, "ERR non_exact_minor_factor\n"); return 1; }
        fn = sc / mf;
        if (!mul_u128(fn, MONEY_BASE, &sc) || !ceil_div_u128(sc, pr, &un)) return 3;
        if (sb > U128_MAX - bb || !fee_calc(un, sb + bb, &f) || un > U128_MAX - f) return 3;
        gn = un + f;
        put_u128(1, fn); gc_puts(1, " "); put_u128(1, un); gc_puts(1, " "); put_u128(1, gn); gc_puts(1, "\n");
        return 0;
    }
    /* 7. split-pro-rata <total> <remIdx> <w0> [w1 ...] */
    if (gc_streq(cmd, "split-pro-rata") && argc >= 5) {
        u128 total, w[64], denom = 0, parts[64], sum = 0;
        u64 rem_idx;
        int n = argc - 4;
        if (n <= 0 || n > 64) return 2;
        if (!parse_u128(argv[2], &total) || !gc_parse_u64(argv[3], &rem_idx) || rem_idx >= (u64)n) return 2;
        for (int i = 0; i < n; i++) {
            if (!parse_u128(argv[4 + i], &w[i]) || w[i] == 0) return 2;
            if (denom > U128_MAX - w[i]) return 3;
            denom += w[i];
        }
        for (int i = 0; i < n; i++) {
            u128 prod;
            if (!mul_u128(total, w[i], &prod)) return 3;
            parts[i] = prod / denom;
            sum += parts[i];
        }
        parts[rem_idx] += (total - sum);
        for (int i = 0; i < n; i++) {
            if (i > 0) gc_puts(1, " ");
            put_u128(1, parts[i]);
        }
        gc_puts(1, "\n");
        return 0;
    }
    /* 8. envelope-share-fixed <total> <parts> <claimIndex> <claimedTotal> */
    if (gc_streq(cmd, "envelope-share-fixed") && argc == 6) {
        u128 total, claimed;
        u64 parts, idx;
        if (!parse_u128(argv[2], &total) || !gc_parse_u64(argv[3], &parts) ||
            !gc_parse_u64(argv[4], &idx) || !parse_u128(argv[5], &claimed)) return 2;
        if (parts < 1 || parts > 1000 || idx >= parts || total < (u128)parts || claimed >= total) return 1;
        u128 share = (idx == parts - 1) ? (total - claimed) : (total / (u128)parts);
        put_u128(1, share); gc_puts(1, "\n");
        return 0;
    }
    /* 9. chain-to-nano-floor <amount> <chainDecimals> */
    if (gc_streq(cmd, "chain-to-nano-floor") && argc == 4) {
        u128 amt, factor;
        u64 dec;
        if (!parse_u128(argv[2], &amt) || !gc_parse_u64(argv[3], &dec) || dec > 36) return 2;
        if (dec == 9) { put_u128(1, amt); gc_puts(1, " 0\n"); return 0; }
        if (dec < 9) {
            if (!pow10_u128(9 - dec, &factor) || !mul_u128(amt, factor, &amt)) return 3;
            put_u128(1, amt); gc_puts(1, " 0\n");
            return 0;
        }
        if (!pow10_u128(dec - 9, &factor)) return 3;
        put_u128(1, amt / factor); gc_puts(1, " "); put_u128(1, amt % factor); gc_puts(1, "\n");
        return 0;
    }
    /* 10. chain-to-nano-ceil <amount> <chainDecimals> */
    if (gc_streq(cmd, "chain-to-nano-ceil") && argc == 4) {
        u128 amt, factor;
        u64 dec;
        if (!parse_u128(argv[2], &amt) || !gc_parse_u64(argv[3], &dec) || dec > 36) return 2;
        if (dec == 9) { put_u128(1, amt); gc_puts(1, "\n"); return 0; }
        if (dec < 9) {
            if (!pow10_u128(9 - dec, &factor) || !mul_u128(amt, factor, &amt)) return 3;
            put_u128(1, amt); gc_puts(1, "\n");
            return 0;
        }
        if (!pow10_u128(dec - 9, &factor)) return 3;
        u128 q = amt / factor;
        if (amt % factor != 0) q += 1;
        put_u128(1, q); gc_puts(1, "\n");
        return 0;
    }
    /* 11. nano-to-chain-exact <amountNano> <chainDecimals> */
    if (gc_streq(cmd, "nano-to-chain-exact") && argc == 4) {
        u128 amt, factor;
        u64 dec;
        if (!parse_u128(argv[2], &amt) || !gc_parse_u64(argv[3], &dec) || dec > 36) return 2;
        if (dec == 9) { put_u128(1, amt); gc_puts(1, "\n"); return 0; }
        if (dec > 9) {
            if (!pow10_u128(dec - 9, &factor) || !mul_u128(amt, factor, &amt)) return 3;
            put_u128(1, amt); gc_puts(1, "\n");
            return 0;
        }
        if (!pow10_u128(9 - dec, &factor)) return 3;
        if (amt % factor != 0) { gc_puts(2, "ERR not_exact_on_chain\n"); return 1; }
        put_u128(1, amt / factor); gc_puts(1, "\n");
        return 0;
    }
    /* 12. withdrawal-fee-total <networkCost> <markupBp> <floor> */
    if (gc_streq(cmd, "withdrawal-fee-total") && argc == 5) {
        u128 cost, mbp, flr, prod, marked;
        if (!parse_u128(argv[2], &cost) || !parse_u128(argv[3], &mbp) || !parse_u128(argv[4], &flr)) return 2;
        if (!mul_u128(cost, mbp, &prod)) return 3;
        marked = cost + (prod / BASIS_POINTS);
        put_u128(1, marked > flr ? marked : flr); gc_puts(1, "\n");
        return 0;
    }
    /* 13. split-fee <demo|gcoin|ordinary> <feeAmount> <gcoinMarkupBp> <revShareBp> */
    if (gc_streq(cmd, "split-fee") && argc == 6) {
        const char *cls = argv[2];
        u128 amt, gmbp, rsbp;
        if (!parse_u128(argv[3], &amt) || !parse_u128(argv[4], &gmbp) || !parse_u128(argv[5], &rsbp)) return 2;
        if (amt == 0) { gc_puts(1, "0 0\n"); return 0; }
        if (gc_streq(cls, "demo")) { put_u128(1, amt); gc_puts(1, " 0\n"); return 0; }
        u128 num = gc_streq(cls, "gcoin") ? (gmbp / 2) : rsbp;
        u128 den = gc_streq(cls, "gcoin") ? (BASIS_POINTS + gmbp) : BASIS_POINTS;
        u128 prod;
        if (den == 0 || !mul_u128(amt, num, &prod)) return 3;
        u128 to_rev = prod / den;
        u128 to_fees = amt - to_rev;
        put_u128(1, to_fees); gc_puts(1, " "); put_u128(1, to_rev); gc_puts(1, "\n");
        return 0;
    }
    /* 14. split-withdrawal-fee <demo|other> <total> <markupBp> */
    if (gc_streq(cmd, "split-withdrawal-fee") && argc == 5) {
        const char *cls = argv[2];
        u128 tot, mbp;
        if (!parse_u128(argv[3], &tot) || !parse_u128(argv[4], &mbp)) return 2;
        if (tot == 0) { gc_puts(1, "0 0 0 0\n"); return 0; }
        if (gc_streq(cls, "demo")) { gc_puts(1, "0 "); put_u128(1, tot); gc_puts(1, " 0 0\n"); return 0; }
        u128 sc, cov;
        if (!mul_u128(tot, BASIS_POINTS, &sc) || !ceil_div_u128(sc, BASIS_POINTS + mbp, &cov)) return 3;
        u128 margin = (tot > cov) ? (tot - cov) : 0;
        u128 to_rev = margin / 2;
        u128 to_bb = margin - to_rev;
        put_u128(1, cov); gc_puts(1, " 0 "); put_u128(1, to_rev); gc_puts(1, " "); put_u128(1, to_bb); gc_puts(1, "\n");
        return 0;
    }
    /* 15. asset-notional-nano <amountUnits> <assetScale> <usdPriceNano> */
    if (gc_streq(cmd, "asset-notional-nano") && argc == 5) {
        u128 amt, pr, prod, div;
        u64 sc;
        if (!parse_u128(argv[2], &amt) || !gc_parse_u64(argv[3], &sc) || !parse_u128(argv[4], &pr)) return 2;
        if (!pow10_u128(sc, &div) || !mul_u128(amt, pr, &prod)) return 3;
        put_u128(1, prod / div); gc_puts(1, "\n");
        return 0;
    }
    /* 16. rescale-exact <units> <fromScale> <toScale> */
    if (gc_streq(cmd, "rescale-exact") && argc == 5) {
        u128 u, factor;
        u64 fs, ts;
        if (!parse_u128(argv[2], &u) || !gc_parse_u64(argv[3], &fs) || !gc_parse_u64(argv[4], &ts)) return 2;
        if (fs == ts) { put_u128(1, u); gc_puts(1, "\n"); return 0; }
        if (ts > fs) {
            if (!pow10_u128(ts - fs, &factor) || !mul_u128(u, factor, &u)) return 3;
            put_u128(1, u); gc_puts(1, "\n");
            return 0;
        }
        if (!pow10_u128(fs - ts, &factor)) return 3;
        if (u % factor != 0) { gc_puts(2, "ERR rescale_discards_value\n"); return 1; }
        put_u128(1, u / factor); gc_puts(1, "\n");
        return 0;
    }
    /* 17. backing-coverage <custodyNano> <liabilityNano> */
    if (gc_streq(cmd, "backing-coverage") && argc == 4) {
        u128 cust, liab, sc;
        if (!parse_u128(argv[2], &cust) || !parse_u128(argv[3], &liab)) return 2;
        if (liab == 0) { gc_puts(1, "10000 0 BALANCED\n"); return 0; }
        if (!mul_u128(cust, BASIS_POINTS, &sc)) return 3;
        u128 bp = sc / liab;
        u128 def = (liab > cust) ? (liab - cust) : 0;
        const char *st = (cust > liab) ? "SURPLUS" : (cust == liab ? "BALANCED" : "DEFICIT");
        put_u128(1, bp); gc_puts(1, " "); put_u128(1, def); gc_puts(1, " "); gc_puts(1, st); gc_puts(1, "\n");
        return (cust >= liab) ? 0 : 1;
    }
    /* 18. buyback-quote <fundNano> <askPriceNano> <minSpendNano> */
    if (gc_streq(cmd, "buyback-quote") && argc == 5) {
        u128 fund, ask, min_s, sc;
        if (!parse_u128(argv[2], &fund) || !parse_u128(argv[3], &ask) || ask == 0 || !parse_u128(argv[4], &min_s)) return 2;
        if (fund == 0) { gc_puts(1, "0 0 0 SKIP_ZERO\n"); return 0; }
        if (fund < min_s) { gc_puts(1, "0 0 "); put_u128(1, fund); gc_puts(1, " SKIP_BELOW_MIN\n"); return 0; }
        if (!mul_u128(fund, MONEY_BASE, &sc)) return 3;
        u128 qty = sc / ask;
        if (qty == 0) { gc_puts(1, "0 0 "); put_u128(1, fund); gc_puts(1, " SKIP_ZERO\n"); return 0; }
        u128 prod, spend;
        if (!mul_u128(qty, ask, &prod) || !ceil_div_u128(prod, MONEY_BASE, &spend)) return 3;
        u128 rem = (fund > spend) ? (fund - spend) : 0;
        put_u128(1, qty); gc_puts(1, " "); put_u128(1, spend); gc_puts(1, " "); put_u128(1, rem); gc_puts(1, " BUY\n");
        return 0;
    }
    /* 19. portfolio-pnl <qtyNano> <costBasisNano> <markPriceNano> */
    if (gc_streq(cmd, "portfolio-pnl") && argc == 5) {
        u128 qty, cost, mark, prod;
        if (!parse_u128(argv[2], &qty) || !parse_u128(argv[3], &cost) || !parse_u128(argv[4], &mark)) return 2;
        if (!mul_u128(qty, mark, &prod)) return 3;
        u128 mv = prod / MONEY_BASE;
        i128 pnl = (i128)mv - (i128)cost;
        put_u128(1, mv); gc_puts(1, " "); put_i128(1, pnl); gc_puts(1, "\n");
        return 0;
    }

    gc_puts(2, "ERR unknown_cmd_or_argc\n");
    return 2;
}

GC_DEFINE_START(gc_main)
