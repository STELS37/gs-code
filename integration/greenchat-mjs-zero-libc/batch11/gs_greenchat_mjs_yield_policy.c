/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-yield-policy.mjs
 * Canonical GS source: integration/greenchat/yield-policy.gs
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write   1
#define SYS_exit_g  231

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
static void write_i64(int fd, int64_t v) {
    char buf[32]; size_t n = 0; uint64_t u;
    if (v < 0) { buf[n++] = '-'; u = (uint64_t)(-(v + 1)) + 1u; } else u = (uint64_t)v;
    if (u == 0) buf[n++] = '0';
    else { char t[32]; size_t k = 0; while (u > 0) { t[k++] = (char)('0' + (u % 10u)); u /= 10u; } while (k > 0) buf[n++] = t[--k]; }
    buf[n++] = '\n'; sc3(SYS_write, fd, (long)buf, (long)n);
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
    *out = neg ? ((v == 9223372036854775808ULL) ? (-9223372036854775807LL - 1LL) : -(int64_t)v) : (int64_t)v;
    return 1;
}
static int64_t int_min(int64_t a, int64_t b) { return a < b ? a : b; }
static int64_t int_max(int64_t a, int64_t b) { return a > b ? a : b; }

static int64_t yield_liquidity_deployable(const int64_t *r, int len) {
    if (len < 5) return -1;
    int64_t liab=r[0], pend=r[1], stress=r[2], ops=r[3], fbp=r[4];
    if (liab<0||liab>100000000LL||pend<0||pend>100000000LL||stress<0||stress>100000000LL||ops<0||ops>100000000LL||fbp<0||fbp>10000) return -1;
    int64_t fres = (liab * fbp + 9999LL) / 10000LL;
    int64_t wres = pend + stress + ops;
    int64_t res = int_min(liab, int_max(fres, wres));
    return liab - res;
}

static int64_t yield_target_user_apr_bp(const int64_t *r, int len) {
    if (len < 8) return -1;
    for (int i = 0; i < 8; i++) if (r[i] < 0 || r[i] > 100000) return -1;
    int64_t comp = r[0] + r[1] + r[2] + r[3];
    int64_t after = int_max(0, r[5] - r[6] - r[7]);
    int64_t aff = int_min(r[4], after);
    return int_min(comp, aff);
}

static int64_t yield_settle_epoch_user_reward(const int64_t *r, int len) {
    if (len < 6) return -1;
    int64_t real=r[0], tgt=r[1], sav=r[2], slim=r[3], rbp=r[4], mbp=r[5];
    if (real<0||real>100000000LL||tgt<0||tgt>100000000LL||sav<0||sav>100000000LL||slim<0||slim>100000000LL||rbp<0||rbp>10000||mbp<0||mbp>10000||rbp+mbp>10000) return -1;
    int64_t rres = (real * rbp) / 10000LL;
    int64_t minp = (real * mbp) / 10000LL;
    int64_t ocap = real - rres - minp;
    int64_t ousr = int_min(tgt, ocap);
    int64_t rem = tgt - ousr;
    int64_t sdraw = int_min(rem, int_min(sav, slim));
    return ousr + sdraw;
}

static int64_t yield_settle_epoch_platform_rev(const int64_t *r, int len) {
    if (len < 6) return -1;
    int64_t real=r[0], tgt=r[1], rbp=r[4], mbp=r[5];
    if (real<0||real>100000000LL||tgt<0||tgt>100000000LL||rbp<0||rbp>10000||mbp<0||mbp>10000||rbp+mbp>10000) return -1;
    int64_t rres = (real * rbp) / 10000LL;
    int64_t minp = (real * mbp) / 10000LL;
    int64_t ocap = real - rres - minp;
    int64_t ousr = int_min(tgt, ocap);
    return real - rres - ousr;
}

static int64_t yield_lending_borrow_apr_bp(const int64_t *r, int len) {
    if (len < 6) return -1;
    int64_t u=r[0], opt=r[1], base=r[2], bef=r[3], aft=r[4], mx=r[5];
    if (u<0||u>10000||opt<=0||opt>=10000||base<0||base>100000||bef<0||bef>100000||aft<0||aft>100000||mx<0||mx>100000) return -1;
    int64_t raw = (u <= opt) ? (base + (bef * u) / opt) : (base + bef + (aft * (u - opt)) / (10000 - opt));
    return int_min(raw, mx);
}

static int run_selftest(void) {
    int ok = 0;
    int64_t d[5] = {100000, 10000, 5000, 2000, 1000}; /* fres=10000, wres=17000 => 83000 */
    if (yield_liquidity_deployable(d, 5) == 83000) ok++;
    int64_t a[8] = {400, 50, 25, 25, 600, 800, 100, 150}; /* comp=500, after=550, aff=550 => 500 */
    if (yield_target_user_apr_bp(a, 8) == 500) ok++;
    int64_t s[6] = {10000, 8000, 500, 400, 1000, 1500}; /* rres=1000, minp=1500, ocap=7500, ousr=7500, sdraw=400 => 7900, rev=1500 */
    if (yield_settle_epoch_user_reward(s, 6) == 7900) ok++;
    if (yield_settle_epoch_platform_rev(s, 6) == 1500) ok++;
    int64_t l[6] = {4000, 8000, 200, 400, 1000, 1500}; /* 200 + 200 = 400 */
    if (yield_lending_borrow_apr_bp(l, 6) == 400) ok++;
    if (ok == 5) { write_str(1, "SELFTEST_OK=5/5\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --deployable | --target-apr | --user-reward | --platform-rev | --borrow-apr\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    int n = argc - 2; int64_t args[16];
    if (n > 16) return 2;
    for (int i = 0; i < n; i++) if (!parse_i64(argv[2 + i], &args[i])) { write_str(2, "invalid_int\n"); return 2; }
    if (my_streq(argv[1], "--deployable")) { write_i64(1, yield_liquidity_deployable(args, n)); return 0; }
    if (my_streq(argv[1], "--target-apr")) { write_i64(1, yield_target_user_apr_bp(args, n)); return 0; }
    if (my_streq(argv[1], "--user-reward")) { write_i64(1, yield_settle_epoch_user_reward(args, n)); return 0; }
    if (my_streq(argv[1], "--platform-rev")) { write_i64(1, yield_settle_epoch_platform_rev(args, n)); return 0; }
    if (my_streq(argv[1], "--borrow-apr")) { write_i64(1, yield_lending_borrow_apr_bp(args, n)); return 0; }
    write_str(2, "invalid_mode\n"); return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
