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
    if (v == 0) buf[i++] = '0';
    else while (v > 0) {
        u64 q = v / 10U;
        buf[i++] = (char)('0' + (v - q * 10U));
        v = q;
    }
    char out[32];
    for (int k = 0; k < i; k++) out[k] = buf[i - 1 - k];
    write_all(fd, out, (u64)i);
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

static int parse_u32_span(const u8 *s, u32 start, u32 end, u32 *out) {
    if (start >= end) return 0;
    u32 v = 0;
    for (u32 i = start; i < end; i++) {
        u8 c = s[i];
        if (c < '0' || c > '9') return 0;
        u32 d = (u32)(c - '0');
        if (v > 429496729U || (v == 429496729U && d > 5U)) return 0;
        v = v * 10U + d;
    }
    *out = v;
    return 1;
}

static int parse_colon_u32s(const u8 *s, u32 len, u32 out[5], u32 expected) {
    if (len == 0 || len > 64) return 0;
    u32 cnt = 0, start = 0;
    for (u32 i = 0; i <= len; i++) {
        if (i == len || s[i] == ':') {
            if (cnt >= 5) return 0;
            if (!parse_u32_span(s, start, i, &out[cnt])) return 0;
            cnt++;
            start = i + 1;
        }
    }
    return cnt == expected;
}

static int mem_eq(const u8 *a, const char *lit, u32 len) {
    if (c_strlen(lit) != len) return 0;
    for (u32 i = 0; i < len; i++) if (a[i] != (u8)lit[i]) return 0;
    return 1;
}

static int mem_startswith(const u8 *a, u32 alen, const char *lit) {
    u64 n = c_strlen(lit);
    if (alen < n) return 0;
    for (u64 i = 0; i < n; i++) if (a[i] != (u8)lit[i]) return 0;
    return 1;
}

#define MAX_BODY 65536U
static u8 g_body[MAX_BODY];
static char g_jbuf[512];
static u32 g_jlen;

static i64 read_all_stdin(void) {
    u64 total = 0;
    for (;;) {
        if (total >= MAX_BODY) {
            u8 probe;
            if (sys_read(0, &probe, 1) > 0) return -1;
            return (i64)total;
        }
        i64 n = sys_read(0, g_body + total, MAX_BODY - total);
        if (n < 0) return -1;
        if (n == 0) break;
        total += (u64)n;
    }
    return (i64)total;
}

static void j_reset(void) { g_jlen = 0; }
static void j_str(const char *s) {
    for (u64 i = 0; s[i] && g_jlen < 511; i++) g_jbuf[g_jlen++] = s[i];
}
static void j_u64(u64 v) {
    char tmp[32];
    int i = 0;
    if (v == 0) tmp[i++] = '0';
    else while (v > 0) { u64 q = v / 10U; tmp[i++] = (char)('0' + (v - q * 10U)); v = q; }
    for (int k = i - 1; k >= 0 && g_jlen < 511; k--) g_jbuf[g_jlen++] = tmp[k];
}

static void reply_http(int status, const char *reason, const char *json, u32 jlen, int is_head) {
    write_str(1, "HTTP/1.1 ");
    write_u64(1, (u64)status);
    write_str(1, " ");
    write_str(1, reason);
    write_str(1, "\r\nContent-Type: application/json\r\nContent-Length: ");
    write_u64(1, (u64)jlen);
    write_str(1, "\r\nConnection: close\r\n\r\n");
    if (!is_head) write_all(1, json, (u64)jlen);
}

static void reply_lit(int status, const char *reason, const char *json, int is_head) {
    reply_http(status, reason, json, (u32)c_strlen(json), is_head);
}

static void reply_bad_req(int is_head) {
    reply_lit(400, "Bad Request", "{\"ok\":false,\"error\":\"bad_request\"}", is_head);
}

/* ============================================================
 * Route 2: Image dimensions (PNG / GIF / WebP / JPEG SOF)
 * ============================================================ */
static u32 u16be(const u8 *b, u32 off) { return ((u32)b[off] << 8) | b[off + 1]; }
static u32 u16le(const u8 *b, u32 off) { return (u32)b[off] | ((u32)b[off + 1] << 8); }
static u32 u32be(const u8 *b, u32 off) { return (u16be(b, off) << 16) | u16be(b, off + 2); }

static int parse_imagesize(const u8 *b, u32 n, u32 *out_w, u32 *out_h) {
    if (n >= 24 && b[0] == 137 && b[1] == 80 && b[2] == 78 && b[3] == 71 &&
        b[4] == 13 && b[5] == 10 && b[6] == 26 && b[7] == 10 &&
        b[12] == 'I' && b[13] == 'H' && b[14] == 'D' && b[15] == 'R') {
        *out_w = u32be(b, 16);
        *out_h = u32be(b, 20);
        return (*out_w > 0 && *out_h > 0);
    }
    if (n >= 10 && b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8' &&
        (b[4] == '7' || b[4] == '9') && b[5] == 'a') {
        *out_w = u16le(b, 6);
        *out_h = u16le(b, 8);
        return (*out_w > 0 && *out_h > 0);
    }
    if (n >= 30 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' &&
        b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') {
        if (b[12] == 'V' && b[13] == 'P' && b[14] == '8' && b[15] == 'X') {
            *out_w = 1U + ((u32)b[24] | ((u32)b[25] << 8) | ((u32)b[26] << 16));
            *out_h = 1U + ((u32)b[27] | ((u32)b[28] << 8) | ((u32)b[29] << 16));
            return 1;
        }
        if (b[12] == 'V' && b[13] == 'P' && b[14] == '8' && b[15] == 'L' && b[20] == 0x2F) {
            *out_w = 1U + (((u32)b[21] | ((u32)b[22] << 8)) & 0x3FFFU);
            *out_h = 1U + ((((u32)b[22] | ((u32)b[23] << 8) | ((u32)b[24] << 16)) >> 6) & 0x3FFFU);
            return 1;
        }
        if (b[12] == 'V' && b[13] == 'P' && b[14] == '8' && b[15] == ' ' &&
            b[23] == 0x9D && b[24] == 0x01 && b[25] == 0x2A) {
            *out_w = u16le(b, 26) & 0x3FFFU;
            *out_h = u16le(b, 28) & 0x3FFFU;
            return (*out_w > 0 && *out_h > 0);
        }
        return 0;
    }
    if (n >= 4 && b[0] == 0xFF && b[1] == 0xD8) {
        u32 pos = 2;
        while (pos + 1 < n) {
            if (b[pos] != 0xFF) return 0;
            u8 m = b[pos + 1];
            if (m == 0xFF) { pos++; continue; }
            if (m == 0xD9 || m == 0xDA) return 0;
            if (m == 0x00 || (m >= 0xD0 && m <= 0xD7) || m == 0xD8 || m == 0x01) { pos += 2; continue; }
            if (pos + 3 >= n) return 0;
            u32 segLen = u16be(b, pos + 2);
            if (segLen < 2 || pos + 2 + segLen > n) return 0;
            if ((m >= 192 && m <= 195) || (m >= 197 && m <= 199) ||
                (m >= 201 && m <= 203) || (m >= 205 && m <= 207)) {
                if (segLen < 7) return 0;
                *out_h = u16be(b, pos + 5);
                *out_w = u16be(b, pos + 7);
                return (*out_w > 0 && *out_h > 0);
            }
            pos += 2 + segLen;
        }
    }
    return 0;
}

/* ============================================================
 * Route 3: SSRF netguard (IPv4 / IPv6)
 * ============================================================ */
static int v4_acc_forbidden(u32 acc) {
    u32 b0 = (acc >> 24) & 255U, b1 = (acc >> 16) & 255U, b2 = (acc >> 8) & 255U;
    return b0 == 0 || b0 == 10 || (b0 == 100 && b1 >= 64 && b1 <= 127) || b0 == 127 ||
           (b0 == 169 && b1 == 254) || (b0 == 172 && b1 >= 16 && b1 <= 31) ||
           (b0 == 192 && b1 == 0 && b2 == 0) || (b0 == 192 && b1 == 0 && b2 == 2) ||
           (b0 == 192 && b1 == 168) || (b0 == 198 && (b1 == 18 || b1 == 19)) ||
           (b0 == 198 && b1 == 51 && b2 == 100) || (b0 == 203 && b1 == 0 && b2 == 113) ||
           b0 >= 224;
}

static int parse_v4_acc(const u8 *s, u32 start, u32 end, u32 *out) {
    u32 len = end - start;
    if (len < 7 || len > 15) return 0;
    u32 oidx = 0, digs = 0, oval = 0, lz = 0, acc = 0;
    for (u32 i = start; i < end; i++) {
        u8 c = s[i];
        if (c == '.') {
            if (digs == 0 || oidx >= 3 || oval > 255) return 0;
            acc = (acc << 8) | oval;
            oidx++; digs = 0; oval = 0; lz = 0;
        } else if (c >= '0' && c <= '9') {
            u32 d = (u32)(c - '0');
            if (digs >= 3 || (digs > 0 && lz == 1) || oval * 10U + d > 255) return 0;
            if (digs == 0 && d == 0) lz = 1;
            digs++; oval = oval * 10U + d;
        } else return 0;
    }
    if (oidx != 3 || digs == 0 || oval > 255) return 0;
    *out = (acc << 8) | oval;
    return 1;
}

static int hex_v(u8 c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}

static int v6_words_forbidden(u32 w0, u32 w1, u32 w2, u32 w3) {
    u32 b0 = (w0 >> 24) & 255U, b1 = (w0 >> 16) & 255U, b2 = (w0 >> 8) & 255U, b3 = w0 & 255U;
    return (w0 == 0 && w1 == 0 && w2 == 0 && w3 == 0) ||
           (w0 == 0 && w1 == 0 && w2 == 0 && w3 == 1) ||
           (b0 == 254 && (b1 & 192U) == 128U) ||
           ((b0 & 254U) == 252U) || (b0 == 255) ||
           (b0 == 32 && b1 == 1 && b2 == 13 && b3 == 184) ||
           (w0 == 0 && w1 == 0 && w2 == 65535U && v4_acc_forbidden(w3)) ||
           (w0 == 65691U && w1 == 0 && w2 == 0 && v4_acc_forbidden(w3)) ||
           (w0 == 536936448U && v4_acc_forbidden(w3 ^ 0xFFFFFFFFU)) ||
           (b0 == 32 && b1 == 2 && v4_acc_forbidden((b2 << 24) | (b3 << 16) | (w1 >> 16)));
}

static int netguard_check_forbidden(const u8 *s, u32 len) {
    if (len == 0 || len > 45) return 1;
    u32 acc = 0;
    if (parse_v4_acc(s, 0, len, &acc)) return v4_acc_forbidden(acc);
    /* Parse IPv6 */
    int has_dot = 0;
    i64 last_colon = -1;
    for (u32 i = 0; i < len; i++) {
        if (s[i] == '.') has_dot = 1;
        else if (s[i] == ':' && !has_dot) last_colon = (i64)i;
    }
    u32 hex_end = len;
    u32 tail_hi = 0, tail_lo = 0;
    if (has_dot) {
        if (last_colon < 0) return 1;
        if (!parse_v4_acc(s, (u32)(last_colon + 1), len, &acc)) return 1;
        tail_hi = acc >> 16; tail_lo = acc & 0xFFFFU;
        hex_end = (u32)(last_colon + 1);
    }
    u32 left[8], right[8];
    int lc = 0, rc = 0, comp = 0, digs = 0, prev_c = 0;
    u32 val = 0;
    for (u32 i = 0; i < hex_end; i++) {
        u8 c = s[i];
        if (c == ':') {
            if (prev_c == 1) { if (comp) return 1; comp = 1; digs = 0; val = 0; prev_c = 2; }
            else if (prev_c == 2) return 1;
            else if (i == 0) prev_c = 1;
            else {
                if (digs == 0) return 1;
                if (!comp) { if (lc >= 8) return 1; left[lc++] = val; }
                else { if (rc >= 8) return 1; right[rc++] = val; }
                digs = 0; val = 0; prev_c = 1;
            }
        } else {
            int hv = hex_v(c);
            if (hv < 0 || digs >= 4) return 1;
            val = (val << 4) | (u32)hv;
            digs++; prev_c = 0;
        }
    }
    if (!has_dot) {
        if (prev_c == 1) return 1;
        if (digs > 0) {
            if (!comp) { if (lc >= 8) return 1; left[lc++] = val; }
            else { if (rc >= 8) return 1; right[rc++] = val; }
        } else if (!(comp && prev_c == 2)) return 1;
    } else {
        if (prev_c == 0) return 1;
        if (!comp) { if (lc + 2 > 8) return 1; left[lc++] = tail_hi; left[lc++] = tail_lo; }
        else { if (rc + 2 > 8) return 1; right[rc++] = tail_hi; right[rc++] = tail_lo; }
    }
    if (!comp) { if (lc != 8) return 1; }
    else {
        if (lc + rc >= 8) return 1;
        int m = 8 - lc - rc;
        for (int k = 0; k < m; k++) left[lc + k] = 0;
        for (int k = 0; k < rc; k++) left[lc + m + k] = right[k];
    }
    u32 w0 = (left[0] << 16) | left[1];
    u32 w1 = (left[2] << 16) | left[3];
    u32 w2 = (left[4] << 16) | left[5];
    u32 w3 = (left[6] << 16) | left[7];
    return v6_words_forbidden(w0, w1, w2, w3);
}

/* ============================================================
 * Route 10: Trojan Source (CVE-2021-42574) bidi & control scan
 * ============================================================ */
static int gcut_is_ctrl(u8 c) { return (c < 32 && c != 9 && c != 10 && c != 13) || c == 127; }
static int gcut_is_bidi3(u8 b0, u8 b1, u8 b2) {
    return b0 == 226 && ((b1 == 128 && ((b2 >= 170 && b2 <= 174) || b2 == 142 || b2 == 143)) ||
                         (b1 == 129 && b2 >= 166 && b2 <= 169));
}

static int gcog_id_char(u8 c) {
    return (c >= '0' && c <= '9') || (c >= 'A' && c <= 'Z') ||
           (c >= 'a' && c <= 'z') || c == '-' || c == '_';
}

static void handle_guard_hub(const char *method, const char *target, const u8 *b, u32 n) {
    int is_head = c_streq(method, "HEAD");
    int is_get = c_streq(method, "GET");
    int is_post = c_streq(method, "POST");

    if ((is_get || is_head) && c_streq(target, "/health")) {
        reply_lit(200, "OK",
                  "{\"ok\":true,\"service\":\"greenchat-guard-hub\",\"version\":2,\"routes\":11,\"runtime\":\"gs-elf\"}",
                  is_head);
        return;
    }

    if (is_post && c_streq(target, "/v1/imagesize")) {
        u32 w = 0, h = 0;
        if (!parse_imagesize(b, n, &w, &h)) {
            reply_lit(422, "Unprocessable Entity", "{\"ok\":false,\"error\":\"invalid_image\"}", 0);
            return;
        }
        j_reset(); j_str("{\"ok\":true,\"width\":"); j_u64(w); j_str(",\"height\":"); j_u64(h); j_str("}");
        reply_http(200, "OK", g_jbuf, g_jlen, 0);
        return;
    }

    if (is_post && c_streq(target, "/v1/netguard")) {
        int forb = netguard_check_forbidden(b, n);
        reply_lit(200, "OK", forb ? "{\"forbidden\":true}" : "{\"forbidden\":false}", 0);
        return;
    }

    if (is_post && c_streq(target, "/v1/fee-split")) {
        i64 col = -1;
        if (n > 0 && n <= 32) {
            for (u32 i = 0; i < n; i++) if (b[i] == ':') { col = (i64)i; break; }
        }
        u32 fee = 0;
        if (col <= 0 || (u32)col + 1 >= n || !parse_u32_span(b, (u32)col + 1, n, &fee)) {
            reply_bad_req(0);
            return;
        }
        u32 clen = (u32)col;
        int cls = mem_eq(b, "gcoin", clen) ? 1 :
                  (mem_eq(b, "stable", clen) || mem_eq(b, "gfiat", clen)) ? 2 :
                  mem_eq(b, "demo", clen) ? 3 : 4;
        u32 toRev = 0;
        if (cls != 3 && fee != 0) {
            u32 num = (cls == 1) ? 2500U : 2000U;
            u32 den = (cls == 1) ? 15000U : 10000U;
            toRev = (u32)(((u64)fee * (u64)num) / (u64)den);
        }
        j_reset(); j_str("{\"toFees\":"); j_u64(fee - toRev); j_str(",\"toRevenue\":"); j_u64(toRev); j_str("}");
        reply_http(200, "OK", g_jbuf, g_jlen, 0);
        return;
    }

    if (is_post && c_streq(target, "/v1/yield-eligibility")) {
        u32 f[5];
        if (!parse_colon_u32s(b, n, f, 5)) { reply_bad_req(0); return; }
        u32 amt = f[0], minS = f[1], lockD = f[2], kyc = f[3], susp = f[4];
        int elig = 0; u32 tier = 0, reason = 0;
        if (susp != 0) reason = 1;
        else if (kyc < 1) reason = 2;
        else if (amt < minS) reason = 3;
        else if (lockD < 7) reason = 4;
        else { elig = 1; tier = lockD >= 90 ? 3U : (lockD >= 30 ? 2U : 1U); }
        j_reset();
        j_str(elig ? "{\"eligible\":true,\"tier\":" : "{\"eligible\":false,\"tier\":");
        j_u64(tier); j_str(",\"reason\":"); j_u64(reason); j_str("}");
        reply_http(200, "OK", g_jbuf, g_jlen, 0);
        return;
    }

    if (is_post && c_streq(target, "/v1/evm-fees")) {
        u32 f[5];
        if (!parse_colon_u32s(b, n, f, 5)) { reply_bad_req(0); return; }
        u32 baseF = f[0], maxF = f[1], prio = f[2], gasL = f[3], cap = f[4];
        int ok = 0; u32 eff = 0, cost32 = 0;
        if (gasL > 0 && maxF >= baseF && prio <= maxF) {
            u64 sumP = (u64)baseF + (u64)prio;
            eff = sumP < (u64)maxF ? (u32)sumP : maxF;
            u64 cost = (u64)gasL * (u64)maxF;
            if ((cost >> 32) == 0) {
                cost32 = (u32)cost;
                ok = (cap == 0 || cost32 <= cap);
            }
        }
        j_reset();
        j_str(ok ? "{\"ok\":true,\"effectiveGasPrice\":" : "{\"ok\":false,\"effectiveGasPrice\":");
        j_u64(eff); j_str(",\"maxCost\":"); j_u64(cost32); j_str("}");
        reply_http(200, "OK", g_jbuf, g_jlen, 0);
        return;
    }

    if (is_post && c_streq(target, "/v1/economic-policy")) {
        u32 f[5];
        if (!parse_colon_u32s(b, n, f, 4) || f[3] > 10000U) { reply_bad_req(0); return; }
        u32 fG = f[0], tG = f[1], amt = f[2], bp = f[3];
        int par = (fG == 1 && tG == 1);
        u32 fee = 0;
        if (!par && bp != 0 && amt != 0) fee = (u32)(((u64)amt * (u64)bp) / 10000U);
        j_reset();
        j_str(par ? "{\"parSwap\":true,\"fee\":" : "{\"parSwap\":false,\"fee\":");
        j_u64(fee); j_str(",\"net\":"); j_u64(amt - fee); j_str("}");
        reply_http(200, "OK", g_jbuf, g_jlen, 0);
        return;
    }

    if (is_post && c_streq(target, "/v1/social-media")) {
        u32 f[5];
        if (!parse_colon_u32s(b, n, f, 5)) { reply_bad_req(0); return; }
        u32 kind = f[0], w = f[1], h = f[2], dur = f[3], sz = f[4];
        int aok = (w > 0 && h > 0 && w <= 65535U && h <= 65535U &&
                   (u64)20U * w >= (u64)h && (u64)w <= (u64)20U * h);
        int ok = kind == 1 ? (aok && dur >= 1000U && dur <= 180000U && sz > 0 && sz <= 104857600U) :
                 kind == 2 ? (aok && dur <= 60000U && sz > 0 && sz <= 52428800U) : 0;
        if (ok && aok) reply_lit(200, "OK", "{\"ok\":true,\"aspectOk\":true}", 0);
        else if (aok) reply_lit(200, "OK", "{\"ok\":false,\"aspectOk\":true}", 0);
        else reply_lit(200, "OK", "{\"ok\":false,\"aspectOk\":false}", 0);
        return;
    }

    if (is_post && c_streq(target, "/v1/conference-auth")) {
        i64 pipe = -1;
        if (n > 0 && n <= 256) {
            for (u32 i = 0; i < n; i++) if (b[i] == '|') { pipe = (i64)i; break; }
        }
        u32 ttl = 0;
        if (pipe <= 0 || (u32)pipe + 1 >= n || !parse_u32_span(b, (u32)pipe + 1, n, &ttl)) {
            reply_bad_req(0);
            return;
        }
        u32 ulen = (u32)pipe;
        int allowed = (ulen > 8 && mem_startswith(b, ulen, "https://")) ||
                      (ulen >= 16 && mem_startswith(b, ulen, "http://localhost")) ||
                      (ulen >= 16 && mem_startswith(b, ulen, "http://127.0.0.1"));
        u32 clamped = ttl < 30U ? 30U : (ttl > 3600U ? 3600U : ttl);
        j_reset();
        j_str(allowed ? "{\"allowed\":true,\"ttlClamped\":" : "{\"allowed\":false,\"ttlClamped\":");
        j_u64(clamped); j_str("}");
        reply_http(200, "OK", g_jbuf, g_jlen, 0);
        return;
    }

    if (is_post && c_streq(target, "/v1/sanitize-text")) {
        u32 flagged = 0;
        for (u32 i = 0; i < n; i++) {
            if (gcut_is_ctrl(b[i]) || (i + 2 < n && gcut_is_bidi3(b[i], b[i + 1], b[i + 2]))) {
                if (flagged < 1000000U) flagged++;
            }
        }
        j_reset();
        j_str(flagged == 0 ? "{\"clean\":true,\"flagged\":" : "{\"clean\":false,\"flagged\":");
        j_u64(flagged); j_str(",\"len\":"); j_u64(n); j_str("}");
        reply_http(200, "OK", g_jbuf, g_jlen, 0);
        return;
    }

    if (is_post && c_streq(target, "/v1/offgrid-key")) {
        i64 pipe = -1;
        if (n > 0 && n <= 128) {
            for (u32 i = 0; i < n; i++) if (b[i] == '|') { pipe = (i64)i; break; }
        }
        u32 ttl = 0;
        if (pipe <= 0 || (u32)pipe + 1 >= n || !parse_u32_span(b, (u32)pipe + 1, n, &ttl)) {
            reply_bad_req(0);
            return;
        }
        u32 klen = (u32)pipe;
        int ok = (klen >= 6 && klen <= 64 && ttl >= 60U && ttl <= 2592000U);
        for (u32 i = 0; ok && i < klen; i++) if (!gcog_id_char(b[i])) ok = 0;
        reply_lit(200, "OK", ok ? "{\"valid\":true}" : "{\"valid\":false}", 0);
        return;
    }

    reply_lit(404, "Not Found", "{\"ok\":false,\"error\":\"not_found\"}", is_head);
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "ERR usage\n"); return 2; }
    const char *cmd = argv[1];

    if (c_streq(cmd, "guard-hub-route")) {
        if (argc != 4) { write_str(2, "ERR argc\n"); return 2; }
        i64 n = read_all_stdin();
        if (n < 0) { write_str(2, "ERR stdin\n"); return 2; }
        handle_guard_hub(argv[2], argv[3], g_body, (u32)n);
        return 0;
    }

    if (c_streq(cmd, "http-service-health")) {
        if (argc != 2) { write_str(2, "ERR argc\n"); return 2; }
        reply_lit(200, "OK",
                  "{\"ok\":true,\"service\":\"greenchat-native-guard\",\"runtime\":\"gs-elf\"}", 0);
        return 0;
    }

    if (c_streq(cmd, "unread-mark-read-cursor")) {
        if (argc != 9) { write_str(2, "ERR argc\n"); return 2; }
        u64 up_to = 0, ceiling = 0, read_present = 0, last_read = 0;
        u64 pref_on = 0, is_request = 0, shield = 0;
        if (!parse_u64(argv[2], &up_to) || !parse_u64(argv[3], &ceiling) ||
            !parse_u64(argv[4], &read_present) || !parse_u64(argv[5], &last_read) ||
            !parse_u64(argv[6], &pref_on) || !parse_u64(argv[7], &is_request) ||
            !parse_u64(argv[8], &shield)) {
            write_str(2, "ERR args\n");
            return 2;
        }
        if (up_to > 9007199254740991ULL) {
            write_str(1, "-1 -1\n");
            return 0;
        }
        u64 capped = (up_to < ceiling) ? up_to : ceiling;
        u64 advanced = (read_present && last_read > capped) ? last_read : capped;
        u64 cursor = (advanced < ceiling) ? advanced : ceiling;
        u64 targeted = (!pref_on || is_request || shield) ? 1U : 0U;
        write_u64(1, cursor); write_str(1, " "); write_u64(1, targeted); write_str(1, "\n");
        return 0;
    }

    if (c_streq(cmd, "unread-badge")) {
        if (argc != 7) { write_str(2, "ERR argc\n"); return 2; }
        u64 total = 0, chats = 0, overlap = 0, marked_chats = 0, mentions = 0;
        if (!parse_u64(argv[2], &total) || !parse_u64(argv[3], &chats) ||
            !parse_u64(argv[4], &overlap) || !parse_u64(argv[5], &marked_chats) ||
            !parse_u64(argv[6], &mentions)) {
            write_str(2, "ERR args\n");
            return 2;
        }
        if (overlap > chats) { write_str(2, "ERR overlap\n"); return 2; }
        u64 unread_chats = (chats - overlap) + marked_chats;
        write_u64(1, total); write_str(1, " ");
        write_u64(1, unread_chats); write_str(1, " ");
        write_u64(1, mentions); write_str(1, "\n");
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
