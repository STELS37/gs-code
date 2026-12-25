/*
 * gs_greenchat_http_service.c
 *
 * Standalone zero-libc HTTP/1.1 stdio microservice implementing the full
 * routing and payload contracts of integration/greenchat/verify-greenchat-http-service.mjs:
 *   - GET  /health       -> 200 {"ok":true,"service":"greenchat-native-guard","runtime":"gs-elf"}
 *   - POST /v1/imagesize -> 200 {"ok":true,"width":W,"height":H} | 422 {"ok":false,"error":"invalid_image"}
 *   - POST /v1/netguard  -> 200 {"forbidden":true|false} (IPv4, IPv6, %zone, ::ffff:v4, fail-closed)
 *   - POST /v1/fee-split -> 200 {"toFees":F,"toRevenue":R} | 400 {"ok":false,"error":"invalid_input"}
 *   - Other              -> 404 {"ok":false,"error":"not_found"}
 *
 * Links selfhost-pure-gs/runtime/gs_rt_{arena,fs,json,crypto}.s.
 * No libc, no dynamic linker, no heap allocation, no __udivti3.
 */

typedef unsigned long  u64;
typedef unsigned int   u32;
typedef unsigned char  u8;
typedef long           i64;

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

static int c_streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static int ascii_lower(int c) {
    return (c >= 'A' && c <= 'Z') ? (c - 'A' + 'a') : c;
}

static int c_strncaseeq(const char *a, const char *b, u64 n) {
    for (u64 i = 0; i < n; i++) {
        if (ascii_lower((u8)a[i]) != ascii_lower((u8)b[i])) return 0;
    }
    return 1;
}

static u64 fmt_u64(u64 v, char *out) {
    char tmp[24];
    u64 pos = 0;
    if (v == 0) {
        out[0] = '0';
        return 1;
    }
    while (v > 0) {
        u64 q = v / 10ULL;
        u64 r = v - q * 10ULL;
        tmp[pos++] = (char)('0' + r);
        v = q;
    }
    for (u64 i = 0; i < pos; i++) out[i] = tmp[pos - 1 - i];
    return pos;
}

static int parse_u64_strict(const char *s, u64 n, u64 *out) {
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

/* --- Image Header Decoder (PNG / GIF / JPEG) --- */
static int decode_image(const u8 *b, u64 n, u32 *w_out, u32 *h_out) {
    if (n >= 24 &&
        b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4e && b[3] == 0x47 &&
        b[4] == 0x0d && b[5] == 0x0a && b[6] == 0x1a && b[7] == 0x0a &&
        b[12] == 'I' && b[13] == 'H' && b[14] == 'D' && b[15] == 'R') {
        u32 w = ((u32)b[16] << 24) | ((u32)b[17] << 16) | ((u32)b[18] << 8) | (u32)b[19];
        u32 h = ((u32)b[20] << 24) | ((u32)b[21] << 16) | ((u32)b[22] << 8) | (u32)b[23];
        if (w == 0 || h == 0) return 0;
        *w_out = w; *h_out = h;
        return 1;
    }
    if (n >= 10 &&
        b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8' &&
        (b[4] == '7' || b[4] == '9') && b[5] == 'a') {
        u32 w = (u32)b[6] | ((u32)b[7] << 8);
        u32 h = (u32)b[8] | ((u32)b[9] << 8);
        if (w == 0 || h == 0) return 0;
        *w_out = w; *h_out = h;
        return 1;
    }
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
                *w_out = w; *h_out = h;
                return 1;
            }
            i += seg_len;
        }
    }
    return 0;
}

/* --- Netguard (IPv4 + IPv6 + %zone + ::ffff:v4 + fail-closed) --- */
static int v4_forbidden(u32 b0, u32 b1, u32 b2) {
    return b0 == 0 || b0 == 10 || (b0 == 100 && b1 >= 64 && b1 <= 127) || b0 == 127 ||
           (b0 == 169 && b1 == 254) || (b0 == 172 && b1 >= 16 && b1 <= 31) ||
           (b0 == 192 && b1 == 0 && b2 == 0) || (b0 == 192 && b1 == 0 && b2 == 2) ||
           (b0 == 192 && b1 == 168) || (b0 == 198 && (b1 == 18 || b1 == 19)) ||
           (b0 == 198 && b1 == 51 && b2 == 100) || (b0 == 203 && b1 == 0 && b2 == 113) ||
           b0 >= 224;
}

static int parse_v4(const char *s, u64 n, u32 out[4]) {
    u64 idx = 0;
    for (int part = 0; part < 4; part++) {
        u64 start = idx;
        u32 val = 0;
        while (idx < n && s[idx] >= '0' && s[idx] <= '9') {
            val = val * 10U + (u32)(s[idx] - '0');
            if (val > 255U) return 0;
            idx++;
        }
        if (idx == start || (idx - start > 1 && s[start] == '0')) return 0;
        out[part] = val;
        if (part < 3) {
            if (idx >= n || s[idx] != '.') return 0;
            idx++;
        }
    }
    return idx == n;
}

static int hex_val(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}

static int parse_v6_groups(const char *s, u64 n, u32 g[8]) {
    for (int i = 0; i < 8; i++) g[i] = 0;
    int dbl = -1;
    for (u64 i = 0; i + 1 < n; i++) {
        if (s[i] == ':' && s[i + 1] == ':') {
            if (dbl >= 0) return 0;
            dbl = (int)i;
            i++;
        }
    }
    u32 left[8], right[8];
    int lcnt = 0, rcnt = 0;
    u64 l_end = (dbl >= 0) ? (u64)dbl : n;
    u64 i = 0;
    while (i < l_end) {
        if (lcnt >= 8) return 0;
        u64 start = i;
        u32 val = 0;
        while (i < l_end && s[i] != ':') {
            int hv = hex_val(s[i]);
            if (hv < 0 || i - start >= 4) return 0;
            val = (val << 4) | (u32)hv;
            i++;
        }
        if (i == start) return 0;
        left[lcnt++] = val;
        if (i < l_end && s[i] == ':') {
            i++;
            if (i == l_end) return 0;
        }
    }
    if (dbl >= 0) {
        i = (u64)dbl + 2;
        while (i < n) {
            if (rcnt >= 8) return 0;
            u64 start = i;
            u32 val = 0;
            while (i < n && s[i] != ':') {
                int hv = hex_val(s[i]);
                if (hv < 0 || i - start >= 4) return 0;
                val = (val << 4) | (u32)hv;
                i++;
            }
            if (i == start) return 0;
            right[rcnt++] = val;
            if (i < n && s[i] == ':') {
                i++;
                if (i == n) return 0;
            }
        }
        if (lcnt + rcnt > 7) return 0;
        for (int k = 0; k < lcnt; k++) g[k] = left[k];
        int roff = 8 - rcnt;
        for (int k = 0; k < rcnt; k++) g[roff + k] = right[k];
        return 1;
    }
    if (lcnt != 8) return 0;
    for (int k = 0; k < 8; k++) g[k] = left[k];
    return 1;
}

static int netguard_forbidden(const char *raw, u64 raw_len) {
    /* Trim ASCII whitespace */
    u64 lo = 0, hi = raw_len;
    while (lo < hi && (raw[lo] == ' ' || raw[lo] == '\t' || raw[lo] == '\r' || raw[lo] == '\n')) lo++;
    while (hi > lo && (raw[hi - 1] == ' ' || raw[hi - 1] == '\t' || raw[hi - 1] == '\r' || raw[hi - 1] == '\n')) hi--;
    if (hi == lo) return 1;
    const char *s = raw + lo;
    u64 n = hi - lo;

    /* Strip IPv6 zone ID (%eth0) */
    for (u64 i = 0; i < n; i++) {
        if (s[i] == '%') { n = i; break; }
    }
    if (n == 0) return 1;

    /* IPv4-mapped IPv6 ::ffff:a.b.c.d */
    if (n > 7 && c_strncaseeq(s, "::ffff:", 7)) {
        u32 oct[4];
        if (parse_v4(s + 7, n - 7, oct)) {
            return v4_forbidden(oct[0], oct[1], oct[2]);
        }
    }

    /* Plain IPv4 */
    u32 oct[4];
    if (parse_v4(s, n, oct)) {
        return v4_forbidden(oct[0], oct[1], oct[2]);
    }

    /* IPv6 */
    u32 g[8];
    if (!parse_v6_groups(s, n, g)) return 1; /* Unparseable -> fail closed */
    /* :: unspecified or ::1 loopback */
    if (g[0] == 0 && g[1] == 0 && g[2] == 0 && g[3] == 0 && g[4] == 0 && g[5] == 0 && g[6] == 0 && g[7] <= 1) return 1;
    /* fc00::/7 unique local */
    if ((g[0] & 0xfe00U) == 0xfc00U) return 1;
    /* fe80::/10 link-local */
    if ((g[0] & 0xffc0U) == 0xfe80U) return 1;
    /* ff00::/8 multicast */
    if ((g[0] & 0xff00U) == 0xff00U) return 1;
    /* 2001:db8::/32 doc */
    if (g[0] == 0x2001U && g[1] == 0x0db8U) return 1;
    return 0;
}

/* --- Fee split (gcoin 5/6, stable 4/5, demo 100%) --- */
static int fee_split_parse(const char *body, u64 len, u64 *to_fees, u64 *to_rev) {
    u64 colon = 0;
    int found = 0;
    for (u64 i = 0; i < len; i++) {
        if (body[i] == ':') { colon = i; found = 1; break; }
    }
    if (!found || colon == 0 || colon + 1 >= len) return 0;
    u64 amt = 0;
    if (!parse_u64_strict(body + colon + 1, len - colon - 1, &amt)) return 0;
    if (colon == 5 && c_strncaseeq(body, "gcoin", 5)) {
        u64 rev = amt / 6ULL;
        *to_fees = amt - rev;
        *to_rev = rev;
        return 1;
    }
    if (colon == 6 && c_strncaseeq(body, "stable", 6)) {
        u64 rev = amt / 5ULL;
        *to_fees = amt - rev;
        *to_rev = rev;
        return 1;
    }
    if (colon == 4 && c_strncaseeq(body, "demo", 4)) {
        *to_fees = amt;
        *to_rev = 0;
        return 1;
    }
    return 0;
}

static void send_http_json(int status, const char *reason, const char *body, u64 body_len) {
    char hdr[256];
    u64 p = 0;
    const char *pre = "HTTP/1.1 ";
    for (u64 i = 0; pre[i]; i++) hdr[p++] = pre[i];
    p += fmt_u64((u64)status, hdr + p);
    hdr[p++] = ' ';
    for (u64 i = 0; reason[i]; i++) hdr[p++] = reason[i];
    const char *mid = "\r\nContent-Type: application/json\r\nContent-Length: ";
    for (u64 i = 0; mid[i]; i++) hdr[p++] = mid[i];
    p += fmt_u64(body_len, hdr + p);
    const char *end = "\r\nConnection: close\r\n\r\n";
    for (u64 i = 0; end[i]; i++) hdr[p++] = end[i];
    write_all(1, hdr, p);
    write_all(1, body, body_len);
}

static int handle_http_stdio(void) {
    static u8 req[65536];
    u64 total = 0;
    while (total < sizeof(req)) {
        i64 n = sys_read(0, req + total, sizeof(req) - total);
        if (n <= 0) break;
        total += (u64)n;
    }
    /* Find \r\n\r\n */
    i64 sep = -1;
    for (u64 i = 0; i + 3 < total; i++) {
        if (req[i] == '\r' && req[i + 1] == '\n' && req[i + 2] == '\r' && req[i + 3] == '\n') {
            sep = (i64)i;
            break;
        }
    }
    if (sep < 0) {
        const char *b = "{\"ok\":false,\"error\":\"bad_request\"}";
        send_http_json(400, "Bad Request", b, c_strlen(b));
        return 0;
    }
    /* Parse request line: METHOD TARGET HTTP/... */
    u64 sp1 = 0;
    while (sp1 < (u64)sep && req[sp1] != ' ' && req[sp1] != '\r') sp1++;
    if (sp1 >= (u64)sep || req[sp1] != ' ') {
        const char *b = "{\"ok\":false,\"error\":\"bad_request\"}";
        send_http_json(400, "Bad Request", b, c_strlen(b));
        return 0;
    }
    u64 sp2 = sp1 + 1;
    while (sp2 < (u64)sep && req[sp2] != ' ' && req[sp2] != '\r') sp2++;
    if (sp2 >= (u64)sep || req[sp2] != ' ') {
        const char *b = "{\"ok\":false,\"error\":\"bad_request\"}";
        send_http_json(400, "Bad Request", b, c_strlen(b));
        return 0;
    }
    const char *method = (const char *)req;
    u64 mlen = sp1;
    const char *target = (const char *)(req + sp1 + 1);
    u64 tlen = sp2 - (sp1 + 1);
    const u8 *body = req + (u64)sep + 4;
    u64 body_len = total - ((u64)sep + 4);

    if (mlen == 3 && c_strncaseeq(method, "GET", 3) && tlen == 7 && c_strncaseeq(target, "/health", 7)) {
        const char *b = "{\"ok\":true,\"service\":\"greenchat-native-guard\",\"runtime\":\"gs-elf\"}";
        send_http_json(200, "OK", b, c_strlen(b));
        return 0;
    }
    if (mlen == 4 && c_strncaseeq(method, "POST", 4) && tlen == 13 && c_strncaseeq(target, "/v1/imagesize", 13)) {
        u32 w = 0, h = 0;
        if (!decode_image(body, body_len, &w, &h)) {
            const char *b = "{\"ok\":false,\"error\":\"invalid_image\"}";
            send_http_json(422, "Unprocessable Entity", b, c_strlen(b));
            return 0;
        }
        char out[128];
        u64 p = 0;
        const char *a = "{\"ok\":true,\"width\":";
        for (u64 i = 0; a[i]; i++) out[p++] = a[i];
        p += fmt_u64(w, out + p);
        const char *c = ",\"height\":";
        for (u64 i = 0; c[i]; i++) out[p++] = c[i];
        p += fmt_u64(h, out + p);
        out[p++] = '}';
        send_http_json(200, "OK", out, p);
        return 0;
    }
    if (mlen == 4 && c_strncaseeq(method, "POST", 4) && tlen == 12 && c_strncaseeq(target, "/v1/netguard", 12)) {
        int forb = netguard_forbidden((const char *)body, body_len);
        const char *b = forb ? "{\"forbidden\":true}" : "{\"forbidden\":false}";
        send_http_json(200, "OK", b, c_strlen(b));
        return 0;
    }
    if (mlen == 4 && c_strncaseeq(method, "POST", 4) && tlen == 13 && c_strncaseeq(target, "/v1/fee-split", 13)) {
        u64 tf = 0, tr = 0;
        if (!fee_split_parse((const char *)body, body_len, &tf, &tr)) {
            const char *b = "{\"ok\":false,\"error\":\"invalid_input\"}";
            send_http_json(400, "Bad Request", b, c_strlen(b));
            return 0;
        }
        char out[128];
        u64 p = 0;
        const char *a = "{\"toFees\":";
        for (u64 i = 0; a[i]; i++) out[p++] = a[i];
        p += fmt_u64(tf, out + p);
        const char *c = ",\"toRevenue\":";
        for (u64 i = 0; c[i]; i++) out[p++] = c[i];
        p += fmt_u64(tr, out + p);
        out[p++] = '}';
        send_http_json(200, "OK", out, p);
        return 0;
    }
    const char *b = "{\"ok\":false,\"error\":\"not_found\"}";
    send_http_json(404, "Not Found", b, c_strlen(b));
    return 0;
}

static int run_selftest(void) {
    u64 tf, tr;
    if (!netguard_forbidden("127.0.0.1", 9)) return 10;
    if (!netguard_forbidden("::ffff:10.0.0.1", 15)) return 11;
    if (netguard_forbidden("8.8.8.8", 7)) return 12;
    if (netguard_forbidden("2001:4860:4860::8888%eth0", 25)) return 13;
    if (!netguard_forbidden("not-an-ip", 9)) return 14;
    if (!fee_split_parse("gcoin:1500000", 13, &tf, &tr) || tf != 1250000 || tr != 250000) return 15;
    if (!fee_split_parse("stable:1000000", 14, &tf, &tr) || tf != 800000 || tr != 200000) return 16;
    if (!fee_split_parse("demo:999999", 11, &tf, &tr) || tf != 999999 || tr != 0) return 17;
    const char *ok = "{\"ok\":true,\"selftest\":8}\n";
    write_all(1, ok, c_strlen(ok));
    return 0;
}

int c_main(int argc, char **argv) {
    if (argc >= 2 && c_streq(argv[1], "--selftest")) {
        return run_selftest();
    }
    return handle_http_stdio();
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
