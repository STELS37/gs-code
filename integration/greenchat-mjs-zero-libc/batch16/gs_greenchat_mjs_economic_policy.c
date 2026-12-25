/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-economic-policy.mjs
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define SYS_exit_g 231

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

static int is_ws(char c) { return c == ' ' || c == '\t' || c == '\n' || c == '\r'; }

static int parse_js_int_trimmed(const char *s, int64_t *out) {
    /* Matches JS Number(raw) -> Number.isSafeInteger for integer strings (and "" -> 0). */
    while (*s && is_ws(*s)) s++;
    if (!*s) { *out = 0; return 1; }
    int neg = 0;
    if (*s == '-') { neg = 1; s++; }
    else if (*s == '+') { s++; }
    if (!*s || *s < '0' || *s > '9') return 0;
    uint64_t v = 0;
    while (*s >= '0' && *s <= '9') {
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (9007199254740991ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
        s++;
    }
    while (*s && is_ws(*s)) s++;
    if (*s != '\0') return 0;
    *out = neg ? -(int64_t)v : (int64_t)v;
    return 1;
}

static int64_t eval_env_int(int64_t idx, int is_undef, const char *raw) {
    static const int64_t FALLBACK[8] = { 80, 0, 5000, 100, 100, 100, 0, 300 };
    static const int64_t MAXV[8]     = { 9999, 0, 10000, 10000, 10000, 10000, 10000, 10000 };
    if (idx < 0 || idx >= 8) return -1;
    int64_t fb = FALLBACK[idx];
    int64_t mx = MAXV[idx];
    if (is_undef) return fb;
    int64_t v = 0;
    if (!parse_js_int_trimmed(raw, &v)) return fb;
    return (v >= 0 && v <= mx) ? v : fb;
}

static int64_t eval_withdraw_markup_bp(int is_undef, const char *raw) {
    if (is_undef) return 5000;
    while (*raw && is_ws(*raw)) raw++;
    size_t len = my_strlen(raw);
    while (len > 0 && is_ws(raw[len - 1])) len--;
    if (len < 1 || len > 5) return 5000;
    int64_t v = 0;
    for (size_t i = 0; i < len; i++) {
        if (raw[i] < '0' || raw[i] > '9') return 5000;
        v = v * 10 + (raw[i] - '0');
    }
    return v <= 10000 ? v : 5000;
}

static int is_reserve_asset(const char *a) {
    return my_streq(a, "USDT") || my_streq(a, "USDC");
}

static int is_par_swap(const char *a, const char *b) {
    return (my_streq(a, "GUSD") && is_reserve_asset(b)) ||
           (my_streq(b, "GUSD") && is_reserve_asset(a));
}

static int run_selftest(void) {
    int ok = 0;
    if (eval_env_int(0, 1, "") == 80) ok++;
    if (eval_env_int(1, 0, "50") == 0) ok++; /* par rail hard-fixed to 0 */
    if (eval_env_int(0, 0, "9999") == 9999) ok++;
    if (eval_env_int(0, 0, "10000") == 80) ok++;
    if (eval_withdraw_markup_bp(0, "  2500 ") == 2500) ok++;
    if (eval_withdraw_markup_bp(0, "10001") == 5000) ok++;
    if (is_reserve_asset("USDT") == 1 && is_reserve_asset("GUSD") == 0) ok++;
    if (is_par_swap("GUSD", "USDC") == 1 && is_par_swap("USDT", "USDC") == 0) ok++;
    if (ok == 8) { write_str(1, "SELFTEST_OK=8/8\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --env <idx> <undef|val> <raw> | --withdraw <undef|val> <raw> | --reserve <asset> | --par <a> <b>\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--env")) {
        if (argc != 5) { write_str(2, "invalid_args\n"); return 2; }
        int64_t idx = -1;
        if (!parse_js_int_trimmed(argv[2], &idx)) { write_str(2, "invalid_idx\n"); return 2; }
        int is_undef = my_streq(argv[3], "undef");
        if (!is_undef && !my_streq(argv[3], "val")) { write_str(2, "invalid_kind\n"); return 2; }
        write_i64(1, eval_env_int(idx, is_undef, argv[4])); return 0;
    }
    if (my_streq(argv[1], "--withdraw")) {
        if (argc != 4) { write_str(2, "invalid_args\n"); return 2; }
        int is_undef = my_streq(argv[2], "undef");
        if (!is_undef && !my_streq(argv[2], "val")) { write_str(2, "invalid_kind\n"); return 2; }
        write_i64(1, eval_withdraw_markup_bp(is_undef, argv[3])); return 0;
    }
    if (my_streq(argv[1], "--reserve")) {
        if (argc != 3) { write_str(2, "invalid_args\n"); return 2; }
        write_i64(1, is_reserve_asset(argv[2])); return 0;
    }
    if (my_streq(argv[1], "--par")) {
        if (argc != 4) { write_str(2, "invalid_args\n"); return 2; }
        write_i64(1, is_par_swap(argv[2], argv[3])); return 0;
    }
    write_str(2, "invalid_mode\n"); return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
