typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

/* Minimal Linux x86_64 syscalls (zero-libc, freestanding) */
static inline i64 sys_read(int fd, void *buf, u64 len) {
    i64 ret;
    __asm__ volatile("syscall"
                     : "=a"(ret)
                     : "a"(0L), "D"((i64)fd), "S"(buf), "d"(len)
                     : "rcx", "r11", "memory");
    return ret;
}

static inline i64 sys_write(int fd, const void *buf, u64 len) {
    i64 ret;
    __asm__ volatile("syscall"
                     : "=a"(ret)
                     : "a"(1L), "D"((i64)fd), "S"(buf), "d"(len)
                     : "rcx", "r11", "memory");
    return ret;
}

static u64 c_strlen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int c_streq(const char *a, const char *b) {
    while (*a && *a == *b) { a++; b++; }
    return *a == *b;
}

static void write_all(int fd, const void *buf, u64 len) {
    const u8 *p = (const u8 *)buf;
    while (len > 0) {
        i64 n = sys_write(fd, p, len);
        if (n <= 0) return;
        p += (u64)n;
        len -= (u64)n;
    }
}

static void write_str(int fd, const char *s) {
    write_all(fd, s, c_strlen(s));
}

static void write_u64(int fd, u64 v) {
    char buf[32];
    int i = 0;
    if (v == 0) {
        buf[i++] = '0';
    } else {
        while (v > 0) {
            u64 q = v / 10U;
            buf[i++] = (char)('0' + (v - q * 10U));
            v = q;
        }
    }
    char out[32];
    for (int k = 0; k < i; k++) out[k] = buf[i - 1 - k];
    write_all(fd, out, (u64)i);
}

static void write_i64(int fd, i64 v) {
    if (v < 0) {
        write_all(fd, "-", 1);
        write_u64(fd, (u64)(-(v + 1)) + 1U);
    } else {
        write_u64(fd, (u64)v);
    }
}

static int parse_u64(const char *s, u64 *out) {
    if (!s[0]) return 0;
    u64 v = 0;
    for (u64 i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 d = (u64)(s[i] - '0');
        if (v > (0xFFFFFFFFFFFFFFFFULL - d) / 10U) return 0;
        v = v * 10U + d;
    }
    *out = v;
    return 1;
}

static int parse_u32(const char *s, u32 *out) {
    u64 v = 0;
    if (!parse_u64(s, &v) || v > 0xFFFFFFFFULL) return 0;
    *out = (u32)v;
    return 1;
}

static int hex_val(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}

static int parse_hex_bytes(const char *s, u8 *dst, u32 dcap, u32 *out_len) {
    u64 slen = c_strlen(s);
    if ((slen & 1U) != 0) return 0;
    u32 blen = (u32)(slen >> 1);
    if (blen > dcap) return 0;
    for (u32 i = 0; i < blen; i++) {
        int hi = hex_val(s[i * 2]);
        int lo = hex_val(s[i * 2 + 1]);
        if (hi < 0 || lo < 0) return 0;
        dst[i] = (u8)((hi << 4) | lo);
    }
    *out_len = blen;
    return 1;
}

static void write_hex_bytes(int fd, const u8 *src, u32 len) {
    static const char HEX[] = "0123456789abcdef";
    char buf[1024];
    u32 pos = 0;
    for (u32 i = 0; i < len; i++) {
        buf[pos++] = HEX[src[i] >> 4];
        buf[pos++] = HEX[src[i] & 0x0FU];
        if (pos == 1024) {
            write_all(fd, buf, pos);
            pos = 0;
        }
    }
    if (pos > 0) write_all(fd, buf, pos);
    write_all(fd, "\n", 1);
}

/* ============================================================
 * Module 1: geo-region.gs
 * ============================================================ */
static int g_is_ws(u8 c) { return c == 32 || (c >= 9 && c <= 13); }
static int g_is_digit(u8 c) { return c >= '0' && c <= '9'; }
static u8 g_lower(u8 c) { return (c >= 'A' && c <= 'Z') ? (u8)(c + 32) : c; }

static u32 g_mask_word(int bits, int word_idx) {
    int rem = bits - 32 * word_idx;
    if (rem <= 0) return 0U;
    if (rem >= 32) return 0xFFFFFFFFU;
    return 0xFFFFFFFFU << (u32)(32 - rem);
}

static int g_parse_v4(const u8 *s, u32 start, u32 end, u32 *out_w0) {
    u32 len = end - start;
    if (len < 7 || len > 15) return 0;
    u32 oidx = 0, digs = 0, oval = 0, lz = 0, acc = 0;
    for (u32 i = start; i < end; i++) {
        u8 c = s[i];
        if (c == '.') {
            if (digs == 0 || oidx >= 3 || oval > 255) return 0;
            acc = (acc << 8) | oval;
            oidx++; digs = 0; oval = 0; lz = 0;
        } else if (g_is_digit(c)) {
            u32 d = (u32)(c - '0');
            if (digs >= 3 || (digs > 0 && lz == 1)) return 0;
            u32 nv = oval * 10U + d;
            if (nv > 255) return 0;
            if (digs == 0 && d == 0) lz = 1;
            digs++; oval = nv;
        } else {
            return 0;
        }
    }
    if (oidx != 3 || digs == 0 || oval > 255) return 0;
    *out_w0 = (acc << 8) | oval;
    return 1;
}

static int g_parse_v6_hex_groups(const u8 *s, u32 start, u32 hex_end,
                                 int has_tail, u32 tail_hi, u32 tail_lo,
                                 u32 out_w[4]) {
    u32 left[8], right[8];
    int lc = 0, rc = 0, seen_dbl = 0, digs = 0, prev_c = 0;
    u32 val = 0;

    for (u32 i = start; i < hex_end; i++) {
        u8 c = s[i];
        if (c == ':') {
            if (prev_c == 1) {
                if (seen_dbl) return 0;
                seen_dbl = 1; digs = 0; val = 0; prev_c = 2;
            } else if (prev_c == 2) {
                return 0;
            } else if (i == start) {
                prev_c = 1;
            } else {
                if (digs == 0) return 0;
                if (!seen_dbl) {
                    if (lc >= 8) return 0;
                    left[lc++] = val;
                } else {
                    if (rc >= 8) return 0;
                    right[rc++] = val;
                }
                digs = 0; val = 0; prev_c = 1;
            }
        } else {
            int hv = hex_val((char)c);
            if (hv < 0 || digs >= 4) return 0;
            val = (val << 4) | (u32)hv;
            digs++; prev_c = 0;
        }
    }

    if (!has_tail) {
        if (prev_c == 1) return 0;
        if (digs > 0) {
            if (!seen_dbl) {
                if (lc >= 8) return 0;
                left[lc++] = val;
            } else {
                if (rc >= 8) return 0;
                right[rc++] = val;
            }
        } else if (!(seen_dbl && prev_c == 2)) {
            return 0;
        }
    } else {
        if (prev_c == 0) return 0;
        if (!seen_dbl) {
            if (lc + 2 > 8) return 0;
            left[lc++] = tail_hi;
            left[lc++] = tail_lo;
        } else {
            if (rc + 2 > 8) return 0;
            right[rc++] = tail_hi;
            right[rc++] = tail_lo;
        }
    }

    if (!seen_dbl) {
        if (lc != 8) return 0;
    } else {
        if (lc + rc >= 8) return 0;
        int missing = 8 - lc - rc;
        for (int k = 0; k < missing; k++) left[lc + k] = 0;
        for (int k = 0; k < rc; k++) left[lc + missing + k] = right[k];
    }

    out_w[0] = (left[0] << 16) | left[1];
    out_w[1] = (left[2] << 16) | left[3];
    out_w[2] = (left[4] << 16) | left[5];
    out_w[3] = (left[6] << 16) | left[7];
    return 1;
}

static int g_parse_v6(const u8 *s, u32 start, u32 end, u32 out_w[4]) {
    u32 len = end - start;
    if (len < 2 || len > 45) return 0;
    int has_dot = 0;
    i64 last_colon = -1;
    for (u32 i = start; i < end; i++) {
        if (s[i] == '.') has_dot = 1;
        else if (s[i] == ':' && !has_dot) last_colon = (i64)i;
    }
    if (has_dot) {
        if (last_colon < (i64)start) return 0;
        u32 v4w = 0;
        if (!g_parse_v4(s, (u32)(last_colon + 1), end, &v4w)) return 0;
        return g_parse_v6_hex_groups(s, start, (u32)(last_colon + 1),
                                     1, v4w >> 16, v4w & 0xFFFFU, out_w);
    }
    if (len > 39) return 0;
    return g_parse_v6_hex_groups(s, start, end, 0, 0, 0, out_w);
}

static int g_parse_ip(const u8 *s, u32 len, u32 *out_ver, u32 out_w[4]) {
    out_w[0] = out_w[1] = out_w[2] = out_w[3] = 0;
    u32 start = 0, end = len;
    while (start < end && g_is_ws(s[start])) start++;
    while (end > start && g_is_ws(s[end - 1])) end--;
    if (start >= end) return 0;
    for (u32 i = start; i < end; i++) {
        if (s[i] == '%') { end = i; break; }
    }
    if (start >= end) return 0;

    if (end - start >= 7 && s[start] == ':' && s[start + 1] == ':' &&
        g_lower(s[start + 2]) == 'f' && g_lower(s[start + 3]) == 'f' &&
        g_lower(s[start + 4]) == 'f' && g_lower(s[start + 5]) == 'f' &&
        s[start + 6] == ':') {
        u32 w0 = 0;
        if (g_parse_v4(s, start + 7, end, &w0)) {
            *out_ver = 4;
            out_w[0] = w0;
            return 1;
        }
    }
    u32 w0 = 0;
    if (g_parse_v4(s, start, end, &w0)) {
        *out_ver = 4;
        out_w[0] = w0;
        return 1;
    }
    if (g_parse_v6(s, start, end, out_w)) {
        *out_ver = 6;
        return 1;
    }
    return 0;
}

static int g_parse_cidr(const u8 *s, u32 len, u32 *out_ver, u32 *out_bits, u32 out_w[4]) {
    if (len == 0) return 0;
    i64 slash = -1;
    for (u32 i = 0; i < len; i++) {
        if (s[i] == '/') { slash = (i64)i; break; }
    }
    u32 addr_len = (slash >= 0) ? (u32)slash : len;
    u32 ver = 0;
    u32 w[4] = {0, 0, 0, 0};
    if (!g_parse_ip(s, addr_len, &ver, w)) return 0;
    u32 total = (ver == 4) ? 32U : 128U;
    u32 bits = total;
    if (slash >= 0) {
        u32 bstart = (u32)slash + 1;
        u32 bend = len;
        while (bstart < bend && g_is_ws(s[bstart])) bstart++;
        while (bend > bstart && g_is_ws(s[bend - 1])) bend--;
        if (bstart >= bend) {
            bits = 0; /* matches JS Number("") === 0 in geo-region.gs */
        } else {
            u32 val = 0;
            for (u32 i = bstart; i < bend; i++) {
                if (!g_is_digit(s[i]) || val > 128U) return 0;
                val = val * 10U + (u32)(s[i] - '0');
            }
            if (val > total) return 0;
            bits = val;
        }
    }
    *out_ver = ver;
    *out_bits = bits;
    out_w[0] = w[0] & g_mask_word((int)bits, 0);
    out_w[1] = (ver == 6) ? (w[1] & g_mask_word((int)bits, 1)) : 0U;
    out_w[2] = (ver == 6) ? (w[2] & g_mask_word((int)bits, 2)) : 0U;
    out_w[3] = (ver == 6) ? (w[3] & g_mask_word((int)bits, 3)) : 0U;
    return 1;
}

typedef struct {
    u32 region_id;
    u32 ver;
    u32 bits;
    u32 b[4];
} GeoRange;

#define MAX_GEO_RANGES 256U
#define MAX_STDIN_B    65536U
static GeoRange g_ranges[MAX_GEO_RANGES];
static u8 g_stdin[MAX_STDIN_B];

static i64 read_all_stdin(void) {
    u64 total = 0;
    for (;;) {
        if (total >= MAX_STDIN_B) {
            u8 probe;
            i64 r = sys_read(0, &probe, 1);
            if (r > 0) return -1;
            return (i64)total;
        }
        i64 n = sys_read(0, g_stdin + total, MAX_STDIN_B - total);
        if (n < 0) return -1;
        if (n == 0) break;
        total += (u64)n;
    }
    return (i64)total;
}

static int next_line(u32 *pos, u32 total, u32 *lstart, u32 *lend) {
    if (*pos >= total) return 0;
    u32 s = *pos;
    u32 e = s;
    while (e < total && g_stdin[e] != '\n') e++;
    u32 trimmed_e = e;
    if (trimmed_e > s && g_stdin[trimmed_e - 1] == '\r') trimmed_e--;
    *lstart = s;
    *lend = trimmed_e;
    *pos = (e < total) ? (e + 1) : total;
    return 1;
}

/* ============================================================
 * Module 2: utxo.gs (utxo_tx_fee + utxo_select_plan)
 * ============================================================ */
static i64 utxo_tx_fee(i64 inputs, i64 outputs, i64 fee_rate, i64 input_vb, i64 output_vb, i64 overhead_vb) {
    if (inputs >= 1 && inputs <= 100000 && outputs >= 1 && outputs <= 100000 &&
        fee_rate >= 1 && fee_rate <= 100000000 &&
        input_vb >= 1 && input_vb <= 10000 &&
        output_vb >= 1 && output_vb <= 10000 &&
        overhead_vb >= 1 && overhead_vb <= 10000) {
        return fee_rate * (overhead_vb + inputs * input_vb + outputs * output_vb);
    }
    return -1;
}

#define MAX_SAFE_INT 9007199254740991LL
#define HALF_SAFE    4503599627370495LL

static i64 utxo_select_plan(const u64 *vals, u32 count, i64 amount, i64 fee_rate,
                            i64 dust, i64 input_vb, i64 output_vb, i64 overhead_vb) {
    if (count > 100000 || amount < 1 || amount > MAX_SAFE_INT ||
        dust < 0 || dust > MAX_SAFE_INT ||
        fee_rate < 1 || fee_rate > 100000000 ||
        input_vb < 1 || input_vb > 10000 ||
        output_vb < 1 || output_vb > 10000 ||
        overhead_vb < 1 || overhead_vb > 10000) {
        return -1;
    }
    i64 acc = 0;
    for (u32 i = 0; i < count; i++) {
        i64 v = (vals[i] <= (u64)MAX_SAFE_INT) ? (i64)vals[i] : 0;
        i64 cnt = (i64)i + 1;
        i64 ntot = (acc <= HALF_SAFE && v <= HALF_SAFE) ? (acc + v) : MAX_SAFE_INT;
        i64 fwc = utxo_tx_fee(cnt, 2, fee_rate, input_vb, output_vb, overhead_vb);
        i64 chg = (fwc >= 0 && fwc <= MAX_SAFE_INT) ? (ntot - amount - fwc) : -1;
        i64 fnc = utxo_tx_fee(cnt, 1, fee_rate, input_vb, output_vb, overhead_vb);
        i64 rem = (fnc >= 0 && fnc <= MAX_SAFE_INT) ? (ntot - amount - fnc) : -1;
        if (fwc >= 0 && fwc <= MAX_SAFE_INT && chg >= dust) {
            i64 r = -(cnt * 4 + 1);
            return (r < 0 && r >= -1000000) ? -r : 0;
        }
        if (fnc >= 0 && fnc <= MAX_SAFE_INT && rem >= 0 && rem < dust) {
            i64 r = -(cnt * 4 + 2);
            return (r < 0 && r >= -1000000) ? -r : 0;
        }
        acc = ntot;
    }
    return 0;
}

/* ============================================================
 * Module 3: sticker-cutout.gs (apply_mask + mask_stats)
 * ============================================================ */
static u32 div510_u8(u32 x) {
    u32 b7 = x >= 65280U ? 128U : 0U, r7 = x - b7 * 510U;
    u32 b6 = r7 >= 32640U ? 64U : 0U, r6 = r7 - b6 * 510U;
    u32 b5 = r6 >= 16320U ? 32U : 0U, r5 = r6 - b5 * 510U;
    u32 b4 = r5 >= 8160U ? 16U : 0U, r4 = r5 - b4 * 510U;
    u32 b3 = r4 >= 4080U ? 8U : 0U, r3 = r4 - b3 * 510U;
    u32 b2 = r3 >= 2040U ? 4U : 0U, r2 = r3 - b2 * 510U;
    u32 b1 = r2 >= 1020U ? 2U : 0U, r1 = r2 - b1 * 510U;
    u32 b0 = r1 >= 510U ? 1U : 0U;
    return b7 + b6 + b5 + b4 + b3 + b2 + b1 + b0;
}

static u8 alpha_blend(u8 alpha, u8 m) {
    return (u8)div510_u8((u32)alpha * (u32)m * 2U + 255U);
}

static u8 g_rgba[4096];
static u8 g_mask[1024];
static u64 g_utxos[1024];

/* ============================================================
 * Module 4: greenchat-resident-rpc.gs (opcodes 1..8)
 * ============================================================ */
static int rpc_v4_forbidden(u32 b0, u32 b1, u32 b2, u32 b3) {
    (void)b3;
    return b0 == 0 || b0 == 10 || (b0 == 100 && b1 >= 64 && b1 <= 127) || b0 == 127 ||
           (b0 == 169 && b1 == 254) || (b0 == 172 && b1 >= 16 && b1 <= 31) ||
           (b0 == 192 && b1 == 0 && b2 == 0) || (b0 == 192 && b1 == 0 && b2 == 2) ||
           (b0 == 192 && b1 == 168) || (b0 == 198 && (b1 == 18 || b1 == 19)) ||
           (b0 == 198 && b1 == 51 && b2 == 100) || (b0 == 203 && b1 == 0 && b2 == 113) ||
           b0 >= 224;
}

static u32 rpc_mul_div_u32(u32 a, u32 num, u32 den) {
    u64 prod = (u64)a * (u64)num;
    return (u32)(prod / (u64)den);
}

static void guard_rpc_eval(u32 op, u32 a0, u32 a1, u32 a2, u32 a3, u32 a4, u32 out[5]) {
    out[0] = out[1] = out[2] = out[3] = out[4] = 0;
    if (op == 1) {
        out[1] = rpc_v4_forbidden(a0, a1, a2, a3) ? 1U : 0U;
    } else if (op == 2) {
        if (a0 == 3 || a1 == 0) {
            out[1] = a1;
        } else {
            u32 num = (a0 == 1) ? 2500U : 2000U;
            u32 den = (a0 == 1) ? 15000U : 10000U;
            u32 rev = rpc_mul_div_u32(a1, num, den);
            out[1] = a1 - rev;
            out[2] = rev;
        }
    } else if (op == 3) {
        if (a4 != 0) { out[3] = 1; }
        else if (a3 < 1) { out[3] = 2; }
        else if (a0 < a1) { out[3] = 3; }
        else if (a2 < 7) { out[3] = 4; }
        else { out[1] = 1; out[2] = a2 >= 90 ? 3U : (a2 >= 30 ? 2U : 1U); }
    } else if (op == 4) {
        if (a3 > 0 && a1 >= a0 && a2 <= a1) {
            u64 sumP = (u64)a0 + (u64)a2;
            u32 eff = sumP < (u64)a1 ? (u32)sumP : a1;
            u64 cost = (u64)a3 * (u64)a1;
            if ((cost >> 32) != 0) {
                out[2] = eff;
            } else {
                out[1] = (a4 == 0 || (u32)cost <= a4) ? 1U : 0U;
                out[2] = eff;
                out[3] = (u32)cost;
            }
        }
    } else if (op == 5) {
        if (a3 > 10000U) {
            out[0] = 1;
        } else if (a0 == 1 && a1 == 1) {
            out[1] = 1;
            out[3] = a2;
        } else if (a3 == 0 || a2 == 0) {
            out[3] = a2;
        } else {
            u32 fee = rpc_mul_div_u32(a2, a3, 10000U);
            out[2] = fee;
            out[3] = a2 - fee;
        }
    } else if (op == 6) {
        int aok = (a1 > 0 && a2 > 0 && a1 <= 65535U && a2 <= 65535U &&
                   (u64)20U * a1 >= (u64)a2 && (u64)a1 <= (u64)20U * a2);
        int ok = 0;
        if (a0 == 1) ok = aok && a3 >= 1000U && a3 <= 180000U && a4 > 0 && a4 <= 104857600U;
        else if (a0 == 2) ok = aok && a3 <= 60000U && a4 > 0 && a4 <= 52428800U;
        out[1] = ok ? 1U : 0U;
        out[2] = aok ? 1U : 0U;
    } else if (op == 7) {
        u32 m = (a0 == 1 || a0 == 2) ? a0 : 0U;
        if (m == 0) { out[3] = 1; }
        else if (a3 != 0 || m == 1) { out[1] = a1 != 0 ? 1U : 0U; }
        else { out[1] = a1 != 0 ? 1U : 0U; out[2] = a2 != 0 ? 1U : 0U; }
    } else if (op == 8) {
        int ok = (a2 == 1 && a0 >= 6 && a0 <= 64 && a1 >= 60 && a1 <= 2592000U);
        out[1] = ok ? 1U : 0U;
    } else {
        out[0] = 1;
    }
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "ERR usage\n");
        return 2;
    }
    const char *cmd = argv[1];

    if (c_streq(cmd, "geo-parse-ip")) {
        if (argc != 3) { write_str(2, "ERR argc\n"); return 2; }
        u32 ver = 0, w[4] = {0, 0, 0, 0};
        int ok = g_parse_ip((const u8 *)argv[2], (u32)c_strlen(argv[2]), &ver, w);
        write_u64(1, ok ? 1U : 0U); write_str(1, " ");
        write_u64(1, ver); write_str(1, " ");
        write_u64(1, w[0]); write_str(1, " ");
        write_u64(1, w[1]); write_str(1, " ");
        write_u64(1, w[2]); write_str(1, " ");
        write_u64(1, w[3]); write_str(1, "\n");
        return 0;
    }

    if (c_streq(cmd, "geo-parse-cidr")) {
        if (argc != 3) { write_str(2, "ERR argc\n"); return 2; }
        u32 ver = 0, bits = 0, w[4] = {0, 0, 0, 0};
        int ok = g_parse_cidr((const u8 *)argv[2], (u32)c_strlen(argv[2]), &ver, &bits, w);
        write_u64(1, ok ? 1U : 0U); write_str(1, " ");
        write_u64(1, ver); write_str(1, " ");
        write_u64(1, bits); write_str(1, " ");
        write_u64(1, w[0]); write_str(1, " ");
        write_u64(1, w[1]); write_str(1, " ");
        write_u64(1, w[2]); write_str(1, " ");
        write_u64(1, w[3]); write_str(1, "\n");
        return 0;
    }

    if (c_streq(cmd, "geo-lookup-batch")) {
        if (argc != 2) { write_str(2, "ERR argc\n"); return 2; }
        i64 n = read_all_stdin();
        if (n < 0) { write_str(2, "ERR stdin\n"); return 2; }
        u32 total = (u32)n, pos = 0, ls = 0, le = 0;
        if (!next_line(&pos, total, &ls, &le) || le >= total + 1) { write_str(2, "ERR t\n"); return 2; }
        u8 tmp = g_stdin[le]; g_stdin[le] = 0;
        u32 tcnt = 0;
        if (!parse_u32((const char *)(g_stdin + ls), &tcnt) || tcnt > MAX_GEO_RANGES) { write_str(2, "ERR tcnt\n"); return 2; }
        g_stdin[le] = tmp;
        for (u32 i = 0; i < tcnt; i++) {
            if (!next_line(&pos, total, &ls, &le)) { write_str(2, "ERR row\n"); return 2; }
            u32 sp = ls;
            while (sp < le && g_stdin[sp] != ' ') sp++;
            if (sp >= le) { write_str(2, "ERR row\n"); return 2; }
            u8 t2 = g_stdin[sp]; g_stdin[sp] = 0;
            u32 rid = 0;
            if (!parse_u32((const char *)(g_stdin + ls), &rid)) { write_str(2, "ERR rid\n"); return 2; }
            g_stdin[sp] = t2;
            u32 ver = 0, bits = 0, w[4] = {0, 0, 0, 0};
            if (!g_parse_cidr(g_stdin + sp + 1, le - (sp + 1), &ver, &bits, w)) {
                write_str(2, "ERR cidr\n"); return 2;
            }
            g_ranges[i].region_id = rid;
            g_ranges[i].ver = ver;
            g_ranges[i].bits = bits;
            g_ranges[i].b[0] = w[0]; g_ranges[i].b[1] = w[1];
            g_ranges[i].b[2] = w[2]; g_ranges[i].b[3] = w[3];
        }
        if (!next_line(&pos, total, &ls, &le)) { write_str(2, "ERR q\n"); return 2; }
        u8 tq = g_stdin[le]; g_stdin[le] = 0;
        u32 qcnt = 0;
        if (!parse_u32((const char *)(g_stdin + ls), &qcnt)) { write_str(2, "ERR qcnt\n"); return 2; }
        g_stdin[le] = tq;
        for (u32 q = 0; q < qcnt; q++) {
            if (!next_line(&pos, total, &ls, &le)) { write_str(2, "ERR qrow\n"); return 2; }
            u32 ver = 0, w[4] = {0, 0, 0, 0}, rid = 0;
            if (g_parse_ip(g_stdin + ls, le - ls, &ver, w)) {
                for (u32 i = 0; i < tcnt; i++) {
                    if (g_ranges[i].ver != ver) continue;
                    int bits = (int)g_ranges[i].bits;
                    if ((w[0] & g_mask_word(bits, 0)) != g_ranges[i].b[0]) continue;
                    if (ver == 4) { rid = g_ranges[i].region_id; break; }
                    if ((w[1] & g_mask_word(bits, 1)) == g_ranges[i].b[1] &&
                        (w[2] & g_mask_word(bits, 2)) == g_ranges[i].b[2] &&
                        (w[3] & g_mask_word(bits, 3)) == g_ranges[i].b[3]) {
                        rid = g_ranges[i].region_id;
                        break;
                    }
                }
            }
            write_u64(1, rid);
            write_str(1, "\n");
        }
        return 0;
    }

    if (c_streq(cmd, "utxo-select")) {
        if (argc < 8) { write_str(2, "ERR argc\n"); return 2; }
        u64 amount = 0, fee_rate = 0, dust = 0, in_vb = 0, out_vb = 0, ov_vb = 0;
        if (!parse_u64(argv[2], &amount) || !parse_u64(argv[3], &fee_rate) ||
            !parse_u64(argv[4], &dust) || !parse_u64(argv[5], &in_vb) ||
            !parse_u64(argv[6], &out_vb) || !parse_u64(argv[7], &ov_vb)) {
            write_str(2, "ERR args\n");
            return 2;
        }
        u32 cnt = (u32)(argc - 8);
        if (cnt > 1024U) { write_str(2, "ERR cap\n"); return 2; }
        for (u32 i = 0; i < cnt; i++) {
            if (!parse_u64(argv[8 + i], &g_utxos[i])) {
                write_str(2, "ERR utxo\n");
                return 2;
            }
        }
        i64 res = utxo_select_plan(g_utxos, cnt, (i64)amount, (i64)fee_rate,
                                   (i64)dust, (i64)in_vb, (i64)out_vb, (i64)ov_vb);
        write_i64(1, res);
        write_str(1, "\n");
        return 0;
    }

    if (c_streq(cmd, "sticker-mask-stats") || c_streq(cmd, "sticker-apply-mask")) {
        if (argc != 4) { write_str(2, "ERR argc\n"); return 2; }
        u32 rlen = 0, mlen = 0;
        if (!parse_hex_bytes(argv[2], g_rgba, 4096U, &rlen) ||
            !parse_hex_bytes(argv[3], g_mask, 1024U, &mlen)) {
            write_str(2, "ERR hex\n");
            return 2;
        }
        if (c_streq(cmd, "sticker-mask-stats")) {
            if (mlen == 0 || rlen != mlen * 4U) {
                write_str(1, "-1\n");
                return 0;
            }
            i64 acc = 0;
            for (u32 i = 0; i < mlen; i++) {
                u8 alpha = g_rgba[i * 4U + 3U];
                u8 next = alpha_blend(alpha, g_mask[i]);
                i64 dv = alpha > 0 ? 1073741824LL : 0;
                i64 dc = ((i64)alpha - (i64)next) > 32 ? 1 : 0;
                if (acc >= 0 && acc <= 18014398509481984LL) acc += dv + dc;
            }
            write_i64(1, acc);
            write_str(1, "\n");
            return 0;
        } else {
            if (mlen > 0 && rlen == mlen * 4U) {
                for (u32 i = 0; i < mlen; i++) {
                    g_rgba[i * 4U + 3U] = alpha_blend(g_rgba[i * 4U + 3U], g_mask[i]);
                }
            }
            write_hex_bytes(1, g_rgba, rlen);
            return 0;
        }
    }

    if (c_streq(cmd, "guard-rpc")) {
        if (argc != 8) { write_str(2, "ERR argc\n"); return 2; }
        u32 op = 0, a0 = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0;
        if (!parse_u32(argv[2], &op) || !parse_u32(argv[3], &a0) ||
            !parse_u32(argv[4], &a1) || !parse_u32(argv[5], &a2) ||
            !parse_u32(argv[6], &a3) || !parse_u32(argv[7], &a4)) {
            write_str(2, "ERR args\n");
            return 2;
        }
        u32 out[5];
        guard_rpc_eval(op, a0, a1, a2, a3, a4, out);
        write_u64(1, out[0]); write_str(1, " ");
        write_u64(1, out[1]); write_str(1, " ");
        write_u64(1, out[2]); write_str(1, " ");
        write_u64(1, out[3]); write_str(1, " ");
        write_u64(1, out[4]); write_str(1, "\n");
        return 0;
    }

    write_str(2, "ERR unknown_cmd\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "xor %%rbp, %%rbp\n"
        "mov (%%rsp), %%rdi\n"
        "lea 8(%%rsp), %%rsi\n"
        "and $-16, %%rsp\n"
        "call gs_main\n"
        "mov %%eax, %%edi\n"
        "mov $231, %%eax\n"
        "syscall\n"
        : : : "memory"
    );
}
