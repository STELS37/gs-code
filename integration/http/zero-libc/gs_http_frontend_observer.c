typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_read(i64 fd, void *buf, u64 len);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern i64 gs_sys_close(i64 fd);
extern void gs_sys_exit_group(i64 code) __attribute__((noreturn));

static i64 sys_socket(i64 domain, i64 type, i64 proto) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(41L), "D"(domain), "S"(type), "d"(proto) : "rcx", "r11", "memory");
    return ret;
}

static i64 sys_connect(i64 fd, const void *addr, u64 len) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(42L), "D"(fd), "S"(addr), "d"(len) : "rcx", "r11", "memory");
    return ret;
}

static i64 sys_sendto(i64 fd, const void *buf, u64 len) {
    i64 ret;
    register i64 r10 __asm__("r10") = 0;
    register i64 r8 __asm__("r8") = 0;
    register i64 r9 __asm__("r9") = 0;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(44L), "D"(fd), "S"(buf), "d"(len), "r"(r10), "r"(r8), "r"(r9) : "rcx", "r11", "memory");
    return ret;
}

static i64 sys_recv(i64 fd, void *buf, u64 len) {
    i64 ret;
    register i64 r10 __asm__("r10") = 0;
    register i64 r8 __asm__("r8") = 0;
    register i64 r9 __asm__("r9") = 0;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(45L), "D"(fd), "S"(buf), "d"(len), "r"(r10), "r"(r8), "r"(r9) : "rcx", "r11", "memory");
    return ret;
}

static u64 cstr_len(const char *s) { u64 n = 0; while (s[n]) n++; return n; }
static void write_s(i64 fd, const char *s) { gs_sys_write_all(fd, s, cstr_len(s)); }
static void write_buf(i64 fd, const char *s, u64 n) { gs_sys_write_all(fd, s, n); }

static int parse_port(const char *s, u16 *out) {
    if (!s || !s[0]) return 0;
    u64 v = 0;
    for (u64 i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10 + (u64)(s[i] - '0');
        if (v > 65535) return 0;
    }
    if (v < 1) return 0;
    *out = (u16)v;
    return 1;
}

static int find_sub(const char *hay, u64 hlen, const char *needle) {
    u64 nlen = cstr_len(needle);
    if (nlen == 0 || hlen < nlen) return -1;
    for (u64 i = 0; i + nlen <= hlen; i++) {
        u64 j = 0;
        while (j < nlen && hay[i + j] == needle[j]) j++;
        if (j == nlen) return (int)i;
    }
    return -1;
}

static int parse_http_status(const char *buf, u64 len) {
    if (len < 12) return -1;
    if (buf[0] != 'H' || buf[1] != 'T' || buf[2] != 'T' || buf[3] != 'P' || buf[4] != '/') return -1;
    u64 i = 5;
    while (i < len && buf[i] != ' ') i++;
    while (i < len && buf[i] == ' ') i++;
    if (i + 3 > len) return -1;
    if (buf[i] < '0' || buf[i] > '9' || buf[i+1] < '0' || buf[i+1] > '9' || buf[i+2] < '0' || buf[i+2] > '9') return -1;
    return (buf[i] - '0') * 100 + (buf[i+1] - '0') * 10 + (buf[i+2] - '0');
}

static u8 g_resp[65536];

static void emit_throw(const char *msg) {
    write_s(1, "[{\"id\":\"api-balance\",\"outcome\":{\"kind\":\"throw\",\"name\":\"Error\",\"message\":\"");
    write_s(1, msg);
    write_s(1, "\"}},{\"id\":\"display-balance\",\"outcome\":{\"kind\":\"throw\",\"name\":\"Error\",\"message\":\"");
    write_s(1, msg);
    write_s(1, "\"}}]\n");
}

static u64 app_main(i64 argc, char **argv) {
    if (argc != 2) {
        write_s(2, "FAIL ERR_ARGC: usage: gs_http_frontend_observer.elf <port>\n");
        return 2;
    }
    u16 port = 0;
    if (!parse_port(argv[1], &port)) {
        write_s(2, "FAIL ERR_BAD_PORT\n");
        return 2;
    }
    i64 fd = sys_socket(2, 1, 0); /* AF_INET, SOCK_STREAM */
    if (fd < 0) {
        write_s(2, "FAIL ERR_SOCKET\n");
        return 3;
    }
    u8 sa[16];
    for (int i = 0; i < 16; i++) sa[i] = 0;
    sa[0] = 2; sa[1] = 0; /* AF_INET LE */
    sa[2] = (u8)((port >> 8) & 0xff);
    sa[3] = (u8)(port & 0xff);
    sa[4] = 127; sa[5] = 0; sa[6] = 0; sa[7] = 1;
    if (sys_connect(fd, sa, 16) < 0) {
        gs_sys_close(fd);
        write_s(2, "FAIL ERR_CONNECT\n");
        return 3;
    }
    const char *req = "GET /wallet/balance HTTP/1.0\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n";
    u64 rlen = cstr_len(req);
    if (sys_sendto(fd, req, rlen) != (i64)rlen) {
        gs_sys_close(fd);
        write_s(2, "FAIL ERR_SEND\n");
        return 3;
    }
    u64 total = 0;
    while (total + 1 < sizeof(g_resp)) {
        i64 n = sys_recv(fd, g_resp + total, sizeof(g_resp) - 1 - total);
        if (n <= 0) break;
        total += (u64)n;
    }
    gs_sys_close(fd);
    g_resp[total] = '\0';

    int status = parse_http_status((const char *)g_resp, total);
    if (status != 200) {
        emit_throw("HTTP request failed");
        return 0;
    }
    int hsep = find_sub((const char *)g_resp, total, "\r\n\r\n");
    if (hsep < 0) {
        emit_throw("Malformed HTTP response");
        return 0;
    }
    const char *body = (const char *)g_resp + hsep + 4;
    u64 blen = total - (u64)(hsep + 4);
    int bidx = find_sub(body, blen, "\"balance\"");
    if (bidx < 0) {
        emit_throw("Missing balance field");
        return 0;
    }
    u64 p = (u64)bidx + 9;
    while (p < blen && (body[p] == ' ' || body[p] == '\t' || body[p] == '\n' || body[p] == '\r')) p++;
    if (p >= blen || body[p] != ':') {
        emit_throw("Malformed balance field");
        return 0;
    }
    p++;
    while (p < blen && (body[p] == ' ' || body[p] == '\t' || body[p] == '\n' || body[p] == '\r')) p++;
    if (p >= blen) {
        emit_throw("Empty balance value");
        return 0;
    }
    if (body[p] == '"') {
        p++;
        u64 vs = p;
        while (p < blen && body[p] != '"') p++;
        if (p >= blen) {
            emit_throw("Unterminated balance string");
            return 0;
        }
        write_s(1, "[{\"id\":\"api-balance\",\"outcome\":{\"kind\":\"return\",\"value\":{\"type\":\"string\",\"value\":\"");
        write_buf(1, body + vs, p - vs);
        write_s(1, "\"}}},{\"id\":\"display-balance\",\"outcome\":{\"kind\":\"return\",\"value\":\"");
        write_buf(1, body + vs, p - vs);
        write_s(1, "\"}}]\n");
        return 0;
    }
    u64 vs = p;
    if (body[p] == '-') p++;
    u64 ds = p;
    while (p < blen && body[p] >= '0' && body[p] <= '9') p++;
    if (p == ds) {
        emit_throw("Invalid balance value");
        return 0;
    }
    write_s(1, "[{\"id\":\"api-balance\",\"outcome\":{\"kind\":\"return\",\"value\":{\"type\":\"number\",\"value\":");
    write_buf(1, body + vs, p - vs);
    write_s(1, "}}},{\"id\":\"display-balance\",\"outcome\":{\"kind\":\"return\",\"value\":\"");
    write_buf(1, body + vs, p - vs);
    write_s(1, "\"}}]\n");
    return 0;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call c_entry\n"
    "  mov %rax, %rdi\n"
    "  call gs_sys_exit_group\n"
);

u64 c_entry(i64 argc, char **argv) { return app_main(argc, argv); }
