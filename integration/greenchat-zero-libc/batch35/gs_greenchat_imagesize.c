/*
 * Standalone zero-libc ELF64 kernel for GreenChat imagesize.ts
 * (batch35 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/imagesize.gs (PNG IHDR + WebP VP8/VP8L/VP8X).
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out_str(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static void out_u64(u64 v) {
    char buf[32]; int i = 0;
    if (v == 0) buf[i++] = '0';
    else while (v > 0) { buf[i++] = (char)('0' + (v % 10)); v /= 10; }
    char rev[32];
    for (int j = 0; j < i; j++) rev[j] = buf[i - 1 - j];
    gs_sys_write_all(1, rev, (u64)i);
}
static int streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}

static int hex_val(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}
static int decode_hex(const char *s, u8 *dst, u64 max_len, u64 *out_len) {
    u64 n = gs_cstr_len(s);
    if ((n & 1) != 0 || (n >> 1) > max_len) return 0;
    for (u64 i = 0; i < (n >> 1); i++) {
        int hi = hex_val(s[2 * i]);
        int lo = hex_val(s[2 * i + 1]);
        if (hi < 0 || lo < 0) return 0;
        dst[i] = (u8)((hi << 4) | lo);
    }
    *out_len = n >> 1;
    return 1;
}

static u32 u32_be(const u8 *b, u64 off) {
    return ((u32)b[off] << 24) | ((u32)b[off+1] << 16) | ((u32)b[off+2] << 8) | (u32)b[off+3];
}
static u32 u16_le(const u8 *b, u64 off) { return (u32)b[off] | ((u32)b[off+1] << 8); }
static u32 u24_le(const u8 *b, u64 off) { return u16_le(b, off) | ((u32)b[off+2] << 16); }
static u32 u32_le(const u8 *b, u64 off) { return u24_le(b, off) | ((u32)b[off+3] << 24); }
static int match4(const u8 *b, u64 off, u8 c0, u8 c1, u8 c2, u8 c3) {
    return b[off] == c0 && b[off+1] == c1 && b[off+2] == c2 && b[off+3] == c3;
}

/* Returns format: 0=invalid, 1=png, 2=webp */
static int parse_imagesize(const u8 *b, u64 len, u32 *out_w, u32 *out_h) {
    *out_w = 0; *out_h = 0;
    if (len >= 24 && b[0]==137 && b[1]==80 && b[2]==78 && b[3]==71 &&
        b[4]==13 && b[5]==10 && b[6]==26 && b[7]==10) {
        if (match4(b, 12, 'I', 'H', 'D', 'R')) {
            *out_w = u32_be(b, 16);
            *out_h = u32_be(b, 20);
            return 1;
        }
        return 0;
    }
    if (len >= 30 && match4(b, 0, 'R', 'I', 'F', 'F') && match4(b, 8, 'W', 'E', 'B', 'P')) {
        if (match4(b, 12, 'V', 'P', '8', ' ')) {
            if (b[23] == 157 && b[24] == 1 && b[25] == 42) {
                *out_w = u16_le(b, 26) & 16383u;
                *out_h = u16_le(b, 28) & 16383u;
                return 2;
            }
            return 0;
        }
        if (match4(b, 12, 'V', 'P', '8', 'L')) {
            if (b[20] == 47) {
                u32 bits = u32_le(b, 21);
                *out_w = (bits & 16383u) + 1u;
                *out_h = ((bits >> 14) & 16383u) + 1u;
                return 2;
            }
            return 0;
        }
        if (match4(b, 12, 'V', 'P', '8', 'X')) {
            *out_w = u24_le(b, 24) + 1u;
            *out_h = u24_le(b, 27) + 1u;
            return 2;
        }
        return 0;
    }
    return 0;
}

static int run_selftest(void) {
    u8 png[24] = {
        137,80,78,71,13,10,26,10, 0,0,0,13, 'I','H','D','R',
        0,0,2,128, 0,0,1,224, /* 640 x 480 */
    };
    u32 w = 0, h = 0;
    if (parse_imagesize(png, 24, &w, &h) != 1 || w != 640 || h != 480) return 1;
    u8 vp8x[30] = {
        'R','I','F','F', 0,0,0,0, 'W','E','B','P',
        'V','P','8','X', 10,0,0,0, 0,0,0,0,
        99,0,0, 49,0,0 /* 100 x 50 */
    };
    if (parse_imagesize(vp8x, 30, &w, &h) != 2 || w != 100 || h != 50) return 1;
    if (parse_imagesize(png, 10, &w, &h) != 0) return 1;
    out_str("SELFTEST_OK=3/3\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc != 3 || !streq(argv[1], "hex")) { out_str("ERR_USAGE\n"); return 2; }
    u8 buf[128]; u64 len = 0;
    if (!decode_hex(argv[2], buf, sizeof(buf), &len)) { out_str("ERR_HEX\n"); return 2; }
    u32 w = 0, h = 0;
    int fmt = parse_imagesize(buf, len, &w, &h);
    out_u64((u64)fmt); out_str(","); out_u64(w); out_str(","); out_u64(h); out_str("\n");
    return fmt > 0 ? 0 : 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %eax, %edi\n"
        "call gs_sys_exit_group\n"
    );
}
