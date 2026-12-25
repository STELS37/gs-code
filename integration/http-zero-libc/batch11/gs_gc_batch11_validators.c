/*
 * gs_gc_batch11_validators.c — Standalone zero-libc ELF64 replacement for:
 *   1. chain-destination.gs (depositDestinationOut boundary validator)
 *   2. imagesize.gs         (PNG IHDR + WebP VP8 / VP8L / VP8X header parser)
 *   3. netguard.gs          (SSRF IPv4/IPv6 network guard)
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

static int hex_val(u8 c) {
    if (c >= '0' && c <= '9') return (int)(c - '0');
    if (c >= 'A' && c <= 'F') return (int)(c - 'A' + 10);
    if (c >= 'a' && c <= 'f') return (int)(c - 'a' + 10);
    return -1;
}

/* =====================================================================
 * 1. chain-destination.gs
 * ===================================================================== */
static int cd_is_ws(u8 c) {
    return c == 32 || c == 9 || c == 10 || c == 13 || c == 11 || c == 12;
}

static int cd_is_ctrl(u8 c) {
    return (c <= 31) || c == 127;
}

static int cd_is_digit(u8 c) {
    return c >= '0' && c <= '9';
}

static void cd_trim(const char *s, u64 *out_start, u64 *out_len) {
    u64 n = cstr_len(s);
    u64 a = 0;
    while (a < n && cd_is_ws((u8)s[a])) a++;
    u64 b = n;
    while (b > a && cd_is_ws((u8)s[b - 1])) b--;
    *out_start = a;
    *out_len = b - a;
}

static int cd_has_ctrl(const char *s, u64 start, u64 len) {
    for (u64 i = 0; i < len; i++) {
        if (cd_is_ctrl((u8)s[start + i])) return 1;
    }
    return 0;
}

static int cd_tag_ok(const char *s, u64 start, u64 len) {
    if (len == 1) return cd_is_digit((u8)s[start]);
    if (len < 2 || len > 20) return 0;
    if ((u8)s[start] < '1' || (u8)s[start] > '9') return 0;
    for (u64 i = 1; i < len; i++) {
        if (!cd_is_digit((u8)s[start + i])) return 0;
    }
    return 1;
}

static int cd_slice_eq(const char *a, u64 as, u64 al, const char *b, u64 bs, u64 bl) {
    if (al != bl) return 0;
    for (u64 i = 0; i < al; i++) {
        if (a[as + i] != b[bs + i]) return 0;
    }
    return 1;
}

static void cmd_chain_dest(int argc, char **argv) {
    /* chain-dest <idx_ok> <addr_p> <memo_p> <tag_p> <qr_p> <addr> <memo> <tag> <qr> */
    (void)argc;
    i64 idx_ok = 0, addr_p = 0, memo_p = 0, tag_p = 0, qr_p = 0;
    if (!parse_i64_strict(argv[2], &idx_ok) ||
        !parse_i64_strict(argv[3], &addr_p) ||
        !parse_i64_strict(argv[4], &memo_p) ||
        !parse_i64_strict(argv[5], &tag_p) ||
        !parse_i64_strict(argv[6], &qr_p)) {
        write_str(2, "ERR_ARGS\n");
        return;
    }
    const char *addr = argv[7];
    const char *memo = argv[8];
    const char *tag  = argv[9];
    const char *qr   = argv[10];

    u64 a_s, a_l, m_s, m_l, t_s, t_l, q_s, q_l;
    cd_trim(addr, &a_s, &a_l);
    cd_trim(memo, &m_s, &m_l);
    cd_trim(tag,  &t_s, &t_l);
    cd_trim(qr,   &q_s, &q_l);

    int err = 0;
    if (addr_p == 2) err = 1;
    else if (addr_p == 0) err = 2;
    else if (a_l == 0 || a_l > 256 || cd_has_ctrl(addr, a_s, a_l)) err = 1;
    else if (idx_ok != 1) err = 3;
    else if (memo_p == 2 || (memo_p == 1 && (m_l == 0 || m_l > 256 || cd_has_ctrl(memo, m_s, m_l)))) err = 4;
    else if (tag_p == 2 || (tag_p == 1 && (t_l == 0 || t_l > 128 || cd_has_ctrl(tag, t_s, t_l)))) err = 5;
    else if (memo_p == 1 && tag_p == 1) err = 6;
    else if (tag_p == 1 && !cd_tag_ok(tag, t_s, t_l)) err = 7;
    else if (qr_p == 2 || (qr_p == 1 && (q_l == 0 || q_l > 1024 || cd_has_ctrl(qr, q_s, q_l)))) err = 8;

    if (err != 0) {
        write_str(1, "ERR ");
        write_i64(1, err);
        write_str(1, "\n");
        return;
    }

    int has_m = (memo_p == 1) ? 1 : 0;
    int has_t = (tag_p == 1) ? 1 : 0;
    int same_qa = (qr_p == 1) && cd_slice_eq(qr, q_s, q_l, addr, a_s, a_l);
    int qr_mode = (has_m || has_t) ? (qr_p == 1 ? 2 : 1) : ((qr_p == 1 && !same_qa) ? 2 : 0);

    write_str(1, "OK ");
    write_i64(1, has_m);
    write_str(1, " ");
    write_i64(1, has_t);
    write_str(1, " ");
    write_i64(1, qr_mode);
    write_str(1, "\n");
}

/* =====================================================================
 * 2. imagesize.gs
 *    PNG IHDR + WebP VP8 / VP8L / VP8X parser from hex-encoded header.
 * ===================================================================== */
static u32 img_u32_be(const u8 *b, u64 idx) {
    return ((u32)b[idx] << 24) | ((u32)b[idx + 1] << 16) |
           ((u32)b[idx + 2] << 8) | (u32)b[idx + 3];
}

static u32 img_u16_le(const u8 *b, u64 idx) {
    return (u32)b[idx] | ((u32)b[idx + 1] << 8);
}

static u32 img_u24_le(const u8 *b, u64 idx) {
    return img_u16_le(b, idx) | ((u32)b[idx + 2] << 16);
}

static u32 img_u32_le(const u8 *b, u64 idx) {
    return img_u24_le(b, idx) | ((u32)b[idx + 3] << 24);
}

static int img_match4(const u8 *b, u64 off, u8 a, u8 c, u8 d, u8 e) {
    return b[off] == a && b[off + 1] == c && b[off + 2] == d && b[off + 3] == e;
}

static int img_is_png_sig(const u8 *b) {
    return b[0] == 137 && b[1] == 80 && b[2] == 78 && b[3] == 71 &&
           b[4] == 13  && b[5] == 10 && b[6] == 26 && b[7] == 10;
}

static int decode_hex(const char *hex, u8 *out, u64 cap, u64 *out_len) {
    u64 n = cstr_len(hex);
    if ((n & 1ULL) != 0) return 0;
    u64 blen = n >> 1;
    if (blen > cap) return 0;
    for (u64 i = 0; i < blen; i++) {
        int hi = hex_val((u8)hex[i * 2]);
        int lo = hex_val((u8)hex[i * 2 + 1]);
        if (hi < 0 || lo < 0) return 0;
        out[i] = (u8)((hi << 4) | lo);
    }
    *out_len = blen;
    return 1;
}

static void cmd_imagesize(const char *hex) {
    u8 buf[256];
    u64 len = 0;
    if (!decode_hex(hex, buf, sizeof(buf), &len)) {
        write_str(2, "ERR_HEX\n");
        return;
    }
    u32 fmt = 0, w = 0, h = 0;
    if (len >= 24 && img_is_png_sig(buf)) {
        if (img_match4(buf, 12, 'I', 'H', 'D', 'R')) {
            fmt = 1;
            w = img_u32_be(buf, 16);
            h = img_u32_be(buf, 20);
        }
    } else if (len >= 30 && img_match4(buf, 0, 'R', 'I', 'F', 'F') &&
               img_match4(buf, 8, 'W', 'E', 'B', 'P')) {
        if (img_match4(buf, 12, 'V', 'P', '8', ' ')) {
            if (buf[23] == 157 && buf[24] == 1 && buf[25] == 42) {
                fmt = 2;
                w = img_u16_le(buf, 26) & 16383U;
                h = img_u16_le(buf, 28) & 16383U;
            }
        } else if (img_match4(buf, 12, 'V', 'P', '8', 'L')) {
            if (buf[20] == 47) {
                u32 bits = img_u32_le(buf, 21);
                fmt = 2;
                w = (bits & 16383U) + 1U;
                h = ((bits >> 14) & 16383U) + 1U;
            }
        } else if (img_match4(buf, 12, 'V', 'P', '8', 'X')) {
            fmt = 2;
            w = img_u24_le(buf, 24) + 1U;
            h = img_u24_le(buf, 27) + 1U;
        }
    }
    write_i64(1, fmt);
    write_str(1, " ");
    write_i64(1, w);
    write_str(1, " ");
    write_i64(1, h);
    write_str(1, "\n");
}

/* =====================================================================
 * 3. netguard.gs
 *    Strict IPv4 + IPv6 SSRF guard (1 = forbidden, 0 = allowed).
 * ===================================================================== */
static int ng_v4_forbidden(u32 b0, u32 b1, u32 b2, u32 b3) {
    (void)b3;
    return b0 == 0 ||
           b0 == 10 ||
           (b0 == 100 && b1 >= 64 && b1 <= 127) ||
           b0 == 127 ||
           (b0 == 169 && b1 == 254) ||
           (b0 == 172 && b1 >= 16 && b1 <= 31) ||
           (b0 == 192 && b1 == 0 && b2 == 0) ||
           (b0 == 192 && b1 == 0 && b2 == 2) ||
           (b0 == 192 && b1 == 168) ||
           (b0 == 198 && (b1 == 18 || b1 == 19)) ||
           (b0 == 198 && b1 == 51 && b2 == 100) ||
           (b0 == 203 && b1 == 0 && b2 == 113) ||
           b0 >= 224;
}

static int ng_v4_acc_forbidden(u32 acc) {
    return ng_v4_forbidden((acc >> 24) & 255U, (acc >> 16) & 255U,
                           (acc >> 8) & 255U, acc & 255U);
}

static int ng_parse_v4(const char *s, u64 len, u32 *out_acc) {
    if (len < 7 || len > 15) return 0;
    u32 octets = 0, val = 0, digits = 0, lz = 0, acc = 0;
    for (u64 i = 0; i < len; i++) {
        u8 c = (u8)s[i];
        if (c == '.') {
            if (digits == 0 || octets >= 3 || val > 255) return 0;
            acc = (acc << 8) | val;
            octets++;
            val = 0;
            digits = 0;
            lz = 0;
        } else if (c >= '0' && c <= '9') {
            if (digits >= 3 || (digits > 0 && lz)) return 0;
            u32 d = (u32)(c - '0');
            val = val * 10U + d;
            if (val > 255U) return 0;
            if (digits == 0 && d == 0) lz = 1;
            digits++;
        } else {
            return 0;
        }
    }
    if (octets != 3 || digits == 0 || val > 255) return 0;
    *out_acc = (acc << 8) | val;
    return 1;
}

static int ng_parse_v6(const char *s, u64 len, u32 out_w[4]) {
    if (len < 2 || len > 45) return 0;
    u32 head[8], tail[8];
    u32 hc = 0, tc = 0, comp = 0, val = 0, digits = 0, prev_colon = 0;
    u64 group_start = 0;
    int has_v4 = 0;
    u64 v4_start = 0;

    for (u64 i = 0; i < len; i++) {
        u8 c = (u8)s[i];
        if (c == ':') {
            if (i == 0) {
                prev_colon = 1;
                group_start = 1;
            } else if (prev_colon) {
                if (comp) return 0;
                comp = 1;
                prev_colon = 0;
                group_start = i + 1;
            } else {
                if (digits == 0) return 0;
                if (!comp) {
                    if (hc >= 8) return 0;
                    head[hc++] = val;
                } else {
                    if (tc >= 8) return 0;
                    tail[tc++] = val;
                }
                val = 0;
                digits = 0;
                prev_colon = 1;
                group_start = i + 1;
            }
        } else if (c == '.') {
            has_v4 = 1;
            v4_start = group_start;
            break;
        } else {
            int hv = hex_val(c);
            if (hv < 0 || digits >= 4) return 0;
            if (i == 1 && prev_colon && !comp) return 0;
            val = (val << 4) | (u32)hv;
            digits++;
            prev_colon = 0;
        }
    }

    if (has_v4) {
        u32 v4acc = 0;
        if (!ng_parse_v4(s + v4_start, len - v4_start, &v4acc)) return 0;
        u32 hi = (v4acc >> 16) & 65535U;
        u32 lo = v4acc & 65535U;
        if (!comp) {
            if (hc + 2 > 8) return 0;
            head[hc++] = hi;
            head[hc++] = lo;
        } else {
            if (tc + 2 > 8) return 0;
            tail[tc++] = hi;
            tail[tc++] = lo;
        }
    } else {
        if (prev_colon) return 0;
        if (digits > 0) {
            if (!comp) {
                if (hc >= 8) return 0;
                head[hc++] = val;
            } else {
                if (tc >= 8) return 0;
                tail[tc++] = val;
            }
        } else if (!comp) {
            return 0;
        }
    }

    u32 total = hc + tc;
    if ((!comp && total != 8) || (comp && total >= 8)) return 0;

    u32 g[8];
    for (u32 i = 0; i < 8; i++) {
        if (i < hc) g[i] = head[i];
        else if (i >= 8 - tc) g[i] = tail[i - (8 - tc)];
        else g[i] = 0;
    }
    out_w[0] = (g[0] << 16) | g[1];
    out_w[1] = (g[2] << 16) | g[3];
    out_w[2] = (g[4] << 16) | g[5];
    out_w[3] = (g[6] << 16) | g[7];
    return 1;
}

static int ng_v6_words_forbidden(u32 w0, u32 w1, u32 w2, u32 w3) {
    u32 b0 = (w0 >> 24) & 255U;
    u32 b1 = (w0 >> 16) & 255U;
    u32 b2 = (w0 >> 8) & 255U;
    u32 b3 = w0 & 255U;
    u32 b4 = (w1 >> 24) & 255U;
    u32 b5 = (w1 >> 16) & 255U;

    if (w0 == 0 && w1 == 0 && w2 == 0 && w3 == 0) return 1;
    if (w0 == 0 && w1 == 0 && w2 == 0 && w3 == 1) return 1;
    if (b0 == 254 && (b1 & 192U) == 128U) return 1;
    if ((b0 & 254U) == 252U) return 1;
    if (b0 == 255U) return 1;
    if (w0 == 16777216U && w1 == 0) return 1;
    if (w0 == 6619035U && b4 == 0 && b5 == 1) return 1;
    if (w0 == 536936450U && b4 == 0 && b5 == 0) return 1;
    if (w0 == 536939960U) return 1;
    if (b0 == 32 && b1 == 1 && b2 == 0 && (b3 & 240U) == 32U) return 1;
    if (b0 == 254 && (b1 & 192U) == 192U) return 1;
    if (b0 == 32 && b1 == 2) return ng_v4_forbidden(b2, b3, b4, b5);
    if (w0 == 0 && w1 == 0 && w2 == 65535U) return ng_v4_acc_forbidden(w3);
    if (w0 == 6619035U && w1 == 0 && w2 == 0) return ng_v4_acc_forbidden(w3);
    if (w0 == 0 && w1 == 0 && w2 == 0) return ng_v4_acc_forbidden(w3);
    return 0;
}

static int ng_eval_ip(const char *s) {
    u64 len = cstr_len(s);
    if (len == 0 || len > 64) return 1;
    u64 eff = len;
    for (u64 i = 0; i < len; i++) {
        if (s[i] == '%') {
            eff = i;
            break;
        }
    }
    if (eff == 0 || eff > 45) return 1;
    int has_colon = 0;
    for (u64 i = 0; i < eff; i++) {
        if (s[i] == ':') {
            has_colon = 1;
            break;
        }
    }
    if (has_colon) {
        u32 w[4];
        if (!ng_parse_v6(s, eff, w)) return 1;
        return ng_v6_words_forbidden(w[0], w[1], w[2], w[3]) ? 1 : 0;
    }
    u32 acc = 0;
    if (!ng_parse_v4(s, eff, &acc)) return 1;
    return ng_v4_acc_forbidden(acc) ? 1 : 0;
}

static int usage_err(void) {
    write_str(2, "ERR_ARGS\n");
    return 2;
}

int c_main(int argc, char **argv) {
    if (argc < 2) return usage_err();
    const char *cmd = argv[1];

    if (cstr_eq(cmd, "chain-dest")) {
        if (argc != 11) return usage_err();
        cmd_chain_dest(argc, argv);
        return 0;
    }

    if (cstr_eq(cmd, "imagesize")) {
        if (argc != 3) return usage_err();
        cmd_imagesize(argv[2]);
        return 0;
    }

    if (cstr_eq(cmd, "netguard")) {
        if (argc != 3) return usage_err();
        write_i64(1, ng_eval_ip(argv[2]));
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
