/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-finance-technical-preflight.mjs
 * Canonical GS source: integration/greenchat/finance-technical-preflight.gs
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
static int64_t ig(const int64_t *req, int len, int idx, int64_t defv) {
    return (idx < 0 || idx >= len) ? defv : req[idx];
}

static int64_t rail_mask_core(
    int64_t present, int64_t configured, int64_t rpc, int64_t signer,
    int64_t watcher, int64_t gas, int64_t assets, int64_t backup, int64_t has_reason
) {
    if (present != 1) return 1;
    return (configured == 1 ? 0 : 2)
         + (rpc == 1 ? 0 : 4)
         + (signer == 1 ? 0 : 8)
         + (watcher == 1 ? 0 : 16)
         + (gas == 1 ? 0 : 32)
         + (assets == 1 ? 0 : 64)
         + (backup == 1 ? 0 : 128)
         + (has_reason == 0 ? 0 : 256);
}

static int64_t finance_rail_preflight_mask(const int64_t *req, int len) {
    return rail_mask_core(ig(req,len,0,0), ig(req,len,1,0), ig(req,len,2,0), ig(req,len,3,0),
                          ig(req,len,4,0), ig(req,len,5,0), ig(req,len,6,0), ig(req,len,7,0), ig(req,len,8,1));
}

static int rail_ready_at(const int64_t *req, int len, int base) {
    return rail_mask_core(ig(req,len,base,0), ig(req,len,base+1,0), ig(req,len,base+2,0), ig(req,len,base+3,0),
                          ig(req,len,base+4,0), ig(req,len,base+5,0), ig(req,len,base+6,0), ig(req,len,base+7,0), ig(req,len,base+8,1)) == 0 ? 1 : 0;
}

static int64_t finance_preflight_all_ready(const int64_t *req, int len) {
    int64_t n = ig(req, len, 0, -1);
    if (n < 0 || n > 4) return -1;
    for (int64_t i = 0; i < n; i++) {
        if (!rail_ready_at(req, len, 1 + (int)i * 9)) return 0;
    }
    return 1;
}

static int run_selftest(void) {
    int ok = 0;
    int64_t r_ok[9] = {1,1,1,1,1,1,1,1,0};
    if (finance_rail_preflight_mask(r_ok, 9) == 0) ok++;
    int64_t r_miss[9] = {0,1,1,1,1,1,1,1,0};
    if (finance_rail_preflight_mask(r_miss, 9) == 1) ok++;
    int64_t all_ok[19] = {2, 1,1,1,1,1,1,1,1,0, 1,1,1,1,1,1,1,1,0};
    if (finance_preflight_all_ready(all_ok, 19) == 1) ok++;
    int64_t all_bad[19] = {2, 1,1,1,1,1,1,1,1,0, 1,1,1,1,1,1,1,0,0};
    if (finance_preflight_all_ready(all_bad, 19) == 0) ok++;
    if (ok == 4) { write_str(1, "SELFTEST_OK=4/4\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --rail-mask <9 ints> | --all-ready <1+9*n ints>\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    int n = argc - 2; int64_t args[40];
    if (n > 40) return 2;
    for (int i = 0; i < n; i++) if (!parse_i64(argv[2 + i], &args[i])) { write_str(2, "invalid_int\n"); return 2; }
    if (my_streq(argv[1], "--rail-mask")) { write_i64(1, finance_rail_preflight_mask(args, n)); return 0; }
    if (my_streq(argv[1], "--all-ready")) { write_i64(1, finance_preflight_all_ready(args, n)); return 0; }
    write_str(2, "invalid_mode\n"); return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
