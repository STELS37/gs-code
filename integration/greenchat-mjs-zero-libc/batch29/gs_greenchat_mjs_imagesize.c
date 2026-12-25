/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-imagesize.mjs
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define SYS_exit_g 231

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t my_strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int my_streq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }
static void write_u64(int fd, uint64_t v) {
    char buf[24]; size_t n = 0;
    if (v == 0) buf[n++] = '0';
    else { char t[24]; size_t k = 0; while (v > 0) { t[k++] = (char)('0' + (v % 10u)); v /= 10u; } while (k > 0) buf[n++] = t[--k]; }
    sc3(SYS_write, fd, (long)buf, (long)n);
}

static int hex_nib(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}
static int decode_hex(const char *s, uint8_t *out, size_t cap, size_t *len_out) {
    size_t slen = my_strlen(s);
    if (slen % 2 != 0 || slen / 2 > cap) return 0;
    for (size_t i = 0; i < slen / 2; i++) {
        int hi = hex_nib(s[i * 2]), lo = hex_nib(s[i * 2 + 1]);
        if (hi < 0 || lo < 0) return 0;
        out[i] = (uint8_t)((hi << 4) | lo);
    }
    *len_out = slen / 2;
    return 1;
}
static uint32_t rd_be32(const uint8_t *b) {
    return ((uint32_t)b[0] << 24) | ((uint32_t)b[1] << 16) | ((uint32_t)b[2] << 8) | b[3];
}
static uint16_t rd_le16(const uint8_t *b) {
    return (uint16_t)((uint16_t)b[0] | ((uint16_t)b[1] << 8));
}
static uint32_t rd_le24(const uint8_t *b) {
    return (uint32_t)b[0] | ((uint32_t)b[1] << 8) | ((uint32_t)b[2] << 16);
}
static uint32_t rd_le32(const uint8_t *b) {
    return (uint32_t)b[0] | ((uint32_t)b[1] << 8) | ((uint32_t)b[2] << 16) | ((uint32_t)b[3] << 24);
}

static int parse_image_dims(const uint8_t *b, size_t n, uint32_t *w_o, uint32_t *h_o) {
    if (n >= 24 && b[0]==0x89 && b[1]==0x50 && b[2]==0x4E && b[3]==0x47 &&
        b[4]==0x0D && b[5]==0x0A && b[6]==0x1A && b[7]==0x0A &&
        b[12]=='I' && b[13]=='H' && b[14]=='D' && b[15]=='R') {
        *w_o = rd_be32(b + 16);
        *h_o = rd_be32(b + 20);
        return 1;
    }
    if (n >= 30 && b[0]=='R' && b[1]=='I' && b[2]=='F' && b[3]=='F' &&
        b[8]=='W' && b[9]=='E' && b[10]=='B' && b[11]=='P') {
        if (b[12]=='V' && b[13]=='P' && b[14]=='8' && b[15]==' ') {
            if (b[23]==0x9D && b[24]==0x01 && b[25]==0x2A) {
                *w_o = rd_le16(b + 26) & 0x3FFFu;
                *h_o = rd_le16(b + 28) & 0x3FFFu;
                return 1;
            }
            return 0;
        }
        if (b[12]=='V' && b[13]=='P' && b[14]=='8' && b[15]=='L') {
            if (b[20]==0x2F) {
                uint32_t bits = rd_le32(b + 21);
                *w_o = (bits & 0x3FFFu) + 1u;
                *h_o = ((bits >> 14) & 0x3FFFu) + 1u;
                return 1;
            }
            return 0;
        }
        if (b[12]=='V' && b[13]=='P' && b[14]=='8' && b[15]=='X') {
            *w_o = rd_le24(b + 24) + 1u;
            *h_o = rd_le24(b + 27) + 1u;
            return 1;
        }
    }
    return 0;
}

static int run_selftest(void) {
    int ok = 0;
    uint32_t w = 0, h = 0;
    uint8_t png[24] = {0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A, 0,0,0,13, 'I','H','D','R', 0,0,2,0, 0,0,1,0};
    if (parse_image_dims(png, 24, &w, &h) && w == 512 && h == 256) ok++;
    if (!parse_image_dims(png, 23, &w, &h)) ok++;
    png[12] = 'X';
    if (!parse_image_dims(png, 24, &w, &h)) ok++;
    uint8_t vp8[30] = {'R','I','F','F',0,0,0,0,'W','E','B','P','V','P','8',' ',0,0,0,0,0,0,0,0x9D,0x01,0x2A,0xFF,0xFF,0x23,0xC1};
    if (parse_image_dims(vp8, 30, &w, &h) && w == 16383 && h == 0x0123) ok++;
    vp8[23] = 0;
    if (!parse_image_dims(vp8, 30, &w, &h)) ok++;
    uint8_t vp8l[30] = {'R','I','F','F',0,0,0,0,'W','E','B','P','V','P','8','L',0,0,0,0,0x2F,0,0,0,0};
    if (parse_image_dims(vp8l, 30, &w, &h) && w == 1 && h == 1) ok++;
    uint8_t vp8x[30] = {'R','I','F','F',0,0,0,0,'W','E','B','P','V','P','8','X',0,0,0,0,0,0,0,0,0xFF,0xFF,0xFF,0xFF,0xFF,0xFF};
    if (parse_image_dims(vp8x, 30, &w, &h) && w == 16777216 && h == 16777216) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--dims")) {
        if (argc != 3) return 2;
        uint8_t buf[256]; size_t n = 0;
        if (!decode_hex(argv[2], buf, sizeof(buf), &n)) return 2;
        uint32_t w = 0, h = 0;
        if (!parse_image_dims(buf, n, &w, &h)) { write_str(1, "NULL\n"); return 0; }
        write_u64(1, w); write_str(1, " "); write_u64(1, h); write_str(1, "\n"); return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
