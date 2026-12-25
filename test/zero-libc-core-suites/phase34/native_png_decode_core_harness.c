#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN  4096U

/* Command opcodes: 40 bytes each (cmd, a0, a1, a2, a3) LE u64 */
#define CMD_CHECK_FORMAT  1U /* a0=color, a1=depth -> o0=valid(0|1), o1=channels */
#define CMD_UNFILTER      2U /* a0=filter(0..4), a1=enc, a2=a, a3=(b<<8)|c -> o0=decoded */
#define CMD_FILTER        3U /* a0=filter(0..4), a1=raw, a2=a, a3=(b<<8)|c -> o0=encoded */
#define CMD_PAETH         4U /* a0=a, a1=b, a2=c -> o0=pred */
#define CMD_CRC32_IHDR    5U /* a0=w, a1=h, a2=depth, a3=color|(interlace<<8) -> o0=crc32 */
#define CMD_ADAM7_PASS    6U /* a0=pass(0..6), a1=w, a2=h -> o0=pw, o1=ph */
#define CMD_SCALE_SAMPLE  7U /* a0=val, a1=src_depth, a2=out_depth, a3=trns_key(0xffffffff=none) -> o0=scaled, o1=transparent */

/* Result codes */
#define RC_OK          0U
#define RC_BAD_FORMAT  1U
#define RC_BAD_FILTER  2U
#define RC_BAD_ARG     3U
#define RC_BAD_OP      4U

static uint8_t g_in[MAX_IN];

static const uint8_t k_adam7[7][4] = {
    {0, 0, 8, 8},
    {4, 0, 8, 8},
    {0, 4, 4, 8},
    {2, 0, 4, 4},
    {0, 2, 2, 4},
    {1, 0, 2, 2},
    {0, 1, 1, 2},
};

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

static void store_u64_le(uint8_t *p, uint64_t v) {
    for (int i = 0; i < 8; i++) p[i] = (uint8_t)((v >> (8 * i)) & 0xffU);
}

static int64_t iabs64(int64_t x) { return x < 0 ? -x : x; }

static uint8_t paeth_pred(uint8_t a, uint8_t b, uint8_t c) {
    int64_t p = (int64_t)a + (int64_t)b - (int64_t)c;
    int64_t da = iabs64(p - (int64_t)a);
    int64_t db = iabs64(p - (int64_t)b);
    int64_t dc = iabs64(p - (int64_t)c);
    if (da <= db && da <= dc) return a;
    if (db <= dc) return b;
    return c;
}

static uint8_t png_pred(uint64_t filter, uint8_t a, uint8_t b, uint8_t c) {
    switch (filter) {
        case 0: return 0;
        case 1: return a;
        case 2: return b;
        case 3: return (uint8_t)(((uint32_t)a + (uint32_t)b) >> 1);
        case 4: return paeth_pred(a, b, c);
        default: return 0;
    }
}

static uint32_t crc32_bytes(const uint8_t *buf, uint64_t len) {
    uint32_t c = 0xffffffffU;
    for (uint64_t i = 0; i < len; i++) {
        c ^= (uint32_t)buf[i];
        for (int k = 0; k < 8; k++) {
            c = (c >> 1) ^ ((c & 1U) ? 0xedb88320U : 0U);
        }
    }
    return c ^ 0xffffffffU;
}

static void write_be32(uint8_t *p, uint32_t v) {
    p[0] = (uint8_t)((v >> 24) & 0xffU);
    p[1] = (uint8_t)((v >> 16) & 0xffU);
    p[2] = (uint8_t)((v >> 8) & 0xffU);
    p[3] = (uint8_t)(v & 0xffU);
}

static int valid_format(uint64_t color, uint64_t depth, uint64_t *channels) {
    switch (color) {
        case 0:
            *channels = 1;
            return (depth == 1 || depth == 2 || depth == 4 || depth == 8 || depth == 16);
        case 2:
            *channels = 3;
            return (depth == 8 || depth == 16);
        case 3:
            *channels = 1;
            return (depth == 1 || depth == 2 || depth == 4 || depth == 8);
        case 4:
            *channels = 2;
            return (depth == 8 || depth == 16);
        case 6:
            *channels = 4;
            return (depth == 8 || depth == 16);
        default:
            *channels = 0;
            return 0;
    }
}

static void exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2, uint64_t a3,
                     uint64_t *rc, uint64_t *o0, uint64_t *o1) {
    *rc = RC_OK;
    *o0 = 0;
    *o1 = 0;

    switch (cmd) {
        case CMD_CHECK_FORMAT: {
            uint64_t ch = 0;
            if (!valid_format(a0, a1, &ch)) {
                *rc = RC_BAD_FORMAT;
                *o0 = 0;
                *o1 = ch;
                return;
            }
            *o0 = 1;
            *o1 = ch;
            return;
        }
        case CMD_UNFILTER: {
            if (a0 > 4U) { *rc = RC_BAD_FILTER; return; }
            uint8_t enc = (uint8_t)(a1 & 0xffU);
            uint8_t a   = (uint8_t)(a2 & 0xffU);
            uint8_t b   = (uint8_t)((a3 >> 8) & 0xffU);
            uint8_t c   = (uint8_t)(a3 & 0xffU);
            *o0 = (uint64_t)((enc + png_pred(a0, a, b, c)) & 0xffU);
            return;
        }
        case CMD_FILTER: {
            if (a0 > 4U) { *rc = RC_BAD_FILTER; return; }
            uint8_t raw = (uint8_t)(a1 & 0xffU);
            uint8_t a   = (uint8_t)(a2 & 0xffU);
            uint8_t b   = (uint8_t)((a3 >> 8) & 0xffU);
            uint8_t c   = (uint8_t)(a3 & 0xffU);
            *o0 = (uint64_t)((raw - png_pred(a0, a, b, c)) & 0xffU);
            return;
        }
        case CMD_PAETH:
            *o0 = (uint64_t)paeth_pred((uint8_t)(a0 & 0xffU), (uint8_t)(a1 & 0xffU), (uint8_t)(a2 & 0xffU));
            return;
        case CMD_CRC32_IHDR: {
            uint8_t buf[17];
            buf[0] = 'I'; buf[1] = 'H'; buf[2] = 'D'; buf[3] = 'R';
            write_be32(buf + 4, (uint32_t)a0);
            write_be32(buf + 8, (uint32_t)a1);
            buf[12] = (uint8_t)(a2 & 0xffU);
            buf[13] = (uint8_t)(a3 & 0xffU);
            buf[14] = 0; /* compression */
            buf[15] = 0; /* filter */
            buf[16] = (uint8_t)((a3 >> 8) & 0xffU);
            *o0 = (uint64_t)crc32_bytes(buf, 17U);
            return;
        }
        case CMD_ADAM7_PASS: {
            if (a0 >= 7U) { *rc = RC_BAD_ARG; return; }
            uint64_t x0 = k_adam7[a0][0], y0 = k_adam7[a0][1];
            uint64_t dx = k_adam7[a0][2], dy = k_adam7[a0][3];
            uint64_t pw = (a1 > x0) ? ((a1 - x0 + dx - 1U) / dx) : 0U;
            uint64_t ph = (a2 > y0) ? ((a2 - y0 + dy - 1U) / dy) : 0U;
            *o0 = pw;
            *o1 = ph;
            return;
        }
        case CMD_SCALE_SAMPLE: {
            uint64_t sd = a1, od = a2;
            if ((sd != 1 && sd != 2 && sd != 4 && sd != 8 && sd != 16) || (od != 8 && od != 16)) {
                *rc = RC_BAD_ARG;
                return;
            }
            uint64_t smax = (1ULL << sd) - 1ULL;
            uint64_t omax = (1ULL << od) - 1ULL;
            uint64_t val = a0 & smax;
            uint64_t scaled = (val * omax + (smax / 2U)) / smax;
            uint64_t trns = (a3 != 0xffffffffULL && val == (a3 & smax)) ? 1U : 0U;
            *o0 = scaled;
            *o1 = trns;
            return;
        }
        default:
            *rc = RC_BAD_OP;
            return;
    }
}

static int run_selftest(void) {
    uint64_t rc, o0, o1;
    exec_cmd(CMD_CHECK_FORMAT, 6, 8, 0, 0, &rc, &o0, &o1);
    if (rc != RC_OK || o0 != 1 || o1 != 4) return 1;
    exec_cmd(CMD_CHECK_FORMAT, 3, 16, 0, 0, &rc, &o0, &o1);
    if (rc != RC_BAD_FORMAT) return 2;
    exec_cmd(CMD_PAETH, 10, 20, 15, 0, &rc, &o0, &o1);
    if (rc != RC_OK || o0 != 15) return 3;
    exec_cmd(CMD_FILTER, 4, 100, 10, (20U << 8) | 15U, &rc, &o0, &o1);
    if (rc != RC_OK || o0 != 85) return 4;
    exec_cmd(CMD_UNFILTER, 4, 85, 10, (20U << 8) | 15U, &rc, &o0, &o1);
    if (rc != RC_OK || o0 != 100) return 5;
    exec_cmd(CMD_ADAM7_PASS, 0, 5, 6, 0, &rc, &o0, &o1);
    if (rc != RC_OK || o0 != 1 || o1 != 1) return 6;
    exec_cmd(CMD_SCALE_SAMPLE, 2, 2, 8, 0xfffeU, &rc, &o0, &o1);
    if (rc != RC_OK || o0 != 170 || o1 != 1) return 7;
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        int sr = run_selftest();
        if (sr != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            gs_sys_exit_group(sr);
        }
        print_fd(1, "SELFTEST_PASS png_decode=7/7\n");
        return 0;
    }

    uint64_t n = read_all_stdin();
    if (n % 40U != 0U) {
        print_fd(2, "BAD_INPUT_LEN\n");
        gs_sys_exit_group(4);
    }

    uint8_t out[40];
    for (uint64_t off = 0; off < n; off += 40U) {
        uint64_t cmd = load_u64_le(g_in + off);
        uint64_t a0  = load_u64_le(g_in + off + 8U);
        uint64_t a1  = load_u64_le(g_in + off + 16U);
        uint64_t a2  = load_u64_le(g_in + off + 24U);
        uint64_t a3  = load_u64_le(g_in + off + 32U);
        uint64_t rc, o0, o1;
        exec_cmd(cmd, a0, a1, a2, a3, &rc, &o0, &o1);
        store_u64_le(out,       rc);
        store_u64_le(out + 8U,  o0);
        store_u64_le(out + 16U, o1);
        store_u64_le(out + 24U, 0ULL);
        store_u64_le(out + 32U, 0ULL);
        gs_sys_write_all(1, out, 40U);
    }
    return 0;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "    xor %rbp, %rbp\n"
    "    mov (%rsp), %rdi\n"
    "    lea 8(%rsp), %rsi\n"
    "    and $-16, %rsp\n"
    "    call gs_main\n"
    "    mov %rax, %rdi\n"
    "    call gs_sys_exit_group\n"
);
