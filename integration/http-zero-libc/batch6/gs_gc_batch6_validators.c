/* Standalone zero-libc ELF64 GreenChat Batch 6 validator bundle.
 * Contracts:
 *   1. notify-mode     (integration/greenchat/notify-render.gs)
 *   2. notify-stored   (integration/greenchat/notify-render.gs)
 *   3. notify-render   (integration/greenchat/notify-render.gs)
 *   4. reaction-emoji  (integration/greenchat/reaction-policy.gs)
 *   5. reaction-page   (integration/greenchat/reaction-policy.gs)
 *   6. wallet-payout   (integration/greenchat/wallet-settlement.gs)
 *   7. escrow-settle   (integration/greenchat/wallet-settlement.gs)
 *   8. tiered-withdraw (integration/greenchat/wallet-settlement.gs)
 *
 * Links /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s.
 */

typedef signed long i64;
typedef unsigned long u64;
typedef unsigned int u32;
typedef unsigned char u8;

static inline i64 sys_write(int fd, const char *buf, u64 len) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(1UL), "D"((u64)fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static inline __attribute__((noreturn)) void sys_exit(int code) {
    __asm__ volatile(
        "syscall"
        :
        : "a"(60UL), "D"((u64)code)
        : "rcx", "r11", "memory"
    );
    __builtin_unreachable();
}

static u64 c_strlen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int c_streq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static void write_str(int fd, const char *s) {
    (void)sys_write(fd, s, c_strlen(s));
}

static void write_u64(int fd, u64 v) {
    char buf[32];
    int i = 31;
    buf[i] = 0;
    if (v == 0) {
        buf[--i] = '0';
    } else {
        while (v > 0) {
            buf[--i] = (char)('0' + (v % 10UL));
            v /= 10UL;
        }
    }
    (void)sys_write(fd, buf + i, (u64)(31 - i));
}

static void write_i64(int fd, i64 v) {
    if (v < 0) {
        char m = '-';
        (void)sys_write(fd, &m, 1);
        write_u64(fd, (u64)(-(v + 1)) + 1UL);
    } else {
        write_u64(fd, (u64)v);
    }
}

static int parse_i64(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    u64 i = 0;
    if (s[i] == '-') {
        neg = 1;
        i++;
    }
    if (!s[i]) return 0;
    u64 acc = 0;
    u64 limit = neg ? (9223372036854775807UL + 1UL) : 9223372036854775807UL;
    while (s[i]) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        u64 d = (u64)(c - '0');
        if (acc > (limit - d) / 10UL) return 0;
        acc = acc * 10UL + d;
        i++;
    }
    if (neg) {
        if (acc == (9223372036854775807UL + 1UL)) {
            *out = (i64)(-9223372036854775807L - 1L);
        } else {
            *out = -(i64)acc;
        }
    } else {
        *out = (i64)acc;
    }
    return 1;
}

static i64 i64_min(i64 a, i64 b) { return a < b ? a : b; }

/* 1-3. notify-render.gs */
static i64 nr_norm_mode(i64 code) {
    return (code == 1 || code == 2 || code == 3) ? code : 1;
}

static i64 nr_norm_stored_mode(i64 code) {
    return (code == 4) ? 1 : ((code == 1 || code == 2 || code == 3) ? code : 3);
}

static void cmd_notify_mode(int argc, char **argv) {
    i64 code = 0;
    if (argc != 3 || !parse_i64(argv[2], &code)) {
        write_str(2, "ERR_ARG\n");
        sys_exit(1);
    }
    write_i64(1, nr_norm_mode(code));
    write_str(1, "\n");
    sys_exit(0);
}

static void cmd_notify_stored(int argc, char **argv) {
    i64 code = 0;
    if (argc != 3 || !parse_i64(argv[2], &code)) {
        write_str(2, "ERR_ARG\n");
        sys_exit(1);
    }
    write_i64(1, nr_norm_stored_mode(code));
    write_str(1, "\n");
    sys_exit(0);
}

static void cmd_notify_render(int argc, char **argv) {
    if (argc != 8) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 mode_code = 0, hidden = 0, kind = 0, has_t = 0, has_b = 0, has_cid = 0;
    if (!parse_i64(argv[2], &mode_code) || !parse_i64(argv[3], &hidden) ||
        !parse_i64(argv[4], &kind) || !parse_i64(argv[5], &has_t) ||
        !parse_i64(argv[6], &has_b) || !parse_i64(argv[7], &has_cid)) {
        write_str(2, "ERR_INT\n");
        sys_exit(1);
    }
    i64 h = (hidden == 1) ? 1 : 0;
    i64 ht = (has_t == 1) ? 1 : 0;
    i64 hb = (has_b == 1) ? 1 : 0;
    i64 hc = (has_cid == 1) ? 1 : 0;
    i64 eff = (h == 1) ? 3 : nr_norm_mode(mode_code);
    i64 is_call = (kind == 1) ? 1 : 0;
    i64 use_t = (eff != 3 && ht == 1) ? 1 : 0;
    i64 use_b = (eff == 1 && hb == 1) ? 1 : 0;
    i64 gbody = (kind >= 1 && kind <= 4) ? kind : 0;
    i64 has_tag = (is_call == 0 && hc == 1) ? 1 : 0;

    write_i64(1, eff);     write_str(1, " ");
    write_i64(1, use_t);   write_str(1, " ");
    write_i64(1, use_b);   write_str(1, " ");
    write_i64(1, gbody);   write_str(1, " ");
    write_i64(1, is_call); write_str(1, " ");
    write_i64(1, has_tag); write_str(1, " 0\n");
    sys_exit(0);
}

/* 4. reaction-policy.gs: reaction-emoji (UTF-8 decoded to UTF-16 code units) */
static int is_bidi_ctrl(u32 cp) {
    return cp == 1564 || cp == 8206 || cp == 8207 ||
           (cp >= 8234 && cp <= 8238) || (cp >= 8294 && cp <= 8297);
}

static int is_ctrl_unit(u32 cp) {
    return cp <= 31 || cp == 127 || is_bidi_ctrl(cp);
}

static int is_trim_unit(u32 cp) {
    return (cp >= 9 && cp <= 13) || cp == 32 || cp == 160 || cp == 5760 ||
           (cp >= 8192 && cp <= 8202) || cp == 8232 || cp == 8233 ||
           cp == 8239 || cp == 8287 || cp == 12288 || cp == 65279;
}

static void cmd_reaction_emoji(int argc, char **argv) {
    if (argc != 4) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 is_null = 0;
    if (!parse_i64(argv[2], &is_null)) {
        write_str(2, "ERR_INT\n");
        sys_exit(1);
    }
    if (is_null == 1) {
        write_str(1, "-5\n");
        sys_exit(0);
    }
    if (is_null != 0) {
        write_str(1, "-4\n");
        sys_exit(0);
    }
    const u8 *s = (const u8 *)argv[3];
    u64 n = c_strlen(argv[3]);
    u32 u16[1024];
    u64 u16_len = 0;
    u64 i = 0;
    while (i < n && u16_len < 1020) {
        u8 b = s[i];
        u32 cp = 0;
        if (b < 0x80) {
            cp = b;
            i += 1;
        } else if ((b & 0xE0) == 0xC0 && i + 1 < n) {
            cp = ((u32)(b & 0x1F) << 6) | (u32)(s[i + 1] & 0x3F);
            i += 2;
        } else if ((b & 0xF0) == 0xE0 && i + 2 < n) {
            cp = ((u32)(b & 0x0F) << 12) | ((u32)(s[i + 1] & 0x3F) << 6) | (u32)(s[i + 2] & 0x3F);
            i += 3;
        } else if ((b & 0xF8) == 0xF0 && i + 3 < n) {
            cp = ((u32)(b & 0x07) << 18) | ((u32)(s[i + 1] & 0x3F) << 12) |
                 ((u32)(s[i + 2] & 0x3F) << 6) | (u32)(s[i + 3] & 0x3F);
            i += 4;
        } else {
            write_str(1, "-4\n");
            sys_exit(0);
        }
        if (cp <= 0xFFFF) {
            u16[u16_len++] = cp;
        } else {
            u32 v = cp - 0x10000;
            u16[u16_len++] = 0xD800 + (v >> 10);
            u16[u16_len++] = 0xDC00 + (v & 0x3FF);
        }
    }
    u64 a = 0;
    while (a < u16_len && is_trim_unit(u16[a])) a++;
    u64 b = u16_len;
    while (b > a && is_trim_unit(u16[b - 1])) b--;
    if (b <= a) {
        write_str(1, "-1\n");
        sys_exit(0);
    }
    int has_ctrl = 0;
    int prev_hi = 0;
    u32 count = 0;
    for (u64 k = a; k < b; k++) {
        u32 c = u16[k];
        if (prev_hi && c >= 0xDC00 && c <= 0xDFFF) {
            prev_hi = 0;
        } else {
            if (count < 17) count++;
            prev_hi = (c >= 0xD800 && c <= 0xDBFF) ? 1 : 0;
            if (is_ctrl_unit(c)) has_ctrl = 1;
        }
    }
    if (has_ctrl) {
        write_str(1, "-2\n");
        sys_exit(0);
    }
    if (count > 16) {
        write_str(1, "-3\n");
        sys_exit(0);
    }
    u64 packed = (a & 0x7FFFFFFFUL) * 2147483648UL + (b & 0x7FFFFFFFUL);
    write_u64(1, packed);
    write_str(1, "\n");
    sys_exit(0);
}

/* 5. reaction-policy.gs: reaction-page <is_null> <fallback> <allow_zero> <str> */
static void cmd_reaction_page(int argc, char **argv) {
    if (argc != 6) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 is_null = 0, fallback = 0, allow_zero = 0;
    if (!parse_i64(argv[2], &is_null) || !parse_i64(argv[3], &fallback) ||
        !parse_i64(argv[4], &allow_zero)) {
        write_str(2, "ERR_INT\n");
        sys_exit(1);
    }
    if (is_null == 1) {
        write_i64(1, fallback);
        write_str(1, "\n");
        sys_exit(0);
    }
    if (is_null != 0 || (allow_zero != 0 && allow_zero != 1)) {
        write_str(1, "-2\n");
        sys_exit(0);
    }
    const char *s = argv[5];
    u64 n = c_strlen(s);
    if (n == 0 || n > 16) {
        write_str(1, "-1\n");
        sys_exit(0);
    }
    if (n == 1 && s[0] == '0') {
        write_str(1, allow_zero == 1 ? "0\n" : "-1\n");
        sys_exit(0);
    }
    if (s[0] < '1' || s[0] > '9') {
        write_str(1, "-1\n");
        sys_exit(0);
    }
    u64 val = 0;
    for (u64 i = 0; i < n; i++) {
        if (s[i] < '0' || s[i] > '9') {
            write_str(1, "-1\n");
            sys_exit(0);
        }
        val = val * 10UL + (u64)(s[i] - '0');
    }
    if (val > 9007199254740991UL) {
        write_str(1, "-1\n");
        sys_exit(0);
    }
    write_u64(1, val);
    write_str(1, "\n");
    sys_exit(0);
}

/* 6. wallet-settlement.gs: wallet-payout <amount> <min_fee> <max_res> */
static void cmd_wallet_payout(int argc, char **argv) {
    if (argc != 5) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 amount = 0, min_fee = 0, max_res = 0;
    if (!parse_i64(argv[2], &amount) || !parse_i64(argv[3], &min_fee) || !parse_i64(argv[4], &max_res)) {
        write_str(2, "ERR_INT\n");
        sys_exit(1);
    }
    if (amount < 0 || amount > 100000000L || min_fee < 0 || min_fee > 10000000L ||
        max_res < 0 || max_res > 10000000L || amount < min_fee ||
        amount > min_fee + max_res + 1000000L) {
        write_str(2, "ERR_DOMAIN\n");
        sys_exit(1);
    }
    i64 rem = amount - min_fee;
    i64 net = i64_min(rem, 1000000L);
    rem -= net;
    i64 reserve = i64_min(rem, max_res);
    i64 fee = min_fee + (rem - reserve);
    write_i64(1, net);     write_str(1, " ");
    write_i64(1, fee);     write_str(1, " ");
    write_i64(1, reserve); write_str(1, "\n");
    sys_exit(0);
}

/* 7. wallet-settlement.gs: escrow-settle <total> <min_seller> <max_fee> */
static void cmd_escrow_settle(int argc, char **argv) {
    if (argc != 5) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 total = 0, min_seller = 0, max_fee = 0;
    if (!parse_i64(argv[2], &total) || !parse_i64(argv[3], &min_seller) || !parse_i64(argv[4], &max_fee)) {
        write_str(2, "ERR_INT\n");
        sys_exit(1);
    }
    if (total < 0 || total > 100000000L || min_seller < 0 || min_seller > 100000000L ||
        max_fee < 0 || max_fee > 10000000L || total < min_seller ||
        total > min_seller + max_fee + 5000000L) {
        write_str(2, "ERR_DOMAIN\n");
        sys_exit(1);
    }
    i64 rem = total - min_seller;
    i64 refund = i64_min(rem, 5000000L);
    rem -= refund;
    i64 fee = i64_min(rem, max_fee);
    i64 seller = min_seller + (rem - fee);
    write_i64(1, seller); write_str(1, " ");
    write_i64(1, refund); write_str(1, " ");
    write_i64(1, fee);    write_str(1, "\n");
    sys_exit(0);
}

/* 8. wallet-settlement.gs: tiered-withdraw <vip 0|1> <requested> */
static void cmd_tiered_withdraw(int argc, char **argv) {
    if (argc != 4) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 vip = 0, req = 0;
    if (!parse_i64(argv[2], &vip) || !parse_i64(argv[3], &req) ||
        (vip != 0 && vip != 1) || req < 0 || req > 5000000L) {
        write_str(2, "ERR_DOMAIN\n");
        sys_exit(1);
    }
    i64 cap = vip ? 5000000L : 500000L;
    i64 inst = i64_min(req, cap);
    i64 queued = req - inst;
    write_i64(1, inst);   write_str(1, " ");
    write_i64(1, queued); write_str(1, "\n");
    sys_exit(0);
}

void c_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "ERR_CMD\n");
        sys_exit(1);
    }
    const char *cmd = argv[1];
    if (c_streq(cmd, "notify-mode")) {
        cmd_notify_mode(argc, argv);
    } else if (c_streq(cmd, "notify-stored")) {
        cmd_notify_stored(argc, argv);
    } else if (c_streq(cmd, "notify-render")) {
        cmd_notify_render(argc, argv);
    } else if (c_streq(cmd, "reaction-emoji")) {
        cmd_reaction_emoji(argc, argv);
    } else if (c_streq(cmd, "reaction-page")) {
        cmd_reaction_page(argc, argv);
    } else if (c_streq(cmd, "wallet-payout")) {
        cmd_wallet_payout(argc, argv);
    } else if (c_streq(cmd, "escrow-settle")) {
        cmd_escrow_settle(argc, argv);
    } else if (c_streq(cmd, "tiered-withdraw")) {
        cmd_tiered_withdraw(argc, argv);
    } else {
        write_str(2, "ERR_CMD\n");
        sys_exit(1);
    }
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "    xor %rbp, %rbp\n"
    "    mov (%rsp), %edi\n"
    "    lea 8(%rsp), %rsi\n"
    "    and $-16, %rsp\n"
    "    call c_main\n"
    "    mov %eax, %edi\n"
    "    mov $60, %eax\n"
    "    syscall\n"
);
