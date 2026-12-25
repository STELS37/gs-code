/*
 * Standalone zero-libc ELF64 kernel for GreenChat yield_eligibility.ts
 * (batch49 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/yield-eligibility.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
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
static int parse_i64(const char *s, i64 *out) {
    if (!s || !s[0]) return 0;
    i64 sign = 1;
    u64 i = 0;
    if (s[0] == '-') { sign = -1; i = 1; if (!s[1]) return 0; }
    u64 acc = 0;
    for (; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        u64 d = (u64)(c - '0');
        if (acc > 922337203685477580ULL) return 0;
        acc = acc * 10 + d;
    }
    *out = sign < 0 ? -(i64)acc : (i64)acc;
    return 1;
}

static void yield_eligibility_eval(i64 out[3], const i64 inp[19]) {
    i64 p_present = inp[0];
    i64 ref_ok = (inp[1] == 1) ? 1 : 0;
    i64 p_valid = inp[2];
    i64 c_valid = inp[3];

    i64 mask = 0;
    if (inp[4] == 0) mask += 8;
    if (inp[5] == 1) mask += 16;
    if (inp[6] == 1) mask += 32;
    if (inp[7] == 0) mask += 64;
    if (inp[8] == 0) mask += 128;
    else if (inp[9] == 0) mask += 256;
    if (inp[10] == 0) mask += 512;
    if (inp[11] == 0) mask += 1024;
    if (inp[12] == 0) mask += 2048;
    if (inp[13] == 1 && inp[14] == 0) mask += 4096;
    if (inp[15] == 1 && inp[16] == 0) mask += 8192;
    if (inp[17] == 1 && inp[18] == 0) mask += 16384;

    if (p_present != 1) {
        out[0] = 0; out[1] = 1; out[2] = 0;
    } else if (p_valid != 1) {
        out[0] = 0; out[1] = 2; out[2] = ref_ok;
    } else if (c_valid != 1) {
        out[0] = 0; out[1] = 4; out[2] = ref_ok;
    } else {
        out[0] = (mask == 0) ? 1 : 0;
        out[1] = mask;
        out[2] = ref_ok;
    }
}

static int run_selftest(void) {
    i64 ok_inp[19] = {1,1,1,1, 1,0,0,1, 1,1,1,1, 1, 0,0, 0,0, 0,0};
    i64 out[3] = {0,0,0};
    yield_eligibility_eval(out, ok_inp);
    if (out[0] != 1 || out[1] != 0 || out[2] != 1) return 1;

    i64 miss_p[19] = {0,1,1,1, 1,0,0,1, 1,1,1,1, 1, 0,0, 0,0, 0,0};
    yield_eligibility_eval(out, miss_p);
    if (out[0] != 0 || out[1] != 1 || out[2] != 0) return 1;

    i64 bad_p[19] = {1,1,0,1, 1,0,0,1, 1,1,1,1, 1, 0,0, 0,0, 0,0};
    yield_eligibility_eval(out, bad_p);
    if (out[0] != 0 || out[1] != 2 || out[2] != 1) return 1;

    i64 bad_c[19] = {1,0,1,0, 1,0,0,1, 1,1,1,1, 1, 0,0, 0,0, 0,0};
    yield_eligibility_eval(out, bad_c);
    if (out[0] != 0 || out[1] != 4 || out[2] != 0) return 1;

    i64 blk[19] = {1,1,1,1, 0,1,1,0, 0,0,0,0, 0, 1,0, 1,0, 1,0};
    yield_eligibility_eval(out, blk);
    if (out[0] != 0 || out[1] != 32504 || out[2] != 1) return 1;

    out_str("SELFTEST_OK=5/5\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 21 && streq(argv[1], "eval")) {
        i64 inp[19];
        for (int i = 0; i < 19; i++) {
            if (!parse_i64(argv[2 + i], &inp[i])) {
                out_str("ERR_INT\n");
                return 2;
            }
        }
        i64 out[3] = {0,0,0};
        yield_eligibility_eval(out, inp);
        out_u64((u64)out[0]); out_str(" ");
        out_u64((u64)out[1]); out_str(" ");
        out_u64((u64)out[2]); out_str("\n");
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
