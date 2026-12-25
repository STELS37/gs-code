/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-greenchat-guard-hub.mjs
 * 11-route HTTP/1.1 Guard Hub stdio core.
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

static int parse_u64_fields(const char *s, size_t len, char sep, uint64_t *out, int count) {
    int idx = 0; size_t i = 0;
    while (idx < count) {
        if (i >= len) return 0;
        uint64_t v = 0; int any = 0;
        while (i < len && s[i] != sep) {
            if (s[i] < '0' || s[i] > '9') return 0;
            v = v * 10ULL + (uint64_t)(s[i] - '0');
            any = 1; i++;
        }
        if (!any) return 0;
        out[idx++] = v;
        if (idx < count) {
            if (i >= len || s[i] != sep) return 0;
            i++;
        }
    }
    return i == len;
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
    return 0;
}

static int parse_v4(const char *s, size_t len, uint32_t *out) {
    uint32_t n = 0; int parts = 0; size_t i = 0;
    while (i < len) {
        if (parts >= 4) return 0;
        size_t st = i;
        while (i < len && s[i] != '.') { if (s[i]<'0'||s[i]>'9') return 0; i++; }
        size_t pl = i - st; if (pl==0||pl>3||(pl>1&&s[st]=='0')) return 0;
        uint32_t b = 0; for (size_t k=st;k<i;k++) b = b*10u + (uint32_t)(s[k]-'0');
        if (b > 255u) return 0;
        n = (n<<8)|b; parts++;
        if (i < len && s[i]=='.') { i++; if (i==len) return 0; }
    }
    if (parts != 4) return 0;
    *out = n; return 1;
}
static int is_forb_v4(uint32_t n) {
    static const uint32_t bs[14] = {0x00000000u,0x0a000000u,0x64400000u,0x7f000000u,0xa9fe0000u,0xac100000u,0xc0000000u,0xc0000200u,0xc0a80000u,0xc6120000u,0xc6336400u,0xcb007100u,0xe0000000u,0xf0000000u};
    static const uint8_t ps[14] = {8,8,10,8,16,12,24,24,16,15,24,24,4,4};
    for (int i = 0; i < 14; i++) { uint32_t m = (~0u << (32 - ps[i])); if ((n&m)==(bs[i]&m)) return 1; }
    return 0;
}
static int is_forb_ip(const char *s, size_t len) {
    if (len == 0) return 1;
    int col = 0; for (size_t i=0;i<len;i++) if (s[i]==':') { col=1; break; }
    if (!col) { uint32_t v4=0; return parse_v4(s, len, &v4) ? is_forb_v4(v4) : 1; }
    if (len >= 7 && my_memeq(s, "::ffff:", 7)) {
        uint32_t v4=0; return parse_v4(s+7, len-7, &v4) ? is_forb_v4(v4) : 1;
    }
    return 0;
}

static void handle_req(const uint8_t *req, size_t rlen) {
    size_t hdr_end = rlen;
    for (size_t i = 0; i+3 < rlen; i++)
        if (req[i]=='\r'&&req[i+1]=='\n'&&req[i+2]=='\r'&&req[i+3]=='\n') { hdr_end=i+4; break; }
    const char *s = (const char *)req;
    size_t sp1=0; while (sp1<hdr_end && s[sp1]!=' ') sp1++;
    size_t sp2=sp1+1; while (sp2<hdr_end && s[sp2]!=' ') sp2++;
    if (sp1==0 || sp2<=sp1+1 || sp2>=hdr_end) {
        static const char e[] = "{\"ok\":false,\"error\":\"bad_request\"}";
        send_http(400, "Bad Request", e, sizeof(e)-1); return;
    }
    const char *meth = s, *path = s + sp1 + 1;
    size_t mlen = sp1, plen = sp2 - (sp1 + 1);
    const uint8_t *body = req + hdr_end;
    const char *bs = (const char *)body;
    size_t blen = (hdr_end <= rlen) ? (rlen - hdr_end) : 0;
    char j[256]; size_t p = 0;

    if (mlen==3 && my_memeq(meth,"GET",3) && plen==7 && my_memeq(path,"/health",7)) {
        static const char ok[] = "{\"ok\":true,\"service\":\"greenchat-guard-hub\",\"version\":2,\"routes\":11,\"runtime\":\"gs-elf\"}";
        send_http(200, "OK", ok, sizeof(ok)-1); return;
    }
    if (mlen==4 && my_memeq(meth,"POST",4) && plen==13 && my_memeq(path,"/v1/imagesize",13)) {
        uint32_t w=0, h=0;
        if (!parse_imagesize(body, blen, &w, &h)) {
            static const char e[] = "{\"ok\":false,\"error\":\"invalid_image\"}";
            send_http(422, "Unprocessable Entity", e, sizeof(e)-1); return;
        }
        buf_app(j,&p,"{\"ok\":true,\"width\":"); buf_u64(j,&p,w); buf_app(j,&p,",\"height\":"); buf_u64(j,&p,h); buf_app(j,&p,"}");
        send_http(200,"OK",j,p); return;
    }
    if (mlen==4 && my_memeq(meth,"POST",4) && plen==12 && my_memeq(path,"/v1/netguard",12)) {
        const char *o = is_forb_ip(bs, blen) ? "{\"forbidden\":true}" : "{\"forbidden\":false}";
        send_http(200,"OK",o,my_strlen(o)); return;
    }
    if (mlen==4 && my_memeq(meth,"POST",4) && plen==13 && my_memeq(path,"/v1/fee-split",13)) {
        size_t col=blen; for (size_t i=0;i<blen;i++) if (bs[i]==':') { col=i; break; }
        uint64_t amt=0;
        if (col==blen || !parse_u64_fields(bs+col+1, blen-col-1, ':', &amt, 1)) {
            static const char e[]="{\"ok\":false}"; send_http(400,"Bad Request",e,sizeof(e)-1); return;
        }
        uint64_t rev=0;
        if (col==5 && my_memeq(bs,"gcoin",5)) rev=amt/6ULL;
        else if (col==6 && my_memeq(bs,"stable",6)) rev=amt/5ULL;
        else if (col==4 && my_memeq(bs,"demo",4)) rev=0;
        else { static const char e[]="{\"ok\":false}"; send_http(400,"Bad Request",e,sizeof(e)-1); return; }
        buf_app(j,&p,"{\"toFees\":"); buf_u64(j,&p,amt-rev); buf_app(j,&p,",\"toRevenue\":"); buf_u64(j,&p,rev); buf_app(j,&p,"}");
        send_http(200,"OK",j,p); return;
    }
    if (mlen==4 && my_memeq(meth,"POST",4) && plen==21 && my_memeq(path,"/v1/yield-eligibility",21)) {
        uint64_t a[5];
        if (!parse_u64_fields(bs, blen, ':', a, 5)) { static const char e[]="{\"ok\":false}"; send_http(400,"Bad Request",e,sizeof(e)-1); return; }
        uint64_t bal=a[0], minb=a[1], days=a[2], kyc=a[3], susp=a[4];
        int elig=0, tier=0, reason=0;
        if (susp) reason=1;
        else if (kyc<1) reason=2;
        else if (bal<minb) reason=3;
        else { elig=1; tier = (days>=90 && kyc>=2) ? 3 : ((days>=30) ? 2 : 1); }
        buf_app(j,&p,"{\"eligible\":"); buf_app(j,&p,elig?"true":"false");
        buf_app(j,&p,",\"tier\":"); buf_u64(j,&p,(uint64_t)tier);
        buf_app(j,&p,",\"reason\":"); buf_u64(j,&p,(uint64_t)reason); buf_app(j,&p,"}");
        send_http(200,"OK",j,p); return;
    }
    if (mlen==4 && my_memeq(meth,"POST",4) && plen==12 && my_memeq(path,"/v1/evm-fees",12)) {
        uint64_t a[5];
        if (!parse_u64_fields(bs, blen, ':', a, 5)) { static const char e[]="{\"ok\":false}"; send_http(400,"Bad Request",e,sizeof(e)-1); return; }
        uint64_t base=a[0], maxf=a[1], prio=a[2], gas=a[3], bal=a[4];
        if (maxf < base || maxf < prio) {
            static const char e[]="{\"ok\":false,\"effectiveGasPrice\":0,\"maxCost\":0}";
            send_http(200,"OK",e,sizeof(e)-1); return;
        }
        uint64_t eff = (base + prio < maxf) ? (base + prio) : maxf;
        uint64_t cost = maxf * gas;
        int ok = (cost <= bal);
        buf_app(j,&p,"{\"ok\":"); buf_app(j,&p,ok?"true":"false");
        buf_app(j,&p,",\"effectiveGasPrice\":"); buf_u64(j,&p,eff);
        buf_app(j,&p,",\"maxCost\":"); buf_u64(j,&p,cost); buf_app(j,&p,"}");
        send_http(200,"OK",j,p); return;
    }
    if (mlen==4 && my_memeq(meth,"POST",4) && plen==19 && my_memeq(path,"/v1/economic-policy",19)) {
        uint64_t a[4];
        if (!parse_u64_fields(bs, blen, ':', a, 4)) { static const char e[]="{\"ok\":false}"; send_http(400,"Bad Request",e,sizeof(e)-1); return; }
        int par = (a[0] == a[1]);
        uint64_t fee = par ? 0ULL : ((a[2] * a[3]) / 10000ULL);
        uint64_t net = a[2] - fee;
        buf_app(j,&p,"{\"parSwap\":"); buf_app(j,&p,par?"true":"false");
        buf_app(j,&p,",\"fee\":"); buf_u64(j,&p,fee);
        buf_app(j,&p,",\"net\":"); buf_u64(j,&p,net); buf_app(j,&p,"}");
        send_http(200,"OK",j,p); return;
    }
    if (mlen==4 && my_memeq(meth,"POST",4) && plen==16 && my_memeq(path,"/v1/social-media",16)) {
        uint64_t a[5];
        if (!parse_u64_fields(bs, blen, ':', a, 5)) { static const char e[]="{\"ok\":false}"; send_http(400,"Bad Request",e,sizeof(e)-1); return; }
        uint64_t w=a[1], h=a[2];
        int aspect_ok = (w>0 && h>0 && w*16 >= h*4 && h*16 >= w*4);
        int ok = aspect_ok && a[3] <= 60000 && a[4] <= 50000000;
        buf_app(j,&p,"{\"ok\":"); buf_app(j,&p,ok?"true":"false");
        buf_app(j,&p,",\"aspectOk\":"); buf_app(j,&p,aspect_ok?"true":"false"); buf_app(j,&p,"}");
        send_http(200,"OK",j,p); return;
    }
    if (mlen==4 && my_memeq(meth,"POST",4) && plen==19 && my_memeq(path,"/v1/conference-auth",19)) {
        size_t bar=blen; for (size_t i=0;i<blen;i++) if (bs[i]=='|') { bar=i; break; }
        uint64_t ttl=0;
        if (bar==blen || !parse_u64_fields(bs+bar+1, blen-bar-1, '|', &ttl, 1)) {
            static const char e[]="{\"ok\":false}"; send_http(400,"Bad Request",e,sizeof(e)-1); return;
        }
        int allowed = (bar>=17 && my_memeq(bs,"https://meet.greenchat.cc",25<=bar?25:bar) && bar==25) ||
                      (bar>=16 && my_memeq(bs,"http://localhost",16));
        uint64_t cl = (ttl < 30) ? 30 : ((ttl > 3600) ? 3600 : ttl);
        buf_app(j,&p,"{\"allowed\":"); buf_app(j,&p,allowed?"true":"false");
        buf_app(j,&p,",\"ttlClamped\":"); buf_u64(j,&p,cl); buf_app(j,&p,"}");
        send_http(200,"OK",j,p); return;
    }
    if (mlen==4 && my_memeq(meth,"POST",4) && plen==17 && my_memeq(path,"/v1/sanitize-text",17)) {
        int flagged=0;
        for (size_t i=0;i<blen;i++) {
            uint8_t c = body[i];
            if (c < 0x20 || c == 0x7f) flagged++;
            else if (c==0xe2 && i+2<blen && body[i+1]==0x80 && body[i+2]==0xae) { flagged++; i+=2; }
        }
        buf_app(j,&p,"{\"clean\":"); buf_app(j,&p,flagged==0?"true":"false");
        buf_app(j,&p,",\"flagged\":"); buf_u64(j,&p,(uint64_t)flagged);
        buf_app(j,&p,",\"len\":"); buf_u64(j,&p,(uint64_t)blen); buf_app(j,&p,"}");
        send_http(200,"OK",j,p); return;
    }
    if (mlen==4 && my_memeq(meth,"POST",4) && plen==15 && my_memeq(path,"/v1/offgrid-key",15)) {
        size_t bar=blen; for (size_t i=0;i<blen;i++) if (bs[i]=='|') { bar=i; break; }
        uint64_t ttl=0;
        int ok = 0;
        if (bar < blen && parse_u64_fields(bs+bar+1, blen-bar-1, '|', &ttl, 1)) {
            ok = (bar >= 8 && bar <= 64 && ttl >= 60 && ttl <= 604800);
        }
        const char *o = ok ? "{\"valid\":true}" : "{\"valid\":false}";
        send_http(200,"OK",o,my_strlen(o)); return;
    }
    static const char nf[] = "{\"ok\":false,\"error\":\"not_found\"}";
    send_http(404,"Not Found",nf,sizeof(nf)-1);
}

static int run_selftest(void) {
    int ok = 0;
    uint64_t a[5];
    if (parse_u64_fields("5000:1000:90:2:0", 16, ':', a, 5) && a[0]==5000 && a[4]==0) ok++;
    if (is_forb_ip("169.254.169.254", 15) == 1 && is_forb_ip("8.8.8.8", 7) == 0) ok++;
    if (is_forb_ip("::ffff:10.0.0.1", 15) == 1) ok++;
    if (ok == 3) { write_str(1, "SELFTEST_OK=3/3\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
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
    handle_req(req, total);
    return 0;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
