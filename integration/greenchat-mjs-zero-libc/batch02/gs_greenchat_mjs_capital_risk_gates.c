/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-capital-risk-gates.mjs
 * Canonical GS source: integration/greenchat/capital-risk-gates.gs
 * Oracle: /srv/projects/green_chat/server/src/core/capital_risk_gates.ts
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

static size_t my_strlen(const char *s) {
    size_t n = 0;
    while (s[n]) n++;
    return n;
}

static int my_streq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static void write_str(int fd, const char *s) {
    sc3(SYS_write, fd, (long)s, (long)my_strlen(s));
}

static void write_i64(int fd, int64_t v) {
    char buf[32];
    size_t n = 0;
    uint64_t u;
    if (v < 0) {
        buf[n++] = '-';
        u = (uint64_t)(-(v + 1)) + 1u;
    } else {
        u = (uint64_t)v;
    }
    if (u == 0) {
        buf[n++] = '0';
    } else {
        char tmp[32];
        size_t t = 0;
        while (u > 0) {
            tmp[t++] = (char)('0' + (u % 10u));
            u /= 10u;
        }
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
    if (neg) {
        if (v == 9223372036854775808ULL) *out = (-9223372036854775807LL - 1LL);
        else *out = -(int64_t)v;
    } else {
        *out = (int64_t)v;
    }
    return 1;
}

static int64_t ints_get(const int64_t *req, int len, int idx, int64_t defv) {
    if (idx < 0 || idx >= len) return defv;
    return req[idx];
}

static int is_forbidden_risk_class(int64_t rc) {
    return rc == 4 || rc == 5 || rc == 6;
}

static int valid_bool(int64_t v) {
    return v == 0 || v == 1;
}

static int valid_inputs(const int64_t *req, int len) {
    if (len < 24) return 0;
    for (int i = 0; i <= 3; i++) {
        int64_t v = ints_get(req, len, i, -1);
        if (v < 0 || v > 10000) return 0;
    }
    if (ints_get(req, len, 4, 0) < 1 || ints_get(req, len, 4, 0) > 100000000LL) return 0;
    if (ints_get(req, len, 5, 0) < 1 || ints_get(req, len, 5, 0) > 100000000LL) return 0;
    if (ints_get(req, len, 6, -1) < 0 || ints_get(req, len, 6, -1) > 100) return 0;
    if (ints_get(req, len, 7, 0) < 1 || ints_get(req, len, 7, 0) > 127) return 0;
    for (int i = 8; i <= 13; i++) {
        int64_t v = ints_get(req, len, i, -1);
        if (v < 0 || v > 100000000LL) return 0;
    }
    if (ints_get(req, len, 14, -1) < 0 || ints_get(req, len, 14, -1) > 6) return 0;
    if (ints_get(req, len, 15, -1) < 0 || ints_get(req, len, 15, -1) > 100) return 0;
    for (int i = 16; i <= 21; i++) {
        if (!valid_bool(ints_get(req, len, i, -1))) return 0;
    }
    if (ints_get(req, len, 22, 0) < 1 || ints_get(req, len, 22, 0) > 100000000LL) return 0;
    if (ints_get(req, len, 23, 0) != 1) return 0;
    return 1;
}

static int64_t cap_from_bp(int64_t base, int64_t bp) {
    if (base <= 0 || base > 100000000LL || bp <= 0 || bp > 10000) return 0;
    return (base * bp) / 10000LL;
}

static int exceeds_bp(int64_t exp, int64_t liab, int64_t bp) {
    if (exp < 0 || exp > 200000000LL || liab < 0 || liab > 100000000LL || bp < 0 || bp > 10000) return 1;
    if (liab == 0) return exp > 0;
    return exp * 10000LL > liab * bp;
}

static int64_t rem_cap(int64_t cap, int64_t exp) {
    return cap > exp ? cap - exp : 0;
}

static int64_t min2(int64_t a, int64_t b) {
    return a < b ? a : b;
}

static int risk_class_allowed(int64_t mask, int64_t rc) {
    if (rc < 0 || rc > 6 || mask < 0 || mask > 127) return 0;
    return ((uint32_t)mask & (1u << (uint32_t)rc)) != 0;
}

static int64_t compute_blockers(const int64_t *req, int len) {
    int64_t max_tot_bp = ints_get(req, len, 0, 0);
    int64_t max_prov_bp = ints_get(req, len, 1, 0);
    int64_t max_net_bp = ints_get(req, len, 2, 0);
    int64_t max_strat_bp = ints_get(req, len, 3, 0);
    int64_t max_single = ints_get(req, len, 4, 1);
    int64_t max_strat_abs = ints_get(req, len, 5, 1);
    int64_t max_score = ints_get(req, len, 6, 0);
    int64_t allowed_mask = ints_get(req, len, 7, 0);
    int64_t liab = ints_get(req, len, 8, 0);
    int64_t dep = ints_get(req, len, 9, 0);
    int64_t cur_dep = ints_get(req, len, 10, 0);
    int64_t prov_exp = ints_get(req, len, 11, 0);
    int64_t net_exp = ints_get(req, len, 12, 0);
    int64_t strat_exp = ints_get(req, len, 13, 0);
    int64_t rc = ints_get(req, len, 14, 6);
    int64_t score = ints_get(req, len, 15, 100);
    int64_t alloc = ints_get(req, len, 22, 1);
    int64_t post_tot = cur_dep + alloc;
    int64_t post_prov = prov_exp + alloc;
    int64_t post_net = net_exp + alloc;
    int64_t post_strat = strat_exp + alloc;

    int64_t mask = 0;
    if (liab == 0) mask += 1;
    if (ints_get(req, len, 16, 0) == 0) mask += 2;
    if (ints_get(req, len, 17, 0) == 0) mask += 4;
    if (ints_get(req, len, 18, 0) == 0) mask += 8;
    if (ints_get(req, len, 19, 0) == 0) mask += 16;
    if (ints_get(req, len, 20, 0) == 0) mask += 32;
    if (ints_get(req, len, 21, 0) == 0) mask += 64;
    if (prov_exp > cur_dep) mask += 128;
    if (net_exp > cur_dep) mask += 256;
    if (strat_exp > cur_dep) mask += 512;
    if (strat_exp > prov_exp) mask += 1024;
    if (strat_exp > net_exp) mask += 2048;
    if (is_forbidden_risk_class(rc)) mask += 4096;
    if (!is_forbidden_risk_class(rc) && !risk_class_allowed(allowed_mask, rc)) mask += 8192;
    if (score > max_score) mask += 16384;
    if (alloc > dep) mask += 32768;
    if (alloc > max_single) mask += 65536;
    if (post_strat > max_strat_abs) mask += 131072;
    if (exceeds_bp(post_tot, liab, max_tot_bp)) mask += 262144;
    if (exceeds_bp(post_prov, liab, max_prov_bp)) mask += 524288;
    if (exceeds_bp(post_net, liab, max_net_bp)) mask += 1048576;
    if (exceeds_bp(post_strat, liab, max_strat_bp)) mask += 2097152;
    return mask;
}

static int64_t capital_risk_blocker_mask(const int64_t *req, int len) {
    if (!valid_inputs(req, len)) return -1;
    return compute_blockers(req, len);
}

static int64_t capital_risk_shadow_limit(const int64_t *req, int len) {
    if (!valid_inputs(req, len)) return -1;
    if (compute_blockers(req, len) != 0) return 0;
    int64_t liab = ints_get(req, len, 8, 0);
    int64_t tot_cap = cap_from_bp(liab, ints_get(req, len, 0, 0));
    int64_t prov_cap = cap_from_bp(liab, ints_get(req, len, 1, 0));
    int64_t net_cap = cap_from_bp(liab, ints_get(req, len, 2, 0));
    int64_t strat_bp_cap = cap_from_bp(liab, ints_get(req, len, 3, 0));
    int64_t strat_cap = min2(strat_bp_cap, ints_get(req, len, 5, 1));
    int64_t c0 = ints_get(req, len, 9, 0);
    int64_t c1 = rem_cap(tot_cap, ints_get(req, len, 10, 0));
    int64_t c2 = rem_cap(prov_cap, ints_get(req, len, 11, 0));
    int64_t c3 = rem_cap(net_cap, ints_get(req, len, 12, 0));
    int64_t c4 = rem_cap(strat_cap, ints_get(req, len, 13, 0));
    int64_t c5 = ints_get(req, len, 4, 1);
    return min2(min2(min2(c0, c1), min2(c2, c3)), min2(c4, c5));
}

static int run_selftest(void) {
    int ok = 0;
    int64_t base[24] = {
        5000, 3000, 3000, 2000, 1000000, 1500000, 50, 15,
        10000000, 4000000, 1000000, 500000, 500000, 200000,
        0, 20, 1, 1, 1, 1, 1, 1, 500000, 1
    };
    if (capital_risk_blocker_mask(base, 24) == 0) ok++;
    if (capital_risk_shadow_limit(base, 24) == 1000000) ok++;

    int64_t forbid[24];
    for (int i = 0; i < 24; i++) forbid[i] = base[i];
    forbid[7] = 127; /* all bits set */
    forbid[14] = 4;  /* directional - forbidden */
    if (capital_risk_blocker_mask(forbid, 24) == 4096) ok++;
    if (capital_risk_shadow_limit(forbid, 24) == 0) ok++;

    int64_t bad_asset[24];
    for (int i = 0; i < 24; i++) bad_asset[i] = base[i];
    bad_asset[23] = 0;
    if (capital_risk_blocker_mask(bad_asset, 24) == -1) ok++;
    if (capital_risk_shadow_limit(bad_asset, 24) == -1) ok++;

    if (ok == 6) {
        write_str(1, "SELFTEST_OK=6/6\n");
        return 0;
    }
    write_str(2, "SELFTEST_FAIL\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "usage: --selftest | --blocker-mask <24 ints> | --shadow-limit <24 ints>\n");
        return 2;
    }
    if (my_streq(argv[1], "--selftest")) return run_selftest();

    int n = argc - 2;
    int64_t args[32];
    if (n > 32) return 2;
    for (int i = 0; i < n; i++) {
        if (!parse_i64(argv[2 + i], &args[i])) {
            write_str(2, "invalid_int\n");
            return 2;
        }
    }

    if (my_streq(argv[1], "--blocker-mask")) {
        write_i64(1, capital_risk_blocker_mask(args, n));
        return 0;
    }
    if (my_streq(argv[1], "--shadow-limit")) {
        write_i64(1, capital_risk_shadow_limit(args, n));
        return 0;
    }
    write_str(2, "invalid_mode\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile (
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %eax, %edi\n"
        "mov $231, %eax\n"
        "syscall\n"
    );
}
