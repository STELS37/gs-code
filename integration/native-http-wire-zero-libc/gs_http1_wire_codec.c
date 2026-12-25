/*
 * Standalone zero-libc ELF64 HTTP/1.1 request framing & RFC 4648 base64url wire codec.
 * Replaces pure framing/codec contract exercised by integration/native-wire/roundtrip.mjs.
 * Links selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s directly (zero libc, zero JS/Python).
 */

typedef unsigned char      u8;
typedef unsigned int       u32;
typedef unsigned long long u64;
typedef long long          i64;

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} GsArena;

extern i64  gs_sys_read(i64 fd, void *buf, u64 len);
extern i64  gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern void gs_arena_init(GsArena *a, u8 *base, u64 cap);
extern i64  gs_arena_append_bytes(GsArena *a, const u8 *src, u64 len);
extern i64  gs_arena_append_u8(GsArena *a, u8 b);
extern i64  gs_arena_append_cstr(GsArena *a, const char *s);
extern i64  gs_arena_append_u64_dec(GsArena *a, u64 v);
extern u64  gs_cstr_len(const char *s);
extern i64  gs_mem_eq(const u8 *a, const u8 *b, u64 len);

#define MAX_IN_BYTES   (1024u * 1024u)
#define MAX_BODY_BYTES (1024u * 1024u)
#define MAX_OUT_BYTES  (2u * 1024u * 1024u)

static u8 g_in[MAX_IN_BYTES];
static u8 g_body[MAX_BODY_BYTES];
static u8 g_out[MAX_OUT_BYTES];

static const char B64URL_ALPH[65] =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

static int str_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return (int)gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}

static u8 ascii_lower(u8 c) {
    return (c >= 'A' && c <= 'Z') ? (u8)(c + 32) : c;
}

static int ci_eq_n(const u8 *a, u64 alen, const char *b) {
    u64 blen = gs_cstr_len(b);
    if (alen != blen) return 0;
    for (u64 i = 0; i < alen; i++) {
        if (ascii_lower(a[i]) != ascii_lower((u8)b[i])) return 0;
    }
    return 1;
}

static int ci_contains_token(const u8 *val, u64 vlen, const char *tok) {
    u64 tlen = gs_cstr_len(tok);
    u64 i = 0;
    while (i < vlen) {
        while (i < vlen && (val[i] == ' ' || val[i] == '\t' || val[i] == ',')) i++;
        u64 start = i;
        while (i < vlen && val[i] != ',' && val[i] != ' ' && val[i] != '\t') i++;
        if (i - start == tlen && ci_eq_n(val + start, i - start, tok)) return 1;
        while (i < vlen && val[i] != ',') i++;
    }
    return 0;
}

static int is_tchar(u8 c) {
    if ((c >= '0' && c <= '9') || (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z')) return 1;
    switch (c) {
        case '!': case '#': case '$': case '%': case '&': case '\'': case '*':
        case '+': case '-': case '.': case '^': case '_': case '`': case '|': case '~':
            return 1;
        default:
            return 0;
    }
}

static int hex_val(u8 c) {
    if (c >= '0' && c <= '9') return (int)(c - '0');
    if (c >= 'a' && c <= 'f') return (int)(c - 'a' + 10);
    if (c >= 'A' && c <= 'F') return (int)(c - 'A' + 10);
    return -1;
}

static int b64url_val(u8 c) {
    if (c >= 'A' && c <= 'Z') return (int)(c - 'A');
    if (c >= 'a' && c <= 'z') return (int)(c - 'a' + 26);
    if (c >= '0' && c <= '9') return (int)(c - '0' + 52);
    if (c == '-') return 62;
    if (c == '_') return 63;
    return -1;
}

static i64 read_all_stdin(u8 *buf, u64 cap) {
    u64 total = 0;
    for (;;) {
        if (total == cap) {
            u8 extra;
            i64 r = gs_sys_read(0, &extra, 1);
            if (r == 0) break;
            if (r == -4) continue;
            return -1;
        }
        i64 r = gs_sys_read(0, buf + total, cap - total);
        if (r == -4) continue;
        if (r < 0) return -2;
        if (r == 0) break;
        total += (u64)r;
    }
    return (i64)total;
}

static i64 b64url_encode_into(GsArena *out, const u8 *src, u64 len) {
    u64 i = 0;
    while (i + 3 <= len) {
        u32 v = ((u32)src[i] << 16) | ((u32)src[i + 1] << 8) | (u32)src[i + 2];
        if (gs_arena_append_u8(out, (u8)B64URL_ALPH[(v >> 18) & 63u]) < 0) return -1;
        if (gs_arena_append_u8(out, (u8)B64URL_ALPH[(v >> 12) & 63u]) < 0) return -1;
        if (gs_arena_append_u8(out, (u8)B64URL_ALPH[(v >> 6) & 63u]) < 0) return -1;
        if (gs_arena_append_u8(out, (u8)B64URL_ALPH[v & 63u]) < 0) return -1;
        i += 3;
    }
    u64 rem = len - i;
    if (rem == 1) {
        u32 v = (u32)src[i] << 16;
        if (gs_arena_append_u8(out, (u8)B64URL_ALPH[(v >> 18) & 63u]) < 0) return -1;
        if (gs_arena_append_u8(out, (u8)B64URL_ALPH[(v >> 12) & 63u]) < 0) return -1;
    } else if (rem == 2) {
        u32 v = ((u32)src[i] << 16) | ((u32)src[i + 1] << 8);
        if (gs_arena_append_u8(out, (u8)B64URL_ALPH[(v >> 18) & 63u]) < 0) return -1;
        if (gs_arena_append_u8(out, (u8)B64URL_ALPH[(v >> 12) & 63u]) < 0) return -1;
        if (gs_arena_append_u8(out, (u8)B64URL_ALPH[(v >> 6) & 63u]) < 0) return -1;
    }
    return 0;
}

static i64 json_append_escaped(GsArena *out, const u8 *s, u64 len) {
    static const char HEX[17] = "0123456789abcdef";
    for (u64 i = 0; i < len; i++) {
        u8 c = s[i];
        if (c == '"' || c == '\\') {
            if (gs_arena_append_u8(out, '\\') < 0 || gs_arena_append_u8(out, c) < 0) return -1;
        } else if (c < 0x20 || c == 0x7f) {
            u8 esc[6] = {'\\', 'u', '0', '0', (u8)HEX[(c >> 4) & 15], (u8)HEX[c & 15]};
            if (gs_arena_append_bytes(out, esc, 6) < 0) return -1;
        } else {
            if (gs_arena_append_u8(out, c) < 0) return -1;
        }
    }
    return 0;
}

static int emit_error(int code, const char *reason) {
    GsArena out;
    gs_arena_init(&out, g_out, MAX_OUT_BYTES);
    (void)gs_arena_append_cstr(&out, "{\"status\":\"error\",\"code\":");
    (void)gs_arena_append_u64_dec(&out, (u64)code);
    (void)gs_arena_append_cstr(&out, ",\"reason\":\"");
    (void)gs_arena_append_cstr(&out, reason);
    (void)gs_arena_append_cstr(&out, "\"}\n");
    (void)gs_sys_write_all(1, out.base, out.pos);
    return code;
}

static int cmd_b64url_encode(void) {
    i64 n = read_all_stdin(g_in, MAX_IN_BYTES);
    if (n < 0) return 3;
    GsArena out;
    gs_arena_init(&out, g_out, MAX_OUT_BYTES);
    if (b64url_encode_into(&out, g_in, (u64)n) < 0) return 4;
    if (gs_sys_write_all(1, out.base, out.pos) < 0) return 5;
    return 0;
}

static int cmd_b64url_decode(void) {
    i64 n = read_all_stdin(g_in, MAX_IN_BYTES);
    if (n < 0) return 3;
    u64 len = (u64)n;
    if ((len & 3u) == 1u) return 20;
    GsArena out;
    gs_arena_init(&out, g_out, MAX_OUT_BYTES);
    u64 i = 0;
    while (i + 4 <= len) {
        int a = b64url_val(g_in[i]);
        int b = b64url_val(g_in[i + 1]);
        int c = b64url_val(g_in[i + 2]);
        int d = b64url_val(g_in[i + 3]);
        if (a < 0 || b < 0 || c < 0 || d < 0) return 20;
        u32 v = ((u32)a << 18) | ((u32)b << 12) | ((u32)c << 6) | (u32)d;
        if (gs_arena_append_u8(&out, (u8)((v >> 16) & 255u)) < 0) return 4;
        if (gs_arena_append_u8(&out, (u8)((v >> 8) & 255u)) < 0) return 4;
        if (gs_arena_append_u8(&out, (u8)(v & 255u)) < 0) return 4;
        i += 4;
    }
    u64 rem = len - i;
    if (rem == 2) {
        int a = b64url_val(g_in[i]);
        int b = b64url_val(g_in[i + 1]);
        if (a < 0 || b < 0 || (b & 15) != 0) return 20;
        u32 v = ((u32)a << 18) | ((u32)b << 12);
        if (gs_arena_append_u8(&out, (u8)((v >> 16) & 255u)) < 0) return 4;
    } else if (rem == 3) {
        int a = b64url_val(g_in[i]);
        int b = b64url_val(g_in[i + 1]);
        int c = b64url_val(g_in[i + 2]);
        if (a < 0 || b < 0 || c < 0 || (c & 3) != 0) return 20;
        u32 v = ((u32)a << 18) | ((u32)b << 12) | ((u32)c << 6);
        if (gs_arena_append_u8(&out, (u8)((v >> 16) & 255u)) < 0) return 4;
        if (gs_arena_append_u8(&out, (u8)((v >> 8) & 255u)) < 0) return 4;
    }
    if (gs_sys_write_all(1, out.base, out.pos) < 0) return 5;
    return 0;
}

static int find_crlf(const u8 *buf, u64 start, u64 len, u64 *out_pos) {
    for (u64 i = start; i < len; i++) {
        if (buf[i] == '\n') {
            if (i == start || buf[i - 1] != '\r') return -1;
            *out_pos = i - 1;
            return 1;
        }
        if (buf[i] == '\r') {
            if (i + 1 >= len) return 0;
            if (buf[i + 1] != '\n') return -1;
            *out_pos = i;
            return 1;
        }
    }
    return 0;
}

static int parse_u64_strict(const u8 *s, u64 len, u64 *out) {
    if (len == 0) return 0;
    u64 v = 0;
    for (u64 i = 0; i < len; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 d = (u64)(s[i] - '0');
        if (v > (0xffffffffffffffffULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    *out = v;
    return 1;
}

static int cmd_parse_http1(void) {
    i64 rn = read_all_stdin(g_in, MAX_IN_BYTES);
    if (rn < 0) return emit_error(3, "input_too_large");
    u64 len = (u64)rn;
    if (len == 0) return emit_error(2, "incomplete");

    u64 line_end = 0;
    int rc = find_crlf(g_in, 0, len, &line_end);
    if (rc == 0) return emit_error(2, "incomplete_request_line");
    if (rc < 0) return emit_error(13, "bare_cr_or_lf_in_request_line");

    u64 p = 0;
    while (p < line_end && g_in[p] != ' ') {
        if (!is_tchar(g_in[p])) return emit_error(13, "invalid_method");
        p++;
    }
    if (p == 0 || p >= line_end) return emit_error(13, "invalid_request_line");
    const u8 *method = g_in;
    u64 method_len = p;

    p++;
    u64 tstart = p;
    while (p < line_end && g_in[p] != ' ') {
        if (g_in[p] < 0x21 || g_in[p] == 0x7f) return emit_error(13, "invalid_target");
        p++;
    }
    if (p == tstart || p >= line_end) return emit_error(13, "invalid_request_line");
    const u8 *target = g_in + tstart;
    u64 target_len = p - tstart;

    p++;
    const u8 *ver = g_in + p;
    u64 ver_len = line_end - p;
    int is_http11 = (ver_len == 8 && gs_mem_eq(ver, (const u8 *)"HTTP/1.1", 8));
    int is_http10 = (ver_len == 8 && gs_mem_eq(ver, (const u8 *)"HTTP/1.0", 8));
    if (!is_http11 && !is_http10) return emit_error(13, "unsupported_http_version");

    u64 pos = line_end + 2;
    int has_host = 0;
    int has_cl = 0;
    u64 content_length = 0;
    int has_te = 0;
    int is_chunked = 0;
    int conn_close = is_http10 ? 1 : 0;

    for (;;) {
        rc = find_crlf(g_in, pos, len, &line_end);
        if (rc == 0) return emit_error(2, "incomplete_headers");
        if (rc < 0) return emit_error(13, "bare_cr_or_lf_in_headers");
        if (line_end == pos) {
            pos += 2;
            break;
        }
        u64 colon = pos;
        while (colon < line_end && g_in[colon] != ':') {
            if (!is_tchar(g_in[colon])) return emit_error(13, "invalid_header_name");
            colon++;
        }
        if (colon == pos || colon >= line_end) return emit_error(13, "invalid_header_line");
        const u8 *hname = g_in + pos;
        u64 hname_len = colon - pos;
        u64 vs = colon + 1;
        while (vs < line_end && (g_in[vs] == ' ' || g_in[vs] == '\t')) vs++;
        u64 ve = line_end;
        while (ve > vs && (g_in[ve - 1] == ' ' || g_in[ve - 1] == '\t')) ve--;
        for (u64 k = vs; k < ve; k++) {
            if ((g_in[k] < 0x20 && g_in[k] != '\t') || g_in[k] == 0x7f) {
                return emit_error(13, "invalid_header_value");
            }
        }
        const u8 *hval = g_in + vs;
        u64 hval_len = ve - vs;

        if (ci_eq_n(hname, hname_len, "host")) {
            if (has_host || hval_len == 0) return emit_error(13, "invalid_host_header");
            has_host = 1;
        } else if (ci_eq_n(hname, hname_len, "content-length")) {
            u64 cl_val = 0;
            if (!parse_u64_strict(hval, hval_len, &cl_val)) {
                return emit_error(13, "invalid_content_length");
            }
            if (has_cl && cl_val != content_length) {
                return emit_error(10, "conflicting_content_length");
            }
            has_cl = 1;
            content_length = cl_val;
        } else if (ci_eq_n(hname, hname_len, "transfer-encoding")) {
            has_te = 1;
            if (ci_contains_token(hval, hval_len, "chunked")) is_chunked = 1;
        } else if (ci_eq_n(hname, hname_len, "connection")) {
            if (ci_contains_token(hval, hval_len, "close")) conn_close = 1;
            else if (ci_contains_token(hval, hval_len, "keep-alive")) conn_close = 0;
        }
        pos = line_end + 2;
    }

    if (has_cl && has_te) return emit_error(10, "ambiguous_cl_and_te");
    if (has_te && !is_chunked) return emit_error(12, "unsupported_transfer_encoding");
    if (is_http11 && !has_host) return emit_error(11, "missing_host_header");

    GsArena body;
    gs_arena_init(&body, g_body, MAX_BODY_BYTES);
    int has_trailers = 0;
    u64 consumed = 0;

    if (is_chunked) {
        for (;;) {
            rc = find_crlf(g_in, pos, len, &line_end);
            if (rc == 0) return emit_error(2, "incomplete_chunk_size");
            if (rc < 0) return emit_error(12, "invalid_chunk_crlf");
            u64 csize = 0;
            u64 digits = 0;
            u64 k = pos;
            while (k < line_end && g_in[k] != ';') {
                int hv = hex_val(g_in[k]);
                if (hv < 0) return emit_error(12, "invalid_chunk_size");
                if (csize > (0xffffffffffffffffULL - (u64)hv) >> 4) {
                    return emit_error(12, "chunk_size_overflow");
                }
                csize = (csize << 4) | (u64)hv;
                digits++;
                k++;
            }
            if (digits == 0) return emit_error(12, "empty_chunk_size");
            pos = line_end + 2;
            if (csize == 0) {
                for (;;) {
                    rc = find_crlf(g_in, pos, len, &line_end);
                    if (rc == 0) return emit_error(2, "incomplete_trailers");
                    if (rc < 0) return emit_error(12, "invalid_trailer_crlf");
                    if (line_end == pos) {
                        pos += 2;
                        break;
                    }
                    has_trailers = 1;
                    pos = line_end + 2;
                }
                consumed = pos;
                break;
            }
            if (csize > MAX_BODY_BYTES || pos + csize + 2 > len) {
                return emit_error(2, "incomplete_chunk_data");
            }
            if (gs_arena_append_bytes(&body, g_in + pos, csize) < 0) {
                return emit_error(3, "body_too_large");
            }
            pos += csize;
            if (g_in[pos] != '\r' || g_in[pos + 1] != '\n') {
                return emit_error(12, "missing_chunk_terminator");
            }
            pos += 2;
        }
    } else if (has_cl) {
        if (content_length > MAX_BODY_BYTES) return emit_error(3, "body_too_large");
        if (pos + content_length > len) return emit_error(2, "incomplete_body");
        if (gs_arena_append_bytes(&body, g_in + pos, content_length) < 0) {
            return emit_error(3, "body_too_large");
        }
        consumed = pos + content_length;
    } else {
        consumed = pos;
    }

    GsArena out;
    gs_arena_init(&out, g_out, MAX_OUT_BYTES);
    (void)gs_arena_append_cstr(&out, "{\"status\":\"ok\",\"method\":\"");
    (void)json_append_escaped(&out, method, method_len);
    (void)gs_arena_append_cstr(&out, "\",\"target\":\"");
    (void)json_append_escaped(&out, target, target_len);
    (void)gs_arena_append_cstr(&out, "\",\"close\":");
    (void)gs_arena_append_u64_dec(&out, (u64)conn_close);
    (void)gs_arena_append_cstr(&out, ",\"chunked\":");
    (void)gs_arena_append_u64_dec(&out, (u64)is_chunked);
    (void)gs_arena_append_cstr(&out, ",\"trailers\":");
    (void)gs_arena_append_u64_dec(&out, (u64)has_trailers);
    (void)gs_arena_append_cstr(&out, ",\"consumed\":");
    (void)gs_arena_append_u64_dec(&out, consumed);
    (void)gs_arena_append_cstr(&out, ",\"body_bytes\":");
    (void)gs_arena_append_u64_dec(&out, body.pos);
    (void)gs_arena_append_cstr(&out, ",\"body_b64url\":\"");
    if (b64url_encode_into(&out, body.base, body.pos) < 0) return emit_error(4, "out_overflow");
    (void)gs_arena_append_cstr(&out, "\"}\n");
    if (gs_sys_write_all(1, out.base, out.pos) < 0) return 5;
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return emit_error(1, "usage_parse-http1_b64url-encode_b64url-decode");
    if (str_eq(argv[1], "parse-http1")) return cmd_parse_http1();
    if (str_eq(argv[1], "b64url-encode")) return cmd_b64url_encode();
    if (str_eq(argv[1], "b64url-decode")) return cmd_b64url_decode();
    return emit_error(1, "unknown_subcommand");
}

__asm__(
    ".intel_syntax noprefix\n"
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "    mov rdi, [rsp]\n"
    "    lea rsi, [rsp + 8]\n"
    "    and rsp, -16\n"
    "    call gs_main\n"
    "    mov edi, eax\n"
    "    mov eax, 231\n"
    "    syscall\n"
    ".att_syntax prefix\n"
);
