/*
 * Standalone zero-libc ELF64 storage row-page checksum & integrity contract gate.
 * Links selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s directly (zero libc, zero JS/Python).
 *
 * Row-page binary format (little-endian, 24-byte header):
 *   [0..4)   magic       = 0x47535250 ("GSRP")
 *   [4..6)   version     = 1
 *   [6..8)   row_count   = number of rows
 *   [8..12)  payload_len = exact payload byte length (total_len == 24 + payload_len)
 *   [12..16) capacity    = logical page capacity (24 + payload_len <= capacity)
 *   [16..20) flags       = 0 (reserved)
 *   [20..24) crc32       = IEEE 802.3 CRC-32 over header [0..20) + payload [24..24+payload_len)
 *
 * Row entry (8-byte header + value bytes):
 *   [0..4)   row_id      = strictly increasing u32
 *   [4..6)   val_len     = value byte length
 *   [6..8)   reserved    = 0
 *   [8..)    val         = val_len bytes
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

#define MAX_PAGE_BYTES (1024u * 1024u)
#define MAX_OUT_BYTES  4096u
#define PAGE_HDR_BYTES 24u
#define ROW_HDR_BYTES  8u
#define PAGE_MAGIC     0x47535250u /* "GSRP" LE */

static u8 g_in[MAX_PAGE_BYTES];
static u8 g_out[MAX_OUT_BYTES];

typedef struct {
    u16 row_count;
    u32 payload_len;
    u32 capacity;
    u32 crc32;
} PageSummary;

static int str_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la != lb) return 0;
    for (u64 i = 0; i < la; i++) {
        if (a[i] != b[i]) return 0;
    }
    return 1;
}

static u16 read_u16_le(const u8 *p) {
    return (u16)((u16)p[0] | ((u16)p[1] << 8));
}

static u32 read_u32_le(const u8 *p) {
    return (u32)p[0]
         | ((u32)p[1] << 8)
         | ((u32)p[2] << 16)
         | ((u32)p[3] << 24);
}

static void write_u32_le(u8 *p, u32 v) {
    p[0] = (u8)(v & 0xFFu);
    p[1] = (u8)((v >> 8) & 0xFFu);
    p[2] = (u8)((v >> 16) & 0xFFu);
    p[3] = (u8)((v >> 24) & 0xFFu);
}

static u32 crc32_update(u32 crc, const u8 *data, u64 len) {
    for (u64 i = 0; i < len; i++) {
        crc ^= (u32)data[i];
        for (int b = 0; b < 8; b++) {
            u32 mask = (u32)-(i64)(crc & 1u);
            crc = (crc >> 1) ^ (0xEDB88320u & mask);
        }
    }
    return crc;
}

static u32 page_compute_crc32(const u8 *buf, u32 payload_len) {
    u32 crc = 0xFFFFFFFFu;
    crc = crc32_update(crc, buf, 20u);
    crc = crc32_update(crc, buf + PAGE_HDR_BYTES, (u64)payload_len);
    return ~crc;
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
            if (n > 0) return -2;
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

static const char *validate_row_page(const u8 *buf, u64 len, PageSummary *sum) {
    if (len < PAGE_HDR_BYTES) return "truncated_header";
    u32 magic = read_u32_le(buf + 0);
    if (magic != PAGE_MAGIC) return "bad_magic";
    u16 version = read_u16_le(buf + 4);
    if (version != 1u) return "bad_version";
    u16 row_count = read_u16_le(buf + 6);
    u32 payload_len = read_u32_le(buf + 8);
    u32 capacity = read_u32_le(buf + 12);
    u32 flags = read_u32_le(buf + 16);
    u32 expected_crc = read_u32_le(buf + 20);

    if (flags != 0u) return "bad_flags";
    if ((u64)payload_len > len - PAGE_HDR_BYTES) return "truncated_payload";
    if ((u64)PAGE_HDR_BYTES + (u64)payload_len != len) return "trailing_bytes";
    if (len > (u64)capacity) return "exceeds_capacity";

    u32 actual_crc = page_compute_crc32(buf, payload_len);
    if (actual_crc != expected_crc) return "checksum_mismatch";

    u64 pos = PAGE_HDR_BYTES;
    u64 end = PAGE_HDR_BYTES + (u64)payload_len;
    u32 prev_id = 0;
    for (u16 i = 0; i < row_count; i++) {
        if (pos + ROW_HDR_BYTES > end) return "truncated_row_header";
        u32 row_id = read_u32_le(buf + pos);
        u16 val_len = read_u16_le(buf + pos + 4);
        u16 reserved = read_u16_le(buf + pos + 6);
        if (reserved != 0u) return "bad_row_reserved";
        if (i > 0 && row_id <= prev_id) return "unsorted_or_dup_row_id";
        prev_id = row_id;
        pos += ROW_HDR_BYTES;
        if (pos + (u64)val_len > end) return "truncated_row_value";
        pos += (u64)val_len;
    }
    if (pos != end) return "payload_trailing_bytes";

    if (sum) {
        sum->row_count = row_count;
        sum->payload_len = payload_len;
        sum->capacity = capacity;
        sum->crc32 = actual_crc;
    }
    return 0;
}

static int run_selftest(void) {
    u64 passed = 0;
    u64 failed = 0;
    PageSummary s;

    /* 1. Valid empty row-page */
    u8 empty_page[24] = {
        0x50, 0x52, 0x53, 0x47, /* magic */
        0x01, 0x00,             /* version=1 */
        0x00, 0x00,             /* row_count=0 */
        0x00, 0x00, 0x00, 0x00, /* payload_len=0 */
        0x00, 0x01, 0x00, 0x00, /* capacity=256 */
        0x00, 0x00, 0x00, 0x00, /* flags=0 */
        0x00, 0x00, 0x00, 0x00  /* crc32 placeholder */
    };
    write_u32_le(empty_page + 20, page_compute_crc32(empty_page, 0u));
    if (validate_row_page(empty_page, sizeof(empty_page), &s) == 0 && s.row_count == 0) passed++; else failed++;

    /* 2. Valid 2-row page */
    u8 two_row[24 + (8 + 2) + (8 + 3)] = {
        0x50, 0x52, 0x53, 0x47, /* magic */
        0x01, 0x00,             /* version=1 */
        0x02, 0x00,             /* row_count=2 */
        21, 0x00, 0x00, 0x00,   /* payload_len=21 */
        0x00, 0x01, 0x00, 0x00, /* capacity=256 */
        0x00, 0x00, 0x00, 0x00, /* flags=0 */
        0x00, 0x00, 0x00, 0x00, /* crc32 placeholder */
        /* row 1: id=10, len=2, "gs" */
        10, 0, 0, 0, 2, 0, 0, 0, 'g', 's',
        /* row 2: id=20, len=3, "elf" */
        20, 0, 0, 0, 3, 0, 0, 0, 'e', 'l', 'f'
    };
    write_u32_le(two_row + 20, page_compute_crc32(two_row, 21u));
    if (validate_row_page(two_row, sizeof(two_row), &s) == 0 && s.row_count == 2 && s.payload_len == 21u) passed++; else failed++;

    /* 3. Single-bit payload corruption fails checksum (fail-closed) */
    u8 corrupt[sizeof(two_row)];
    for (u64 i = 0; i < sizeof(two_row); i++) corrupt[i] = two_row[i];
    corrupt[32] ^= 0x01u;
    if (validate_row_page(corrupt, sizeof(corrupt), 0) != 0) passed++; else failed++;

    /* 4. Bad magic */
    u8 bad_magic[24];
    for (u64 i = 0; i < 24; i++) bad_magic[i] = empty_page[i];
    bad_magic[0] = 'X';
    write_u32_le(bad_magic + 20, page_compute_crc32(bad_magic, 0u));
    if (validate_row_page(bad_magic, sizeof(bad_magic), 0) != 0) passed++; else failed++;

    /* 5. Truncated header */
    if (validate_row_page(empty_page, 10u, 0) != 0) passed++; else failed++;

    /* 6. Truncated payload */
    if (validate_row_page(two_row, 30u, 0) != 0) passed++; else failed++;

    /* 7. Out-of-order row_id even with valid CRC-32 */
    u8 unsorted[sizeof(two_row)];
    for (u64 i = 0; i < sizeof(two_row); i++) unsorted[i] = two_row[i];
    unsorted[24] = 30; /* row 1 id=30 > row 2 id=20 */
    write_u32_le(unsorted + 20, page_compute_crc32(unsorted, 21u));
    if (validate_row_page(unsorted, sizeof(unsorted), 0) != 0) passed++; else failed++;

    GsArena out;
    gs_arena_init(&out, g_out, MAX_OUT_BYTES);
    (void)gs_arena_append_cstr(&out, failed == 0 ? "{\"ok\":true" : "{\"ok\":false");
    (void)gs_arena_append_cstr(&out, ",\"suite\":\"native-storage\",\"passed\":");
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
    i64 rc = read_stdin_all(g_in, MAX_PAGE_BYTES, &len);
    if (rc == -2) return emit_err(2, "page_too_large");
    if (rc < 0) return emit_err(3, "read_error");

    PageSummary s;
    const char *err = validate_row_page(g_in, len, &s);
    if (err) return emit_err(2, err);

    GsArena out;
    gs_arena_init(&out, g_out, MAX_OUT_BYTES);
    (void)gs_arena_append_cstr(&out, "{\"ok\":true,\"rows\":");
    (void)gs_arena_append_u64_dec(&out, s.row_count);
    (void)gs_arena_append_cstr(&out, ",\"payload_bytes\":");
    (void)gs_arena_append_u64_dec(&out, s.payload_len);
    (void)gs_arena_append_cstr(&out, ",\"capacity\":");
    (void)gs_arena_append_u64_dec(&out, s.capacity);
    (void)gs_arena_append_cstr(&out, ",\"crc32\":");
    (void)gs_arena_append_u64_dec(&out, s.crc32);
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
