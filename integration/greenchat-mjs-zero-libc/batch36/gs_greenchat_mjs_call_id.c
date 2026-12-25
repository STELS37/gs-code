/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-call-id.mjs
 * Mirrors /srv/projects/green_chat/server/src/core/call_id.ts
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define CALL_ID_ENTROPY_BYTES 16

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

static int hex_val(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return 10 + (c - 'a');
    if (c >= 'A' && c <= 'F') return 10 + (c - 'A');
    return -1;
}

static int format_call_id_from_bytes(const uint8_t *ent, size_t len, char out[34]) {
    static const char HEX[16] = "0123456789abcdef";
    if (len != CALL_ID_ENTROPY_BYTES) return 0;
    out[0] = 'c';
    for (size_t i = 0; i < CALL_ID_ENTROPY_BYTES; i++) {
        out[1 + i * 2] = HEX[(ent[i] >> 4) & 0x0Fu];
        out[2 + i * 2] = HEX[ent[i] & 0x0Fu];
    }
    out[33] = '\0';
    return 1;
}

static int run_selftest(void) {
    int ok = 0;
    uint8_t z[16] = {0};
    uint8_t ff[16];
    uint8_t seq[16];
    for (int i = 0; i < 16; i++) { ff[i] = 0xffu; seq[i] = (uint8_t)i; }
    char out[34];
    if (format_call_id_from_bytes(z, 16, out) && my_streq(out, "c00000000000000000000000000000000")) ok++;
    if (format_call_id_from_bytes(ff, 16, out) && my_streq(out, "cffffffffffffffffffffffffffffffff")) ok++;
    if (format_call_id_from_bytes(seq, 16, out) && my_streq(out, "c000102030405060708090a0b0c0d0e0f")) ok++;
    if (!format_call_id_from_bytes(z, 0, out)) ok++;
    if (!format_call_id_from_bytes(z, 1, out)) ok++;
    if (!format_call_id_from_bytes(z, 15, out)) ok++;
    if (!format_call_id_from_bytes(z, 17, out)) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--from-hex")) {
        if (argc != 3) return 2;
        const char *h = argv[2];
        size_t hlen = my_strlen(h);
        if ((hlen & 1u) != 0) return 2;
        for (size_t i = 0; i < hlen; i++) {
            if (hex_val(h[i]) < 0) return 2;
        }
        size_t blen = hlen / 2;
        if (blen != CALL_ID_ENTROPY_BYTES) { write_str(1, "ERR\n"); return 0; }
        uint8_t ent[CALL_ID_ENTROPY_BYTES];
        for (size_t i = 0; i < CALL_ID_ENTROPY_BYTES; i++) {
            ent[i] = (uint8_t)((hex_val(h[i * 2]) << 4) | hex_val(h[i * 2 + 1]));
        }
        char out[34];
        format_call_id_from_bytes(ent, blen, out);
        write_str(1, out); write_str(1, "\n"); return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
