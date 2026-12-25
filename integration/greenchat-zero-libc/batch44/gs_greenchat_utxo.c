/*
 * Standalone zero-libc ELF64 kernel for GreenChat utxo.ts
 * (batch44 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/utxo.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out_str(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static void out_i64(i64 v) {
    if (v < 0) { out_str("-"); v = -v; }
    u64 u = (u64)v;
    char buf[32]; int i = 0;
    if (u == 0) buf[i++] = '0';
    else while (u > 0) { buf[i++] = (char)('0' + (u % 10)); u /= 10; }
    char rev[32];
    for (int j = 0; j < i; j++) rev[j] = buf[i - 1 - j];
    gs_sys_write_all(1, rev, (u64)i);
}
static int streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}
static int parse_i64(const char *s, i64 *out) {
    if (!s || !s[0]) return 0;
    int neg = 0;
    u64 i = 0;
    if (s[0] == '-') { neg = 1; i = 1; if (!s[1]) return 0; }
    u64 acc = 0;
    for (; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 d = (u64)(s[i] - '0');
        if (acc > (9223372036854775807ULL - d) / 10ULL) return 0;
        acc = acc * 10ULL + d;
    }
    *out = neg ? -(i64)acc : (i64)acc;
    return 1;
}

static i64 utxo_tx_fee(i64 inputs, i64 outputs, i64 fee_rate, i64 input_vb, i64 output_vb, i64 overhead_vb) {
    if (inputs >= 1 && inputs <= 100000 && outputs >= 1 && outputs <= 100000 &&
        fee_rate >= 1 && fee_rate <= 100000000 &&
        input_vb >= 1 && input_vb <= 10000 &&
        output_vb >= 1 && output_vb <= 10000 &&
        overhead_vb >= 1 && overhead_vb <= 10000) {
        return fee_rate * (overhead_vb + inputs * input_vb + outputs * output_vb);
    }
    return -1;
}

static i64 utxo_select_plan(const i64 *vals, i64 count, i64 amount, i64 fee_rate, i64 dust,
                            i64 input_vb, i64 output_vb, i64 overhead_vb) {
    if (count < 0 || count > 100000 ||
        amount < 1 || amount > 9007199254740991LL ||
        dust < 0 || dust > 9007199254740991LL ||
        fee_rate < 1 || fee_rate > 100000000 ||
        input_vb < 1 || input_vb > 10000 ||
        output_vb < 1 || output_vb > 10000 ||
        overhead_vb < 1 || overhead_vb > 10000) {
        return -1;
    }
    i64 acc = 0;
    for (i64 i = 0; i < count; i++) {
        if (acc < 0) break;
        i64 v = vals[i];
        i64 cnt = (i >= 0 && i < 100000) ? i + 1 : 100000;
        i64 ntot = (acc <= 4503599627370495LL && v <= 4503599627370495LL) ? acc + v : 9007199254740991LL;
        i64 fwc = utxo_tx_fee(cnt, 2, fee_rate, input_vb, output_vb, overhead_vb);
        i64 chg = (fwc >= 0 && fwc <= 9007199254740991LL) ? (ntot - amount - fwc) : -1;
        i64 fnc = utxo_tx_fee(cnt, 1, fee_rate, input_vb, output_vb, overhead_vb);
        i64 rem = (fnc >= 0 && fnc <= 9007199254740991LL) ? (ntot - amount - fnc) : -1;
        if (fwc >= 0 && fwc <= 9007199254740991LL && chg >= dust) {
            acc = -(cnt * 4 + 1);
        } else if (fnc >= 0 && fnc <= 9007199254740991LL && rem >= 0 && rem < dust) {
            acc = -(cnt * 4 + 2);
        } else {
            acc = ntot;
        }
    }
    return (acc < 0 && acc >= -1000000) ? -acc : 0;
}

static int parse_csv_i64(const char *s, i64 *dst, int max_n, int *out_n) {
    *out_n = 0;
    if (!s || s[0] == '\0') return 1;
    int n = 0;
    u64 i = 0;
    while (1) {
        if (n >= max_n) return 0;
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 acc = 0;
        while (s[i] >= '0' && s[i] <= '9') {
            u64 d = (u64)(s[i] - '0');
            if (acc > (9007199254740991ULL - d) / 10ULL) return 0;
            acc = acc * 10ULL + d;
            i++;
        }
        dst[n++] = (i64)acc;
        if (s[i] == '\0') break;
        if (s[i] != ',') return 0;
        i++;
    }
    *out_n = n;
    return 1;
}

static int run_selftest(void) {
    if (utxo_tx_fee(1, 2, 10, 68, 31, 11) != 1410) return 1;
    if (utxo_tx_fee(0, 2, 10, 68, 31, 11) != -1) return 1;
    i64 v1[2] = {50000, 30000};
    if (utxo_select_plan(v1, 2, 10000, 10, 546, 68, 31, 11) != 5) return 1;
    i64 v2[1] = {11200};
    if (utxo_select_plan(v2, 1, 10000, 10, 546, 68, 31, 11) != 6) return 1;
    out_str("SELFTEST_OK=4/4\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 8 && streq(argv[1], "fee")) {
        i64 p[6];
        for (int i = 0; i < 6; i++) {
            if (!parse_i64(argv[2 + i], &p[i])) { out_str("ERR_INT\n"); return 2; }
        }
        i64 f = utxo_tx_fee(p[0], p[1], p[2], p[3], p[4], p[5]);
        out_i64(f); out_str("\n");
        return f >= 0 ? 0 : 1;
    }
    if (argc == 9 && streq(argv[1], "select")) {
        i64 p[6];
        for (int i = 0; i < 6; i++) {
            if (!parse_i64(argv[2 + i], &p[i])) { out_str("ERR_INT\n"); return 2; }
        }
        i64 vals[128];
        int cnt = 0;
        if (!parse_csv_i64(argv[8], vals, 128, &cnt)) { out_str("ERR_CSV\n"); return 2; }
        i64 r = utxo_select_plan(vals, cnt, p[0], p[1], p[2], p[3], p[4], p[5]);
        out_i64(r); out_str("\n");
        return r > 0 ? 0 : 1;
    }
    out_str("ERR_USAGE\n");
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
