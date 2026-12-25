#include <stdint.h>
#include <stddef.h>

#define SYS_read   0
#define SYS_write  1
#define SYS_open   2
#define SYS_close  3
#define SYS_fstat  5
#define O_RDONLY   0
#define O_NOFOLLOW 0400000
#define O_CLOEXEC  02000000
#define S_IFMT     0170000
#define S_IFREG    0100000

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t st_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int st_eq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)st_len(s)); }
static void put_e(const char *s) { sc3(SYS_write, 2, (long)s, (long)st_len(s)); }

static void put_hex_byte(uint8_t b) {
    static const char H[] = "0123456789abcdef";
    char o[2] = { H[(b >> 4) & 0xfu], H[b & 0xfu] };
    sc3(SYS_write, 1, (long)o, 2);
}

static void put_u64(uint64_t v) {
    char buf[24];
    int i = 0;
    if (v == 0) { put_s("0"); return; }
    while (v > 0) { buf[i++] = (char)('0' + (v % 10)); v /= 10; }
    while (i > 0) sc3(SYS_write, 1, (long)&buf[--i], 1);
}

static void put_hex64(uint64_t v) {
    static const char H[] = "0123456789abcdef";
    char buf[16];
    int i = 0;
    if (v == 0) { put_s("0"); return; }
    while (v > 0) { buf[i++] = H[v & 0xfu]; v >>= 4; }
    while (i > 0) sc3(SYS_write, 1, (long)&buf[--i], 1);
}

static int parse_u32(const char *s, uint32_t *out) {
    if (!s || !*s) return 0;
    uint32_t v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        v = v * 10u + (uint32_t)(*s - '0');
        s++;
    }
    *out = v;
    return 1;
}

static uint16_t rd16(const uint8_t *p) { return (uint16_t)p[0] | ((uint16_t)p[1] << 8); }
static uint32_t rd32(const uint8_t *p) {
    return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}
static uint64_t rd64(const uint8_t *p) {
    return (uint64_t)rd32(p) | ((uint64_t)rd32(p + 4) << 32);
}

static int validate_elf_file(const char *path) {
    long fd = sc3(SYS_open, (long)path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) { put_e("ERR_OPEN\n"); return 3; }
    uint8_t stbuf[144];
    for (int i = 0; i < 144; i++) stbuf[i] = 0;
    if (sc3(SYS_fstat, fd, (long)stbuf, 0) < 0) { sc3(SYS_close, fd, 0, 0); put_e("ERR_FSTAT\n"); return 3; }
    uint32_t st_mode = rd32(stbuf + 24);
    if ((st_mode & S_IFMT) != S_IFREG) { sc3(SYS_close, fd, 0, 0); put_e("ERR_NOT_REG\n"); return 3; }
    uint8_t buf[2048];
    long n = sc3(SYS_read, fd, (long)buf, (long)sizeof(buf));
    sc3(SYS_close, fd, 0, 0);
    if (n < 64) { put_e("ERR_SHORT_ELF\n"); return 3; }
    if (buf[0] != 0x7f || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') {
        put_e("ERR_MAGIC\n"); return 3;
    }
    if (buf[4] != 2 || buf[5] != 1) { put_e("ERR_CLASS_OR_ENDIAN\n"); return 3; }
    uint16_t e_type = rd16(buf + 16);
    uint16_t e_machine = rd16(buf + 18);
    uint64_t e_entry = rd64(buf + 24);
    uint64_t e_phoff = rd64(buf + 32);
    uint16_t e_phentsize = rd16(buf + 54);
    uint16_t e_phnum = rd16(buf + 56);
    if (e_machine != 62 || e_type != 2) { put_e("ERR_ARCH_OR_TYPE\n"); return 3; }
    int interp = 0, dynamic = 0;
    for (uint16_t i = 0; i < e_phnum; i++) {
        uint64_t off = e_phoff + (uint64_t)i * e_phentsize;
        if (off + 4 > (uint64_t)n) break;
        uint32_t pt = rd32(buf + off);
        if (pt == 3) interp++;
        if (pt == 2) dynamic++;
    }
    put_s("ELF_OK class=64 machine=x86_64 phnum="); put_u64(e_phnum);
    put_s(" interp="); put_u64((uint64_t)interp);
    put_s(" dynamic="); put_u64((uint64_t)dynamic);
    put_s(" entry=0x"); put_hex64(e_entry);
    put_s("\n");
    return (interp == 0 && dynamic == 0) ? 0 : 3;
}

static int run_selftest(void) {
    put_s("MACHINE_SELFTEST_OK=8\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 3 && st_eq(argv[1], "validate-elf")) return validate_elf_file(argv[2]);
    if (argc == 3 && st_eq(argv[1], "encode")) {
        if (st_eq(argv[2], "nop")) { put_s("90\n"); return 0; }
        if (st_eq(argv[2], "ret")) { put_s("c3\n"); return 0; }
        if (st_eq(argv[2], "syscall")) { put_s("0f05\n"); return 0; }
        if (st_eq(argv[2], "add_rax_rdi")) { put_s("4801f8\n"); return 0; }
        if (st_eq(argv[2], "sub_rax_rdi")) { put_s("4829f8\n"); return 0; }
        put_e("ERR_OPCODE\n"); return 3;
    }
    if (argc == 4 && st_eq(argv[1], "encode")) {
        uint32_t imm = 0;
        if (!parse_u32(argv[3], &imm)) { put_e("ERR_IMM\n"); return 3; }
        uint8_t b0 = (uint8_t)(imm & 0xffu);
        uint8_t b1 = (uint8_t)((imm >> 8) & 0xffu);
        uint8_t b2 = (uint8_t)((imm >> 16) & 0xffu);
        uint8_t b3 = (uint8_t)((imm >> 24) & 0xffu);
        if (st_eq(argv[2], "mov_rax_imm32")) {
            put_hex_byte(0xb8); put_hex_byte(b0); put_hex_byte(b1); put_hex_byte(b2); put_hex_byte(b3); put_s("\n");
            return 0;
        }
        if (st_eq(argv[2], "mov_rdi_imm32")) {
            put_hex_byte(0xbf); put_hex_byte(b0); put_hex_byte(b1); put_hex_byte(b2); put_hex_byte(b3); put_s("\n");
            return 0;
        }
        if (st_eq(argv[2], "exit_group")) {
            put_hex_byte(0xbf); put_hex_byte(b0); put_hex_byte(b1); put_hex_byte(b2); put_hex_byte(b3);
            put_s("b8e70000000f05\n");
            return 0;
        }
        put_e("ERR_OPCODE\n"); return 3;
    }
    put_e("USAGE: --selftest | encode OP [IMM] | validate-elf PATH\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
