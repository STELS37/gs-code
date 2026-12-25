typedef unsigned char uint8_t;
typedef unsigned short uint16_t;
typedef unsigned int uint32_t;
typedef unsigned long uint64_t;
typedef long int64_t;

typedef struct {
    uint8_t *base;
    uint64_t cap;
    uint64_t pos;
} Arena;

typedef struct {
    int64_t status_code;
    uint64_t header_len;
    const uint8_t *body_ptr;
    uint64_t body_len;
} HttpResp;

extern void gs_arena_init(Arena *a, uint8_t *base, uint64_t cap);
extern int64_t gs_arena_append_bytes(Arena *a, const uint8_t *ptr, uint64_t len);
extern int64_t gs_arena_append_u8(Arena *a, uint8_t b);
extern int64_t gs_arena_append_cstr(Arena *a, const char *s);
extern int64_t gs_arena_append_i64_dec(Arena *a, int64_t v);
extern uint64_t gs_cstr_len(const char *s);
extern int64_t gs_mem_eq(const void *a, const void *b, uint64_t len);

extern int64_t gs_json_validate_strict(const uint8_t *buf, uint64_t len, Arena *tmp);
extern int64_t gs_http_get_ipv4(uint32_t ipv4_net, uint16_t port_net, const char *host,
                                const char *path, uint64_t timeout_ms, Arena *resp_arena,
                                HttpResp *out);
extern void gs_sha256(const uint8_t *data, uint64_t len, uint8_t out[32]);
extern void gs_hex_encode(const uint8_t *src, uint64_t len, uint8_t *dst);
extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void gs_sys_exit_group(int64_t code) __attribute__((noreturn));

static uint8_t g_resp_buf[65536];
static uint8_t g_json_tmp[32768];
static uint8_t g_out_buf[16384];

static int is_ws(uint8_t c) {
    return c == ' ' || c == '\t' || c == '\r' || c == '\n';
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la) == 1;
}

static int parse_u64_strict(const char *s, uint64_t *out) {
    uint64_t len = gs_cstr_len(s);
    if (len == 0 || len > 18) return 0;
    uint64_t val = 0;
    for (uint64_t i = 0; i < len; i++) {
        uint8_t c = (uint8_t)s[i];
        if (c < '0' || c > '9') return 0;
        val = val * 10 + (uint64_t)(c - '0');
    }
    *out = val;
    return 1;
}

static int path_is_safe(const char *p) {
    uint64_t len = gs_cstr_len(p);
    if (len == 0 || len > 512 || p[0] != '/') return 0;
    for (uint64_t i = 0; i < len; i++) {
        uint8_t c = (uint8_t)p[i];
        if (c <= 0x20 || c >= 0x7f) return 0;
    }
    return 1;
}

static void write_out(Arena *a) {
    (void)gs_sys_write_all(1, a->base, a->pos);
}

static void emit_throw_scenarios(Arena *out, const char *name, const char *msg) {
    gs_arena_append_cstr(out, "[{\"id\":\"api-balance\",\"outcome\":{\"kind\":\"throw\",\"name\":\"");
    gs_arena_append_cstr(out, name);
    gs_arena_append_cstr(out, "\",\"message\":\"");
    gs_arena_append_cstr(out, msg);
    gs_arena_append_cstr(out, "\"}},{\"id\":\"display-balance\",\"outcome\":{\"kind\":\"throw\",\"name\":\"");
    gs_arena_append_cstr(out, name);
    gs_arena_append_cstr(out, "\",\"message\":\"");
    gs_arena_append_cstr(out, msg);
    gs_arena_append_cstr(out, "\"}}]\n");
}

static void emit_ok_scenarios(Arena *out, int64_t balance) {
    gs_arena_append_cstr(out, "[{\"id\":\"api-balance\",\"outcome\":{\"kind\":\"return\",\"value\":{\"type\":\"number\",\"value\":");
    gs_arena_append_i64_dec(out, balance);
    gs_arena_append_cstr(out, "}}},{\"id\":\"display-balance\",\"outcome\":{\"kind\":\"return\",\"value\":\"");
    gs_arena_append_i64_dec(out, balance);
    gs_arena_append_cstr(out, "\"}}]\n");
}

/* Skip any JSON value starting at *idx within buf[0..len). Returns 1 on OK. */
static int skip_json_value(const uint8_t *buf, uint64_t len, uint64_t *idx, int depth) {
    if (depth > 32) return 0;
    uint64_t i = *idx;
    while (i < len && is_ws(buf[i])) i++;
    if (i >= len) return 0;
    uint8_t c = buf[i];
    if (c == '"') {
        i++;
        while (i < len) {
            if (buf[i] == '\\') {
                i += 2;
                if (i > len) return 0;
            } else if (buf[i] == '"') {
                *idx = i + 1;
                return 1;
            } else {
                i++;
            }
        }
        return 0;
    }
    if (c == '{') {
        i++;
        while (i < len && is_ws(buf[i])) i++;
        if (i < len && buf[i] == '}') {
            *idx = i + 1;
            return 1;
        }
        while (i < len) {
            while (i < len && is_ws(buf[i])) i++;
            if (i >= len || buf[i] != '"') return 0;
            if (!skip_json_value(buf, len, &i, depth + 1)) return 0;
            while (i < len && is_ws(buf[i])) i++;
            if (i >= len || buf[i] != ':') return 0;
            i++;
            if (!skip_json_value(buf, len, &i, depth + 1)) return 0;
            while (i < len && is_ws(buf[i])) i++;
            if (i < len && buf[i] == ',') {
                i++;
                continue;
            }
            if (i < len && buf[i] == '}') {
                *idx = i + 1;
                return 1;
            }
            return 0;
        }
        return 0;
    }
    if (c == '[') {
        i++;
        while (i < len && is_ws(buf[i])) i++;
        if (i < len && buf[i] == ']') {
            *idx = i + 1;
            return 1;
        }
        while (i < len) {
            if (!skip_json_value(buf, len, &i, depth + 1)) return 0;
            while (i < len && is_ws(buf[i])) i++;
            if (i < len && buf[i] == ',') {
                i++;
                continue;
            }
            if (i < len && buf[i] == ']') {
                *idx = i + 1;
                return 1;
            }
            return 0;
        }
        return 0;
    }
    while (i < len && !is_ws(buf[i]) && buf[i] != ',' && buf[i] != '}' && buf[i] != ']') i++;
    *idx = i;
    return 1;
}

/* Result codes: 0=OK int, 1=json-invalid, 2=missing-field, 3=field-type-mismatch */
static int extract_balance_int(const uint8_t *buf, uint64_t len, int64_t *out_val) {
    Arena tmp;
    gs_arena_init(&tmp, g_json_tmp, sizeof(g_json_tmp));
    if (gs_json_validate_strict(buf, len, &tmp) != 0) return 1;

    uint64_t i = 0;
    while (i < len && is_ws(buf[i])) i++;
    if (i >= len || buf[i] != '{') return 3;
    i++;

    while (i < len) {
        while (i < len && is_ws(buf[i])) i++;
        if (i >= len) return 1;
        if (buf[i] == '}') return 2;
        if (buf[i] != '"') return 1;
        i++;
        uint64_t kstart = i;
        while (i < len && buf[i] != '"') {
            if (buf[i] == '\\') i++;
            i++;
        }
        if (i >= len) return 1;
        uint64_t klen = i - kstart;
        i++;
        while (i < len && is_ws(buf[i])) i++;
        if (i >= len || buf[i] != ':') return 1;
        i++;
        while (i < len && is_ws(buf[i])) i++;
        if (i >= len) return 1;

        if (klen == 7 && gs_mem_eq(buf + kstart, "balance", 7) == 1) {
            int neg = 0;
            if (buf[i] == '-') {
                neg = 1;
                i++;
            }
            if (i >= len || buf[i] < '0' || buf[i] > '9') return 3;
            uint64_t acc = 0;
            while (i < len && buf[i] >= '0' && buf[i] <= '9') {
                acc = acc * 10 + (uint64_t)(buf[i] - '0');
                i++;
                if (acc > 9000000000000000ULL) return 3;
            }
            if (i < len && (buf[i] == '.' || buf[i] == 'e' || buf[i] == 'E')) return 3;
            *out_val = neg ? -(int64_t)acc : (int64_t)acc;
            return 0;
        }
        if (!skip_json_value(buf, len, &i, 1)) return 1;
        while (i < len && is_ws(buf[i])) i++;
        if (i < len && buf[i] == ',') {
            i++;
            continue;
        }
        if (i < len && buf[i] == '}') return 2;
        return 1;
    }
    return 1;
}

static int eval_and_emit(const uint8_t *buf, uint64_t len, Arena *out) {
    int64_t bal = 0;
    int rc = extract_balance_int(buf, len, &bal);
    if (rc == 0) {
        emit_ok_scenarios(out, bal);
        return 0;
    } else if (rc == 2) {
        emit_throw_scenarios(out, "ContractError", "missing-field:balance");
        return 1;
    } else if (rc == 3) {
        emit_throw_scenarios(out, "TypeError", "field-type-mismatch:balance");
        return 1;
    }
    emit_throw_scenarios(out, "SyntaxError", "json-invalid");
    return 1;
}

static int run_selftest(Arena *out) {
    int64_t v = 0;
    int passed = 0;

    if (extract_balance_int((const uint8_t *)"{\"balance\":70}", 14, &v) == 0 && v == 70) passed++;
    if (extract_balance_int((const uint8_t *)"{\"balance\":0}", 13, &v) == 0 && v == 0) passed++;
    if (extract_balance_int((const uint8_t *)"{\"ok\":true,\"balance\":-5}", 24, &v) == 0 && v == -5) passed++;
    if (extract_balance_int((const uint8_t *)"{\"amount\":70}", 13, &v) == 2) passed++;
    if (extract_balance_int((const uint8_t *)"{\"balance\":\"70\"}", 16, &v) == 3) passed++;
    if (extract_balance_int((const uint8_t *)"{\"balance\":70,\"balance\":71}", 27, &v) == 1) passed++;
    if (extract_balance_int((const uint8_t *)"{\"balance\":70} garbage", 22, &v) == 1) passed++;
    if (path_is_safe("/wallet/balance") == 1 && path_is_safe("/wallet\r\n") == 0) passed++;

    if (passed != 8) {
        gs_arena_append_cstr(out, "{\"ok\":false,\"selftest\":");
        gs_arena_append_i64_dec(out, passed);
        gs_arena_append_cstr(out, "}\n");
        write_out(out);
        return 1;
    }
    gs_arena_append_cstr(out, "{\"ok\":true,\"selftest\":8}\n");
    write_out(out);
    return 0;
}

__attribute__((used)) void gs_main(uint64_t argc, char **argv) {
    Arena out;
    gs_arena_init(&out, g_out_buf, sizeof(g_out_buf));

    if (argc < 2) {
        emit_throw_scenarios(&out, "ArgError", "usage");
        write_out(&out);
        gs_sys_exit_group(2);
    }

    if (cstr_eq(argv[1], "--selftest")) {
        int rc = run_selftest(&out);
        gs_sys_exit_group(rc);
    }

    if (cstr_eq(argv[1], "--eval-json") && argc == 3) {
        const char *j = argv[2];
        int rc = eval_and_emit((const uint8_t *)j, gs_cstr_len(j), &out);
        write_out(&out);
        gs_sys_exit_group(rc);
    }

    if (cstr_eq(argv[1], "--probe") && (argc == 5 || argc == 6)) {
        const char *host = argv[2];
        const char *port_s = argv[3];
        const char *path = argv[4];
        uint64_t timeout_ms = 5000;
        uint64_t port = 0;

        if (!cstr_eq(host, "127.0.0.1")) {
            emit_throw_scenarios(&out, "SecurityError", "non-loopback-origin-rejected");
            write_out(&out);
            gs_sys_exit_group(2);
        }
        if (!parse_u64_strict(port_s, &port) || port < 1 || port > 65535) {
            emit_throw_scenarios(&out, "ArgError", "invalid-port");
            write_out(&out);
            gs_sys_exit_group(2);
        }
        if (!path_is_safe(path)) {
            emit_throw_scenarios(&out, "ArgError", "invalid-path");
            write_out(&out);
            gs_sys_exit_group(2);
        }
        if (argc == 6 && (!parse_u64_strict(argv[5], &timeout_ms) || timeout_ms == 0 || timeout_ms > 60000)) {
            emit_throw_scenarios(&out, "ArgError", "invalid-timeout");
            write_out(&out);
            gs_sys_exit_group(2);
        }

        uint32_t ipv4_net = 0x0100007FU; /* 127.0.0.1 in network byte order */
        uint16_t port_net = (uint16_t)(((port & 0xffU) << 8) | ((port >> 8) & 0xffU));
        Arena resp_arena;
        HttpResp resp;
        gs_arena_init(&resp_arena, g_resp_buf, sizeof(g_resp_buf));
        int64_t hrc = gs_http_get_ipv4(ipv4_net, port_net, "127.0.0.1", path, timeout_ms, &resp_arena, &resp);
        if (hrc != 0) {
            emit_throw_scenarios(&out, "NetworkError", "http-get-failed");
            write_out(&out);
            gs_sys_exit_group(2);
        }
        if (resp.status_code != 200) {
            gs_arena_append_cstr(&out, "[{\"id\":\"api-balance\",\"outcome\":{\"kind\":\"throw\",\"name\":\"HttpError\",\"message\":\"status-");
            gs_arena_append_i64_dec(&out, resp.status_code);
            gs_arena_append_cstr(&out, "\"}},{\"id\":\"display-balance\",\"outcome\":{\"kind\":\"throw\",\"name\":\"HttpError\",\"message\":\"status-");
            gs_arena_append_i64_dec(&out, resp.status_code);
            gs_arena_append_cstr(&out, "\"}}]\n");
            write_out(&out);
            gs_sys_exit_group(1);
        }

        uint8_t digest[32];
        uint8_t hex[64];
        gs_sha256(resp.body_ptr, resp.body_len, digest);
        gs_hex_encode(digest, 32, hex);
        (void)hex;

        int rc = eval_and_emit(resp.body_ptr, resp.body_len, &out);
        write_out(&out);
        gs_sys_exit_group(rc);
    }

    emit_throw_scenarios(&out, "ArgError", "invalid-args");
    write_out(&out);
    gs_sys_exit_group(2);
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "    mov (%rsp), %rdi\n"
    "    lea 8(%rsp), %rsi\n"
    "    and $-16, %rsp\n"
    "    call gs_main\n"
    "    mov $0, %rdi\n"
    "    call gs_sys_exit_group\n"
);
