#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 20:
 *  1. examples/native-dns.gs (family -> DNS qtype A=1 / AAAA=28)
 *  2. examples/native-http-service.gs (method/target routing + HEAD semantics)
 *  3. examples/native-websocket.gs (magic 1196644179, event/op dispatch)
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   165 = dns policy / family invalid
 *   166 = http route check failed
 *   167 = websocket magic / op / event rejected
 */

#define WS_MAGIC 1196644179LL

static void write_cstr(int64_t fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) (void)gs_sys_write_all(fd, s, n);
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la);
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    uint64_t i = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    else if (s[0] == '+') { i = 1; }
    if (!s[i]) return 0;
    uint64_t acc = 0;
    uint64_t limit = neg ? ((uint64_t)1 << 63) : (((uint64_t)1 << 63) - 1u);
    for (; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (acc > (limit - d) / 10u) return 0;
        acc = acc * 10u + d;
    }
    *out = neg ? ((acc == ((uint64_t)1 << 63)) ? (int64_t)acc : -(int64_t)acc) : (int64_t)acc;
    return 1;
}

static void write_u64(int64_t fd, uint64_t u) {
    char tmp[32], out[32];
    uint64_t k = 0, o = 0;
    if (u == 0) { out[o++] = '0'; (void)gs_sys_write_all(fd, out, o); return; }
    while (u > 0) { tmp[k++] = (char)('0' + (int)(u % 10u)); u /= 10u; }
    while (k > 0) out[o++] = tmp[--k];
    (void)gs_sys_write_all(fd, out, o);
}

static void write_i64(int64_t fd, int64_t v) {
    if (v < 0) {
        write_cstr(fd, "-");
        write_u64(fd, (uint64_t)(-(v + 1)) + 1u);
    } else {
        write_u64(fd, (uint64_t)v);
    }
}

/* 1. native-dns.gs */
static int dns_qtype(int64_t family, int64_t *out_qtype) {
    if (family == 4) { *out_qtype = 1; return 0; }
    if (family == 6) { *out_qtype = 28; return 0; }
    *out_qtype = 0;
    return 165;
}

/* 2. native-http-service.gs */
static int http_route(const char *method, const char *target,
                      int64_t *out_status, const char **out_mime, int *out_head_empty) {
    int is_head = cstr_eq(method, "HEAD");
    int is_get = cstr_eq(method, "GET");
    int is_post = cstr_eq(method, "POST");
    if ((is_get || is_head) && cstr_eq(target, "/health")) {
        *out_status = 200; *out_mime = "application/json"; *out_head_empty = is_head; return 0;
    }
    if (is_post && cstr_eq(target, "/echo")) {
        *out_status = 200; *out_mime = "application/octet-stream"; *out_head_empty = 0; return 0;
    }
    if ((is_get || is_head) && cstr_eq(target, "/")) {
        *out_status = 200; *out_mime = "text/plain"; *out_head_empty = is_head; return 0;
    }
    *out_status = 404; *out_mime = "text/plain"; *out_head_empty = is_head; return 0;
}

/* 3. native-websocket.gs */
static int ws_reply_code(int64_t len, int64_t magic, int64_t event, int64_t *out_code) {
    if (len < 64 || magic != WS_MAGIC) { *out_code = 2002; return 167; }
    if (event == 1 || event == 2 || event == 8) { *out_code = event; return 0; }
    if (event == 9) { *out_code = 10; return 0; }
    if (event == 0 || event == 10) { *out_code = 204; return 0; }
    *out_code = event;
    return 167;
}

static int ws_op_valid(int64_t op) {
    return (op >= 0 && op <= 6) ? 0 : 167;
}

static int run_selftest(void) {
    int passed = 0;
    int64_t qt = 0, st = 0, code = 0;
    const char *mime = "";
    int he = 0;

    /* 1. dns */
    if (dns_qtype(4, &qt) != 0 || qt != 1) return 30;
    passed++;
    if (dns_qtype(6, &qt) != 0 || qt != 28) return 30;
    passed++;
    if (dns_qtype(5, &qt) != 165 || qt != 0) return 30;
    passed++;

    /* 2. http */
    if (http_route("GET", "/health", &st, &mime, &he) != 0 || st != 200 || !cstr_eq(mime, "application/json") || he != 0) return 30;
    passed++;
    if (http_route("HEAD", "/health", &st, &mime, &he) != 0 || st != 200 || he != 1) return 30;
    passed++;
    if (http_route("POST", "/echo", &st, &mime, &he) != 0 || st != 200 || !cstr_eq(mime, "application/octet-stream")) return 30;
    passed++;
    if (http_route("GET", "/missing", &st, &mime, &he) != 0 || st != 404) return 30;
    passed++;

    /* 3. websocket */
    if (ws_reply_code(64, WS_MAGIC, 1, &code) != 0 || code != 1) return 30;
    passed++;
    if (ws_reply_code(64, WS_MAGIC, 9, &code) != 0 || code != 10) return 30;
    passed++;
    if (ws_reply_code(64, WS_MAGIC, 10, &code) != 0 || code != 204) return 30;
    passed++;
    if (ws_reply_code(63, WS_MAGIC, 1, &code) != 167 || code != 2002) return 30;
    passed++;
    if (ws_reply_code(64, 12345, 1, &code) != 167 || code != 2002) return 30;
    passed++;
    if (ws_op_valid(6) != 0 || ws_op_valid(7) != 167) return 30;
    passed++;

    write_cstr(1, "SELFTEST_OK cases=");
    write_i64(1, passed);
    write_cstr(1, "\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && cstr_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 3 && cstr_eq(argv[1], "--dns-qtype")) {
        int64_t fam = 0, qt = 0;
        if (!parse_i64(argv[2], &fam)) return 2;
        int rc = dns_qtype(fam, &qt);
        if (rc != 0) return rc;
        write_i64(1, qt); write_cstr(1, "\n"); return 0;
    }
    if (argc == 4 && cstr_eq(argv[1], "--http-route")) {
        int64_t st = 0; const char *mime = ""; int he = 0;
        (void)http_route(argv[2], argv[3], &st, &mime, &he);
        write_cstr(1, "{\"status\":"); write_i64(1, st);
        write_cstr(1, ",\"mime\":\""); write_cstr(1, mime);
        write_cstr(1, "\",\"head_empty\":"); write_i64(1, he);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 5 && cstr_eq(argv[1], "--ws-reply")) {
        int64_t len = 0, magic = 0, ev = 0, code = 0;
        if (!parse_i64(argv[2], &len) || !parse_i64(argv[3], &magic) || !parse_i64(argv[4], &ev)) return 2;
        int rc = ws_reply_code(len, magic, ev, &code);
        if (rc != 0) return rc;
        write_i64(1, code); write_cstr(1, "\n"); return 0;
    }
    if (argc == 3 && cstr_eq(argv[1], "--ws-op")) {
        int64_t op = 0;
        if (!parse_i64(argv[2], &op)) return 2;
        int rc = ws_op_valid(op);
        if (rc != 0) return rc;
        write_cstr(1, "WS_OP_OK\n"); return 0;
    }
    return 2;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %eax\n"
    "  syscall\n"
);
