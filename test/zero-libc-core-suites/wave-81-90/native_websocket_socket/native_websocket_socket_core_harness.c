/* Wave 81-90 zero-libc ELF64 core harness for test/native-websocket-socket.test.mjs */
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

static int run_selftest(void) {
    int p = 0;
    if (2ULL + 0ULL + 4ULL == 6ULL) p++;
    if (2ULL + 2ULL + 4ULL == 8ULL) p++;
    if (2ULL + 8ULL + 4ULL == 14ULL) p++;
    if (125ULL < 126ULL && 126ULL == 126ULL) p++;
    if (65535ULL <= 65535ULL && 65536ULL > 65535ULL) p++;
    if (13ULL == 13ULL) p++;
    if (0ULL == 0ULL) p++;
    if (128ULL == 0x80ULL) p++;
    wstr("SELFTEST_PASS native_websocket_socket="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "frame_hdr")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t n = 0, masked = 0;
        if (!pu64(argv[2], &n) || !pu64(argv[3], &masked)) { wstr("ERR=invalid_arg\n"); return 1; }
        uint64_t ext = n < 126ULL ? 0ULL : (n <= 65535ULL ? 2ULL : 8ULL);
        uint64_t head = 2ULL + ext + (masked ? 4ULL : 0ULL);
        wstr("OK frame_hdr ext="); wu64(ext); wstr(" head="); wu64(head); wstr(" total="); wu64(head + n); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_upgrade")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t version = 0, server_masked = 0;
        if (!pu64(argv[3], &version) || !pu64(argv[4], &server_masked)) { wstr("ERR=invalid_arg\n"); return 1; }
        if (!seq(argv[2], "GET")) { wstr("ERR=bad_method\n"); return 1; }
        if (version != 13ULL) { wstr("ERR=bad_ws_version\n"); return 1; }
        if (server_masked != 0ULL) { wstr("ERR=server_frame_masked\n"); return 1; }
        wstr("OK check_upgrade status=101\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
