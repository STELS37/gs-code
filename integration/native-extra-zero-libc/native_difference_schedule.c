#include <stdint.h>

extern int64_t gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Exact ABI matching integration/native-constructive-difference/schedule.gs & build-demo.mjs:
 *  - stdin:  exactly 8 bytes little-endian signed int64_t `earliest`
 *  - domain: 0 <= earliest <= 86400 (out-of-domain exits with status 3, zero stdout)
 *  - stdout: 8 bytes LE int64_t (arrival or departure) or 16 bytes LE [arrival, departure] (--pair)
 *  - proven invariants:
 *      arrival   >= earliest && arrival   <= earliest + 5
 *      departure >= arrival + 5 && departure <= earliest + 10
 */

static int64_t read_exact_8(uint8_t *buf) {
    uint64_t got = 0;
    while (got < 8u) {
        int64_t n = gs_sys_read(0, buf + got, 8u - got);
        if (n == -4) {
            continue;
        }
        if (n <= 0) {
            return -1;
        }
        got += (uint64_t)n;
    }
    uint8_t extra;
    int64_t m = gs_sys_read(0, &extra, 1u);
    if (m > 0) {
        return -2;
    }
    return 0;
}

static int64_t load_i64_le(const uint8_t *p) {
    uint64_t u = ((uint64_t)p[0]) |
                 ((uint64_t)p[1] << 8) |
                 ((uint64_t)p[2] << 16) |
                 ((uint64_t)p[3] << 24) |
                 ((uint64_t)p[4] << 32) |
                 ((uint64_t)p[5] << 40) |
                 ((uint64_t)p[6] << 48) |
                 ((uint64_t)p[7] << 56);
    return (int64_t)u;
}

static void store_i64_le(uint8_t *p, int64_t v) {
    uint64_t u = (uint64_t)v;
    p[0] = (uint8_t)(u & 0xffu);
    p[1] = (uint8_t)((u >> 8) & 0xffu);
    p[2] = (uint8_t)((u >> 16) & 0xffu);
    p[3] = (uint8_t)((u >> 24) & 0xffu);
    p[4] = (uint8_t)((u >> 32) & 0xffu);
    p[5] = (uint8_t)((u >> 40) & 0xffu);
    p[6] = (uint8_t)((u >> 48) & 0xffu);
    p[7] = (uint8_t)((u >> 56) & 0xffu);
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) {
        return 0;
    }
    return gs_mem_eq(a, b, la);
}

int gs_main(int argc, char **argv) {
    /* 0 = arrival, 1 = departure, 2 = pair */
    int mode = 0;
    if (argc == 1) {
        mode = 0;
    } else if (argc == 2 && cstr_eq(argv[1], "--arrival")) {
        mode = 0;
    } else if (argc == 2 && cstr_eq(argv[1], "--departure")) {
        mode = 1;
    } else if (argc == 2 && cstr_eq(argv[1], "--pair")) {
        mode = 2;
    } else {
        return 2;
    }

    uint8_t in[8];
    if (read_exact_8(in) != 0) {
        return 2;
    }

    int64_t earliest = load_i64_le(in);
    if (earliest < 0 || earliest > 86400) {
        return 3;
    }

    /* Canonical constructive witness satisfying all difference constraints */
    int64_t arrival = earliest;
    int64_t departure = arrival + 5;

    /* Fail-closed runtime postcondition self-check */
    if (!(arrival >= earliest && arrival <= earliest + 5 &&
          departure >= arrival + 5 && departure <= earliest + 10)) {
        return 4;
    }

    uint8_t out[16];
    if (mode == 0) {
        store_i64_le(out, arrival);
        if (gs_sys_write_all(1, out, 8u) != 0) {
            return 5;
        }
    } else if (mode == 1) {
        store_i64_le(out, departure);
        if (gs_sys_write_all(1, out, 8u) != 0) {
            return 5;
        }
    } else {
        store_i64_le(out, arrival);
        store_i64_le(out + 8, departure);
        if (gs_sys_write_all(1, out, 16u) != 0) {
            return 5;
        }
    }
    return 0;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %eax\n"
    "  syscall\n"
);
