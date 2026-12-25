/* Wave 91-100 zero-libc ELF64 core harness for test/native-websocket.test.mjs */
#include <stdint.h>

extern long gs_sys_write(int fd, const void *buf, uint64_t len);
__asm__(".text\n.globl _start\n.type _start, @function\n_start:\n"
        " xor %rbp, %rbp\n mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n"
        " and $-16, %rsp\n call gs_main\n mov %rax, %rdi\n"
        " mov $231, %rax\n syscall\n hlt\n");

static uint64_t slen(const char *s) { uint64_t n = 0; while (s[n]) n++; return n; }
static int seq(const char *a, const char *b) { while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b; }
static void wstr(const char *s) { (void)gs_sys_write(1, s, slen(s)); }
static void wu64(uint64_t v) {
    char b[32], t[32]; int i = 0, j = 0;
    if (!v) b[i++] = '0';
    else { while (v) { t[j++] = (char)('0' + v % 10ULL); v /= 10ULL; } while (j) b[i++] = t[--j]; }
    (void)gs_sys_write(1, b, (uint64_t)i);
}
static int pu64(const char *s, uint64_t *o) {
    if (!s || !*s) return 0;
    uint64_t v = 0;
    for (uint64_t i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        uint64_t d = (uint64_t)(s[i] - '0');
        if (v > (UINT64_MAX - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    *o = v;
    return 1;
}

static int valid_opcode(uint64_t op) {
    return op == 0 || op == 1 || op == 2 || op == 8 || op == 9 || op == 10;
}

static int utf8_check(const uint8_t *s, uint64_t n) {
    uint64_t i = 0;
    while (i < n) {
        uint8_t c = s[i];
        if (c < 0x80) { i++; continue; }
        if (c >= 0xC2 && c <= 0xDF) {
            if (i + 1 >= n || (s[i + 1] & 0xC0) != 0x80) return 0;
            i += 2;
        } else if (c >= 0xE0 && c <= 0xEF) {
            if (i + 2 >= n) return 0;
            uint8_t b1 = s[i + 1], b2 = s[i + 2];
            if ((b1 & 0xC0) != 0x80 || (b2 & 0xC0) != 0x80) return 0;
            if (c == 0xE0 && b1 < 0xA0) return 0;
            if (c == 0xED && b1 >= 0xA0) return 0;
            i += 3;
        } else if (c >= 0xF0 && c <= 0xF4) {
            if (i + 3 >= n) return 0;
            uint8_t b1 = s[i + 1], b2 = s[i + 2], b3 = s[i + 3];
            if ((b1 & 0xC0) != 0x80 || (b2 & 0xC0) != 0x80 || (b3 & 0xC0) != 0x80) return 0;
            if (c == 0xF0 && b1 < 0x90) return 0;
            if (c == 0xF4 && b1 >= 0x90) return 0;
            i += 4;
        } else {
            return 0;
        }
    }
    return 1;
}

static int run_selftest(void) {
    int p = 0;
    const uint8_t ok1[] = "hello";
    const uint8_t ok2[] = {0xD0, 0xBF, 0xD1, 0x80}; /* "пр" */
    const uint8_t bad1[] = {0xC0, 0xAF}; /* overlong */
    const uint8_t bad2[] = {0xED, 0xA0, 0x80}; /* surrogate */
    if (utf8_check(ok1, 5)) p++;
    if (utf8_check(ok2, 4)) p++;
    if (!utf8_check(bad1, 2)) p++;
    if (!utf8_check(bad2, 3)) p++;
    if (valid_opcode(1) && valid_opcode(8)) p++;
    if (!valid_opcode(3) && !valid_opcode(11)) p++;
    if (valid_opcode(9) && valid_opcode(10)) p++;
    if (!valid_opcode(7)) p++;
    wstr("SELFTEST_PASS native_websocket="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "utf8_valid")) {
        if (argc != 3) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t n = slen(argv[2]);
        if (utf8_check((const uint8_t *)argv[2], n)) {
            wstr("OK utf8_valid len="); wu64(n); wstr("\n");
            return 0;
        }
        wstr("ERR=invalid_utf8\n");
        return 1;
    }
    if (seq(argv[1], "check_frame")) {
        if (argc != 7) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t rsv, op, is_cli_rx, masked, fin;
        if (!pu64(argv[2], &rsv) || !pu64(argv[3], &op) || !pu64(argv[4], &is_cli_rx) ||
            !pu64(argv[5], &masked) || !pu64(argv[6], &fin)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (rsv != 0) { wstr("ERR=reserved_bits\n"); return 1; }
        if (!valid_opcode(op)) { wstr("ERR=bad_opcode\n"); return 1; }
        if (is_cli_rx && masked) { wstr("ERR=server_masked\n"); return 1; }
        if (!is_cli_rx && !masked) { wstr("ERR=client_unmasked\n"); return 1; }
        if (op >= 8 && !fin) { wstr("ERR=fragmented_control\n"); return 1; }
        wstr("OK check_frame valid=1\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
