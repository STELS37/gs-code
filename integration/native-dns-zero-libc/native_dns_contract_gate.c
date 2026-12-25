/*
 * Standalone zero-libc ELF64 DNS wire-packet contract gate.
 * Links selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s directly (zero libc, zero JS/Python).
 *
 * Modes:
 *   --selftest  Runs built-in positive and negative DNS packet contract vectors.
 *   (default)   Parses & validates a raw RFC 1035 DNS packet from stdin (fail-closed).
 */

typedef unsigned char      u8;
typedef unsigned short     u16;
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
extern i64  gs_arena_append_cstr(GsArena *a, const char *s);
extern i64  gs_arena_append_u64_dec(GsArena *a, u64 v);
extern u64  gs_cstr_len(const char *s);

#define MAX_DNS_BYTES 4096u
#define MAX_OUT_BYTES 4096u
#define MAX_PTR_JUMPS 16u

static u8 g_in[MAX_DNS_BYTES];
static u8 g_out[MAX_OUT_BYTES];

typedef struct {
    u16 id;
    u16 flags;
    u16 qr;
    u16 opcode;
    u16 rcode;
    u16 qd;
    u16 an;
    u16 ns;
    u16 ar;
    u64 bytes;
} DnsSummary;

static int str_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la != lb) return 0;
    for (u64 i = 0; i < la; i++) {
        if (a[i] != b[i]) return 0;
    }
    return 1;
}

static u16 read_u16_be(const u8 *p) {
    return (u16)(((u16)p[0] << 8) | (u16)p[1]);
}

static int emit_err(int rc, const char *code) {
    GsArena out;
    gs_arena_init(&out, g_out, MAX_OUT_BYTES);
    (void)gs_arena_append_cstr(&out, "{\"ok\":false,\"err\":\"");
    (void)gs_arena_append_cstr(&out, code);
    (void)gs_arena_append_cstr(&out, "\"}\n");
    (void)gs_sys_write_all(2, out.base, out.pos);
    return rc;
}

static i64 read_stdin_all(u8 *buf, u64 cap, u64 *out_len) {
    u64 total = 0;
    for (;;) {
        if (total >= cap) {
            u8 extra;
            i64 n = gs_sys_read(0, &extra, 1u);
            if (n == -4) continue;
            if (n > 0) return -2; /* oversized */
            break;
        }
        i64 n = gs_sys_read(0, buf + total, cap - total);
        if (n == -4) continue;
        if (n < 0) return -1;
        if (n == 0) break;
        total += (u64)n;
    }
    *out_len = total;
    return 0;
}

/*
 * Parse & validate RFC 1035 domain name starting at *pos.
 * Enforces: label len <= 63, reserved prefix 0x40/0x80 rejected,
 * compression pointers strictly backward (target < cur) and <= MAX_PTR_JUMPS,
 * expanded wire length <= 255, and strict bounds check against len.
 */
static const char *parse_dns_name(const u8 *buf, u64 len, u64 *pos) {
    u64 cur = *pos;
    u64 expanded = 0;
    u64 jumps = 0;
    int jumped = 0;
    u64 next_pos = 0;

    if (cur >= len) return "truncated_name";

    for (;;) {
        if (cur >= len) return "truncated_name";
        u8 tag = buf[cur];
        u8 kind = (u8)(tag & 0xC0u);

        if (kind == 0xC0u) {
            if (cur + 2u > len) return "truncated_ptr";
            u16 target = (u16)(read_u16_be(buf + cur) & 0x3FFFu);
            if ((u64)target >= cur) return "invalid_ptr_forward_or_loop";
            if ((u64)target < 12u) return "invalid_ptr_header";
            jumps++;
            if (jumps > MAX_PTR_JUMPS) return "too_many_ptr_jumps";
            if (!jumped) {
                next_pos = cur + 2u;
                jumped = 1;
            }
            cur = (u64)target;
            continue;
        }

        if (kind != 0x00u) return "reserved_label_type";

        if (tag == 0u) {
            expanded += 1u;
            if (expanded > 255u) return "name_too_long";
            cur += 1u;
            *pos = jumped ? next_pos : cur;
            return 0;
        }

        /* label length 1..63 */
        if (cur + 1u + (u64)tag > len) return "truncated_label";
        expanded += 1u + (u64)tag;
        if (expanded > 255u) return "name_too_long";
        cur += 1u + (u64)tag;
    }
}

static const char *validate_dns_packet(const u8 *buf, u64 len, DnsSummary *sum) {
    if (len < 12u) return "truncated_header";
    if (len > MAX_DNS_BYTES) return "packet_too_large";

    u16 id = read_u16_be(buf + 0);
    u16 flags = read_u16_be(buf + 2);
    u16 qd = read_u16_be(buf + 4);
    u16 an = read_u16_be(buf + 6);
    u16 ns = read_u16_be(buf + 8);
    u16 ar = read_u16_be(buf + 10);

    u64 pos = 12u;

    for (u16 i = 0; i < qd; i++) {
        const char *err = parse_dns_name(buf, len, &pos);
        if (err) return err;
        if (pos + 4u > len) return "truncated_question";
        u16 qtype = read_u16_be(buf + pos);
        u16 qclass = read_u16_be(buf + pos + 2);
        if (qtype == 0u || qclass == 0u) return "invalid_question_type_or_class";
        pos += 4u;
    }

    u32 rr_total = (u32)an + (u32)ns + (u32)ar;
    for (u32 i = 0; i < rr_total; i++) {
        const char *err = parse_dns_name(buf, len, &pos);
        if (err) return err;
        if (pos + 10u > len) return "truncated_rr_header";
        u16 rtype = read_u16_be(buf + pos);
        u16 rclass = read_u16_be(buf + pos + 2);
        u16 rdlen = read_u16_be(buf + pos + 8);
        if (rtype == 0u || rclass == 0u) return "invalid_rr_type_or_class";
        pos += 10u;
        if (pos + (u64)rdlen > len) return "truncated_rr_rdata";
        pos += (u64)rdlen;
    }

    if (pos != len) return "trailing_bytes";

    if (sum) {
        sum->id = id;
        sum->flags = flags;
        sum->qr = (u16)((flags >> 15) & 1u);
        sum->opcode = (u16)((flags >> 11) & 0xFu);
        sum->rcode = (u16)(flags & 0xFu);
        sum->qd = qd;
        sum->an = an;
        sum->ns = ns;
        sum->ar = ar;
        sum->bytes = len;
    }
    return 0;
}

static int run_selftest(void) {
    /* 1. Valid DNS query for example.com A IN */
    static const u8 valid_query[] = {
        0x12, 0x34, 0x01, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
        7, 'e','x','a','m','p','l','e', 3, 'c','o','m', 0,
        0x00, 0x01, 0x00, 0x01
    };
    /* 2. Valid DNS response with compression pointer to offset 12 (0xC00C) and A record */
    static const u8 valid_resp[] = {
        0x12, 0x34, 0x81, 0x80, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00,
        7, 'e','x','a','m','p','l','e', 3, 'c','o','m', 0,
        0x00, 0x01, 0x00, 0x01,
        0xC0, 0x0C, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0x01, 0x2C, 0x00, 0x04,
        93, 184, 216, 34
    };
    /* 3. Truncated header (<12B) */
    static const u8 trunc_hdr[] = { 0x12, 0x34, 0x01, 0x00 };
    /* 4. Truncated label */
    static const u8 trunc_lbl[] = {
        0x12, 0x34, 0x01, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
        10, 'e','x','a'
    };
    /* 5. Compression pointer forward/loop (0xC01D points to itself at offset 29) */
    static const u8 ptr_loop[] = {
        0x12, 0x34, 0x81, 0x80, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00,
        7, 'e','x','a','m','p','l','e', 3, 'c','o','m', 0,
        0x00, 0x01, 0x00, 0x01,
        0xC0, 0x1D, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0x00, 0x3C, 0x00, 0x04,
        1, 2, 3, 4
    };
    /* 6. Truncated rdata */
    static const u8 trunc_rdata[] = {
        0x12, 0x34, 0x81, 0x80, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00,
        7, 'e','x','a','m','p','l','e', 3, 'c','o','m', 0,
        0x00, 0x01, 0x00, 0x01,
        0xC0, 0x0C, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0x00, 0x3C, 0x00, 0x04,
        1, 2
    };
    /* 7. Reserved label type (0x40) */
    static const u8 bad_lbl_type[] = {
        0x12, 0x34, 0x01, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
        0x40, 0x00, 0x00, 0x01, 0x00, 0x01
    };

    u64 passed = 0;
    u64 failed = 0;
    DnsSummary s;

    if (validate_dns_packet(valid_query, sizeof(valid_query), &s) == 0 && s.qd == 1 && s.qr == 0) passed++; else failed++;
    if (validate_dns_packet(valid_resp, sizeof(valid_resp), &s) == 0 && s.qd == 1 && s.an == 1 && s.qr == 1) passed++; else failed++;
    if (validate_dns_packet(trunc_hdr, sizeof(trunc_hdr), 0) != 0) passed++; else failed++;
    if (validate_dns_packet(trunc_lbl, sizeof(trunc_lbl), 0) != 0) passed++; else failed++;
    if (validate_dns_packet(ptr_loop, sizeof(ptr_loop), 0) != 0) passed++; else failed++;
    if (validate_dns_packet(trunc_rdata, sizeof(trunc_rdata), 0) != 0) passed++; else failed++;
    if (validate_dns_packet(bad_lbl_type, sizeof(bad_lbl_type), 0) != 0) passed++; else failed++;

    GsArena out;
    gs_arena_init(&out, g_out, MAX_OUT_BYTES);
    (void)gs_arena_append_cstr(&out, failed == 0 ? "{\"ok\":true" : "{\"ok\":false");
    (void)gs_arena_append_cstr(&out, ",\"suite\":\"native-dns\",\"passed\":");
    (void)gs_arena_append_u64_dec(&out, passed);
    (void)gs_arena_append_cstr(&out, ",\"failed\":");
    (void)gs_arena_append_u64_dec(&out, failed);
    (void)gs_arena_append_cstr(&out, "}\n");
    (void)gs_sys_write_all(1, out.base, out.pos);
    return failed == 0 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc >= 2) {
        return emit_err(1, "unknown_arg");
    }

    u64 len = 0;
    i64 rc = read_stdin_all(g_in, MAX_DNS_BYTES, &len);
    if (rc == -2) return emit_err(2, "packet_too_large");
    if (rc < 0) return emit_err(3, "read_error");

    DnsSummary s;
    const char *err = validate_dns_packet(g_in, len, &s);
    if (err) return emit_err(2, err);

    GsArena out;
    gs_arena_init(&out, g_out, MAX_OUT_BYTES);
    (void)gs_arena_append_cstr(&out, "{\"ok\":true,\"id\":");
    (void)gs_arena_append_u64_dec(&out, s.id);
    (void)gs_arena_append_cstr(&out, ",\"qr\":");
    (void)gs_arena_append_u64_dec(&out, s.qr);
    (void)gs_arena_append_cstr(&out, ",\"qd\":");
    (void)gs_arena_append_u64_dec(&out, s.qd);
    (void)gs_arena_append_cstr(&out, ",\"an\":");
    (void)gs_arena_append_u64_dec(&out, s.an);
    (void)gs_arena_append_cstr(&out, ",\"ns\":");
    (void)gs_arena_append_u64_dec(&out, s.ns);
    (void)gs_arena_append_cstr(&out, ",\"ar\":");
    (void)gs_arena_append_u64_dec(&out, s.ar);
    (void)gs_arena_append_cstr(&out, ",\"bytes\":");
    (void)gs_arena_append_u64_dec(&out, s.bytes);
    (void)gs_arena_append_cstr(&out, "}\n");
    if (gs_sys_write_all(1, out.base, out.pos) < 0) return 5;
    return 0;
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
