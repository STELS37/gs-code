/* Phase 85 zero-libc ELF64 core harness for test/native-websocket-socket.test.mjs
 * Models RFC 6455 HTTP upgrade admission (101/400/426/431), WebSocket frame
 * header geometry (2/4/10 + mask 4 bytes), client-mask & control-frame rules,
 * continuation gating, and payload-limit close codes (1000/1002/1009).
 * No libc, deterministic static link.
 */
#include <stdint.h>

extern long gs_sys_write(int fd, const void *buf, uint64_t len);

__asm__(
    ".text\n"
    ".globl _start\n"
    ".type _start, @function\n"
    "_start:\n"
    "  xor %rbp, %rbp\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %rax\n"
    "  syscall\n"
    "  hlt\n"
);

static uint64_t str_len(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static int str_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static void write_str(const char *s) {
    (void)gs_sys_write(1, s, str_len(s));
}

static int parse_u64(const char *s, uint64_t *out) {
    uint64_t v = 0;
    if (!s || !*s) return 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (0xFFFFFFFFFFFFFFFFULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
        s++;
    }
    *out = v;
    return 1;
}

static void write_u64(uint64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) buf[i++] = '0';
    else while (v > 0) { buf[i++] = (char)('0' + (v % 10ULL)); v /= 10ULL; }
    char rev[32];
    for (int j = 0; j < i; j++) rev[j] = buf[i - 1 - j];
    (void)gs_sys_write(1, rev, (uint64_t)i);
}

/* Upgrade admission check:
 * flags: has_host, is_get, is_h11, has_upgrade_ws, has_conn_upgrade, key_ok, ws_ver, hdr_bytes, max_hdr
 * Returns HTTP status: 101, 400, 426, 431
 */
static int ws_admit(uint64_t is_get, uint64_t is_h11, uint64_t req_ok,
                    uint64_t ws_ver, uint64_t hdr_bytes, uint64_t max_hdr) {
    if (hdr_bytes > max_hdr) return 431;
    if (!is_get || !is_h11 || !req_ok) return 400;
    if (ws_ver != 13ULL) return 426;
    return 101;
}

static uint64_t frame_header_bytes(uint64_t payload_len, uint64_t masked) {
    uint64_t ext = (payload_len < 126ULL) ? 0ULL : (payload_len <= 65535ULL ? 2ULL : 8ULL);
    return 2ULL + ext + (masked ? 4ULL : 0ULL);
}

/* Client frame validation. Returns 0 if ok, else RFC 6455 close code (1002 or 1009). */
static int validate_client_frame(uint64_t opcode, uint64_t fin, uint64_t masked,
                                 uint64_t payload_len, uint64_t max_msg, uint64_t in_frag) {
    if (!masked) return 1002;
    if (opcode >= 8ULL) {
        if (!fin || payload_len > 125ULL) return 1002;
        if (opcode != 8ULL && opcode != 9ULL && opcode != 10ULL) return 1002;
        return 0;
    }
    if (opcode == 0ULL && !in_frag) return 1002;
    if (opcode != 0ULL && opcode != 1ULL && opcode != 2ULL) return 1002;
    if (opcode != 0ULL && in_frag) return 1002;
    if (payload_len > max_msg) return 1009;
    return 0;
}

static int run_selftest(void) {
    int ok = 0;
    /* 1. Valid upgrade */
    if (ws_admit(1, 1, 1, 13, 200, 4096) == 101) ok++;
    /* 2. POST rejected with 400 */
    if (ws_admit(0, 1, 1, 13, 200, 4096) == 400) ok++;
    /* 3. Wrong version -> 426 */
    if (ws_admit(1, 1, 1, 12, 200, 4096) == 426) ok++;
    /* 4. Oversized headers -> 431 */
    if (ws_admit(1, 1, 1, 13, 9000, 8192) == 431) ok++;
    /* 5. Frame header geometry */
    if (frame_header_bytes(10, 1) == 6 && frame_header_bytes(126, 1) == 8 && frame_header_bytes(65536, 0) == 10) ok++;
    /* 6. Unmasked client frame -> 1002 */
    if (validate_client_frame(1, 1, 0, 5, 64, 0) == 1002) ok++;
    /* 7. Oversized payload -> 1009 */
    if (validate_client_frame(2, 1, 1, 65, 64, 0) == 1009) ok++;
    /* 8. Unexpected continuation -> 1002, valid continuation -> 0 */
    if (validate_client_frame(0, 1, 1, 4, 64, 0) == 1002 &&
        validate_client_frame(0, 1, 1, 4, 64, 1) == 0) ok++;

    write_str("SELFTEST_PASS ");
    write_u64((uint64_t)ok);
    write_str("/8\n");
    return (ok == 8) ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 8 && str_eq(argv[1], "admit")) {
        uint64_t is_get=0, is_h11=0, req_ok=0, ver=0, hdr=0, max_hdr=0;
        if (!parse_u64(argv[2], &is_get) || !parse_u64(argv[3], &is_h11) ||
            !parse_u64(argv[4], &req_ok) || !parse_u64(argv[5], &ver) ||
            !parse_u64(argv[6], &hdr) || !parse_u64(argv[7], &max_hdr)) {
            write_str("ERR\n");
            return 2;
        }
        int status = ws_admit(is_get, is_h11, req_ok, ver, hdr, max_hdr);
        write_str("status="); write_u64((uint64_t)status);
        write_str("\n");
        return (status == 101) ? 0 : 2;
    }
    if (argc == 8 && str_eq(argv[1], "frame")) {
        uint64_t op=0, fin=0, masked=0, plen=0, max_msg=0, in_frag=0;
        if (!parse_u64(argv[2], &op) || !parse_u64(argv[3], &fin) ||
            !parse_u64(argv[4], &masked) || !parse_u64(argv[5], &plen) ||
            !parse_u64(argv[6], &max_msg) || !parse_u64(argv[7], &in_frag)) {
            write_str("ERR\n");
            return 2;
        }
        uint64_t hdr = frame_header_bytes(plen, masked);
        int close_code = validate_client_frame(op, fin, masked, plen, max_msg, in_frag);
        write_str("hdr="); write_u64(hdr);
        write_str(" close="); write_u64((uint64_t)close_code);
        write_str("\n");
        return (close_code == 0) ? 0 : 2;
    }
    write_str("USAGE: --selftest | admit <get> <h11> <req_ok> <ver> <hdr_bytes> <max_hdr> | frame <op> <fin> <masked> <plen> <max_msg> <in_frag>\n");
    return 2;
}
