/*
 * gs_gc_batch12_validators.c — Standalone zero-libc ELF64 replacement for:
 *   1. economic-policy.gs              (ep_env_int, configuredWithdrawMarkupBp, par_swap)
 *   2. external-market-quote-policy.gs (quote_policy_status, quote_book_status)
 *   3. dex-spot-costs.gs               (dex_cost_earmarked_fee, dex_cost_total_budget)
 *   4. message-request-contract.gs     (msg_kind_mime_check, msg_physical_kind, msg_token_bounds)
 *
 * Links /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_fs.s and gs_rt_arena.s.
 * No libc, no dynamic linker, no heap allocation.
 */

typedef unsigned long  u64;
typedef unsigned int   u32;
typedef unsigned char  u8;
typedef long           i64;

/* Raw Linux x86_64 syscalls */
static inline i64 sys_write(int fd, const void *buf, u64 len) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(1), "D"(fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static u64 cstr_len(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int cstr_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static void write_str(int fd, const char *s) {
    (void)sys_write(fd, s, cstr_len(s));
}

static void write_i64(int fd, i64 v) {
    char buf[32];
    int i = 0;
    u64 mag;
    if (v < 0) {
        buf[i++] = '-';
        mag = (u64)(-(v + 1)) + 1ULL;
    } else {
        mag = (u64)v;
    }
    char rev[24];
    int r = 0;
    if (mag == 0) {
        rev[r++] = '0';
    } else {
        while (mag > 0) {
            rev[r++] = (char)('0' + (mag % 10ULL));
            mag /= 10ULL;
        }
    }
    while (r > 0) buf[i++] = rev[--r];
    (void)sys_write(fd, buf, (u64)i);
}

static int parse_i64_strict(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    u64 i = 0;
    if (s[0] == '-') {
        neg = 1;
        i = 1;
    } else if (s[0] == '+') {
        i = 1;
    }
    if (!s[i]) return 0;
    u64 acc = 0;
    u64 limit = neg ? (1ULL << 63) : ((1ULL << 63) - 1ULL);
    while (s[i]) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 d = (u64)(s[i] - '0');
        if (acc > (limit - d) / 10ULL) return 0;
        acc = acc * 10ULL + d;
        i++;
    }
    *out = neg ? (acc == (1ULL << 63) ? (i64)(1ULL << 63) : -(i64)acc) : (i64)acc;
    return 1;
}

static u8 ascii_lower(u8 c) {
    return (c >= 'A' && c <= 'Z') ? (u8)(c + 32) : c;
}

/* =====================================================================
 * 1. economic-policy.gs
 * ===================================================================== */
static i64 ep_env_int(i64 present, i64 safe, i64 val, i64 fallback, i64 lo, i64 hi) {
    if (present != 1) return fallback;
    return (safe == 1 && val >= lo && val <= hi) ? val : fallback;
}

static i64 ep_env_setting(i64 which, i64 pr, i64 sf, i64 v) {
    if (which == 0) return ep_env_int(pr, sf, v, 80, 0, 9999);
    if (which == 1) return ep_env_int(pr, sf, v, 0, 0, 0);
    if (which == 2) return ep_env_int(pr, sf, v, 5000, 0, 10000);
    if (which == 3) return ep_env_int(pr, sf, v, 100, 0, 10000);
    if (which == 4) return ep_env_int(pr, sf, v, 100, 0, 10000);
    if (which == 5) return ep_env_int(pr, sf, v, 100, 0, 10000);
    if (which == 6) return ep_env_int(pr, sf, v, 0, 0, 10000);
    return ep_env_int(pr, sf, v, 300, 0, 10000);
}

static int ep_is_ws(u8 c) {
    return c == 32 || c == 9 || c == 10 || c == 13 || c == 11 || c == 12;
}

static i64 ep_withdraw_markup(const char *s) {
    u64 n = cstr_len(s);
    u64 a = 0;
    while (a < n && ep_is_ws((u8)s[a])) a++;
    u64 b = n;
    while (b > a && ep_is_ws((u8)s[b - 1])) b--;
    u64 tlen = b - a;
    if (tlen < 1 || tlen > 5) return 5000;
    i64 acc = 0;
    for (u64 i = 0; i < tlen; i++) {
        u8 c = (u8)s[a + i];
        if (c < '0' || c > '9') return 5000;
        acc = acc * 10 + (i64)(c - '0');
    }
    return (acc >= 0 && acc <= 10000) ? acc : 5000;
}

/* =====================================================================
 * 2. external-market-quote-policy.gs
 * ===================================================================== */
static i64 quote_policy_status(i64 risk, i64 venue, i64 slip, i64 max_spread, i64 max_age) {
    if (risk < 0 || risk > 5000) return 1;
    if (venue < 0 || venue > 5000) return 1;
    if (slip < 0 || slip > 5000) return 1;
    if (max_spread < 1 || max_spread > 5000) return 2;
    if (max_age < 1 || max_age > 3600) return 3;
    i64 sum = risk + venue + slip;
    if (sum <= 0 || sum >= 10000) return 4;
    return 0;
}

static i64 quote_book_status(i64 max_spread, i64 max_age, i64 now, i64 obs, i64 bid, i64 ask) {
    if (now < 0 || obs < 0) return 5;
    if (obs > now) return 6;
    if ((now - obs) > max_age) return 7;
    if (bid <= 0 || ask <= 0) return 8;
    if (bid > ask) return 9;
    if (ask > 2000000000LL) return 10;
    i64 width = ask - bid;
    u32 mid = ((u32)ask + (u32)bid) >> 1;
    if ((i64)mid <= 0 || (width * 10000LL) > (max_spread * (i64)mid)) return 10;
    return 0;
}

/* =====================================================================
 * 3. dex-spot-costs.gs
 * ===================================================================== */
static i64 ceil_fee_bp(i64 amount, i64 bp) {
    if (amount <= 0 || amount > 100000000LL || bp <= 0 || bp > 10000LL) return 0;
    return (amount * bp + 9999LL) / 10000LL;
}

static i64 ceil_ratio(i64 val, i64 num, i64 den) {
    if (val <= 0 || val > 2100000000000LL || num < 1 || num > 1000000LL || den < 1 || den > 1000000LL) return 0;
    return (val * num + den - 1LL) / den;
}

static int dex_valid_inputs(const i64 r[20]) {
    if (r[0] < 1 || r[0] > 100000000LL) return 0;
    if (r[1] < 0 || r[1] > 9999LL) return 0;
    if (r[2] < 1 || r[2] > 1000000LL) return 0;
    if (r[3] < 1 || r[3] > 1000000LL) return 0;
    if (r[4] < 0 || r[4] > 100000000LL) return 0;
    if (r[5] < 0 || r[5] > 2) return 0;
    if (r[5] >= 1 && (r[6] < 1 || r[6] > 1000000LL || r[7] < 1 || r[7] > 1000000LL || r[8] < 0 || r[8] > 100000000LL)) return 0;
    if (r[5] >= 2 && (r[9] < 1 || r[9] > 1000000LL || r[10] < 1 || r[10] > 1000000LL || r[11] < 0 || r[11] > 100000000LL)) return 0;
    if (r[12] < 0 || r[12] > 100000000LL) return 0;
    if (r[13] < 1 || r[13] > 1000000LL) return 0;
    if (r[14] < 1 || r[14] > 1000000LL) return 0;
    if (r[15] < 0 || r[15] > 100000000LL) return 0;
    if (r[16] < 0 || r[16] > 100000000LL) return 0;
    if (r[17] < 0 || r[17] > 10000LL) return 0;
    if (r[18] < 0 || r[18] > 10000LL) return 0;
    if (r[17] + r[18] > 10000LL) return 0;
    if (r[19] < 0 || r[19] > 3) return 0;
    return 1;
}

static i64 gcoin_to_fees(i64 expected_fee) {
    if (expected_fee <= 0 || expected_fee > 100000000LL) return 0;
    return expected_fee - (expected_fee / 6LL);
}

static i64 dex_compute_earmarked(const i64 r[20]) {
    i64 expected_fee = ceil_fee_bp(r[0], r[1]);
    i64 canon = (r[19] == 1) ? gcoin_to_fees(expected_fee) : 0;
    i64 alloc = ceil_fee_bp(expected_fee, r[18]);
    return canon > alloc ? canon : alloc;
}

static i64 dex_gas_bound(i64 gas, i64 max_fee, i64 extra) {
    if (gas < 1 || gas > 1000000LL || max_fee < 1 || max_fee > 1000000LL || extra < 0 || extra > 100000000LL) return 0;
    return gas * max_fee + extra;
}

static i64 dex_total_budget(const i64 r[20]) {
    if (!dex_valid_inputs(r)) return -1;
    i64 swap_nat = dex_gas_bound(r[2], r[3], r[4]);
    i64 app0 = (r[5] >= 1) ? dex_gas_bound(r[6], r[7], r[8]) : 0;
    i64 app1 = (r[5] >= 2) ? dex_gas_bound(r[9], r[10], r[11]) : 0;
    i64 app_nat = app0 + app1;
    i64 net_u = ceil_ratio(swap_nat, r[14], r[13]);
    i64 app_u = ceil_ratio(app_nat, r[14], r[13]);
    i64 fail_u = ceil_ratio(r[12], r[14], r[13]);
    i64 expected_fee = ceil_fee_bp(r[0], r[1]);
    i64 partner_u = r[16] + ceil_fee_bp(expected_fee, r[17]);
    i64 ear_u = dex_compute_earmarked(r);
    return net_u + app_u + fail_u + r[15] + partner_u + ear_u;
}

/* =====================================================================
 * 4. message-request-contract.gs
 * ===================================================================== */
static int starts_with_ci(const char *s, const char *prefix) {
    while (*prefix) {
        if (!*s || ascii_lower((u8)*s) != ascii_lower((u8)*prefix)) return 0;
        s++;
        prefix++;
    }
    return 1;
}

static int msg_kind_mime_check(const char *kind, const char *mime) {
    if (cstr_eq(kind, "photo") && !starts_with_ci(mime, "image/")) return 1;
    if (cstr_eq(kind, "video") && !starts_with_ci(mime, "video/")) return 2;
    if (cstr_eq(kind, "voice") && !starts_with_ci(mime, "audio/")) return 3;
    if (cstr_eq(kind, "audio") && !starts_with_ci(mime, "audio/")) return 4;
    return 0;
}

static int msg_physical_kind(const char *kind) {
    if (cstr_eq(kind, "note") || cstr_eq(kind, "contact") || cstr_eq(kind, "location")) return 1;
    if (cstr_eq(kind, "audio")) return 2;
    return 0;
}

static int is_es_ws(u32 c) {
    return c == 9 || c == 10 || c == 11 || c == 12 || c == 13 || c == 32 ||
           c == 160 || c == 5760 || (c >= 8192 && c <= 8202) ||
           c == 8232 || c == 8233 || c == 8239 || c == 8287 || c == 12288 || c == 65279;
}

/* Returns UTF-16 code unit bounds st * 1048576 + en (or 0 empty mode 0, -1 invalid). */
static i64 msg_token_bounds_utf8(const char *s, i64 mode) {
    const u8 *p = (const u8 *)s;
    i64 unit_idx = 0;
    i64 first_non = -1;
    i64 last_non_end = 0;
    while (*p) {
        u32 cp = 0;
        if (p[0] < 0x80) {
            cp = p[0];
            p += 1;
        } else if ((p[0] & 0xE0) == 0xC0 && (p[1] & 0xC0) == 0x80) {
            cp = ((u32)(p[0] & 0x1F) << 6) | (u32)(p[1] & 0x3F);
            p += 2;
        } else if ((p[0] & 0xF0) == 0xE0 && (p[1] & 0xC0) == 0x80 && (p[2] & 0xC0) == 0x80) {
            cp = ((u32)(p[0] & 0x0F) << 12) | ((u32)(p[1] & 0x3F) << 6) | (u32)(p[2] & 0x3F);
            p += 3;
        } else if ((p[0] & 0xF8) == 0xF0 && (p[1] & 0xC0) == 0x80 &&
                   (p[2] & 0xC0) == 0x80 && (p[3] & 0xC0) == 0x80) {
            cp = ((u32)(p[0] & 0x07) << 18) | ((u32)(p[1] & 0x3F) << 12) |
                 ((u32)(p[2] & 0x3F) << 6) | (u32)(p[3] & 0x3F);
            p += 4;
        } else {
            return -1;
        }
        i64 ulen = (cp > 0xFFFFU) ? 2 : 1;
        if (!is_es_ws(cp)) {
            if (first_non < 0) first_non = unit_idx;
            last_non_end = unit_idx + ulen;
        }
        unit_idx += ulen;
        if (unit_idx > 1048575LL) return -1;
    }
    if (first_non < 0) return (mode == 1) ? -1 : 0;
    i64 m = last_non_end - first_non;
    if (mode == 1 && (m < 1 || m > 64)) return -1;
    return first_non * 1048576LL + last_non_end;
}

static int usage_err(void) {
    write_str(2, "ERR_ARGS\n");
    return 2;
}

int c_main(int argc, char **argv) {
    if (argc < 2) return usage_err();
    const char *cmd = argv[1];

    if (cstr_eq(cmd, "ep-env")) {
        if (argc != 6) return usage_err();
        i64 w, pr, sf, v;
        if (!parse_i64_strict(argv[2], &w) || !parse_i64_strict(argv[3], &pr) ||
            !parse_i64_strict(argv[4], &sf) || !parse_i64_strict(argv[5], &v)) return usage_err();
        write_i64(1, ep_env_setting(w, pr, sf, v));
        write_str(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "ep-markup")) {
        if (argc != 3) return usage_err();
        write_i64(1, ep_withdraw_markup(argv[2]));
        write_str(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "ep-par")) {
        if (argc != 4) return usage_err();
        i64 a, b;
        if (!parse_i64_strict(argv[2], &a) || !parse_i64_strict(argv[3], &b)) return usage_err();
        i64 a_res = (a == 2 || a == 3) ? 1 : 0;
        i64 b_res = (b == 2 || b == 3) ? 1 : 0;
        i64 par = ((a == 1 && b_res) || (b == 1 && a_res)) ? 1 : 0;
        write_i64(1, a_res);
        write_str(1, " ");
        write_i64(1, par);
        write_str(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "quote-policy")) {
        if (argc != 7) return usage_err();
        i64 v[5];
        for (int i = 0; i < 5; i++) {
            if (!parse_i64_strict(argv[2 + i], &v[i])) return usage_err();
        }
        write_i64(1, quote_policy_status(v[0], v[1], v[2], v[3], v[4]));
        write_str(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "quote-book")) {
        if (argc != 8) return usage_err();
        i64 v[6];
        for (int i = 0; i < 6; i++) {
            if (!parse_i64_strict(argv[2 + i], &v[i])) return usage_err();
        }
        write_i64(1, quote_book_status(v[0], v[1], v[2], v[3], v[4], v[5]));
        write_str(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "dex-earmarked") || cstr_eq(cmd, "dex-total")) {
        if (argc != 22) return usage_err();
        i64 r[20];
        for (int i = 0; i < 20; i++) {
            if (!parse_i64_strict(argv[2 + i], &r[i])) return usage_err();
        }
        i64 res = cstr_eq(cmd, "dex-earmarked")
            ? (dex_valid_inputs(r) ? dex_compute_earmarked(r) : -1)
            : dex_total_budget(r);
        write_i64(1, res);
        write_str(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "msg-kind-mime")) {
        if (argc != 4) return usage_err();
        write_i64(1, msg_kind_mime_check(argv[2], argv[3]));
        write_str(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "msg-phys-kind")) {
        if (argc != 3) return usage_err();
        write_i64(1, msg_physical_kind(argv[2]));
        write_str(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "msg-token-bounds")) {
        if (argc != 4) return usage_err();
        i64 mode;
        if (!parse_i64_strict(argv[3], &mode)) return usage_err();
        write_i64(1, msg_token_bounds_utf8(argv[2], mode));
        write_str(1, "\n");
        return 0;
    }

    write_str(2, "ERR_UNKNOWN_CMD\n");
    return 2;
}

__attribute__((naked, noreturn)) void _start(void) {
    __asm__ volatile(
        "xor %%rbp, %%rbp\n"
        "mov (%%rsp), %%rdi\n"
        "lea 8(%%rsp), %%rsi\n"
        "and $-16, %%rsp\n"
        "call c_main\n"
        "mov %%eax, %%edi\n"
        "mov $60, %%eax\n"
        "syscall\n"
        ::: "memory"
    );
}
