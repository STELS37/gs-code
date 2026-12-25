#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);
extern int64_t  gs_mem_eq(const uint8_t *a, const uint8_t *b, uint64_t len);
extern void     gs_mem_copy(uint8_t *dst, const uint8_t *src, uint64_t len);

#define MAX_IN   (512 * 1024)
#define MAX_OUT  (512 * 1024)
#define MAX_LEN  (1ULL << 20)

static uint8_t g_in[MAX_IN];
static uint8_t g_out[MAX_OUT];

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

static uint64_t load_u64_le(const uint8_t *p) {
    uint64_t v = 0;
    for (int i = 0; i < 8; i++) v |= ((uint64_t)p[i]) << (8 * i);
    return v;
}

static int64_t load_i64_le(const uint8_t *p) {
    return (int64_t)load_u64_le(p);
}

static uint16_t load_u16_le(const uint8_t *p) {
    return (uint16_t)((uint16_t)p[0] | ((uint16_t)p[1] << 8));
}

static uint32_t load_u32_le(const uint8_t *p) {
    return ((uint32_t)p[0]) | ((uint32_t)p[1] << 8) |
           ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}

static int32_t load_i32_le(const uint8_t *p) {
    return (int32_t)load_u32_le(p);
}

static void write_i64_le(int64_t v) {
    uint64_t u = (uint64_t)v;
    uint8_t b[8];
    for (int i = 0; i < 8; i++) b[i] = (uint8_t)((u >> (8 * i)) & 0xffU);
    gs_sys_write_all(1, b, 8);
}

static void store_u16_le(uint8_t *p, uint16_t v) {
    p[0] = (uint8_t)(v & 0xffU);
    p[1] = (uint8_t)((v >> 8) & 0xffU);
}

static void store_i32_le(uint8_t *p, int32_t v) {
    uint32_t u = (uint32_t)v;
    p[0] = (uint8_t)(u & 0xffU);
    p[1] = (uint8_t)((u >> 8) & 0xffU);
    p[2] = (uint8_t)((u >> 16) & 0xffU);
    p[3] = (uint8_t)((u >> 24) & 0xffU);
}

/* Header parser: rejects count >= MAX_LEN with exit 3, truncated stream with exit 2 */
static void parse_stream(uint64_t nbytes, int nreg, uint64_t width, int nscal,
                         uint64_t *lens, int64_t *scals, const uint8_t **ptrs) {
    uint64_t hdr = (uint64_t)(nreg + nscal) * 8ULL;
    if (nbytes < hdr) gs_sys_exit_group(2);
    uint64_t need = hdr;
    for (int i = 0; i < nreg; i++) {
        uint64_t len = load_u64_le(g_in + (uint64_t)i * 8ULL);
        if (len > MAX_LEN) gs_sys_exit_group(3);
        uint64_t bytes = len * width;
        if (bytes / width != len || need + bytes < need) gs_sys_exit_group(3);
        lens[i] = len;
        ptrs[i] = g_in + need;
        need += bytes;
    }
    for (int i = 0; i < nscal; i++) {
        scals[i] = load_i64_le(g_in + (uint64_t)(nreg + i) * 8ULL);
    }
    if (nbytes != need) gs_sys_exit_group(2);
}

/* Deterministic mulberry32 PRNG matching test/gs-office-managers-fuzz.mjs */
static uint32_t mulberry32_step(uint32_t *state) {
    uint32_t a = (*state + 0x6d2b79f5U);
    *state = a;
    uint32_t t = (a ^ (a >> 15)) * (1U | a);
    t = (t + ((t ^ (t >> 7)) * (61U | t))) ^ t;
    return (t ^ (t >> 14));
}

/* graph_child CSR lookup matching src/selfhost/graph.gs */
static int64_t graph_child_fn(const uint8_t *offsets, uint64_t n_off,
                              const uint8_t *edges, uint64_t n_edge,
                              int64_t node, int64_t index) {
    if (node < 0 || index < 0) return -1;
    if ((uint64_t)node + 1 >= n_off) return -1;
    int32_t start = load_i32_le(offsets + (uint64_t)node * 4ULL);
    int32_t end   = load_i32_le(offsets + (uint64_t)(node + 1) * 4ULL);
    if (start < 0 || end < start) return -1;
    int64_t pos = (int64_t)start + index;
    if (pos >= (int64_t)end || pos < 0 || (uint64_t)pos >= n_edge) return -1;
    return (int64_t)load_i32_le(edges + (uint64_t)pos * 4ULL);
}

static int run_selftest(void) {
    int pass = 0, total = 0;

    /* 1. u16 text equality with lone surrogates */
    total++;
    const uint8_t s1[4] = {0x00, 0xd8, 0x78, 0x00}; /* \ud800x */
    const uint8_t s2[4] = {0x00, 0xd8, 0x78, 0x00};
    const uint8_t s3[4] = {0xff, 0xdf, 0x78, 0x00}; /* \udfffx */
    if (gs_mem_eq(s1, s2, 4) && !gs_mem_eq(s1, s3, 4)) pass++;

    /* 2. u16 slice equality */
    total++;
    const uint8_t abc[6] = {'a', 0, 'b', 0, 'c', 0};
    const uint8_t bc[4]  = {'b', 0, 'c', 0};
    if (gs_mem_eq(abc + 2, bc, 4)) pass++;

    /* 3. s32/u32/u16/u8 decoding boundary values */
    total++;
    uint8_t s32b[12];
    store_i32_le(s32b + 0, -2147483647 - 1);
    store_i32_le(s32b + 4, -1);
    store_i32_le(s32b + 8, 2147483647);
    if (load_i32_le(s32b) == (-2147483647 - 1) &&
        load_i32_le(s32b + 4) == -1 &&
        load_i32_le(s32b + 8) == 2147483647) pass++;

    /* 4. u32 high-bit preservation */
    total++;
    if (load_u32_le(s32b) == 2147483648U && load_u32_le(s32b + 4) == 4294967295U) pass++;

    /* 5. graph_child CSR lookup */
    total++;
    uint8_t offs[16], eds[20];
    int32_t ov[4] = {0, 3, 3, 5};
    int32_t ev[5] = {12, 13, 14, 21, 22};
    for (int i = 0; i < 4; i++) store_i32_le(offs + i * 4, ov[i]);
    for (int i = 0; i < 5; i++) store_i32_le(eds + i * 4, ev[i]);
    if (graph_child_fn(offs, 4, eds, 5, 0, 1) == 13 &&
        graph_child_fn(offs, 4, eds, 5, 1, 0) == -1 &&
        graph_child_fn(offs, 4, eds, 5, 2, 1) == 22 &&
        graph_child_fn(offs, 4, eds, 5, 3, 0) == -1) pass++;

    /* 6. mulberry32 deterministic step */
    total++;
    uint32_t st1 = 12345U, st2 = 12345U;
    uint32_t v1 = mulberry32_step(&st1);
    uint32_t v2 = mulberry32_step(&st2);
    if (v1 == v2 && v1 != 0U) pass++;

    if (pass == total) {
        print_fd(1, "SELFTEST_PASS=6/6\n");
        return 0;
    }
    print_fd(2, "SELFTEST_FAIL\n");
    return 1;
}

int c_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc != 3 || !str_eq(argv[1], "--op")) {
        print_fd(2, "usage: linux_regions_core_harness.elf --selftest | --op <name>\n");
        return 2;
    }
    const char *op = argv[2];
    uint64_t nbytes = read_all_stdin();
    uint64_t lens[2] = {0, 0};
    int64_t  scals[2] = {0, 0};
    const uint8_t *ptrs[2] = {0, 0};

    if (str_eq(op, "text_eq")) {
        parse_stream(nbytes, 2, 2, 0, lens, scals, ptrs);
        int64_t eq = (lens[0] == lens[1]) &&
                     (lens[0] == 0 || gs_mem_eq(ptrs[0], ptrs[1], lens[0] * 2ULL));
        write_i64_le(eq ? 1 : 0);
        return 0;
    }
    if (str_eq(op, "text_neq")) {
        parse_stream(nbytes, 2, 2, 0, lens, scals, ptrs);
        int64_t eq = (lens[0] == lens[1]) &&
                     (lens[0] == 0 || gs_mem_eq(ptrs[0], ptrs[1], lens[0] * 2ULL));
        write_i64_le(eq ? 0 : 1);
        return 0;
    }
    if (str_eq(op, "text_slice_eq")) {
        parse_stream(nbytes, 2, 2, 1, lens, scals, ptrs);
        int64_t start = scals[0];
        if (start < 0) start = 0;
        if ((uint64_t)start > lens[0]) start = (int64_t)lens[0];
        uint64_t slen = lens[0] - (uint64_t)start;
        int64_t eq = (slen == lens[1]) &&
                     (slen == 0 || gs_mem_eq(ptrs[0] + (uint64_t)start * 2ULL, ptrs[1], slen * 2ULL));
        write_i64_le(eq ? 1 : 0);
        return 0;
    }
    if (str_eq(op, "text_at")) {
        parse_stream(nbytes, 1, 2, 1, lens, scals, ptrs);
        int64_t idx = scals[0];
        if (idx < 0 || (uint64_t)idx >= lens[0]) write_i64_le(-1);
        else write_i64_le((int64_t)load_u16_le(ptrs[0] + (uint64_t)idx * 2ULL));
        return 0;
    }
    if (str_eq(op, "text_len")) {
        parse_stream(nbytes, 1, 2, 0, lens, scals, ptrs);
        write_i64_le((int64_t)lens[0]);
        return 0;
    }
    if (str_eq(op, "ints_get_u8")) {
        parse_stream(nbytes, 1, 1, 1, lens, scals, ptrs);
        int64_t idx = scals[0];
        if (idx < 0 || (uint64_t)idx >= lens[0]) write_i64_le(-17);
        else write_i64_le((int64_t)ptrs[0][idx]);
        return 0;
    }
    if (str_eq(op, "ints_get_u16")) {
        parse_stream(nbytes, 1, 2, 1, lens, scals, ptrs);
        int64_t idx = scals[0];
        if (idx < 0 || (uint64_t)idx >= lens[0]) write_i64_le(-17);
        else write_i64_le((int64_t)load_u16_le(ptrs[0] + (uint64_t)idx * 2ULL));
        return 0;
    }
    if (str_eq(op, "ints_get_u32")) {
        parse_stream(nbytes, 1, 4, 1, lens, scals, ptrs);
        int64_t idx = scals[0];
        if (idx < 0 || (uint64_t)idx >= lens[0]) write_i64_le(-17);
        else write_i64_le((int64_t)load_u32_le(ptrs[0] + (uint64_t)idx * 4ULL));
        return 0;
    }
    if (str_eq(op, "ints_get_s32")) {
        parse_stream(nbytes, 1, 4, 1, lens, scals, ptrs);
        int64_t idx = scals[0];
        if (idx < 0 || (uint64_t)idx >= lens[0]) write_i64_le(-17);
        else write_i64_le((int64_t)load_i32_le(ptrs[0] + (uint64_t)idx * 4ULL));
        return 0;
    }
    if (str_eq(op, "ints_put_u16")) {
        parse_stream(nbytes, 1, 2, 2, lens, scals, ptrs);
        int64_t idx = scals[0], val = scals[1];
        if (idx < -10 || idx > 10 || val < -100 || val > 100000) return 3;
        uint64_t out_bytes = lens[0] * 2ULL;
        if (out_bytes > MAX_OUT) return 3;
        if (out_bytes > 0) gs_mem_copy(g_out, ptrs[0], out_bytes);
        if (idx >= 0 && (uint64_t)idx < lens[0]) {
            if (val < 0 || val > 65535) return 3;
            store_u16_le(g_out + (uint64_t)idx * 2ULL, (uint16_t)val);
        }
        if (out_bytes > 0) gs_sys_write_all(1, g_out, out_bytes);
        return 0;
    }
    if (str_eq(op, "ints_swap_s32")) {
        parse_stream(nbytes, 1, 4, 0, lens, scals, ptrs);
        uint64_t out_bytes = lens[0] * 4ULL;
        if (out_bytes > MAX_OUT) return 3;
        if (out_bytes > 0) gs_mem_copy(g_out, ptrs[0], out_bytes);
        if (lens[0] >= 2) {
            int32_t old0 = load_i32_le(ptrs[0]);
            int32_t old1 = load_i32_le(ptrs[0] + 4);
            store_i32_le(g_out, old1);
            store_i32_le(g_out + 4, old0);
        }
        if (out_bytes > 0) gs_sys_write_all(1, g_out, out_bytes);
        return 0;
    }
    if (str_eq(op, "guarded_get_s32")) {
        parse_stream(nbytes, 1, 4, 2, lens, scals, ptrs);
        int64_t idx = scals[0], b = scals[1];
        if (idx < -100 || idx > 100) return 3;
        if (b != 0 && b != 1) return 3;
        if (idx < 0 || (uint64_t)idx >= lens[0]) return 3;
        if (b) write_i64_le((int64_t)load_i32_le(ptrs[0] + (uint64_t)idx * 4ULL));
        else write_i64_le(-1);
        return 0;
    }
    if (str_eq(op, "graph_child")) {
        parse_stream(nbytes, 2, 4, 2, lens, scals, ptrs);
        write_i64_le(graph_child_fn(ptrs[0], lens[0], ptrs[1], lens[1], scals[0], scals[1]));
        return 0;
    }
    if (str_eq(op, "mulberry32")) {
        parse_stream(nbytes, 0, 1, 2, lens, scals, ptrs);
        uint32_t state = (uint32_t)scals[0];
        int64_t steps = scals[1];
        if (steps < 1 || steps > 100000) return 3;
        uint32_t out = 0;
        for (int64_t i = 0; i < steps; i++) out = mulberry32_step(&state);
        write_i64_le((int64_t)out);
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
