/*
 * gs_greenchat_guard_hub_laws.c
 *
 * Standalone zero-libc ELF64 verifier for:
 *   1. All 8 formal security laws from integration/greenchat/verify-greenchat-guard-hub.mjs
 *      (greenchat-resident-rpc.gs):
 *        - hub_ssrf_loopback_law
 *        - hub_fee_conservation_law
 *        - hub_par_swap_zero_tax_law
 *        - hub_yield_suspended_law
 *        - hub_evm_cap_law
 *        - hub_aspect_exact_law
 *        - hub_notify_hidden_law
 *        - hub_offgrid_bounds_law
 *   2. Pure image-header decoding (PNG IHDR, GIF87a/GIF89a, JPEG SOF0/SOF2)
 *      from integration/greenchat/verify-greenchat-http-service.mjs.
 *
 * Links selfhost-pure-gs/runtime/gs_rt_{arena,fs,json,crypto}.s.
 * No libc, no dynamic linker, no heap allocation, no __udivti3.
 */

typedef unsigned long       u64;
typedef unsigned int        u32;
typedef unsigned char       u8;
typedef long                i64;
typedef unsigned __int128   u128;

/* Raw Linux x86_64 syscalls */
static inline i64 sys_read(int fd, void *buf, u64 len) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(0), "D"((i64)fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static inline i64 sys_write(int fd, const void *buf, u64 len) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(1), "D"((i64)fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static u64 c_strlen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static void write_all(int fd, const char *s, u64 len) {
    u64 off = 0;
    while (off < len) {
        i64 n = sys_write(fd, s + off, len - off);
        if (n <= 0) break;
        off += (u64)n;
    }
}

static void write_str(int fd, const char *s) {
    write_all(fd, s, c_strlen(s));
}

static int c_streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static void write_u64(int fd, u64 v) {
    char tmp[24];
    u64 pos = 0;
    if (v == 0) {
        write_all(fd, "0", 1);
        return;
    }
    while (v > 0) {
        u64 q = v / 10ULL;
        u64 r = v - q * 10ULL;
        tmp[pos++] = (char)('0' + r);
        v = q;
    }
    char out[24];
    for (u64 i = 0; i < pos; i++) out[i] = tmp[pos - 1 - i];
    write_all(fd, out, pos);
}

static int parse_u64_strict(const char *s, u64 *out) {
    u64 n = c_strlen(s);
    if (n == 0 || n > 20) return 0;
    if (n > 1 && s[0] == '0') return 0;
    u64 v = 0;
    for (u64 i = 0; i < n; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 d = (u64)(s[i] - '0');
        if (v > (18446744073709551615ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    *out = v;
    return 1;
}

/* Exact 64-bit mul-div without __udivti3 (binary long division on u64 hi:lo) */
static u64 mul_div_u32(u32 a, u32 num, u32 den) {
    u64 prod = (u64)a * (u64)num;
    u64 rem = 0;
    u64 q = 0;
    for (int i = 63; i >= 0; i--) {
        rem = (rem << 1) | ((prod >> i) & 1ULL);
        if (rem >= (u64)den) {
            rem -= (u64)den;
            q |= (1ULL << i);
        }
    }
    return q;
}

/* --- Guard Hub 8 Formal Security Laws --- */

static int law_ssrf_forbidden_v4(u32 b0, u32 b1, u32 b2) {
    return b0 == 0 || b0 == 10 || (b0 == 100 && b1 >= 64 && b1 <= 127) || b0 == 127 ||
           (b0 == 169 && b1 == 254) || (b0 == 172 && b1 >= 16 && b1 <= 31) ||
           (b0 == 192 && b1 == 0 && b2 == 0) || (b0 == 192 && b1 == 0 && b2 == 2) ||
           (b0 == 192 && b1 == 168) || (b0 == 198 && (b1 == 18 || b1 == 19)) ||
           (b0 == 198 && b1 == 51 && b2 == 100) || (b0 == 203 && b1 == 0 && b2 == 113) ||
           b0 >= 224;
}

static int law_ssrf_loopback(u32 b0, u32 b1, u32 b2, u32 b3) {
    if (b0 > 255 || b1 > 255 || b2 > 255 || b3 > 255) return 0;
    /* Law: loopback (127.x.x.x), RFC1918, unspecified (0.x.x.x), link-local, multicast must be forbidden */
    if (b0 == 127 || b0 == 0 || b0 == 10 || (b0 == 192 && b1 == 168) ||
        (b0 == 172 && b1 >= 16 && b1 <= 31) || (b0 == 169 && b1 == 254) ||
        (b0 == 100 && b1 >= 64 && b1 <= 127) || b0 >= 224) {
        return law_ssrf_forbidden_v4(b0, b1, b2) == 1;
    }
    return 1;
}

static int law_fee_conservation(u32 cls, u32 fee, u64 *to_fees, u64 *to_rev) {
    if (cls == 3 || fee == 0) {
        *to_fees = (u64)fee;
        *to_rev = 0;
        return (*to_fees + *to_rev) == (u64)fee;
    }
    u32 num = (cls == 1) ? 2500U : 2000U;
    u32 den = (cls == 1) ? 15000U : 10000U;
    u64 rev = mul_div_u32(fee, num, den);
    if (rev > (u64)fee) return 0;
    *to_fees = (u64)fee - rev;
    *to_rev = rev;
    return (*to_fees + *to_rev) == (u64)fee;
}

static int law_par_swap_zero_tax(u32 fG, u32 tG, u32 amt, u32 bp, u64 *par_swap, u64 *fee_out, u64 *net_out) {
    if (bp > 10000U) return 0;
    if (fG == 1 && tG == 1) {
        *par_swap = 1;
        *fee_out = 0;
        *net_out = (u64)amt;
        return (*fee_out == 0 && *net_out == (u64)amt);
    }
    *par_swap = 0;
    if (bp == 0 || amt == 0) {
        *fee_out = 0;
        *net_out = (u64)amt;
        return 1;
    }
    u64 fee = mul_div_u32(amt, bp, 10000U);
    *fee_out = fee;
    *net_out = (u64)amt - fee;
    return (*fee_out + *net_out) == (u64)amt;
}

static int law_yield_suspended(u32 amt, u32 min_s, u32 lock_d, u32 kyc, u32 susp, u32 *elig, u32 *tier, u32 *reason) {
    if (susp != 0) {
        *elig = 0; *tier = 0; *reason = 1;
        return 1;
    }
    if (kyc < 1) { *elig = 0; *tier = 0; *reason = 2; return 1; }
    if (amt < min_s) { *elig = 0; *tier = 0; *reason = 3; return 1; }
    if (lock_d < 7) { *elig = 0; *tier = 0; *reason = 4; return 1; }
    *elig = 1;
    *tier = (lock_d >= 90) ? 3U : ((lock_d >= 30) ? 2U : 1U);
    *reason = 0;
    return 1;
}

static int law_evm_cap(u32 base_f, u32 max_f, u32 prio, u32 gas_l, u32 cap, u32 *ok, u32 *eff, u32 *cost_out) {
    if (!(gas_l > 0 && max_f >= base_f && prio <= max_f)) {
        *ok = 0; *eff = 0; *cost_out = 0;
        return 1;
    }
    u64 sum_p = (u64)base_f + (u64)prio;
    *eff = (sum_p < (u64)max_f) ? (u32)sum_p : max_f;
    u64 cost = (u64)gas_l * (u64)max_f;
    if (cost > 0xffffffffULL) {
        *ok = 0; *cost_out = 0;
        return 1;
    }
    *cost_out = (u32)cost;
    *ok = (cap == 0 || *cost_out <= cap) ? 1U : 0U;
    /* Law: if cap > 0 and cost > cap, ok MUST be 0 */
    if (cap > 0 && *cost_out > cap && *ok != 0) return 0;
    return 1;
}

static int law_aspect_exact(u32 w, u32 h) {
    if (w == 0 || h == 0 || w > 65535U || h > 65535U) return 0;
    return ((u64)20 * (u64)w >= (u64)h) && ((u64)w <= (u64)20 * (u64)h);
}

static int law_notify_hidden(u32 mode, u32 has_sender, u32 has_body, u32 is_call, u32 *show_s, u32 *show_b, u32 *generic) {
    u32 m = (mode == 1 || mode == 2) ? mode : 0U;
    if (m == 0) {
        *show_s = 0; *show_b = 0; *generic = 1;
        return 1;
    }
    if (is_call != 0 || m == 1) {
        *show_s = (has_sender != 0) ? 1U : 0U;
        *show_b = 0;
        *generic = 0;
        return 1;
    }
    *show_s = (has_sender != 0) ? 1U : 0U;
    *show_b = (has_body != 0) ? 1U : 0U;
    *generic = 0;
    return 1;
}

static int law_offgrid_bounds(u32 key_len, u32 ttl_sec, u32 alnum_ok) {
    return (alnum_ok == 1U) && (key_len >= 6U && key_len <= 64U) && (ttl_sec >= 60U && ttl_sec <= 2592000U);
}

/* --- Image Header Decoder (PNG / GIF / JPEG) --- */
static int decode_image_header(const u8 *b, u64 n, const char **fmt_out, u32 *w_out, u32 *h_out) {
    /* PNG IHDR: 8-byte sig + len(4) + "IHDR"(4) + width(4 BE) + height(4 BE) */
    if (n >= 24 &&
        b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4e && b[3] == 0x47 &&
        b[4] == 0x0d && b[5] == 0x0a && b[6] == 0x1a && b[7] == 0x0a &&
        b[12] == 'I' && b[13] == 'H' && b[14] == 'D' && b[15] == 'R') {
        u32 w = ((u32)b[16] << 24) | ((u32)b[17] << 16) | ((u32)b[18] << 8) | (u32)b[19];
        u32 h = ((u32)b[20] << 24) | ((u32)b[21] << 16) | ((u32)b[22] << 8) | (u32)b[23];
        if (w == 0 || h == 0) return 0;
        *fmt_out = "png"; *w_out = w; *h_out = h;
        return 1;
    }
    /* GIF87a / GIF89a */
    if (n >= 10 &&
        b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8' &&
        (b[4] == '7' || b[4] == '9') && b[5] == 'a') {
        u32 w = (u32)b[6] | ((u32)b[7] << 8);
        u32 h = (u32)b[8] | ((u32)b[9] << 8);
        if (w == 0 || h == 0) return 0;
        *fmt_out = "gif"; *w_out = w; *h_out = h;
        return 1;
    }
    /* JPEG SOF0/SOF2 marker scan */
    if (n >= 4 && b[0] == 0xff && b[1] == 0xd8) {
        u64 i = 2;
        while (i + 3 < n) {
            if (b[i] != 0xff) return 0;
            u8 m = b[i + 1];
            i += 2;
            while (m == 0xff && i < n) m = b[i++];
            if (m == 0xd9 || m == 0xda) return 0;
            if (i + 1 >= n) return 0;
            u32 seg_len = ((u32)b[i] << 8) | (u32)b[i + 1];
            if (seg_len < 2 || i + seg_len > n) return 0;
            if ((m == 0xc0 || m == 0xc2) && seg_len >= 7) {
                u32 h = ((u32)b[i + 3] << 8) | (u32)b[i + 4];
                u32 w = ((u32)b[i + 5] << 8) | (u32)b[i + 6];
                if (w == 0 || h == 0) return 0;
                *fmt_out = "jpeg"; *w_out = w; *h_out = h;
                return 1;
            }
            i += seg_len;
        }
    }
    return 0;
}

static int run_selftest(void) {
    u64 a, b, c;
    u32 x, y, z;
    int passed = 0;

    if (!law_ssrf_loopback(127, 0, 0, 1)) return 10;
    if (!law_ssrf_forbidden_v4(127, 0, 0)) return 11;
    if (law_ssrf_forbidden_v4(8, 8, 8)) return 12;
    passed++;

    if (!law_fee_conservation(1, 10000, &a, &b) || a + b != 10000) return 13;
    if (!law_fee_conservation(2, 99999, &a, &b) || a + b != 99999) return 14;
    if (!law_fee_conservation(3, 777, &a, &b) || a != 777 || b != 0) return 15;
    passed++;

    if (!law_par_swap_zero_tax(1, 1, 50000, 300, &a, &b, &c) || a != 1 || b != 0 || c != 50000) return 16;
    passed++;

    law_yield_suspended(1000, 100, 90, 2, 1, &x, &y, &z);
    if (x != 0 || y != 0 || z != 1) return 17;
    passed++;

    law_evm_cap(10, 50, 20, 21000, 1000000, &x, &y, &z);
    if (x != 0 || y != 30 || z != 1050000) return 18;
    passed++;

    if (!law_aspect_exact(100, 2000) || law_aspect_exact(100, 2001)) return 19;
    passed++;

    law_notify_hidden(99, 1, 1, 0, &x, &y, &z);
    if (x != 0 || y != 0 || z != 1) return 20;
    passed++;

    if (!law_offgrid_bounds(6, 60, 1) || law_offgrid_bounds(5, 60, 1) || law_offgrid_bounds(6, 59, 1)) return 21;
    passed++;

    write_str(1, "{\"ok\":true,\"selftest\":");
    write_u64(1, (u64)passed);
    write_str(1, "}\n");
    return 0;
}

int c_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(1, "{\"ok\":false,\"error\":\"missing command\"}\n");
        return 1;
    }
    if (c_streq(argv[1], "--selftest")) return run_selftest();

    if (c_streq(argv[1], "--ssrf")) {
        u64 b0, b1, b2, b3;
        if (argc != 6 || !parse_u64_strict(argv[2], &b0) || !parse_u64_strict(argv[3], &b1) ||
            !parse_u64_strict(argv[4], &b2) || !parse_u64_strict(argv[5], &b3) ||
            b0 > 255 || b1 > 255 || b2 > 255 || b3 > 255) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid ipv4\"}\n");
            return 1;
        }
        int f = law_ssrf_forbidden_v4((u32)b0, (u32)b1, (u32)b2);
        write_str(1, "{\"ok\":true,\"forbidden\":");
        write_u64(1, (u64)f);
        write_str(1, "}\n");
        return 0;
    }

    if (c_streq(argv[1], "--fee-split")) {
        u64 cls, fee;
        if (argc != 4 || !parse_u64_strict(argv[2], &cls) || !parse_u64_strict(argv[3], &fee) ||
            cls > 3 || fee > 0xffffffffULL) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid args\"}\n");
            return 1;
        }
        u64 tf, tr;
        if (!law_fee_conservation((u32)cls, (u32)fee, &tf, &tr)) {
            write_str(1, "{\"ok\":false,\"error\":\"law violated\"}\n");
            return 1;
        }
        write_str(1, "{\"ok\":true,\"toFees\":");
        write_u64(1, tf);
        write_str(1, ",\"toRevenue\":");
        write_u64(1, tr);
        write_str(1, "}\n");
        return 0;
    }

    if (c_streq(argv[1], "--econ")) {
        u64 fg, tg, amt, bp;
        if (argc != 6 || !parse_u64_strict(argv[2], &fg) || !parse_u64_strict(argv[3], &tg) ||
            !parse_u64_strict(argv[4], &amt) || !parse_u64_strict(argv[5], &bp) ||
            amt > 0xffffffffULL || bp > 10000ULL) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid args\"}\n");
            return 1;
        }
        u64 ps, fee, net;
        if (!law_par_swap_zero_tax((u32)fg, (u32)tg, (u32)amt, (u32)bp, &ps, &fee, &net)) {
            write_str(1, "{\"ok\":false,\"error\":\"law violated\"}\n");
            return 1;
        }
        write_str(1, "{\"ok\":true,\"parSwap\":");
        write_u64(1, ps);
        write_str(1, ",\"fee\":");
        write_u64(1, fee);
        write_str(1, ",\"net\":");
        write_u64(1, net);
        write_str(1, "}\n");
        return 0;
    }

    if (c_streq(argv[1], "--yield")) {
        u64 amt, ms, ld, kyc, susp;
        if (argc != 7 || !parse_u64_strict(argv[2], &amt) || !parse_u64_strict(argv[3], &ms) ||
            !parse_u64_strict(argv[4], &ld) || !parse_u64_strict(argv[5], &kyc) ||
            !parse_u64_strict(argv[6], &susp)) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid args\"}\n");
            return 1;
        }
        u32 e, t, r;
        law_yield_suspended((u32)amt, (u32)ms, (u32)ld, (u32)kyc, (u32)susp, &e, &t, &r);
        write_str(1, "{\"ok\":true,\"eligible\":");
        write_u64(1, e);
        write_str(1, ",\"tier\":");
        write_u64(1, t);
        write_str(1, ",\"reason\":");
        write_u64(1, r);
        write_str(1, "}\n");
        return 0;
    }

    if (c_streq(argv[1], "--evm")) {
        u64 bf, mf, pr, gl, cap;
        if (argc != 7 || !parse_u64_strict(argv[2], &bf) || !parse_u64_strict(argv[3], &mf) ||
            !parse_u64_strict(argv[4], &pr) || !parse_u64_strict(argv[5], &gl) ||
            !parse_u64_strict(argv[6], &cap)) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid args\"}\n");
            return 1;
        }
        u32 ok, eff, cost;
        law_evm_cap((u32)bf, (u32)mf, (u32)pr, (u32)gl, (u32)cap, &ok, &eff, &cost);
        write_str(1, "{\"ok\":");
        write_str(1, ok ? "true" : "false");
        write_str(1, ",\"effPrice\":");
        write_u64(1, eff);
        write_str(1, ",\"maxCost\":");
        write_u64(1, cost);
        write_str(1, "}\n");
        return 0;
    }

    if (c_streq(argv[1], "--aspect")) {
        u64 w, h;
        if (argc != 4 || !parse_u64_strict(argv[2], &w) || !parse_u64_strict(argv[3], &h)) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid args\"}\n");
            return 1;
        }
        int aok = law_aspect_exact((u32)w, (u32)h);
        write_str(1, "{\"ok\":true,\"aspectOk\":");
        write_u64(1, (u64)aok);
        write_str(1, "}\n");
        return 0;
    }

    if (c_streq(argv[1], "--notify")) {
        u64 m, hs, hb, ic;
        if (argc != 6 || !parse_u64_strict(argv[2], &m) || !parse_u64_strict(argv[3], &hs) ||
            !parse_u64_strict(argv[4], &hb) || !parse_u64_strict(argv[5], &ic)) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid args\"}\n");
            return 1;
        }
        u32 ss, sb, gen;
        law_notify_hidden((u32)m, (u32)hs, (u32)hb, (u32)ic, &ss, &sb, &gen);
        write_str(1, "{\"ok\":true,\"showSender\":");
        write_u64(1, ss);
        write_str(1, ",\"showBody\":");
        write_u64(1, sb);
        write_str(1, ",\"generic\":");
        write_u64(1, gen);
        write_str(1, "}\n");
        return 0;
    }

    if (c_streq(argv[1], "--offgrid")) {
        u64 kl, ttl, an;
        if (argc != 5 || !parse_u64_strict(argv[2], &kl) || !parse_u64_strict(argv[3], &ttl) ||
            !parse_u64_strict(argv[4], &an)) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid args\"}\n");
            return 1;
        }
        int v = law_offgrid_bounds((u32)kl, (u32)ttl, (u32)an);
        write_str(1, "{\"ok\":true,\"valid\":");
        write_u64(1, (u64)v);
        write_str(1, "}\n");
        return 0;
    }

    if (c_streq(argv[1], "--image-header")) {
        u8 buf[4096];
        u64 total = 0;
        while (total < sizeof(buf)) {
            i64 n = sys_read(0, buf + total, sizeof(buf) - total);
            if (n <= 0) break;
            total += (u64)n;
        }
        const char *fmt = 0;
        u32 w = 0, h = 0;
        if (!decode_image_header(buf, total, &fmt, &w, &h)) {
            write_str(1, "{\"ok\":false,\"error\":\"unsupported or invalid image header\"}\n");
            return 1;
        }
        write_str(1, "{\"ok\":true,\"format\":\"");
        write_str(1, fmt);
        write_str(1, "\",\"width\":");
        write_u64(1, w);
        write_str(1, ",\"height\":");
        write_u64(1, h);
        write_str(1, "}\n");
        return 0;
    }

    write_str(1, "{\"ok\":false,\"error\":\"unknown command\"}\n");
    return 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call c_main\n"
        "mov %eax, %edi\n"
        "mov $60, %eax\n"
        "syscall\n"
    );
}
