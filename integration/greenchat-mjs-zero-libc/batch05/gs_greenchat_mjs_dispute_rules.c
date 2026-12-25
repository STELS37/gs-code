/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-dispute-rules.mjs
 * Canonical GS source: integration/greenchat/dispute-rules.gs
 * Oracle: /srv/projects/green_chat/server/src/core/dispute_rules.ts
 *
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 * -ffreestanding -nostdlib -nostartfiles -static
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
    while (*a && *b) { if (*a != *b) return 0; a++; b++; }
    return *a == *b;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }

static void write_i64(int fd, int64_t v) {
    char buf[32]; size_t n = 0; uint64_t u;
    if (v < 0) { buf[n++] = '-'; u = (uint64_t)(-(v + 1)) + 1u; } else { u = (uint64_t)v; }
    if (u == 0) buf[n++] = '0';
    else {
        char tmp[32]; size_t t = 0;
        while (u > 0) { tmp[t++] = (char)('0' + (u % 10u)); u /= 10u; }
        while (t > 0) buf[n++] = tmp[--t];
    }
    buf[n++] = '\n';
    sc3(SYS_write, fd, (long)buf, (long)n);
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') { neg = 1; s++; }
    if (!*s) return 0;
    uint64_t v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (9223372036854775807ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
        s++;
    }
    *out = neg ? ((v == 9223372036854775808ULL) ? (-9223372036854775807LL - 1LL) : -(int64_t)v) : (int64_t)v;
    return 1;
}

static int64_t ints_get(const int64_t *req, int len, int idx, int64_t defv) {
    return (idx < 0 || idx >= len) ? defv : req[idx];
}

static int is_authoritative_source(int64_t src) { return src == 1 || src == 2; }
static int valid_tribool(int64_t v) { return v == -1 || v == 0 || v == 1; }

static int validate_evidence(
    int64_t has_ev, int64_t ev_src, int64_t ev_st, int64_t exp_amt, int64_t ev_exp,
    int64_t ev_obs, int64_t ev_recip, int64_t ev_sender, int64_t ev_win, int64_t ev_at
) {
    if (has_ev == 0) return 1;
    if (has_ev != 1) return 0;
    return ev_src >= 0 && ev_src <= 4
        && ev_st >= 0 && ev_st <= 3
        && ev_exp > 0 && ev_exp == exp_amt
        && (ev_obs == -1 || ev_obs >= 0)
        && valid_tribool(ev_recip)
        && valid_tribool(ev_sender)
        && valid_tribool(ev_win)
        && ev_at >= 0;
}

static int64_t dispute_rule_evaluate(const int64_t *req, int len) {
    if (len < 20) return -1;
    int64_t case_id = ints_get(req, len, 0, 0);
    int64_t escrow_id = ints_get(req, len, 1, 0);
    int64_t buyer_id = ints_get(req, len, 2, 0);
    int64_t seller_id = ints_get(req, len, 3, 0);
    int64_t exp_amt = ints_get(req, len, 4, 0);
    int64_t deadline = ints_get(req, len, 5, -1);
    int64_t marked_paid = ints_get(req, len, 6, -2);
    int64_t seller_conf = ints_get(req, len, 7, -2);
    int64_t mutual_cancel = ints_get(req, len, 8, -2);
    int64_t now = ints_get(req, len, 9, -1);
    int64_t obj_win = ints_get(req, len, 10, 0);
    int64_t has_ev = ints_get(req, len, 11, -1);
    int64_t ev_src = ints_get(req, len, 12, -1);
    int64_t ev_st = ints_get(req, len, 13, -1);
    int64_t ev_exp = ints_get(req, len, 14, -1);
    int64_t ev_obs = ints_get(req, len, 15, -2);
    int64_t ev_recip = ints_get(req, len, 16, -2);
    int64_t ev_sender = ints_get(req, len, 17, -2);
    int64_t ev_win = ints_get(req, len, 18, -2);
    int64_t ev_at = ints_get(req, len, 19, -1);

    if (case_id <= 0 || escrow_id <= 0 || buyer_id <= 0 || seller_id <= 0 || buyer_id == seller_id ||
        exp_amt <= 0 || deadline < 0 || marked_paid < -1 || seller_conf < -1 || mutual_cancel < -1) return -1;
    if (!validate_evidence(has_ev, ev_src, ev_st, exp_amt, ev_exp, ev_obs, ev_recip, ev_sender, ev_win, ev_at)) return -3;
    if (now < 0) return -1;
    if (obj_win < 60 || obj_win > 86400) return -4;
    if (mutual_cancel >= 0 && seller_conf >= 0) return -2;
    if ((marked_paid >= 0 && marked_paid > now) ||
        (seller_conf >= 0 && seller_conf > now) ||
        (mutual_cancel >= 0 && mutual_cancel > now)) return -1;
    if (has_ev == 1 && ev_at > now) return -3;
    if (mutual_cancel >= 0) return 1;
    if (seller_conf >= 0) return 2;
    int auth_signal = has_ev == 1 && is_authoritative_source(ev_src) && (ev_st == 0 || ev_st == 1);
    if (marked_paid == -1 && now >= deadline && !auth_signal) return 3;
    if (has_ev == 0 || !is_authoritative_source(ev_src)) return 0;
    if (ev_st == 0 && ev_obs == exp_amt && ev_recip == 1 && ev_sender == 1 && ev_win == 1) return 4;
    if (ev_st == 1 && ev_obs == exp_amt && ev_recip == 1 && ev_sender == 1 && ev_win == 1) return 5;
    return 0;
}

static int run_selftest(void) {
    int ok = 0;
    int64_t base[20] = {1, 10, 100, 200, 5000, 1000, 500, -1, -1, 1200, 3600, 1, 1, 0, 5000, 5000, 1, 1, 1, 900};
    if (dispute_rule_evaluate(base, 20) == 4) ok++; /* authoritative settled */
    int64_t ai[20]; for (int i = 0; i < 20; i++) ai[i] = base[i];
    ai[12] = 4; /* ai_extraction - never authoritative */
    if (dispute_rule_evaluate(ai, 20) == 0) ok++;
    int64_t conflict[20]; for (int i = 0; i < 20; i++) conflict[i] = base[i];
    conflict[7] = 600; conflict[8] = 700;
    if (dispute_rule_evaluate(conflict, 20) == -2) ok++;
    int64_t unpaid[20]; for (int i = 0; i < 20; i++) unpaid[i] = base[i];
    unpaid[6] = -1; unpaid[11] = 0;
    if (dispute_rule_evaluate(unpaid, 20) == 3) ok++;

    if (ok == 4) { write_str(1, "SELFTEST_OK=4/4\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --evaluate <20 ints>\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--evaluate")) {
        int n = argc - 2; int64_t args[24];
        if (n > 24) return 2;
        for (int i = 0; i < n; i++) {
            if (!parse_i64(argv[2 + i], &args[i])) { write_str(2, "invalid_int\n"); return 2; }
        }
        write_i64(1, dispute_rule_evaluate(args, n));
        return 0;
    }
    write_str(2, "invalid_mode\n"); return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
