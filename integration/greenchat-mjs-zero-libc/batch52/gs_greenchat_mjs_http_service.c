/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-greenchat-http-service.mjs
 * HTTP/1.1 stdio guard router: /health, /v1/imagesize (PNG/GIF/JPEG), /v1/netguard, /v1/fee-split
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_read  0
#define SYS_write 1

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t my_strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int my_streq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static int my_memeq(const void *a, const void *b, size_t n) {
    const uint8_t *x = (const uint8_t *)a, *y = (const uint8_t *)b;
    for (size_t i = 0; i < n; i++) if (x[i] != y[i]) return 0;
    return 1;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }
static size_t fmt_u64(char *buf, uint64_t v) {
    size_t n = 0;
    if (v == 0) { buf[n++] = '0'; return n; }
    char t[24]; size_t k = 0;
    while (v > 0) { t[k++] = (char)('0' + (v % 10u)); v /= 10u; }
    while (k > 0) buf[n++] = t[--k];
    return n;
}
static void buf_app(char *dst, size_t *pos, const char *s) { while (*s) dst[(*pos)++] = *s++; }
static void buf_u64(char *dst, size_t *pos, uint64_t v) { *pos += fmt_u64(dst + *pos, v); }

static void send_http(int status, const char *reason, const char *json, size_t jlen) {
    char hdr[256]; size_t p = 0;
    buf_app(hdr, &p, "HTTP/1.1 "); buf_u64(hdr, &p, (uint64_t)status);
    buf_app(hdr, &p, " "); buf_app(hdr, &p, reason);
    buf_app(hdr, &p, "\r\nContent-Type: application/json\r\nContent-Length: ");
    buf_u64(hdr, &p, (uint64_t)jlen);
    buf_app(hdr, &p, "\r\nConnection: close\r\n\r\n");
    sc3(SYS_write, 1, (long)hdr, (long)p);
    sc3(SYS_write, 1, (long)json, (long)jlen);
}

static int parse_imagesize(const uint8_t *b, size_t len, uint32_t *w, uint32_t *h) {
    static const uint8_t png_sig[8] = {0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a};
    if (len >= 24 && my_memeq(b, png_sig, 8) && my_memeq(b + 12, "IHDR", 4)) {
        *w = ((uint32_t)b[16]<<24)|((uint32_t)b[17]<<16)|((uint32_t)b[18]<<8)|b[19];
        *h = ((uint32_t)b[20]<<24)|((uint32_t)b[21]<<16)|((uint32_t)b[22]<<8)|b[23];
        return (*w > 0 && *h > 0);
    }
    if (len >= 10 && (my_memeq(b, "GIF87a", 6) || my_memeq(b, "GIF89a", 6))) {
        *w = (uint32_t)b[6] | ((uint32_t)b[7] << 8);
        *h = (uint32_t)b[8] | ((uint32_t)b[9] << 8);
        return (*w > 0 && *h > 0);
    }
    if (len >= 4 && b[0] == 0xff && b[1] == 0xd8) {
        size_t i = 2;
        while (i + 3 < len) {
            if (b[i] != 0xff) break;
            uint8_t mk = b[i + 1]; i += 2;
            if (mk == 0xd9 || mk == 0xda) break;
            if (i + 2 > len) break;
            uint16_t slen = (uint16_t)(((uint16_t)b[i] << 8) | b[i + 1]);
            if (slen < 2 || i + slen > len) break;
            if ((mk >= 0xc0 && mk <= 0xc3) || (mk >= 0xc5 && mk <= 0xc7) || (mk >= 0xc9 && mk <= 0xcb) || (mk >= 0xcd && mk <= 0xcf)) {
                if (slen < 7) break;
                *h = ((uint32_t)b[i + 3] << 8) | b[i + 4];
                *w = ((uint32_t)b[i + 5] << 8) | b[i + 6];
                return (*w > 0 && *h > 0);
            }
            i += slen;
        }
    }
    return 0;
}

static int parse_v4_slice(const char *s, size_t len, uint32_t *out) {
    if (len == 0) return 0;
    uint32_t n = 0; int parts = 0; size_t i = 0;
    while (i < len) {
        if (parts >= 4) return 0;
        size_t st = i;
        while (i < len && s[i] != '.') { if (s[i] < '0' || s[i] > '9') return 0; i++; }
        size_t pl = i - st;
        if (pl == 0 || pl > 3 || (pl > 1 && s[st] == '0')) return 0;
        uint32_t b = 0;
        for (size_t k = st; k < i; k++) b = b * 10u + (uint32_t)(s[k] - '0');
        if (b > 255u) return 0;
        n = (n << 8) | b; parts++;
        if (i < len && s[i] == '.') { i++; if (i == len) return 0; }
    }
    if (parts != 4) return 0;
    *out = n; return 1;
}
static int is_forb_v4(uint32_t n) {
    static const uint32_t bs[14] = {0x00000000u,0x0a000000u,0x64400000u,0x7f000000u,0xa9fe0000u,0xac100000u,0xc0000000u,0xc0000200u,0xc0a80000u,0xc6120000u,0xc6336400u,0xcb007100u,0xe0000000u,0xf0000000u};
    static const uint8_t ps[14] = {8,8,10,8,16,12,24,24,16,15,24,24,4,4};
    for (int i = 0; i < 14; i++) {
        uint32_t m = (~0u << (32 - ps[i]));
        if ((n & m) == (bs[i] & m)) return 1;
    }
    return 0;
}
static int hex_v(char c) {
    if (c>='0'&&c<='9') return c-'0';
    if (c>='a'&&c<='f') return c-'a'+10;
    if (c>='A'&&c<='F') return c-'A'+10;
    return -1;
}
static int push_v6g(const char *s, size_t len, uint8_t *out, size_t *ol) {
    size_t n = 0, i = 0;
    while (i < len) {
        size_t st = i; int dot = 0;
        while (i < len && s[i] != ':') { if (s[i] == '.') dot = 1; i++; }
        size_t gl = i - st; if (gl == 0) return 0;
        if (dot) {
            if (i != len) return 0;
            uint32_t v4 = 0; if (!parse_v4_slice(s+st, gl, &v4) || n+4>16) return 0;
            out[n++]=(uint8_t)(v4>>24); out[n++]=(uint8_t)(v4>>16); out[n++]=(uint8_t)(v4>>8); out[n++]=(uint8_t)v4;
        } else {
            if (gl > 4 || n+2>16) return 0;
            uint32_t v = 0;
            for (size_t k = st; k < i; k++) { int hv = hex_v(s[k]); if (hv < 0) return 0; v = (v<<4)|(uint32_t)hv; }
            out[n++]=(uint8_t)(v>>8); out[n++]=(uint8_t)v;
        }
        if (i < len && s[i] == ':') { i++; if (i == len) return 0; }
    }
    *ol = n; return 1;
}
static int is_forb_ip(const char *raw, size_t len) {
    if (len == 0) return 1;
    int col = 0; for (size_t i = 0; i < len; i++) if (raw[i] == ':') { col = 1; break; }
    if (!col) { uint32_t v4 = 0; return parse_v4_slice(raw, len, &v4) ? is_forb_v4(v4) : 1; }
    for (size_t i = 0; i < len; i++) if (raw[i] == '%') { len = i; break; }
    if (len == 0) return 1;
    int cp = -1;
    for (size_t i = 0; i+1 < len; i++) if (raw[i]==':' && raw[i+1]==':') { if (cp>=0) return 1; cp=(int)i; i++; }
    uint8_t b[16], hd[16], tl[16]; size_t hl=0, tlen=0;
    for (int i = 0; i < 16; i++) b[i] = 0;
    if (cp >= 0) {
        if (!push_v6g(raw, (size_t)cp, hd, &hl)) return 1;
        if (!push_v6g(raw+cp+2, len-(size_t)cp-2, tl, &tlen)) return 1;
        if (hl+tlen >= 16) return 1;
        for (size_t i = 0; i < hl; i++) b[i] = hd[i];
        for (size_t i = 0; i < tlen; i++) b[16-tlen+i] = tl[i];
    } else {
        if (!push_v6g(raw, len, b, &hl) || hl != 16) return 1;
    }
    int z12 = 1; for (int i = 0; i < 12; i++) if (b[i]) z12 = 0;
    if (z12 && b[12]==0 && b[13]==0 && b[14]==0 && (b[15]==0 || b[15]==1)) return 1;
    if (b[0]==0xfe && (b[1]&0xc0)==0x80) return 1;
    if ((b[0]&0xfe)==0xfc || b[0]==0xff) return 1;
    uint32_t last4 = ((uint32_t)b[12]<<24)|((uint32_t)b[13]<<16)|((uint32_t)b[14]<<8)|b[15];
    if (z12) return is_forb_v4(last4);
    int z10 = 1; for (int i = 0; i < 10; i++) if (b[i]) z10 = 0;
    if (z10 && b[10]==0xff && b[11]==0xff) return is_forb_v4(last4);
    if (b[0]==0x20 && b[1]==0x02) return is_forb_v4(((uint32_t)b[2]<<24)|((uint32_t)b[3]<<16)|((uint32_t)b[4]<<8)|b[5]);
    return 0;
}

static int parse_fee_split(const char *b, size_t len, uint64_t *to_fees, uint64_t *to_rev) {
    size_t col = len;
    for (size_t i = 0; i < len; i++) if (b[i] == ':') { col = i; break; }
    if (col == len || col + 1 >= len) return 0;
    uint64_t amt = 0;
    for (size_t i = col + 1; i < len; i++) {
        if (b[i] < '0' || b[i] > '9') return 0;
        amt = amt * 10u + (uint64_t)(b[i] - '0');
    }
    if (col == 5 && my_memeq(b, "gcoin", 5)) {
        *to_rev = amt / 6ULL; *to_fees = amt - *to_rev; return 1;
    }
    if (col == 6 && my_memeq(b, "stable", 6)) {
        *to_rev = amt / 5ULL; *to_fees = amt - *to_rev; return 1;
    }
    if (col == 4 && my_memeq(b, "demo", 4)) {
        *to_rev = 0; *to_fees = amt; return 1;
    }
    return 0;
}

static void handle_request(const uint8_t *req, size_t rlen) {
    size_t hdr_end = rlen;
    for (size_t i = 0; i + 3 < rlen; i++) {
        if (req[i]=='\r' && req[i+1]=='\n' && req[i+2]=='\r' && req[i+3]=='\n') { hdr_end = i + 4; break; }
    }
    const char *s = (const char *)req;
    size_t sp1 = 0; while (sp1 < hdr_end && s[sp1] != ' ') sp1++;
    size_t sp2 = sp1 + 1; while (sp2 < hdr_end && s[sp2] != ' ') sp2++;
    if (sp1 == 0 || sp2 <= sp1 + 1 || sp2 >= hdr_end) {
        static const char e[] = "{\"ok\":false,\"error\":\"bad_request\"}";
        send_http(400, "Bad Request", e, sizeof(e)-1); return;
    }
    const char *meth = s, *path = s + sp1 + 1;
    size_t mlen = sp1, plen = sp2 - (sp1 + 1);
    const uint8_t *body = req + hdr_end;
    size_t blen = (hdr_end <= rlen) ? (rlen - hdr_end) : 0;

    if (mlen == 3 && my_memeq(meth, "GET", 3) && plen == 7 && my_memeq(path, "/health", 7)) {
        static const char ok[] = "{\"ok\":true,\"service\":\"greenchat-native-guard\",\"runtime\":\"gs-elf\"}";
        send_http(200, "OK", ok, sizeof(ok)-1); return;
    }
    if (mlen == 4 && my_memeq(meth, "POST", 4) && plen == 13 && my_memeq(path, "/v1/imagesize", 13)) {
        uint32_t w = 0, h = 0;
        if (!parse_imagesize(body, blen, &w, &h)) {
            static const char e[] = "{\"ok\":false,\"error\":\"invalid_image\"}";
            send_http(422, "Unprocessable Entity", e, sizeof(e)-1); return;
        }
        char j[128]; size_t p = 0;
        buf_app(j, &p, "{\"ok\":true,\"width\":"); buf_u64(j, &p, w);
        buf_app(j, &p, ",\"height\":"); buf_u64(j, &p, h); buf_app(j, &p, "}");
        send_http(200, "OK", j, p); return;
    }
    if (mlen == 4 && my_memeq(meth, "POST", 4) && plen == 12 && my_memeq(path, "/v1/netguard", 12)) {
        int forb = is_forb_ip((const char *)body, blen);
        const char *j = forb ? "{\"forbidden\":true}" : "{\"forbidden\":false}";
        send_http(200, "OK", j, my_strlen(j)); return;
    }
    if (mlen == 4 && my_memeq(meth, "POST", 4) && plen == 13 && my_memeq(path, "/v1/fee-split", 13)) {
        uint64_t f = 0, r = 0;
        if (!parse_fee_split((const char *)body, blen, &f, &r)) {
            static const char e[] = "{\"ok\":false,\"error\":\"bad_fee_split\"}";
            send_http(400, "Bad Request", e, sizeof(e)-1); return;
        }
        char j[128]; size_t p = 0;
        buf_app(j, &p, "{\"toFees\":"); buf_u64(j, &p, f);
        buf_app(j, &p, ",\"toRevenue\":"); buf_u64(j, &p, r); buf_app(j, &p, "}");
        send_http(200, "OK", j, p); return;
    }
    static const char nf[] = "{\"ok\":false,\"error\":\"not_found\"}";
    send_http(404, "Not Found", nf, sizeof(nf)-1);
}

static int run_selftest(void) {
    uint64_t f = 0, r = 0;
    int ok = 0;
    if (parse_fee_split("gcoin:1500000", 13, &f, &r) && f == 1250000 && r == 250000) ok++;
    if (parse_fee_split("stable:1000000", 14, &f, &r) && f == 800000 && r == 200000) ok++;
    if (parse_fee_split("demo:999999", 11, &f, &r) && f == 999999 && r == 0) ok++;
    if (is_forb_ip("127.0.0.1", 9) == 1 && is_forb_ip("8.8.8.8", 7) == 0) ok++;
    if (ok == 4) { write_str(1, "SELFTEST_OK=4/4\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    static uint8_t req[16384];
    if (argc >= 2) {
        if (my_streq(argv[1], "--selftest")) return run_selftest();
        return 2;
    }
    size_t total = 0;
    while (total < sizeof(req)) {
        long r = sc3(SYS_read, 0, (long)(req + total), (long)(sizeof(req) - total));
        if (r <= 0) break;
        total += (size_t)r;
    }
    if (total == 0) return 2;
    handle_request(req, total);
    return 0;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
