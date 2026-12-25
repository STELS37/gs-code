/*
 * gs_http_probe.c — Deterministic zero-libc ELF64 HTTP/1.1 local probe.
 * Direct Linux x86_64 syscalls only (INTERP=0 DYNAMIC=0 NEEDED=0).
 *
 * Exit codes:
 *   0  OK (status matched and optional --expect-body matched)
 *   1  usage / invalid arguments / unsupported URL scheme
 *   2  socket setup error
 *   3  connect refused / unreachable / network error
 *   4  connect or I/O timeout
 *   5  send/recv or malformed HTTP response error
 *   6  HTTP status mismatch
 *   7  expected body substring not found
 *   8  response buffer overflow (body truncated before match/print)
 */

typedef unsigned char      u8;
typedef unsigned short     u16;
typedef unsigned int       u32;
typedef unsigned long      u64;
typedef signed long        i64;
typedef signed int         i32;

/* x86_64 Linux syscall numbers */
#define SYS_read          0
#define SYS_write         1
#define SYS_close         3
#define SYS_poll          7
#define SYS_nanosleep     35
#define SYS_socket        41
#define SYS_connect       42
#define SYS_accept        43
#define SYS_sendto        44
#define SYS_recvfrom      45
#define SYS_bind          49
#define SYS_listen        50
#define SYS_getsockname   51
#define SYS_setsockopt    54
#define SYS_getsockopt    55
#define SYS_fork          57
#define SYS_exit          60
#define SYS_wait4         61
#define SYS_fcntl         72
#define SYS_clock_gettime 228
#define SYS_exit_group    231

#define CLOCK_MONOTONIC   1

#define AF_INET           2
#define AF_INET6          10
#define SOCK_STREAM       1
#define SOCK_NONBLOCK     04000
#define SOCK_CLOEXEC      02000000

#define SOL_SOCKET        1
#define SO_REUSEADDR      2
#define SO_ERROR          4

#define MSG_NOSIGNAL      0x4000

#define POLLIN            0x0001
#define POLLOUT           0x0004
#define POLLERR           0x0008
#define POLLHUP           0x0010

#define EINTR             4
#define EAGAIN            11
#define ENETUNREACH       101
#define ECONNREFUSED      111
#define EHOSTUNREACH      113
#define EINPROGRESS       115

#define F_GETFL           3
#define F_SETFL           4
#define O_NONBLOCK        04000

#define EXIT_OK           0
#define EXIT_USAGE        1
#define EXIT_SOCKET       2
#define EXIT_REFUSED      3
#define EXIT_TIMEOUT      4
#define EXIT_PROTO        5
#define EXIT_STATUS       6
#define EXIT_BODY_MATCH   7
#define EXIT_OVERFLOW     8

struct timespec {
    i64 tv_sec;
    i64 tv_nsec;
};

struct pollfd {
    i32 fd;
    short events;
    short revents;
};

struct sockaddr_in {
    u16 sin_family;
    u16 sin_port;
    u32 sin_addr;
    u8  sin_zero[8];
};

struct sockaddr_in6 {
    u16 sin6_family;
    u16 sin6_port;
    u32 sin6_flowinfo;
    u8  sin6_addr[16];
    u32 sin6_scope_id;
};

static inline i64 sys0(i64 n) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sys1(i64 n, i64 a1) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sys2(i64 n, i64 a1, i64 a2) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sys3(i64 n, i64 a1, i64 a2, i64 a3) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sys4(i64 n, i64 a1, i64 a2, i64 a3, i64 a4) {
    i64 r;
    register i64 r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sys5(i64 n, i64 a1, i64 a2, i64 a3, i64 a4, i64 a5) {
    i64 r;
    register i64 r10 __asm__("r10") = a4;
    register i64 r8  __asm__("r8")  = a5;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10), "r"(r8) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sys6(i64 n, i64 a1, i64 a2, i64 a3, i64 a4, i64 a5, i64 a6) {
    i64 r;
    register i64 r10 __asm__("r10") = a4;
    register i64 r8  __asm__("r8")  = a5;
    register i64 r9  __asm__("r9")  = a6;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10), "r"(r8), "r"(r9) : "rcx", "r11", "memory");
    return r;
}

static void gs_exit(i32 code) {
    sys1(SYS_exit_group, (i64)code);
    for (;;) {}
}

static u64 gs_strlen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static void gs_memset(void *dst, u8 v, u64 n) {
    u8 *p = (u8 *)dst;
    while (n--) *p++ = v;
}

static void gs_memcpy(void *dst, const void *src, u64 n) {
    u8 *d = (u8 *)dst;
    const u8 *s = (const u8 *)src;
    while (n--) *d++ = *s++;
}

static i32 gs_streq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static char gs_lower(char c) {
    return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : c;
}

static i32 gs_strncaseeq(const char *a, const char *b, u64 n) {
    for (u64 i = 0; i < n; i++) {
        if (gs_lower(a[i]) != gs_lower(b[i])) return 0;
    }
    return 1;
}

static i32 gs_contains_bytes(const char *hay, u64 hlen, const char *ndl, u64 nlen) {
    if (nlen == 0) return 1;
    if (nlen > hlen) return 0;
    for (u64 i = 0; i + nlen <= hlen; i++) {
        i32 ok = 1;
        for (u64 j = 0; j < nlen; j++) {
            if (hay[i + j] != ndl[j]) { ok = 0; break; }
        }
        if (ok) return 1;
    }
    return 0;
}

static i32 gs_find_bytes(const char *hay, u64 hlen, const char *ndl, u64 nlen, u64 *pos_out) {
    if (nlen == 0) { *pos_out = 0; return 1; }
    if (nlen > hlen) return 0;
    for (u64 i = 0; i + nlen <= hlen; i++) {
        i32 ok = 1;
        for (u64 j = 0; j < nlen; j++) {
            if (hay[i + j] != ndl[j]) { ok = 0; break; }
        }
        if (ok) { *pos_out = i; return 1; }
    }
    return 0;
}

static void gs_write_all(i32 fd, const char *buf, u64 len) {
    u64 off = 0;
    while (off < len) {
        i64 w = sys3(SYS_write, (i64)fd, (i64)(buf + off), (i64)(len - off));
        if (w == -EINTR) continue;
        if (w <= 0) break;
        off += (u64)w;
    }
}

static void gs_print(i32 fd, const char *s) {
    gs_write_all(fd, s, gs_strlen(s));
}

static void gs_print_u64(i32 fd, u64 v) {
    char b[32];
    i32 n = 0;
    if (v == 0) { b[n++] = '0'; }
    else {
        char t[32];
        i32 m = 0;
        while (v > 0) { t[m++] = (char)('0' + (v % 10)); v /= 10; }
        while (m > 0) b[n++] = t[--m];
    }
    gs_write_all(fd, b, (u64)n);
}

static i32 gs_parse_u64(const char *s, u64 *out) {
    if (!s || !*s) return 0;
    u64 v = 0;
    for (u64 i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 d = (u64)(s[i] - '0');
        if (v > (0xffffffffffffffffULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    *out = v;
    return 1;
}

static i64 gs_now_ms(void) {
    struct timespec ts;
    if (sys2(SYS_clock_gettime, CLOCK_MONOTONIC, (i64)&ts) < 0) return 0;
    return ts.tv_sec * 1000LL + ts.tv_nsec / 1000000LL;
}

static u16 gs_htons(u16 x) {
    return (u16)((x >> 8) | (x << 8));
}

static u16 gs_ntohs(u16 x) {
    return gs_htons(x);
}

/* Parse IPv4 dotted-quad into network byte order u32 */
static i32 parse_ipv4(const char *s, u32 *out_be) {
    u32 oct[4];
    i32 oi = 0;
    const char *p = s;
    for (oi = 0; oi < 4; oi++) {
        if (*p < '0' || *p > '9') return 0;
        u32 val = 0;
        i32 digits = 0;
        while (*p >= '0' && *p <= '9') {
            val = val * 10u + (u32)(*p - '0');
            if (val > 255u || ++digits > 3) return 0;
            p++;
        }
        oct[oi] = val;
        if (oi < 3) {
            if (*p != '.') return 0;
            p++;
        }
    }
    if (*p != '\0') return 0;
    u8 *b = (u8 *)out_be;
    b[0] = (u8)oct[0];
    b[1] = (u8)oct[1];
    b[2] = (u8)oct[2];
    b[3] = (u8)oct[3];
    return 1;
}

static i32 hex_val(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}

/* Parse IPv6 literal (supports :: compression and embedded IPv4 tail) */
static i32 parse_ipv6(const char *s, u8 out[16]) {
    gs_memset(out, 0, 16);
    u16 head[8], tail[8];
    i32 nh = 0, nt = 0, seen_dc = 0;
    const char *p = s;

    if (p[0] == ':' && p[1] == ':') {
        seen_dc = 1;
        p += 2;
        if (*p == '\0') return 1;
    }

    while (*p != '\0') {
        /* Check embedded IPv4 */
        const char *q = p;
        i32 has_dot = 0;
        while (*q && *q != ':') { if (*q == '.') has_dot = 1; q++; }
        if (has_dot) {
            u32 v4 = 0;
            if (!parse_ipv4(p, &v4)) return 0;
            const u8 *b = (const u8 *)&v4;
            u16 w0 = (u16)(((u16)b[0] << 8) | b[1]);
            u16 w1 = (u16)(((u16)b[2] << 8) | b[3]);
            if (seen_dc) {
                if (nt + 2 > 8) return 0;
                tail[nt++] = w0;
                tail[nt++] = w1;
            } else {
                if (nh + 2 > 8) return 0;
                head[nh++] = w0;
                head[nh++] = w1;
            }
            break;
        }
        i32 d = 0;
        u32 val = 0;
        while (*p && *p != ':') {
            i32 hv = hex_val(*p);
            if (hv < 0 || ++d > 4) return 0;
            val = (val << 4) | (u32)hv;
            p++;
        }
        if (d == 0) return 0;
        if (seen_dc) {
            if (nt >= 8) return 0;
            tail[nt++] = (u16)val;
        } else {
            if (nh >= 8) return 0;
            head[nh++] = (u16)val;
        }
        if (*p == ':') {
            if (p[1] == ':') {
                if (seen_dc) return 0;
                seen_dc = 1;
                p += 2;
                if (*p == '\0') break;
            } else {
                p++;
                if (*p == '\0') return 0;
            }
        }
    }

    if (!seen_dc && nh != 8) return 0;
    if (seen_dc && nh + nt >= 8) return 0;

    u16 words[8];
    gs_memset(words, 0, sizeof(words));
    for (i32 i = 0; i < nh; i++) words[i] = head[i];
    for (i32 i = 0; i < nt; i++) words[8 - nt + i] = tail[i];
    for (i32 i = 0; i < 8; i++) {
        out[i * 2]     = (u8)(words[i] >> 8);
        out[i * 2 + 1] = (u8)(words[i] & 0xff);
    }
    return 1;
}

static i32 gs_is_localhost(const char *h) {
    return gs_streq(h, "localhost") || gs_streq(h, "LOCALHOST");
}

/* Parse http://host[:port][/path] */
struct parsed_url {
    char host[128];
    char host_hdr[144];
    char path[1024];
    u16  port;
    i32  is_v6;
    u32  ip4_be;
    u8   ip6[16];
};

static i32 parse_url(const char *url, struct parsed_url *u) {
    gs_memset(u, 0, sizeof(*u));
    if (!gs_strncaseeq(url, "http://", 7)) return 0;
    const char *p = url + 7;
    if (*p == '\0') return 0;

    u64 hlen = 0;
    if (*p == '[') {
        p++;
        const char *end = p;
        while (*end && *end != ']') end++;
        if (*end != ']') return 0;
        hlen = (u64)(end - p);
        if (hlen == 0 || hlen >= sizeof(u->host)) return 0;
        gs_memcpy(u->host, p, hlen);
        u->host[hlen] = '\0';
        u->is_v6 = 1;
        p = end + 1;
    } else {
        const char *end = p;
        while (*end && *end != ':' && *end != '/' && *end != '?') end++;
        hlen = (u64)(end - p);
        if (hlen == 0 || hlen >= sizeof(u->host)) return 0;
        gs_memcpy(u->host, p, hlen);
        u->host[hlen] = '\0';
        p = end;
    }

    u->port = 80;
    i32 explicit_port = 0;
    if (*p == ':') {
        p++;
        u64 port_v = 0;
        u64 d = 0;
        while (*p >= '0' && *p <= '9') {
            port_v = port_v * 10ULL + (u64)(*p - '0');
            if (port_v > 65535ULL || ++d > 5) return 0;
            p++;
        }
        if (d == 0 || port_v == 0) return 0;
        u->port = (u16)port_v;
        explicit_port = 1;
    }

    if (*p == '\0') {
        u->path[0] = '/';
        u->path[1] = '\0';
    } else if (*p == '/') {
        u64 plen = gs_strlen(p);
        if (plen >= sizeof(u->path)) return 0;
        gs_memcpy(u->path, p, plen + 1);
    } else if (*p == '?') {
        u64 plen = gs_strlen(p);
        if (plen + 1 >= sizeof(u->path)) return 0;
        u->path[0] = '/';
        gs_memcpy(u->path + 1, p, plen + 1);
    } else {
        return 0;
    }

    /* Validate numeric address or localhost */
    if (u->is_v6) {
        if (!parse_ipv6(u->host, u->ip6)) return 0;
    } else if (parse_ipv4(u->host, &u->ip4_be)) {
        u->is_v6 = 0;
    } else if (gs_is_localhost(u->host)) {
        u->is_v6 = 0;
        u8 *b = (u8 *)&u->ip4_be;
        b[0] = 127; b[1] = 0; b[2] = 0; b[3] = 1;
    } else {
        return 0;
    }

    /* Build default Host header */
    u64 o = 0;
    if (u->is_v6) u->host_hdr[o++] = '[';
    for (u64 i = 0; u->host[i] && o + 2 < sizeof(u->host_hdr); i++) u->host_hdr[o++] = u->host[i];
    if (u->is_v6 && o + 2 < sizeof(u->host_hdr)) u->host_hdr[o++] = ']';
    if (explicit_port && u->port != 80) {
        if (o + 7 >= sizeof(u->host_hdr)) return 0;
        u->host_hdr[o++] = ':';
        char t[8];
        i32 m = 0;
        u32 pv = u->port;
        while (pv > 0) { t[m++] = (char)('0' + (pv % 10)); pv /= 10; }
        while (m > 0) u->host_hdr[o++] = t[--m];
    }
    u->host_hdr[o] = '\0';
    return 1;
}

static i32 append_str(char *dst, u64 cap, u64 *len, const char *s) {
    u64 sl = gs_strlen(s);
    if (*len + sl >= cap) return 0;
    gs_memcpy(dst + *len, s, sl);
    *len += sl;
    dst[*len] = '\0';
    return 1;
}

/* Chunked transfer-encoding decoder (in-place safe into separate dst buffer) */
static i32 decode_chunked(const char *src, u64 slen, char *dst, u64 dcap, u64 *dlen_out) {
    u64 pos = 0, out = 0;
    for (;;) {
        u64 size = 0;
        i32 digits = 0;
        while (pos < slen) {
            char c = src[pos];
            i32 hv = hex_val(c);
            if (hv >= 0) {
                if (size > (0xffffffffULL >> 4)) return -1;
                size = (size << 4) | (u64)hv;
                digits++;
                pos++;
            } else {
                break;
            }
        }
        if (digits == 0) return -1;
        /* Skip optional chunk extensions up to CRLF */
        while (pos < slen && src[pos] != '\n') pos++;
        if (pos >= slen || src[pos] != '\n') return -1;
        pos++;
        if (size == 0) {
            *dlen_out = out;
            return 0;
        }
        if (pos + size > slen) return -1;
        if (out + size > dcap) return -2;
        gs_memcpy(dst + out, src + pos, size);
        out += size;
        pos += size;
        if (pos < slen && src[pos] == '\r') pos++;
        if (pos >= slen || src[pos] != '\n') return -1;
        pos++;
    }
}

/* Static buffers (zero heap / zero malloc) */
#define MAX_RESP_BYTES   262144
#define MAX_REQ_BYTES    4096
#define MAX_HEADERS      8

static char g_req[MAX_REQ_BYTES];
static char g_resp[MAX_RESP_BYTES + 1];
static char g_decoded[MAX_RESP_BYTES + 1];

struct probe_opts {
    const char *url;
    const char *host_override;
    const char *headers[MAX_HEADERS];
    i32 nheaders;
    const char *expect_body;
    i32 expect_status; /* 0 means accept 200..299 */
    i32 timeout_ms;
    i32 connect_timeout_ms;
    i32 print_body;
    i32 print_status;
    i32 quiet;
};

static i32 gs_is_tchar(u8 c) {
    if ((c >= '0' && c <= '9') || (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z')) return 1;
    switch (c) {
        case '!': case '#': case '$': case '%': case '&': case '\'':
        case '*': case '+': case '-': case '.': case '^': case '_':
        case '`': case '|': case '~':
            return 1;
        default:
            return 0;
    }
}

/* RFC 7230-safe header validation: "Token: value" with strict CRLF/CTL rejection */
static i32 gs_validate_header(const char *h) {
    if (!h || !h[0]) return 0;
    u64 i = 0;
    while (h[i] && h[i] != ':') {
        if (!gs_is_tchar((u8)h[i])) return 0;
        i++;
    }
    if (i == 0 || h[i] != ':') return 0;
    i++;
    while (h[i]) {
        u8 c = (u8)h[i];
        if (c == '\r' || c == '\n') return 0;
        if (c != '\t' && (c < 0x20 || c == 0x7f)) return 0;
        i++;
    }
    return 1;
}

static i32 do_probe(const struct probe_opts *opt) {
    struct parsed_url u;
    if (!parse_url(opt->url, &u)) return EXIT_USAGE;

    i32 fam = u.is_v6 ? AF_INET6 : AF_INET;
    i32 fd = (i32)sys3(SYS_socket, fam, SOCK_STREAM | SOCK_NONBLOCK | SOCK_CLOEXEC, 0);
    if (fd < 0) return EXIT_SOCKET;

    i64 conn_rc;
    if (u.is_v6) {
        struct sockaddr_in6 a6;
        gs_memset(&a6, 0, sizeof(a6));
        a6.sin6_family = AF_INET6;
        a6.sin6_port = gs_htons(u.port);
        gs_memcpy(a6.sin6_addr, u.ip6, 16);
        conn_rc = sys3(SYS_connect, fd, (i64)&a6, sizeof(a6));
    } else {
        struct sockaddr_in a4;
        gs_memset(&a4, 0, sizeof(a4));
        a4.sin_family = AF_INET;
        a4.sin_port = gs_htons(u.port);
        a4.sin_addr = u.ip4_be;
        conn_rc = sys3(SYS_connect, fd, (i64)&a4, sizeof(a4));
    }

    i64 start_ms = gs_now_ms();
    i64 total_deadline = start_ms + (i64)opt->timeout_ms;
    i64 conn_deadline = start_ms + (i64)(opt->connect_timeout_ms > 0 ? opt->connect_timeout_ms : opt->timeout_ms);
    if (conn_deadline > total_deadline) conn_deadline = total_deadline;

    if (conn_rc < 0) {
        if (conn_rc != -EINPROGRESS && conn_rc != -EAGAIN) {
            sys1(SYS_close, fd);
            return EXIT_REFUSED;
        }
        for (;;) {
            i64 rem = conn_deadline - gs_now_ms();
            if (rem <= 0) { sys1(SYS_close, fd); return EXIT_TIMEOUT; }
            struct pollfd pfd = { fd, POLLOUT, 0 };
            i64 pr = sys3(SYS_poll, (i64)&pfd, 1, rem);
            if (pr == -EINTR) continue;
            if (pr == 0) { sys1(SYS_close, fd); return EXIT_TIMEOUT; }
            if (pr < 0) { sys1(SYS_close, fd); return EXIT_REFUSED; }
            i32 so_err = 0;
            u32 optlen = sizeof(so_err);
            if (sys5(SYS_getsockopt, fd, SOL_SOCKET, SO_ERROR, (i64)&so_err, (i64)&optlen) < 0) {
                sys1(SYS_close, fd);
                return EXIT_REFUSED;
            }
            if (so_err != 0) {
                sys1(SYS_close, fd);
                return EXIT_REFUSED;
            }
            break;
        }
    }

    /* Build HTTP/1.1 GET request */
    u64 rlen = 0;
    const char *host_val = (opt->host_override && opt->host_override[0]) ? opt->host_override : u.host_hdr;
    if (!append_str(g_req, sizeof(g_req), &rlen, "GET ") ||
        !append_str(g_req, sizeof(g_req), &rlen, u.path) ||
        !append_str(g_req, sizeof(g_req), &rlen, " HTTP/1.1\r\nHost: ") ||
        !append_str(g_req, sizeof(g_req), &rlen, host_val) ||
        !append_str(g_req, sizeof(g_req), &rlen, "\r\nUser-Agent: gs_http_probe/1.0\r\nConnection: close\r\n")) {
        sys1(SYS_close, fd);
        return EXIT_USAGE;
    }
    for (i32 i = 0; i < opt->nheaders; i++) {
        if (!gs_validate_header(opt->headers[i]) ||
            !append_str(g_req, sizeof(g_req), &rlen, opt->headers[i]) ||
            !append_str(g_req, sizeof(g_req), &rlen, "\r\n")) {
            sys1(SYS_close, fd);
            return EXIT_USAGE;
        }
    }
    if (!append_str(g_req, sizeof(g_req), &rlen, "\r\n")) {
        sys1(SYS_close, fd);
        return EXIT_USAGE;
    }

    /* Send request with MSG_NOSIGNAL */
    u64 sent = 0;
    while (sent < rlen) {
        i64 n = sys6(SYS_sendto, fd, (i64)(g_req + sent), (i64)(rlen - sent), MSG_NOSIGNAL, 0, 0);
        if (n == -EINTR) continue;
        if (n == -EAGAIN) {
            i64 rem = total_deadline - gs_now_ms();
            if (rem <= 0) { sys1(SYS_close, fd); return EXIT_TIMEOUT; }
            struct pollfd pfd = { fd, POLLOUT, 0 };
            i64 pr = sys3(SYS_poll, (i64)&pfd, 1, rem);
            if (pr == -EINTR) continue;
            if (pr == 0) { sys1(SYS_close, fd); return EXIT_TIMEOUT; }
            if (pr < 0) { sys1(SYS_close, fd); return EXIT_PROTO; }
            continue;
        }
        if (n <= 0) { sys1(SYS_close, fd); return EXIT_PROTO; }
        sent += (u64)n;
    }

    /* Read response */
    u64 got = 0;
    i32 overflow = 0;
    for (;;) {
        if (got >= MAX_RESP_BYTES) {
            overflow = 1;
            break;
        }
        i64 n = sys6(SYS_recvfrom, fd, (i64)(g_resp + got), (i64)(MAX_RESP_BYTES - got), 0, 0, 0);
        if (n == -EINTR) continue;
        if (n == -EAGAIN) {
            i64 rem = total_deadline - gs_now_ms();
            if (rem <= 0) { sys1(SYS_close, fd); return EXIT_TIMEOUT; }
            struct pollfd pfd = { fd, POLLIN, 0 };
            i64 pr = sys3(SYS_poll, (i64)&pfd, 1, rem);
            if (pr == -EINTR) continue;
            if (pr == 0) { sys1(SYS_close, fd); return EXIT_TIMEOUT; }
            if (pr < 0) { sys1(SYS_close, fd); return EXIT_PROTO; }
            continue;
        }
        if (n < 0) { sys1(SYS_close, fd); return EXIT_PROTO; }
        if (n == 0) break;
        got += (u64)n;
    }
    sys1(SYS_close, fd);
    g_resp[got] = '\0';

    if (got < 12) return EXIT_PROTO;

    /* Parse status line: HTTP/1.x NNN ... */
    if (!(gs_strncaseeq(g_resp, "HTTP/1.", 7) && (g_resp[7] == '0' || g_resp[7] == '1') && g_resp[8] == ' ')) {
        return EXIT_PROTO;
    }
    if (g_resp[9] < '0' || g_resp[9] > '9' ||
        g_resp[10] < '0' || g_resp[10] > '9' ||
        g_resp[11] < '0' || g_resp[11] > '9') {
        return EXIT_PROTO;
    }
    i32 status = (g_resp[9] - '0') * 100 + (g_resp[10] - '0') * 10 + (g_resp[11] - '0');

    /* Split headers and body */
    u64 hdr_end = 0;
    u64 sep_len = 4;
    if (!gs_find_bytes(g_resp, got, "\r\n\r\n", 4, &hdr_end)) {
        sep_len = 2;
        if (!gs_find_bytes(g_resp, got, "\n\n", 2, &hdr_end)) {
            return EXIT_PROTO;
        }
    }

    /* Check Transfer-Encoding: chunked */
    i32 is_chunked = 0;
    u64 line = 0;
    while (line < hdr_end) {
        u64 next = line;
        while (next < hdr_end && g_resp[next] != '\n') next++;
        u64 llen = next - line;
        if (llen > 0 && g_resp[line + llen - 1] == '\r') llen--;
        if (llen >= 18 && gs_strncaseeq(g_resp + line, "transfer-encoding:", 18)) {
            const char *v = g_resp + line + 18;
            u64 vlen = llen - 18;
            while (vlen > 0 && (*v == ' ' || *v == '\t')) { v++; vlen--; }
            if (vlen >= 7 && gs_strncaseeq(v, "chunked", 7)) {
                is_chunked = 1;
            }
        }
        line = (next < hdr_end) ? next + 1 : hdr_end;
    }

    const char *body = g_resp + hdr_end + sep_len;
    u64 body_len = got - (hdr_end + sep_len);

    if (overflow && (opt->print_body || (opt->expect_body && opt->expect_body[0]))) {
        return EXIT_OVERFLOW;
    }

    if (is_chunked) {
        u64 dec_len = 0;
        i32 drc = decode_chunked(body, body_len, g_decoded, MAX_RESP_BYTES, &dec_len);
        if (drc == -2) return EXIT_OVERFLOW;
        if (drc < 0) return EXIT_PROTO;
        body = g_decoded;
        body_len = dec_len;
        body_len <= MAX_RESP_BYTES ? (g_decoded[body_len] = '\0') : 0;
    }

    if (opt->print_status) {
        gs_print_u64(1, (u64)status);
        gs_print(1, "\n");
    }

    i32 status_ok = (opt->expect_status > 0) ? (status == opt->expect_status) : (status >= 200 && status <= 299);
    if (!status_ok) {
        if (opt->print_body && body_len > 0) gs_write_all(1, body, body_len);
        return EXIT_STATUS;
    }

    if (opt->expect_body && opt->expect_body[0]) {
        if (!gs_contains_bytes(body, body_len, opt->expect_body, gs_strlen(opt->expect_body))) {
            if (opt->print_body && body_len > 0) gs_write_all(1, body, body_len);
            return EXIT_BODY_MATCH;
        }
    }

    if (opt->print_body && body_len > 0) {
        gs_write_all(1, body, body_len);
    }
    return EXIT_OK;
}

/* ===== Built-in loopback selftest suite ===== */
static i32 serve_one_and_probe(i32 fam, const char *resp_bytes, u64 resp_len, i32 delay_ms,
                               const char *path, const char *host_hdr, const char *hdr_extra,
                               i32 expect_status, const char *expect_body, i32 timeout_ms,
                               const char *require_req_substr) {
    i32 lfd = (i32)sys3(SYS_socket, fam, SOCK_STREAM | SOCK_CLOEXEC, 0);
    if (lfd < 0) return -1;
    i32 one = 1;
    sys5(SYS_setsockopt, lfd, SOL_SOCKET, SO_REUSEADDR, (i64)&one, sizeof(one));

    u16 port = 0;
    if (fam == AF_INET) {
        struct sockaddr_in a4;
        gs_memset(&a4, 0, sizeof(a4));
        a4.sin_family = AF_INET;
        u8 *b = (u8 *)&a4.sin_addr;
        b[0] = 127; b[1] = 0; b[2] = 0; b[3] = 1;
        if (sys3(SYS_bind, lfd, (i64)&a4, sizeof(a4)) < 0) { sys1(SYS_close, lfd); return -1; }
        u32 alen = sizeof(a4);
        if (sys3(SYS_getsockname, lfd, (i64)&a4, (i64)&alen) < 0) { sys1(SYS_close, lfd); return -1; }
        port = gs_ntohs(a4.sin_port);
    } else {
        struct sockaddr_in6 a6;
        gs_memset(&a6, 0, sizeof(a6));
        a6.sin6_family = AF_INET6;
        a6.sin6_addr[15] = 1;
        if (sys3(SYS_bind, lfd, (i64)&a6, sizeof(a6)) < 0) { sys1(SYS_close, lfd); return -2; }
        u32 alen = sizeof(a6);
        if (sys3(SYS_getsockname, lfd, (i64)&a6, (i64)&alen) < 0) { sys1(SYS_close, lfd); return -1; }
        port = gs_ntohs(a6.sin6_port);
    }
    if (sys2(SYS_listen, lfd, 4) < 0) { sys1(SYS_close, lfd); return -1; }

    i64 pid = sys0(SYS_fork);
    if (pid < 0) { sys1(SYS_close, lfd); return -1; }
    if (pid == 0) {
        i32 cfd = (i32)sys3(SYS_accept, lfd, 0, 0);
        if (cfd >= 0) {
            char rbuf[1024];
            i64 rn = sys3(SYS_read, cfd, (i64)rbuf, sizeof(rbuf) - 1);
            if (rn > 0) rbuf[rn] = '\0';
            if (require_req_substr && rn > 0) {
                if (!gs_contains_bytes(rbuf, (u64)rn, require_req_substr, gs_strlen(require_req_substr))) {
                    const char *bad = "HTTP/1.1 400 Bad Request\r\nContent-Length: 3\r\nConnection: close\r\n\r\nbad";
                    sys6(SYS_sendto, cfd, (i64)bad, (i64)gs_strlen(bad), MSG_NOSIGNAL, 0, 0);
                    sys1(SYS_close, cfd);
                    sys1(SYS_close, lfd);
                    gs_exit(0);
                }
            }
            if (delay_ms > 0) {
                struct timespec ts = { delay_ms / 1000, (delay_ms % 1000) * 1000000L };
                sys2(SYS_nanosleep, (i64)&ts, 0);
            }
            if (resp_len > 0) {
                sys6(SYS_sendto, cfd, (i64)resp_bytes, (i64)resp_len, MSG_NOSIGNAL, 0, 0);
            }
            sys1(SYS_close, cfd);
        }
        sys1(SYS_close, lfd);
        gs_exit(0);
    }

    sys1(SYS_close, lfd);
    char url[256];
    u64 ul = 0;
    append_str(url, sizeof(url), &ul, fam == AF_INET6 ? "http://[::1]:" : "http://127.0.0.1:");
    char pt[8];
    i32 m = 0;
    u32 pv = port;
    while (pv > 0) { pt[m++] = (char)('0' + (pv % 10)); pv /= 10; }
    while (m > 0) url[ul++] = pt[--m];
    url[ul] = '\0';
    append_str(url, sizeof(url), &ul, path);

    struct probe_opts opt;
    gs_memset(&opt, 0, sizeof(opt));
    opt.url = url;
    opt.host_override = host_hdr;
    if (hdr_extra) { opt.headers[0] = hdr_extra; opt.nheaders = 1; }
    opt.expect_status = expect_status;
    opt.expect_body = expect_body;
    opt.timeout_ms = timeout_ms;
    opt.connect_timeout_ms = timeout_ms;
    opt.quiet = 1;

    i32 rc = do_probe(&opt);
    i32 wst = 0;
    sys4(SYS_wait4, pid, (i64)&wst, 0, 0);
    return rc;
}

static i32 run_selftest(void) {
    i32 pass = 0, total = 0;

    /* 1. IPv4 200 OK Content-Length + body match */
    {
        const char *r = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: 11\r\nConnection: close\r\n\r\n{\"ok\":true}";
        total++;
        i32 rc = serve_one_and_probe(AF_INET, r, gs_strlen(r), 0, "/api/healthz", 0, 0, 200, "\"ok\":true", 2000, 0);
        if (rc == EXIT_OK) pass++; else { gs_print(2, "FAIL: ipv4_200_ok\n"); }
    }

    /* 2. IPv4 200 OK Transfer-Encoding: chunked + body match */
    {
        const char *r = "HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\nConnection: close\r\n\r\n7\r\n{\"statu\r\n8\r\ns\":\"UP\"}\r\n0\r\n\r\n";
        total++;
        i32 rc = serve_one_and_probe(AF_INET, r, gs_strlen(r), 0, "/health/ready", 0, 0, 200, "\"status\":\"UP\"", 2000, 0);
        if (rc == EXIT_OK) pass++; else { gs_print(2, "FAIL: ipv4_chunked_200\n"); }
    }

    /* 3. IPv4 custom Host + extra header verified by server */
    {
        const char *r = "HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok";
        total++;
        i32 rc = serve_one_and_probe(AF_INET, r, gs_strlen(r), 0, "/well-known", "mcp-auth.globalsystem.cc",
                                     "X-Forwarded-Proto: https", 200, "ok", 2000, "Host: mcp-auth.globalsystem.cc");
        if (rc == EXIT_OK) pass++; else { gs_print(2, "FAIL: ipv4_custom_host\n"); }
    }

    /* 4. IPv4 503 fail-closed status mismatch */
    {
        const char *r = "HTTP/1.1 503 Service Unavailable\r\nContent-Length: 4\r\nConnection: close\r\n\r\ndown";
        total++;
        i32 rc = serve_one_and_probe(AF_INET, r, gs_strlen(r), 0, "/primary", 0, 0, 200, 0, 2000, 0);
        if (rc == EXIT_STATUS) pass++; else { gs_print(2, "FAIL: ipv4_503_status\n"); }
    }

    /* 5. IPv4 200 body substring mismatch fail-closed */
    {
        const char *r = "HTTP/1.1 200 OK\r\nContent-Length: 12\r\nConnection: close\r\n\r\n{\"ok\":false}";
        total++;
        i32 rc = serve_one_and_probe(AF_INET, r, gs_strlen(r), 0, "/api/healthz", 0, 0, 200, "\"ok\":true", 2000, 0);
        if (rc == EXIT_BODY_MATCH) pass++; else { gs_print(2, "FAIL: ipv4_body_mismatch\n"); }
    }

    /* 6. Closed port refused (rc=3) */
    {
        total++;
        struct probe_opts opt;
        gs_memset(&opt, 0, sizeof(opt));
        opt.url = "http://127.0.0.1:1/";
        opt.timeout_ms = 1000;
        opt.connect_timeout_ms = 1000;
        i32 rc = do_probe(&opt);
        if (rc == EXIT_REFUSED) pass++; else { gs_print(2, "FAIL: closed_port_refused\n"); }
    }

    /* 7. Stalled server timeout (rc=4) */
    {
        const char *r = "HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok";
        total++;
        i32 rc = serve_one_and_probe(AF_INET, r, gs_strlen(r), 500, "/slow", 0, 0, 200, "ok", 150, 0);
        if (rc == EXIT_TIMEOUT) pass++; else { gs_print(2, "FAIL: stalled_timeout\n"); }
    }

    /* 8. Invalid scheme rejected (rc=1) */
    {
        total++;
        struct probe_opts opt;
        gs_memset(&opt, 0, sizeof(opt));
        opt.url = "https://127.0.0.1:443/";
        opt.timeout_ms = 500;
        i32 rc = do_probe(&opt);
        if (rc == EXIT_USAGE) pass++; else { gs_print(2, "FAIL: invalid_scheme\n"); }
    }

    /* 9. IPv6 loopback 200 OK (if IPv6 loopback is enabled on kernel) */
    {
        const char *r = "HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nv6";
        i32 rc = serve_one_and_probe(AF_INET6, r, gs_strlen(r), 0, "/v6", 0, 0, 200, "v6", 2000, 0);
        if (rc != -2) {
            total++;
            if (rc == EXIT_OK) pass++; else { gs_print(2, "FAIL: ipv6_200_ok\n"); }
        }
    }

    /* 10. RFC 7230 X-Bridge-Key header accepted & CRLF/bad-name rejected */
    {
        const char *r = "HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok";
        total++;
        i32 rc = serve_one_and_probe(AF_INET, r, gs_strlen(r), 0, "/health", 0,
                                     "X-Bridge-Key: probe-secret-1", 200, "ok", 2000, "X-Bridge-Key: probe-secret-1");
        if (rc == EXIT_OK) pass++; else { gs_print(2, "FAIL: x_bridge_key_hdr\n"); }
    }
    {
        total++;
        i32 ok_neg = (!gs_validate_header("X-Bad: a\r\nX-Inject: b") &&
                      !gs_validate_header("X Bad: val") &&
                      !gs_validate_header("NoColonHere") &&
                      !gs_validate_header(": emptyname") &&
                      gs_validate_header("X-Bridge-Key: ok-val"));
        if (ok_neg) pass++; else { gs_print(2, "FAIL: rfc7230_header_neg\n"); }
    }

    gs_print(1, pass == total ? "GS_HTTP_PROBE_SELFTEST=PASS checks=" : "GS_HTTP_PROBE_SELFTEST=FAIL checks=");
    gs_print_u64(1, (u64)pass);
    gs_print(1, "/");
    gs_print_u64(1, (u64)total);
    gs_print(1, "\n");
    return (pass == total) ? EXIT_OK : 1;
}

static i32 gs_main(i32 argc, char **argv) {
    struct probe_opts opt;
    gs_memset(&opt, 0, sizeof(opt));
    opt.timeout_ms = 5000;
    opt.connect_timeout_ms = 0;

    for (i32 i = 1; i < argc; i++) {
        const char *a = argv[i];
        if (gs_streq(a, "--selftest")) {
            return run_selftest();
        } else if (gs_streq(a, "--timeout-ms") && i + 1 < argc) {
            u64 v = 0;
            if (!gs_parse_u64(argv[++i], &v) || v == 0 || v > 300000ULL) return EXIT_USAGE;
            opt.timeout_ms = (i32)v;
        } else if (gs_streq(a, "--connect-timeout-ms") && i + 1 < argc) {
            u64 v = 0;
            if (!gs_parse_u64(argv[++i], &v) || v == 0 || v > 300000ULL) return EXIT_USAGE;
            opt.connect_timeout_ms = (i32)v;
        } else if (gs_streq(a, "--expect-status") && i + 1 < argc) {
            u64 v = 0;
            if (!gs_parse_u64(argv[++i], &v) || v < 100 || v > 599) return EXIT_USAGE;
            opt.expect_status = (i32)v;
        } else if (gs_streq(a, "--expect-body") && i + 1 < argc) {
            opt.expect_body = argv[++i];
        } else if (gs_streq(a, "--host") && i + 1 < argc) {
            opt.host_override = argv[++i];
        } else if ((gs_streq(a, "-H") || gs_streq(a, "--header")) && i + 1 < argc) {
            if (opt.nheaders >= MAX_HEADERS) return EXIT_USAGE;
            const char *hv = argv[++i];
            if (!gs_validate_header(hv)) return EXIT_USAGE;
            opt.headers[opt.nheaders++] = hv;
        } else if (gs_streq(a, "--print-body")) {
            opt.print_body = 1;
        } else if (gs_streq(a, "--print-status")) {
            opt.print_status = 1;
        } else if (gs_streq(a, "--quiet") || gs_streq(a, "-q")) {
            opt.quiet = 1;
        } else if (a[0] == '-') {
            return EXIT_USAGE;
        } else {
            if (opt.url) return EXIT_USAGE;
            opt.url = a;
        }
    }

    if (!opt.url) return EXIT_USAGE;
    return do_probe(&opt);
}

/* Raw x86_64 ELF64 entry point (zero CRT / zero libc) */
__asm__(
    ".global _start\n"
    ".type _start, @function\n"
    "_start:\n"
    "    xor %rbp, %rbp\n"
    "    mov (%rsp), %rdi\n"
    "    lea 8(%rsp), %rsi\n"
    "    and $-16, %rsp\n"
    "    call _gs_c_entry\n"
    "    mov %eax, %edi\n"
    "    mov $231, %eax\n"
    "    syscall\n"
    "    hlt\n"
);

i32 _gs_c_entry(i32 argc, char **argv) {
    return gs_main(argc, argv);
}
