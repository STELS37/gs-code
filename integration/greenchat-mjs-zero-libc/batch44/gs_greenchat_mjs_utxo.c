/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-utxo.mjs
 * Mirrors /srv/projects/green_chat/server/src/core/utxo.ts
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t my_strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int my_streq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }
static void write_u64(int fd, uint64_t v) {
    char buf[24]; size_t n = 0;
    if (v == 0) buf[n++] = '0';
    else { char t[24]; size_t k = 0; while (v > 0) { t[k++] = (char)('0' + (v % 10u)); v /= 10u; } while (k > 0) buf[n++] = t[--k]; }
    sc3(SYS_write, fd, (long)buf, (long)n);
}
static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0; if (*s == '-') { neg = 1; s++; } if (!*s) return 0;
    uint64_t v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (9223372036854775807ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d; s++;
    }
    *out = neg ? -(int64_t)v : (int64_t)v;
    return 1;
}

static int utxo_tx_fee(int64_t inputs, int64_t outputs, int64_t fee_rate,
                       int64_t dust, int64_t input_vb, int64_t output_vb, int64_t overhead_vb,
                       int64_t *out_fee) {
    if (inputs < 1 || outputs < 1 || fee_rate < 1) return 0;
    if (dust < 0 || input_vb < 1 || output_vb < 1 || overhead_vb < 1) return 0;
    *out_fee = fee_rate * (overhead_vb + inputs * input_vb + outputs * output_vb);
    return 1;
}

/* Given sorted confirmed values (desc), select count/fee/change for BTC policy */
static int utxo_select_btc(const int64_t *vals, int n, int64_t amount, int64_t fee_rate,
                           int64_t dust, int64_t input_vb, int64_t output_vb, int64_t overhead_vb,
                           int *out_cnt, int64_t *out_fee, int64_t *out_chg) {
    if (amount <= 0 || n <= 0) return 0;
    int64_t total = 0;
    for (int i = 0; i < n; i++) {
        if (vals[i] <= 0) continue;
        total += vals[i];
        int cnt = i + 1;
        int64_t fee2 = 0, fee1 = 0;
        if (!utxo_tx_fee(cnt, 2, fee_rate, dust, input_vb, output_vb, overhead_vb, &fee2)) return 0;
        int64_t chg = total - amount - fee2;
        if (chg >= dust) { *out_cnt = cnt; *out_fee = fee2; *out_chg = chg; return 1; }
        if (!utxo_tx_fee(cnt, 1, fee_rate, dust, input_vb, output_vb, overhead_vb, &fee1)) return 0;
        int64_t rem = total - amount - fee1;
        if (rem >= 0 && rem < dust) { *out_cnt = cnt; *out_fee = total - amount; *out_chg = 0; return 1; }
    }
    return 0;
}

static int run_selftest(void) {
    int ok = 0;
    int64_t fee = 0, chg = 0; int cnt = 0;
    if (utxo_tx_fee(2, 2, 10, 546, 68, 31, 11, &fee) && fee == 2090) ok++;
    if (utxo_tx_fee(1, 1, 1, 546, 68, 31, 11, &fee) && fee == 110) ok++;
    if (!utxo_tx_fee(0, 2, 10, 546, 68, 31, 11, &fee)) ok++;
    if (!utxo_tx_fee(1, 2, 0, 546, 68, 31, 11, &fee)) ok++;
    if (!utxo_tx_fee(1, 2, 10, -1, 68, 31, 11, &fee)) ok++;
    int64_t vals[3] = {50000, 50000, 10000};
    if (utxo_select_btc(vals, 3, 1000, 10, 546, 68, 31, 11, &cnt, &fee, &chg) && cnt == 1 && fee == 1410 && chg == 47590) ok++;
    if (!utxo_select_btc(vals, 3, 200000, 10, 546, 68, 31, 11, &cnt, &fee, &chg)) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

/* --fee <inputs> <outputs> <rate> <dust> <in_vb> <out_vb> <ov_vb> */
/* --select <amount> <rate> <dust> <in_vb> <out_vb> <ov_vb> <v1> [v2 ...] */
int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--fee")) {
        if (argc != 9) return 2;
        int64_t a[7];
        for (int i = 0; i < 7; i++) if (!parse_i64(argv[2 + i], &a[i])) return 2;
        int64_t fee = 0;
        if (!utxo_tx_fee(a[0], a[1], a[2], a[3], a[4], a[5], a[6], &fee)) { write_str(1, "ERR\n"); return 0; }
        write_u64(1, (uint64_t)fee); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--select")) {
        if (argc < 9 || argc > 40) return 2;
        int64_t a[6];
        for (int i = 0; i < 6; i++) if (!parse_i64(argv[2 + i], &a[i])) return 2;
        int64_t vals[32]; int n = argc - 8;
        for (int i = 0; i < n; i++) if (!parse_i64(argv[8 + i], &vals[i])) return 2;
        int cnt = 0; int64_t fee = 0, chg = 0;
        if (!utxo_select_btc(vals, n, a[0], a[1], a[2], a[3], a[4], a[5], &cnt, &fee, &chg)) {
            write_str(1, "ERR\n"); return 0;
        }
        write_str(1, "OK:"); write_u64(1, (uint64_t)cnt); write_str(1, ":");
        write_u64(1, (uint64_t)fee); write_str(1, ":");
        write_u64(1, (uint64_t)chg); write_str(1, "\n");
        return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
