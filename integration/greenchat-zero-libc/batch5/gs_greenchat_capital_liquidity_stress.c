/*
 * gs_greenchat_capital_liquidity_stress.c — Standalone zero-libc ELF64
 * pure-logic core for GreenChat Capital Liquidity Stress Gate:
 *   Source: integration/greenchat/verify-capital-liquidity-stress.mjs
 *           (server/src/core/capital_liquidity_stress.ts)
 *
 * Links selfhost-pure-gs/runtime/gs_rt_{arena,fs,json,crypto}.s.
 * No libc, no dynamic linker, no heap allocations, no __udivti3.
 */

typedef unsigned char      u8;
typedef unsigned int       u32;
typedef unsigned long long u64;
typedef signed long long   i64;
typedef unsigned __int128  u128;

extern long gs_sys_write_all(long fd, const void *buf, unsigned long count);

static const u64 BPS = 10000ULL;

static u64 str_len(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int str_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static void write_str(int fd, const char *s) {
    (void)gs_sys_write_all(fd, s, (unsigned long)str_len(s));
}

static void write_u64(int fd, u64 v) {
    char buf[24];
    int i = 0;
    if (v == 0) {
        buf[i++] = '0';
    } else {
        while (v > 0) {
            buf[i++] = (char)('0' + (v % 10));
            v /= 10;
        }
    }
    char out[24];
    int j = 0;
    while (i > 0) out[j++] = buf[--i];
    (void)gs_sys_write_all(fd, out, (unsigned long)j);
}

static void write_i64(int fd, i64 v) {
    if (v < 0) {
        write_str(fd, "-");
        u64 mag = (u64)(-(v + 1)) + 1ULL;
        write_u64(fd, mag);
    } else {
        write_u64(fd, (u64)v);
    }
}

static int parse_i64(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
        if (!*s) return 0;
    } else if (*s == '+') {
        s++;
        if (!*s) return 0;
    }
    u64 acc = 0;
    u64 limit = neg ? (9223372036854775808ULL) : (9223372036854775807ULL);
    while (*s) {
        char c = *s++;
        if (c < '0' || c > '9') return 0;
        u64 d = (u64)(c - '0');
        if (acc > (limit - d) / 10ULL) return 0;
        acc = acc * 10ULL + d;
    }
    if (neg) {
        if (acc == 9223372036854775808ULL) {
            *out = (-9223372036854775807LL - 1LL);
        } else {
            *out = -(i64)acc;
        }
    } else {
        *out = (i64)acc;
    }
    return 1;
}

/* Zero-__udivti3 128-by-64 unsigned division returning quotient. */
static u128 u128_div_u64(u128 num, u64 den) {
    if (den == 0) return 0;
    if (num <= 0xFFFFFFFFFFFFFFFFULL) {
        return (u128)((u64)num / den);
    }
    u128 q = 0;
    u128 r = 0;
    for (int i = 127; i >= 0; i--) {
        r = (r << 1) | ((num >> i) & 1);
        if (r >= (u128)den) {
            r -= (u128)den;
            q |= ((u128)1 << i);
        }
    }
    return q;
}

typedef struct {
    int ok;
    i64 max_safe;
    i64 mask;
    i64 first_breach; /* -1 none, 0..5 horizon */
} stress_res_t;

static u64 horizon_capacity_nano(u64 dep, i64 base, u64 out, u64 red_bp) {
    if (base < 0) return 0;
    if ((u64)base < out) return 0;
    u64 available = (u64)base - out;
    u64 locked_bp = BPS - red_bp;
    if (locked_bp == 0) return dep;
    u128 scaled = (u128)available * (u128)BPS;
    u128 cap = u128_div_u64(scaled, locked_bp);
    if (cap >= (u128)dep) return dep;
    return (u64)cap;
}

static stress_res_t eval_stress(const i64 req[23]) {
    stress_res_t res;
    res.ok = 0;
    res.max_safe = -1;
    res.mask = -1;
    res.first_breach = -1;

    i64 now = req[0];
    i64 snap = req[1];
    i64 max_age = req[2];
    i64 dep_i = req[3];
    i64 cand_i = req[4];

    if (now < 0 || snap < 0 || max_age <= 0) return res;
    if (snap > now) return res;
    if (dep_i < 0 || cand_i < 0) return res;

    u64 dep = (u64)dep_i;
    u64 cand = (u64)cand_i;

    i64 base[6];
    u64 out[6];
    u64 red[6];

    for (int i = 0; i < 6; i++) {
        base[i] = req[5 + i];
        i64 o = req[11 + i];
        i64 r = req[17 + i];
        if (o < 0) return res;
        if (r < 0 || r > 10000) return res;
        out[i] = (u64)o;
        red[i] = (u64)r;
        if (i > 0) {
            if (out[i] < out[i - 1]) return res;
            if (red[i] < red[i - 1]) return res;
        }
    }

    i64 mask = 0;
    if ((u64)(now - snap) > (u64)max_age) {
        mask |= 1LL;
    }
    for (int i = 0; i < 6; i++) {
        if (base[i] < 0) {
            mask |= (1LL << (1 + i));
        }
    }
    int force_closed = (mask != 0);

    u64 max_safe = dep;
    i64 scen_blockers = 0;
    i64 first_breach = -1;

    for (int i = 0; i < 6; i++) {
        u128 prod = (u128)cand * (u128)red[i];
        u64 redeemable = (u64)u128_div_u64(prod, BPS);
        u64 locked = cand - redeemable;

        /* Check residual = base[i] - out[i] - locked < 0 without overflow */
        int breached = 0;
        if (base[i] < 0) {
            breached = 1;
        } else {
            u64 b = (u64)base[i];
            if (b < out[i]) {
                breached = 1;
            } else {
                u64 after_out = b - out[i];
                if (after_out < locked) {
                    breached = 1;
                }
            }
        }

        u64 cap = horizon_capacity_nano(dep, base[i], out[i], red[i]);
        if (cap < max_safe) max_safe = cap;

        if (breached) {
            if (first_breach < 0) first_breach = i;
            scen_blockers |= (1LL << (7 + i));
        }
    }

    if (cand > dep) {
        scen_blockers |= 8192LL;
    }
    if (force_closed) {
        max_safe = 0;
    }

    int safe = (!force_closed) && (scen_blockers == 0) && (cand <= max_safe);
    if (!safe && !force_closed && scen_blockers == 0) {
        scen_blockers |= 16384LL;
    }

    res.ok = 1;
    res.max_safe = (i64)max_safe;
    res.mask = mask | scen_blockers;
    res.first_breach = first_breach;
    return res;
}

static int run_selftest(void) {
    int passed = 0;

    /* 1. fully eligible */
    {
        i64 req[23] = {
            2000, 1950, 300, 5000000, 2000000,
            3000000, 3500000, 4000000, 4500000, 5000000, 6000000,
            500000, 700000, 900000, 1000000, 1200000, 1500000,
            0, 1000, 3000, 6000, 9000, 10000
        };
        stress_res_t r = eval_stress(req);
        if (r.ok && r.mask == 0 && r.max_safe == 2500000 && r.first_breach == -1) passed++;
    }
    /* 2. fully redeemable -> maxSafe == dep */
    {
        i64 req[23] = {
            2000, 1950, 300, 5000000, 5000000,
            100000, 100000, 100000, 100000, 100000, 100000,
            100000, 100000, 100000, 100000, 100000, 100000,
            10000, 10000, 10000, 10000, 10000, 10000
        };
        stress_res_t r = eval_stress(req);
        if (r.ok && r.mask == 0 && r.max_safe == 5000000) passed++;
    }
    /* 3. snapshot stale -> bit 0, forceClosed -> maxSafe == 0 */
    {
        i64 req[23] = {
            2500, 1950, 300, 5000000, 1000000,
            3000000, 3500000, 4000000, 4500000, 5000000, 6000000,
            0, 0, 0, 0, 0, 0,
            5000, 5000, 5000, 5000, 5000, 5000
        };
        stress_res_t r = eval_stress(req);
        if (r.ok && r.mask == 1 && r.max_safe == 0) passed++;
    }
    /* 4. negative base headroom on h6 (index 2) -> bit 3 + bit 9 */
    {
        i64 req[23] = {
            2000, 1950, 300, 5000000, 1000000,
            3000000, 3500000, -1, 4500000, 5000000, 6000000,
            0, 0, 0, 0, 0, 0,
            5000, 5000, 5000, 5000, 5000, 5000
        };
        stress_res_t r = eval_stress(req);
        if (r.ok && (r.mask & (1LL << 3)) && (r.mask & (1LL << 9)) && r.max_safe == 0 && r.first_breach == 2) passed++;
    }
    /* 5. cand > dep -> bit 13 (8192) */
    {
        i64 req[23] = {
            2000, 1950, 300, 1000000, 1000001,
            5000000, 5000000, 5000000, 5000000, 5000000, 5000000,
            0, 0, 0, 0, 0, 0,
            10000, 10000, 10000, 10000, 10000, 10000
        };
        stress_res_t r = eval_stress(req);
        if (r.ok && r.mask == 8192 && r.max_safe == 1000000) passed++;
    }
    /* 6. non-cumulative outflow -> fail-closed */
    {
        i64 req[23] = {
            2000, 1950, 300, 5000000, 1000000,
            3000000, 3500000, 4000000, 4500000, 5000000, 6000000,
            500, 400, 500, 500, 500, 500,
            0, 0, 0, 0, 0, 0
        };
        stress_res_t r = eval_stress(req);
        if (!r.ok && r.mask == -1 && r.max_safe == -1) passed++;
    }
    /* 7. non-cumulative redeem bp -> fail-closed */
    {
        i64 req[23] = {
            2000, 1950, 300, 5000000, 1000000,
            3000000, 3500000, 4000000, 4500000, 5000000, 6000000,
            0, 0, 0, 0, 0, 0,
            0, 5000, 4000, 5000, 5000, 5000
        };
        stress_res_t r = eval_stress(req);
        if (!r.ok && r.mask == -1 && r.max_safe == -1) passed++;
    }
    /* 8. future snapshot -> fail-closed */
    {
        i64 req[23] = {
            1000, 1001, 300, 5000000, 1000000,
            3000000, 3500000, 4000000, 4500000, 5000000, 6000000,
            0, 0, 0, 0, 0, 0,
            0, 0, 0, 0, 0, 0
        };
        stress_res_t r = eval_stress(req);
        if (!r.ok && r.mask == -1 && r.max_safe == -1) passed++;
    }
    /* 9. maxAge == 0 -> fail-closed */
    {
        i64 req[23] = {
            2000, 1950, 0, 5000000, 1000000,
            3000000, 3500000, 4000000, 4500000, 5000000, 6000000,
            0, 0, 0, 0, 0, 0,
            0, 0, 0, 0, 0, 0
        };
        stress_res_t r = eval_stress(req);
        if (!r.ok && r.mask == -1 && r.max_safe == -1) passed++;
    }
    /* 10. bp > 10000 -> fail-closed */
    {
        i64 req[23] = {
            2000, 1950, 300, 5000000, 1000000,
            3000000, 3500000, 4000000, 4500000, 5000000, 6000000,
            0, 0, 0, 0, 0, 0,
            0, 0, 0, 0, 0, 10001
        };
        stress_res_t r = eval_stress(req);
        if (!r.ok && r.mask == -1 && r.max_safe == -1) passed++;
    }
    /* 11. large 64-bit available * 10000 (tests zero-__udivti3 u128 division) */
    {
        i64 req[23] = {
            1000, 1000, 60, 1000000000000000000LL, 100000000000000000LL,
            500000000000000000LL, 500000000000000000LL, 500000000000000000LL,
            500000000000000000LL, 500000000000000000LL, 500000000000000000LL,
            100000000000000000LL, 100000000000000000LL, 100000000000000000LL,
            100000000000000000LL, 100000000000000000LL, 100000000000000000LL,
            5000, 5000, 5000, 5000, 5000, 5000
        };
        stress_res_t r = eval_stress(req);
        if (r.ok && r.mask == 0 && r.max_safe == 800000000000000000LL) passed++;
    }
    /* 12. exact boundary age == maxAge is fresh */
    {
        i64 req[23] = {
            2300, 2000, 300, 1000, 0,
            100, 100, 100, 100, 100, 100,
            0, 0, 0, 0, 0, 0,
            0, 0, 0, 0, 0, 0
        };
        stress_res_t r = eval_stress(req);
        if (r.ok && r.mask == 0 && r.max_safe == 100) passed++;
    }
    /* 13. rounding edge: residual == 0 when redeemable rounds down */
    {
        i64 req[23] = {
            1000, 1000, 60, 1000, 101,
            100, 100, 100, 100, 100, 100,
            0, 0, 0, 0, 0, 0,
            99, 99, 99, 99, 99, 99
        };
        /* redeemable = floor(101*99/10000) = 0, locked = 101, residual = -1 */
        stress_res_t r = eval_stress(req);
        if (r.ok && r.max_safe == 100 && r.first_breach == 0 && r.mask == ((1LL<<7)|(1LL<<8)|(1LL<<9)|(1LL<<10)|(1LL<<11)|(1LL<<12))) passed++;
    }
    /* 14. negative outflow -> fail-closed */
    {
        i64 req[23] = {
            1000, 1000, 60, 1000, 0,
            100, 100, 100, 100, 100, 100,
            -1, 0, 0, 0, 0, 0,
            0, 0, 0, 0, 0, 0
        };
        stress_res_t r = eval_stress(req);
        if (!r.ok && r.mask == -1) passed++;
    }

    if (passed == 14) {
        write_str(1, "{\"ok\":true,\"selftest\":14}\n");
        return 0;
    }
    write_str(1, "{\"ok\":false,\"selftest_passed\":");
    write_i64(1, passed);
    write_str(1, "}\n");
    return 1;
}

int gs_main(long argc, char **argv) {
    if (argc == 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 25 && str_eq(argv[1], "--eval")) {
        i64 req[23];
        for (int i = 0; i < 23; i++) {
            if (!parse_i64(argv[2 + i], &req[i])) {
                write_str(1, "{\"ok\":false,\"error\":\"parse_error\",\"maxSafe\":-1,\"mask\":-1}\n");
                return 2;
            }
        }
        stress_res_t r = eval_stress(req);
        if (!r.ok) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid_input\",\"maxSafe\":-1,\"mask\":-1}\n");
            return 2;
        }
        write_str(1, "{\"ok\":true,\"maxSafe\":");
        write_i64(1, r.max_safe);
        write_str(1, ",\"mask\":");
        write_i64(1, r.mask);
        write_str(1, ",\"firstBreach\":");
        write_i64(1, r.first_breach);
        write_str(1, "}\n");
        return 0;
    }
    write_str(2, "usage: gs_greenchat_capital_liquidity_stress.elf --selftest | --eval <23 i64 args>\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile (
        "xor %rbp, %rbp\n"
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %rax, %rdi\n"
        "mov $60, %eax\n"
        "syscall\n"
    );
}
