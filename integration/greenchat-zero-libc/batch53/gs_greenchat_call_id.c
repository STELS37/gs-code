/*
 * Standalone zero-libc ELF64 kernel for GreenChat call_id.ts
 * (batch53 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/call-id.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out_str(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static int streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}
static int parse_u8(const char *s, int *out) {
    if (!s || !s[0]) return 0;
    int acc = 0;
    for (u64 i = 0; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        acc = acc * 10 + (c - '0');
        if (acc > 255) return 0;
    }
    *out = acc;
    return 1;
}

static int div16_u8(int b) {
    int b3 = b >= 128 ? 8 : 0;
    int r3 = b - b3 * 16;
    int b2 = r3 >= 64 ? 4 : 0;
    int r2 = r3 - b2 * 16;
    int b1 = r2 >= 32 ? 2 : 0;
    int r1 = r2 - b1 * 16;
    int b0 = r1 >= 16 ? 1 : 0;
    return b3 + b2 + b1 + b0;
}

static char hex_ascii(int n) {
    return (char)(n < 10 ? 48 + n : 87 + n);
}

static void call_id_from_entropy(char out[34], const int entropy[16]) {
    out[0] = 'c';
    for (int i = 0; i < 16; i++) {
        int b = entropy[i];
        int hi = div16_u8(b);
        int lo = b - hi * 16;
        out[1 + i * 2] = hex_ascii(hi);
        out[2 + i * 2] = hex_ascii(lo);
    }
    out[33] = '\0';
}

static int run_selftest(void) {
    int z[16] = {0};
    char out[34];
    call_id_from_entropy(out, z);
    if (!streq(out, "c00000000000000000000000000000000")) return 1;
    int seq[16] = {0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,255};
    call_id_from_entropy(out, seq);
    if (!streq(out, "c000102030405060708090a0b0c0d0eff")) return 1;
    out_str("SELFTEST_OK=2/2\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 18 && streq(argv[1], "encode")) {
        int entropy[16];
        for (int i = 0; i < 16; i++) {
            if (!parse_u8(argv[2 + i], &entropy[i])) {
                out_str("ERR_BYTE\n");
                return 2;
            }
        }
        char out[34];
        call_id_from_entropy(out, entropy);
        out_str(out); out_str("\n");
        return 0;
    }
    out_str("ERR_USAGE\n");
    return 2;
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
