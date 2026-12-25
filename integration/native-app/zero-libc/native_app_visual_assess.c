typedef unsigned char u8;
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern void gs_sys_exit_group(i64 code) __attribute__((noreturn));

static u64 cstr_len(const char *s) { u64 n = 0; while (s[n]) n++; return n; }
static int cstr_eq(const char *a, const char *b) { while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b; }
static void write_s(i64 fd, const char *s) { gs_sys_write_all(fd, s, cstr_len(s)); }
static void write_u64(i64 fd, u64 v) {
    char tmp[24], out[24]; int n = 0;
    if (v == 0) tmp[n++] = '0';
    else while (v > 0) { tmp[n++] = (char)('0' + (v % 10)); v /= 10; }
    for (int i = 0; i < n; i++) out[i] = tmp[n - 1 - i];
    gs_sys_write_all(fd, out, (u64)n);
}
static void write_i64(i64 fd, i64 v) {
    if (v < 0) { write_s(fd, "-"); write_u64(fd, (u64)(-v)); }
    else write_u64(fd, (u64)v);
}

static int parse_i64(const char *s, i64 *out) {
    if (!s || !s[0]) return 0;
    int neg = 0; u64 i = 0;
    if (s[0] == '-') { neg = 1; i = 1; if (!s[1]) return 0; }
    u64 v = 0;
    for (; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10 + (u64)(s[i] - '0');
    }
    *out = neg ? -(i64)v : (i64)v;
    return 1;
}

/* Quantize num/den to nearest 1/64 pixel unit (matching visual-observation.mjs round()) */
static i64 round64_ratio(i64 num, i64 den) {
    if (den == 0) return 0;
    i64 scaled = num * 64;
    if (scaled >= 0) return (scaled + den / 2) / den;
    return -((-scaled + den / 2) / den);
}

/* Matching visual-observation.mjs clipped(r, viewport) with 1px tolerance */
static int is_clipped(i64 x, i64 y, i64 w, i64 h, i64 vw, i64 vh) {
    if (x < -1 || x + w > vw + 1) return 1;
    if (y < -1 || y + h > vh + 1) return 1;
    return 0;
}

/* Check 5-point hit coverage (center + 4 quarter points) of rect A obscured by rect B */
static int obscured_hits(i64 ax, i64 ay, i64 aw, i64 ah, i64 bx, i64 by, i64 bw, i64 bh) {
    static const i64 fx[5] = { 2, 1, 3, 1, 3 };
    static const i64 fy[5] = { 2, 1, 1, 3, 3 };
    int blocked = 0;
    for (int i = 0; i < 5; i++) {
        i64 px = ax + (aw * fx[i]) / 4;
        i64 py = ay + (ah * fy[i]) / 4;
        if (px >= bx && px < bx + bw && py >= by && py < by + bh) blocked++;
    }
    return blocked;
}

static u64 app_main(i64 argc, char **argv) {
    if (argc < 2 || !argv[1] || !argv[1][0]) {
        write_s(2, "FAIL ERR_ARGC: usage: native_app_visual_assess.elf <--round n d|--clip x y w h vw vh|--overlap ax ay aw ah bx by bw bh|--check-cases>\n");
        return 2;
    }
    if (cstr_eq(argv[1], "--round") && argc == 4) {
        i64 num = 0, den = 0;
        if (!parse_i64(argv[2], &num) || !parse_i64(argv[3], &den) || den <= 0) {
            write_s(2, "FAIL ERR_BAD_ARG\n"); return 2;
        }
        write_i64(1, round64_ratio(num, den)); write_s(1, "\n");
        return 0;
    }
    if (cstr_eq(argv[1], "--clip") && argc == 8) {
        i64 v[6];
        for (int i = 0; i < 6; i++) if (!parse_i64(argv[2 + i], &v[i])) { write_s(2, "FAIL ERR_BAD_ARG\n"); return 2; }
        if (v[2] < 0 || v[3] < 0 || v[4] <= 0 || v[5] <= 0) { write_s(2, "FAIL ERR_BAD_DIM\n"); return 2; }
        write_s(1, is_clipped(v[0], v[1], v[2], v[3], v[4], v[5]) ? "CLIPPED\n" : "FIT\n");
        return 0;
    }
    if (cstr_eq(argv[1], "--overlap") && argc == 10) {
        i64 v[8];
        for (int i = 0; i < 8; i++) if (!parse_i64(argv[2 + i], &v[i])) { write_s(2, "FAIL ERR_BAD_ARG\n"); return 2; }
        int b = obscured_hits(v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7]);
        write_s(1, b > 0 ? "OBSCURED hits=" : "CLEAR hits=");
        write_u64(1, (u64)b);
        write_s(1, "\n");
        return 0;
    }
    if (cstr_eq(argv[1], "--check-cases") && argc == 2) {
        /* Exact witness checks matching visual-review.mjs scenarios */
        int ok = 1;
        if (!is_clipped(0, 0, 500, 40, 320, 600)) ok = 0;          /* horizontal-overflow */
        if (is_clipped(12, 16, 296, 40, 320, 600)) ok = 0;          /* clean narrow fit */
        if (obscured_hits(0, 0, 200, 60, 0, 0, 200, 60) != 5) ok = 0; /* overlay control-obscured */
        if (obscured_hits(0, 0, 200, 60, 220, 0, 200, 60) != 0) ok = 0; /* separated */
        if (round64_ratio(1, 2) != 32) ok = 0;
        if (!ok) { write_s(2, "FAIL ERR_WITNESS\n"); return 1; }
        write_s(1, "VISUAL_ASSESS_CASES=5/5_PASS\n");
        return 0;
    }
    write_s(2, "FAIL ERR_ARGC\n");
    return 2;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call c_entry\n"
    "  mov %rax, %rdi\n"
    "  call gs_sys_exit_group\n"
);

u64 c_entry(i64 argc, char **argv) { return app_main(argc, argv); }
