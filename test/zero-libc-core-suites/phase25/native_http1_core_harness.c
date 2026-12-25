#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN  4096

/* Status codes aligned with test/native-http1.test.mjs */
#define ST_INCOMPLETE   0
#define ST_OK           1
#define ST_INVALID      2
#define ST_OVERFLOW     6

typedef struct {
    uint32_t status;
    uint32_t consumed;
    uint32_t header_end;
    uint32_t body_len;
    uint32_t method_start;
    uint32_t method_len;
    uint32_t target_start;
    uint32_t target_len;
    uint32_t minor;
    uint32_t headers;
    uint32_t trailers;
    uint32_t has_length;
    uint32_t content_length;
    uint32_t has_transfer;
    uint32_t hosts;
    uint32_t body_hash; /* FNV-1a 32-bit of decoded body bytes; 0 when body_len == 0 */
} HttpObs;

static uint8_t g_in[MAX_IN];

static void print_fd(int fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) gs_sys_write_all(fd, s, n);
}

static int str_eq(const char *a, const char *b) {
    uint64_t i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static uint64_t read_all_stdin(void) {
    uint64_t total = 0;
    for (;;) {
        if (total >= MAX_IN) gs_sys_exit_group(3);
        int64_t r = gs_sys_read(0, g_in + total, MAX_IN - total);
        if (r < 0) gs_sys_exit_group(2);
        if (r == 0) break;
        total += (uint64_t)r;
    }
    return total;
}

static void store_u32_le(uint8_t *p, uint32_t v) {
    p[0] = (uint8_t)(v & 0xffU);
    p[1] = (uint8_t)((v >> 8) & 0xffU);
    p[2] = (uint8_t)((v >> 16) & 0xffU);
    p[3] = (uint8_t)((v >> 24) & 0xffU);
}

static int is_tchar(uint8_t c) {
    if ((c >= '0' && c <= '9') || (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z')) return 1;
    switch (c) {
        case '!': case '#': case '$': case '%': case '&': case '\'': case '*':
        case '+': case '-': case '.': case '^': case '_': case '`': case '|': case '~':
            return 1;
        default:
            return 0;
    }
}

static int is_ows(uint8_t c) {
    return c == ' ' || c == '\t';
}

static int is_ctl_bad(uint8_t c) {
    return (c < 0x20 && c != '\t') || c == 0x7f;
}

static uint8_t to_lower(uint8_t c) {
    return (c >= 'A' && c <= 'Z') ? (uint8_t)(c + 32) : c;
}

static int eq_ci(const uint8_t *s, uint32_t len, const char *lit) {
    uint32_t i = 0;
    while (lit[i] != 0) {
        if (i >= len) return 0;
        if (to_lower(s[i]) != (uint8_t)lit[i]) return 0;
        i++;
    }
    return i == len;
}

static int hex_val(uint8_t c) {
    if (c >= '0' && c <= '9') return (int)(c - '0');
    if (c >= 'a' && c <= 'f') return (int)(c - 'a' + 10);
    if (c >= 'A' && c <= 'F') return (int)(c - 'A' + 10);
    return -1;
}

static uint32_t fnv32_update(uint32_t h, uint8_t b) {
    h ^= (uint32_t)b;
    h *= 16777619U;
    return h;
}

static void zero_obs(HttpObs *o, uint32_t status) {
    o->status = status;
    o->consumed = 0;
    o->header_end = 0;
    o->body_len = 0;
    o->method_start = 0;
    o->method_len = 0;
    o->target_start = 0;
    o->target_len = 0;
    o->minor = 0;
    o->headers = 0;
    o->trailers = 0;
    o->has_length = 0;
    o->content_length = 0;
    o->has_transfer = 0;
    o->hosts = 0;
    o->body_hash = 0;
}

/* Parse comma-separated Content-Length value list; returns ST_OK, ST_INVALID, or ST_OVERFLOW */
static uint32_t parse_cl_value(const uint8_t *v, uint32_t len, uint32_t *out_cl, uint32_t *has_cl) {
    uint32_t pos = 0;
    int saw_any = 0;
    for (;;) {
        while (pos < len && is_ows(v[pos])) pos++;
        if (pos >= len) return ST_INVALID;
        if (v[pos] < '0' || v[pos] > '9') return ST_INVALID;
        uint64_t acc = 0;
        int overflow = 0;
        while (pos < len && v[pos] >= '0' && v[pos] <= '9') {
            uint64_t d = (uint64_t)(v[pos] - '0');
            if (acc > 0xffffffffULL) {
                overflow = 1;
            } else {
                acc = acc * 10ULL + d;
                if (acc > 0xffffffffULL) overflow = 1;
            }
            pos++;
        }
        if (overflow) return ST_OVERFLOW;
        while (pos < len && is_ows(v[pos])) pos++;
        if (*has_cl && *out_cl != (uint32_t)acc) return ST_INVALID;
        *out_cl = (uint32_t)acc;
        *has_cl = 1;
        saw_any = 1;
        if (pos == len) break;
        if (v[pos] != ',') return ST_INVALID;
        pos++;
    }
    return saw_any ? ST_OK : ST_INVALID;
}

static void parse_http1(const uint8_t *buf, uint32_t len, HttpObs *o) {
    zero_obs(o, ST_INCOMPLETE);
    uint32_t pos = 0;

    /* Allow leading empty CRLF lines */
    while (pos + 1 < len && buf[pos] == '\r' && buf[pos + 1] == '\n') {
        pos += 2;
    }
    if (pos >= len) return;

    /* Find request line CRLF */
    uint32_t rl_start = pos;
    uint32_t rl_end = 0;
    int found_rl = 0;
    for (uint32_t i = rl_start; i < len; i++) {
        if (buf[i] == '\r') {
            if (i + 1 >= len) return;
            if (buf[i + 1] != '\n') { zero_obs(o, ST_INVALID); return; }
            rl_end = i;
            found_rl = 1;
            break;
        }
        if (buf[i] == '\n') { zero_obs(o, ST_INVALID); return; }
    }
    if (!found_rl) return;

    /* METHOD SP TARGET SP HTTP/1.(0|1) */
    uint32_t sp1 = rl_start;
    while (sp1 < rl_end && buf[sp1] != ' ') {
        if (!is_tchar(buf[sp1])) { zero_obs(o, ST_INVALID); return; }
        sp1++;
    }
    if (sp1 == rl_start || sp1 >= rl_end) { zero_obs(o, ST_INVALID); return; }
    o->method_start = rl_start;
    o->method_len = sp1 - rl_start;

    uint32_t t_start = sp1 + 1;
    uint32_t sp2 = t_start;
    while (sp2 < rl_end && buf[sp2] != ' ') {
        if (buf[sp2] < 0x21 || buf[sp2] == 0x7f) { zero_obs(o, ST_INVALID); return; }
        sp2++;
    }
    if (sp2 == t_start || sp2 >= rl_end) { zero_obs(o, ST_INVALID); return; }
    o->target_start = t_start;
    o->target_len = sp2 - t_start;

    uint32_t v_start = sp2 + 1;
    if (rl_end - v_start != 8) { zero_obs(o, ST_INVALID); return; }
    if (buf[v_start] != 'H' || buf[v_start+1] != 'T' || buf[v_start+2] != 'T' ||
        buf[v_start+3] != 'P' || buf[v_start+4] != '/' || buf[v_start+5] != '1' ||
        buf[v_start+6] != '.') {
        zero_obs(o, ST_INVALID);
        return;
    }
    if (buf[v_start+7] == '0') o->minor = 0;
    else if (buf[v_start+7] == '1') o->minor = 1;
    else { zero_obs(o, ST_INVALID); return; }

    pos = rl_end + 2;

    /* Headers */
    for (;;) {
        if (pos >= len) { zero_obs(o, ST_INCOMPLETE); return; }
        if (buf[pos] == '\r') {
            if (pos + 1 >= len) { zero_obs(o, ST_INCOMPLETE); return; }
            if (buf[pos + 1] != '\n') { zero_obs(o, ST_INVALID); return; }
            pos += 2;
            break;
        }
        if (buf[pos] == '\n') { zero_obs(o, ST_INVALID); return; }
        if (is_ows(buf[pos])) { zero_obs(o, ST_INVALID); return; } /* obs-fold / leading WS */

        uint32_t h_end = 0;
        int found_h = 0;
        for (uint32_t i = pos; i < len; i++) {
            if (buf[i] == '\r') {
                if (i + 1 >= len) { zero_obs(o, ST_INCOMPLETE); return; }
                if (buf[i + 1] != '\n') { zero_obs(o, ST_INVALID); return; }
                h_end = i;
                found_h = 1;
                break;
            }
            if (buf[i] == '\n') { zero_obs(o, ST_INVALID); return; }
        }
        if (!found_h) { zero_obs(o, ST_INCOMPLETE); return; }

        uint32_t colon = pos;
        while (colon < h_end && buf[colon] != ':') {
            if (!is_tchar(buf[colon])) { zero_obs(o, ST_INVALID); return; }
            colon++;
        }
        if (colon == pos || colon >= h_end) { zero_obs(o, ST_INVALID); return; }

        uint32_t name_len = colon - pos;
        uint32_t v0 = colon + 1;
        uint32_t v1 = h_end;
        for (uint32_t i = v0; i < v1; i++) {
            if (is_ctl_bad(buf[i])) { zero_obs(o, ST_INVALID); return; }
        }
        while (v0 < v1 && is_ows(buf[v0])) v0++;
        while (v1 > v0 && is_ows(buf[v1 - 1])) v1--;
        uint32_t val_len = v1 - v0;

        o->headers++;
        if (eq_ci(buf + pos, name_len, "host")) {
            o->hosts++;
            if (o->hosts > 1) { zero_obs(o, ST_INVALID); return; }
        } else if (eq_ci(buf + pos, name_len, "content-length")) {
            uint32_t rc = parse_cl_value(buf + v0, val_len, &o->content_length, &o->has_length);
            if (rc != ST_OK) { zero_obs(o, rc); return; }
        } else if (eq_ci(buf + pos, name_len, "transfer-encoding")) {
            if (o->has_transfer) { zero_obs(o, ST_INVALID); return; }
            if (!eq_ci(buf + v0, val_len, "chunked")) { zero_obs(o, ST_INVALID); return; }
            o->has_transfer = 1;
        }
        pos = h_end + 2;
    }

    if (o->minor == 1 && o->hosts != 1) { zero_obs(o, ST_INVALID); return; }
    if (o->has_length && o->has_transfer) { zero_obs(o, ST_INVALID); return; }

    o->header_end = pos;

    if (o->has_transfer) {
        uint32_t h = 2166136261U;
        uint32_t body_len = 0;
        for (;;) {
            uint32_t line_end = 0;
            int found_l = 0;
            for (uint32_t i = pos; i < len; i++) {
                if (buf[i] == '\r') {
                    if (i + 1 >= len) { zero_obs(o, ST_INCOMPLETE); return; }
                    if (buf[i + 1] != '\n') { zero_obs(o, ST_INVALID); return; }
                    line_end = i;
                    found_l = 1;
                    break;
                }
                if (buf[i] == '\n') { zero_obs(o, ST_INVALID); return; }
            }
            if (!found_l) { zero_obs(o, ST_INCOMPLETE); return; }

            uint32_t p = pos;
            uint64_t chunk_sz = 0;
            int digits = 0;
            while (p < line_end) {
                int hv = hex_val(buf[p]);
                if (hv < 0) break;
                chunk_sz = (chunk_sz << 4) | (uint64_t)hv;
                if (chunk_sz > 0xffffffffULL) { zero_obs(o, ST_OVERFLOW); return; }
                digits++;
                p++;
            }
            if (digits == 0) { zero_obs(o, ST_INVALID); return; }
            if (p < line_end && buf[p] != ';' && !is_ows(buf[p])) {
                zero_obs(o, ST_INVALID);
                return;
            }
            pos = line_end + 2;
            if (chunk_sz == 0) {
                /* Trailers until empty CRLF */
                for (;;) {
                    if (pos >= len) { zero_obs(o, ST_INCOMPLETE); return; }
                    if (buf[pos] == '\r') {
                        if (pos + 1 >= len) { zero_obs(o, ST_INCOMPLETE); return; }
                        if (buf[pos + 1] != '\n') { zero_obs(o, ST_INVALID); return; }
                        pos += 2;
                        break;
                    }
                    uint32_t t_end = 0;
                    int found_t = 0;
                    for (uint32_t i = pos; i < len; i++) {
                        if (buf[i] == '\r') {
                            if (i + 1 >= len) { zero_obs(o, ST_INCOMPLETE); return; }
                            if (buf[i + 1] != '\n') { zero_obs(o, ST_INVALID); return; }
                            t_end = i;
                            found_t = 1;
                            break;
                        }
                        if (buf[i] == '\n') { zero_obs(o, ST_INVALID); return; }
                    }
                    if (!found_t) { zero_obs(o, ST_INCOMPLETE); return; }
                    o->trailers++;
                    pos = t_end + 2;
                }
                break;
            }
            if (pos + chunk_sz + 2 > len) { zero_obs(o, ST_INCOMPLETE); return; }
            for (uint32_t i = 0; i < (uint32_t)chunk_sz; i++) {
                h = fnv32_update(h, buf[pos + i]);
            }
            body_len += (uint32_t)chunk_sz;
            pos += (uint32_t)chunk_sz;
            if (buf[pos] != '\r' || buf[pos + 1] != '\n') { zero_obs(o, ST_INVALID); return; }
            pos += 2;
        }
        o->status = ST_OK;
        o->consumed = pos;
        o->body_len = body_len;
        o->body_hash = body_len > 0 ? h : 0;
        return;
    }

    if (o->has_length) {
        if ((uint64_t)pos + (uint64_t)o->content_length > (uint64_t)len) {
            zero_obs(o, ST_INCOMPLETE);
            return;
        }
        uint32_t h = 2166136261U;
        for (uint32_t i = 0; i < o->content_length; i++) {
            h = fnv32_update(h, buf[pos + i]);
        }
        o->status = ST_OK;
        o->consumed = pos + o->content_length;
        o->body_len = o->content_length;
        o->body_hash = o->content_length > 0 ? h : 0;
        return;
    }

    o->status = ST_OK;
    o->consumed = pos;
    o->body_len = 0;
    o->body_hash = 0;
}

static int run_selftest(void) {
    HttpObs o;
    const char *r1 = "GET / HTTP/1.1\r\nHost: local\r\n\r\n";
    parse_http1((const uint8_t *)r1, (uint32_t)gs_cstr_len(r1), &o);
    if (o.status != ST_OK || o.consumed != (uint32_t)gs_cstr_len(r1) || o.minor != 1 || o.hosts != 1) return 1;

    const char *r2 = "POST /echo HTTP/1.1\r\nHost: local\r\nContent-Length: 5, 05\r\n\r\nhelloGET /next HTTP/1.1\r\nHost: x\r\n\r\n";
    parse_http1((const uint8_t *)r2, (uint32_t)gs_cstr_len(r2), &o);
    if (o.status != ST_OK || o.body_len != 5 || o.consumed != o.header_end + 5) return 2;

    const char *r3 = "POST /c HTTP/1.1\r\nHost: local\r\nTransfer-Encoding: ChUnKeD\r\n\r\n2\r\nhe\r\n3;ext=1\r\nllo\r\n0\r\nX-T: 1\r\n\r\n";
    parse_http1((const uint8_t *)r3, (uint32_t)gs_cstr_len(r3), &o);
    if (o.status != ST_OK || o.body_len != 5 || o.trailers != 1) return 3;

    const char *r4 = "GET / HTTP/1.1\r\n\r\n";
    parse_http1((const uint8_t *)r4, (uint32_t)gs_cstr_len(r4), &o);
    if (o.status != ST_INVALID || o.consumed != 0) return 4;

    const char *r5 = "POST / HTTP/1.1\r\nHost: local\r\nContent-Length: 4294967296\r\n\r\n";
    parse_http1((const uint8_t *)r5, (uint32_t)gs_cstr_len(r5), &o);
    if (o.status != ST_OVERFLOW || o.consumed != 0) return 5;

    const char *r6 = "POST / HTTP/1.1\r\nHost: local\r\nTransfer-Encoding: chunked, gzip\r\n\r\n";
    parse_http1((const uint8_t *)r6, (uint32_t)gs_cstr_len(r6), &o);
    if (o.status != ST_INVALID || o.consumed != 0) return 6;

    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && str_eq(argv[1], "--selftest")) {
        int rc = run_selftest();
        if (rc != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            return rc;
        }
        print_fd(1, "SELFTEST_PASS\n");
        return 0;
    }
    if (argc != 1) {
        return 4;
    }

    uint64_t n = read_all_stdin();
    if (n == 0) {
        return 3;
    }

    HttpObs o;
    parse_http1(g_in, (uint32_t)n, &o);
    uint8_t out[64];
    store_u32_le(out + 0,  o.status);
    store_u32_le(out + 4,  o.consumed);
    store_u32_le(out + 8,  o.header_end);
    store_u32_le(out + 12, o.body_len);
    store_u32_le(out + 16, o.method_start);
    store_u32_le(out + 20, o.method_len);
    store_u32_le(out + 24, o.target_start);
    store_u32_le(out + 28, o.target_len);
    store_u32_le(out + 32, o.minor);
    store_u32_le(out + 36, o.headers);
    store_u32_le(out + 40, o.trailers);
    store_u32_le(out + 44, o.has_length);
    store_u32_le(out + 48, o.content_length);
    store_u32_le(out + 52, o.has_transfer);
    store_u32_le(out + 56, o.hosts);
    store_u32_le(out + 60, o.body_hash);
    if (gs_sys_write_all(1, out, 64) < 0) return 2;
    return 0;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "    xor %rbp, %rbp\n"
    "    mov (%rsp), %rdi\n"
    "    lea 8(%rsp), %rsi\n"
    "    and $-16, %rsp\n"
    "    call gs_main\n"
    "    mov %rax, %rdi\n"
    "    call gs_sys_exit_group\n"
);
