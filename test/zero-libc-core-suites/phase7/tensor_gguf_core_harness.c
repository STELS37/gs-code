#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN 512

static uint8_t g_in[MAX_IN];

static void print_fd(int fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) gs_sys_write_all(fd, s, n);
}

static int str_eq(const char *a, const char *b) {
    uint64_t i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static uint64_t read_all_stdin(void) {
    uint64_t total = 0;
    for (;;) {
        if (total >= MAX_IN) gs_sys_exit_group(3);
        int64_t r = gs_sys_read(0, g_in + total, MAX_IN - total);
        if (r < 0) gs_sys_exit_group(2);
        if (r == 0) break;
        total += (uint64_t)r;
    }
    return total;
}

static uint16_t load_u16_le(const uint8_t *p) {
    return (uint16_t)((uint16_t)p[0] | ((uint16_t)p[1] << 8));
}

static uint64_t load_u64_le(const uint8_t *p) {
    uint64_t v = 0;
    for (int i = 0; i < 8; i++) v |= ((uint64_t)p[i]) << (8 * i);
    return v;
}

static float u32_to_f32(uint32_t u) {
    union { uint32_t u; float f; } c;
    c.u = u;
    return c.f;
}

static uint32_t f32_to_u32(float f) {
    union { uint32_t u; float f; } c;
    c.f = f;
    return c.u;
}

static void store_u32_le(uint8_t *p, uint32_t v) {
    p[0] = (uint8_t)(v & 0xffU);
    p[1] = (uint8_t)((v >> 8) & 0xffU);
    p[2] = (uint8_t)((v >> 16) & 0xffU);
    p[3] = (uint8_t)((v >> 24) & 0xffU);
}

static void write_f32_arr(const float *vals, uint64_t count) {
    uint8_t buf[1024];
    if (count > 256) gs_sys_exit_group(4);
    for (uint64_t i = 0; i < count; i++) {
        store_u32_le(buf + i * 4, f32_to_u32(vals[i]));
    }
    if (gs_sys_write_all(1, buf, count * 4) < 0) gs_sys_exit_group(2);
}

/* Exact IEEE-754 binary16 -> binary32 bit conversion (zero-libc) */
static float fp16_to_f32(uint16_t h) {
    uint32_t sign = ((uint32_t)(h >> 15)) << 31;
    uint32_t exp  = (h >> 10) & 0x1fU;
    uint32_t mant = h & 0x3ffU;
    if (exp == 0) {
        if (mant == 0) return u32_to_f32(sign);
        /* subnormal */
        exp = 1;
        while ((mant & 0x400U) == 0) {
            mant <<= 1;
            exp--;
        }
        mant &= 0x3ffU;
        return u32_to_f32(sign | ((exp + 112U) << 23) | (mant << 13));
    }
    if (exp == 31) {
        return u32_to_f32(sign | 0x7f800000U | (mant << 13));
    }
    return u32_to_f32(sign | ((exp + 112U) << 23) | (mant << 13));
}

static float bf16_to_f32(uint16_t b) {
    return u32_to_f32(((uint32_t)b) << 16);
}

static int gguf_align32(uint64_t n, uint64_t *out) {
    if (n > 0xffffffffffffffe0ULL) return 3; /* overflow guard */
    *out = (n + 31ULL) & ~31ULL;
    return 0;
}

static void dequant_q8_0(const uint8_t *blk, float out[32]) {
    float d = fp16_to_f32(load_u16_le(blk));
    for (int j = 0; j < 32; j++) {
        out[j] = d * (float)((int8_t)blk[2 + j]);
    }
}

static const int8_t IQ4_NL_LUT[16] = {
    -127, -104, -83, -65, -49, -35, -22, -10,
       1,   13,  25,  38,  53,  69,  89, 113
};

static void dequant_iq4_nl(const uint8_t *blk, float out[32]) {
    float d = fp16_to_f32(load_u16_le(blk));
    for (int j = 0; j < 16; j++) {
        uint8_t byte = blk[2 + j];
        out[j]      = d * (float)IQ4_NL_LUT[byte & 15U];
        out[j + 16] = d * (float)IQ4_NL_LUT[byte >> 4];
    }
}

static void dequant_q4_k(const uint8_t *blk, float out[256]) {
    float d    = fp16_to_f32(load_u16_le(blk));
    float dmin = fp16_to_f32(load_u16_le(blk + 2));
    uint8_t sc[8], mn[8];
    for (int j = 0; j < 4; j++) {
        sc[j]     = blk[4 + j] & 63U;
        mn[j]     = blk[8 + j] & 63U;
        sc[j + 4] = (uint8_t)((blk[12 + j] & 15U) | ((blk[4 + j] >> 6) << 4));
        mn[j + 4] = (uint8_t)((blk[12 + j] >> 4)  | ((blk[8 + j] >> 6) << 4));
    }
    for (int g = 0; g < 8; g++) {
        float ds = d * (float)sc[g];
        float dm = dmin * (float)mn[g];
        const uint8_t *qs = blk + 16 + (g / 2) * 32;
        int shift = (g % 2) * 4;
        for (int j = 0; j < 32; j++) {
            uint8_t q = (uint8_t)((qs[j] >> shift) & 15U);
            out[g * 32 + j] = ds * (float)q - dm;
        }
    }
}

static int run_selftest(void) {
    int pass = 0;
    uint64_t al = 0;
    if (gguf_align32(0, &al) == 0 && al == 0 &&
        gguf_align32(1, &al) == 0 && al == 32 &&
        gguf_align32(32, &al) == 0 && al == 32 &&
        gguf_align32(33, &al) == 0 && al == 64) pass++;
    if (gguf_align32(0xffffffffffffffe1ULL, &al) == 3) pass++;
    if (f32_to_u32(fp16_to_f32(0x3c00U)) == 0x3f800000U) pass++; /* 1.0 */
    if (f32_to_u32(fp16_to_f32(0xc000U)) == 0xc0000000U) pass++; /* -2.0 */
    if (f32_to_u32(fp16_to_f32(0x3000U)) == 0x3e000000U) pass++; /* 0.125 */
    if (f32_to_u32(bf16_to_f32(0x3f80U)) == 0x3f800000U) pass++; /* 1.0 */
    if (f32_to_u32(fp16_to_f32(0x0001U)) == 0x33800000U) pass++; /* min subnormal 2^-24 */
    if (f32_to_u32(fp16_to_f32(0x7c00U)) == 0x7f800000U) pass++; /* +inf */

    if (pass != 8) {
        print_fd(2, "SELFTEST_FAIL\n");
        return 1;
    }
    print_fd(1, "SELFTEST_PASS=8/8\n");
    return 0;
}

int c_main(int64_t argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc < 3 || !str_eq(argv[1], "--op")) {
        print_fd(2, "usage: --selftest | --op <align32|f16|bf16|q8_0|iq4_nl|q4_k>\n");
        return 2;
    }
    const char *op = argv[2];
    uint64_t n = read_all_stdin();

    if (str_eq(op, "align32")) {
        if (n != 8) return 2;
        uint64_t out = 0;
        int rc = gguf_align32(load_u64_le(g_in), &out);
        if (rc != 0) return rc;
        uint8_t buf[8];
        for (int i = 0; i < 8; i++) buf[i] = (uint8_t)((out >> (8 * i)) & 0xffU);
        if (gs_sys_write_all(1, buf, 8) < 0) return 2;
        return 0;
    }
    if (str_eq(op, "f16")) {
        if (n == 0 || (n % 2) != 0) return 2;
        uint64_t count = n / 2;
        float out[256];
        if (count > 256) return 3;
        for (uint64_t i = 0; i < count; i++) out[i] = fp16_to_f32(load_u16_le(g_in + i * 2));
        write_f32_arr(out, count);
        return 0;
    }
    if (str_eq(op, "bf16")) {
        if (n == 0 || (n % 2) != 0) return 2;
        uint64_t count = n / 2;
        float out[256];
        if (count > 256) return 3;
        for (uint64_t i = 0; i < count; i++) out[i] = bf16_to_f32(load_u16_le(g_in + i * 2));
        write_f32_arr(out, count);
        return 0;
    }
    if (str_eq(op, "q8_0")) {
        if (n != 34) return 2;
        float out[32];
        dequant_q8_0(g_in, out);
        write_f32_arr(out, 32);
        return 0;
    }
    if (str_eq(op, "iq4_nl")) {
        if (n != 18) return 2;
        float out[32];
        dequant_iq4_nl(g_in, out);
        write_f32_arr(out, 32);
        return 0;
    }
    if (str_eq(op, "q4_k")) {
        if (n != 144) return 2;
        float out[256];
        dequant_q4_k(g_in, out);
        write_f32_arr(out, 256);
        return 0;
    }

    print_fd(2, "unknown --op\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call c_main\n"
        "mov %rax, %rdi\n"
        "mov $60, %rax\n"
        "syscall\n"
    );
}
