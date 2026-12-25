#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN     4096U
#define BODY_LIMIT 1024U

/* Command opcodes: 40 bytes each (cmd, a0, a1, a2, a3) LE u64 */
#define CMD_RESET         1U
#define CMD_SET_VERSION   2U /* a0=minor (0=HTTP/1.0, 1=HTTP/1.1, other=400), a1=method(0=GET,1=HEAD,2=POST), a2=route(0=/,1=/health,2=/echo,3=/missing) */
#define CMD_ADD_HOST      3U /* a0=valid(0/1) -> duplicate or invalid sets bad=400 */
#define CMD_ADD_CL        4U /* a0=val, a1=valid_syntax(0/1) -> duplicate mismatch or invalid -> 400; >BODY_LIMIT -> 413 */
#define CMD_ADD_TE        5U /* a0=kind(1=chunked,2=gzip,3=multi/invalid) -> sets TE or 501 */
#define CMD_ADD_EXPECT    6U /* a0=kind(1=100-continue,2=other) -> other sets 417 */
#define CMD_ADD_HDR_FLAGS 7U /* a0=has_space_before_colon, a1=is_folded, a2=has_nul */
#define CMD_FINALIZE      8U /* -> o0=http_status, o1=resp_body_len, o2=chunked_flag, o3=cl_val */
#define CMD_FMT_DEC_LEN   9U /* a0=n (u32) -> o0=digit_count, o1=first_digit_ascii, o2=last_digit_ascii */
#define CMD_CHECK_MIME   10U /* a0=has_cr, a1=has_lf, a2=has_nul -> RC_OK if clean else 400 */

#define RC_OK 0U

static uint8_t  g_in[MAX_IN];
static uint64_t g_minor;
static uint64_t g_method;
static uint64_t g_route;
static int      g_has_host;
static int      g_has_cl;
static uint64_t g_cl_val;
static int      g_has_te_chunked;
static uint64_t g_err_status;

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

static void set_err(uint64_t status) {
    if (g_err_status == 0) g_err_status = status;
}

static void state_reset(void) {
    g_minor = 1U;
    g_method = 0U;
    g_route = 0U;
    g_has_host = 0;
    g_has_cl = 0;
    g_cl_val = 0;
    g_has_te_chunked = 0;
    g_err_status = 0;
}

static void exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2, uint64_t a3,
                     uint64_t *rc, uint64_t *o0, uint64_t *o1, uint64_t *o2, uint64_t *o3) {
    (void)a3;
    *rc = RC_OK;
    *o0 = 0; *o1 = 0; *o2 = 0; *o3 = 0;

    switch (cmd) {
    case CMD_RESET:
        state_reset();
        break;
    case CMD_SET_VERSION:
        state_reset();
        g_minor = a0;
        g_method = a1;
        g_route = a2;
        if (g_minor > 1U) set_err(400U);
        *o0 = g_err_status;
        break;
    case CMD_ADD_HOST:
        if (a0 == 0 || g_has_host) set_err(400U);
        g_has_host = 1;
        *o0 = g_err_status;
        break;
    case CMD_ADD_CL:
        if (a1 == 0) {
            set_err(400U);
        } else if (a0 > BODY_LIMIT) {
            set_err(413U);
        } else if (g_has_cl && g_cl_val != a0) {
            set_err(400U);
        } else {
            g_has_cl = 1;
            g_cl_val = a0;
        }
        if (g_has_te_chunked) set_err(400U); /* TE + CL smuggling */
        *o0 = g_err_status;
        *o1 = g_cl_val;
        break;
    case CMD_ADD_TE:
        if (a0 == 1U) {
            if (g_has_te_chunked) set_err(501U); /* duplicate chunked */
            g_has_te_chunked = 1;
            if (g_has_cl) set_err(400U); /* TE + CL smuggling */
        } else {
            set_err(501U);
        }
        *o0 = g_err_status;
        break;
    case CMD_ADD_EXPECT:
        if (a0 != 1U) set_err(417U);
        *o0 = g_err_status;
        break;
    case CMD_ADD_HDR_FLAGS:
        if (a0 || a1 || a2) set_err(400U);
        *o0 = g_err_status;
        break;
    case CMD_FINALIZE: {
        if (g_minor == 1U && !g_has_host) set_err(400U);
        if (g_err_status != 0) {
            *o0 = g_err_status;
            *o1 = 0;
            *o2 = (uint64_t)g_has_te_chunked;
            *o3 = g_cl_val;
            return;
        }
        uint64_t status = (g_route == 3U) ? 404U : 200U;
        uint64_t rbody = 0;
        if (g_method == 1U) {
            rbody = 0; /* HEAD has no response body bytes */
        } else if (g_route == 1U) {
            rbody = 26U; /* /health payload length */
        } else if (g_route == 2U) {
            rbody = g_cl_val;
        }
        *o0 = status;
        *o1 = rbody;
        *o2 = (uint64_t)g_has_te_chunked;
        *o3 = g_cl_val;
        break;
    }
    case CMD_FMT_DEC_LEN: {
        uint64_t n = a0;
        uint64_t digits = 1U;
        uint64_t last = '0' + (n % 10U);
        while (n >= 10U) {
            n /= 10U;
            digits++;
        }
        uint64_t first = '0' + n;
        *o0 = digits;
        *o1 = first;
        *o2 = last;
        break;
    }
    case CMD_CHECK_MIME:
        if (a0 || a1 || a2) {
            *o0 = 0;
            *o1 = 400U;
        } else {
            *o0 = 1U;
            *o1 = 200U;
        }
        break;
    default:
        *o0 = 400U;
        break;
    }
}

static int run_selftest(void) {
    uint64_t rc, o0, o1, o2, o3;
    /* HTTP/1.1 without Host -> 400 */
    exec_cmd(CMD_SET_VERSION, 1, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_FINALIZE, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (o0 != 400U) return 1;

    /* HTTP/1.0 without Host -> 200 */
    exec_cmd(CMD_SET_VERSION, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_FINALIZE, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (o0 != 200U) return 2;

    /* TE + CL smuggling -> 400 */
    exec_cmd(CMD_SET_VERSION, 1, 2, 2, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_ADD_HOST, 1, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_ADD_TE, 1, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_ADD_CL, 0, 1, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_FINALIZE, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (o0 != 400U) return 3;

    /* Gzip TE -> 501 */
    exec_cmd(CMD_SET_VERSION, 1, 2, 2, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_ADD_HOST, 1, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_ADD_TE, 2, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_FINALIZE, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (o0 != 501U) return 4;

    /* Expect other -> 417 */
    exec_cmd(CMD_SET_VERSION, 1, 2, 2, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_ADD_HOST, 1, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_ADD_EXPECT, 2, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_FINALIZE, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (o0 != 417U) return 5;

    /* Body limit -> 413 */
    exec_cmd(CMD_SET_VERSION, 1, 2, 2, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_ADD_HOST, 1, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_ADD_CL, 2048, 1, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_FINALIZE, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (o0 != 413U) return 6;

    /* HEAD /health -> 200, body=0 */
    exec_cmd(CMD_SET_VERSION, 1, 1, 1, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_ADD_HOST, 1, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_FINALIZE, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (o0 != 200U || o1 != 0U) return 7;

    /* Decimal length formatting */
    exec_cmd(CMD_FMT_DEC_LEN, 4294967295ULL, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (o0 != 10U || o1 != '4' || o2 != '5') return 8;

    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        int sr = run_selftest();
        if (sr != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            gs_sys_exit_group(sr);
        }
        print_fd(1, "SELFTEST_PASS http_machine=8/8\n");
        return 0;
    }

    uint64_t n = read_all_stdin();
    if (n % 40U != 0U) {
        print_fd(2, "BAD_INPUT_LEN\n");
        gs_sys_exit_group(4);
    }

    state_reset();
    uint8_t out[40];
    for (uint64_t off = 0; off < n; off += 40U) {
        uint64_t cmd = load_u64_le(g_in + off);
        uint64_t a0  = load_u64_le(g_in + off + 8U);
        uint64_t a1  = load_u64_le(g_in + off + 16U);
        uint64_t a2  = load_u64_le(g_in + off + 24U);
        uint64_t a3  = load_u64_le(g_in + off + 32U);
        uint64_t rc, o0, o1, o2, o3;
        exec_cmd(cmd, a0, a1, a2, a3, &rc, &o0, &o1, &o2, &o3);
        store_u64_le(out,       rc);
        store_u64_le(out + 8U,  o0);
        store_u64_le(out + 16U, o1);
        store_u64_le(out + 24U, o2);
        store_u64_le(out + 32U, o3);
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
