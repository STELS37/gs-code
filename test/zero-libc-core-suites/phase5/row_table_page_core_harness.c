#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN 64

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

static uint32_t load_u32_le(const uint8_t *p) {
    return ((uint32_t)p[0]) |
           ((uint32_t)p[1] << 8) |
           ((uint32_t)p[2] << 16) |
           ((uint32_t)p[3] << 24);
}

static uint64_t load_u64_le(const uint8_t *p) {
    uint64_t v = 0;
    for (int i = 0; i < 8; i++) v |= ((uint64_t)p[i]) << (8 * i);
    return v;
}

static void store_u32_le(uint8_t *p, uint32_t v) {
    p[0] = (uint8_t)(v & 0xffU);
    p[1] = (uint8_t)((v >> 8) & 0xffU);
    p[2] = (uint8_t)((v >> 16) & 0xffU);
    p[3] = (uint8_t)((v >> 24) & 0xffU);
}

static void write_words5(const uint32_t w[5]) {
    uint8_t out[20];
    for (int i = 0; i < 5; i++) store_u32_le(out + i * 4, w[i]);
    if (gs_sys_write_all(1, out, 20) < 0) gs_sys_exit_group(2);
}

/* Matches test/native-row-table.test.mjs & src/selfhost/row-page.gs */
static int row_page_prefix(uint32_t w[5], uint64_t n) {
    if (n > 128ULL) return 3;
    w[0] = 0U; w[1] = 0U; w[2] = 0U; w[3] = 0U; w[4] = 0xffffffffU;
    for (uint64_t slot = 0; slot < n; slot++) {
        w[slot >> 5] |= (1U << (slot & 31U));
    }
    return 0;
}

static int row_page_reserve(uint32_t w[5]) {
    uint32_t slot = 128U;
    for (uint32_t i = 0; i < 128U; i++) {
        if (!((w[i >> 5] >> (i & 31U)) & 1U)) {
            w[i >> 5] |= (1U << (i & 31U));
            slot = i;
            break;
        }
    }
    w[4] = slot;
    return 0;
}

static int row_page_release(uint32_t w[5], uint64_t slot) {
    if (slot >= 128ULL) return 3;
    w[slot >> 5] &= ~(1U << (slot & 31U));
    return 0;
}

static int run_selftest(void) {
    uint32_t w[5];
    int pass = 0;

    /* 1. prefix(0) */
    if (row_page_prefix(w, 0) == 0 && w[0] == 0 && w[1] == 0 && w[2] == 0 && w[3] == 0 && w[4] == 0xffffffffU)
        pass++;
    /* 2. prefix(33) */
    if (row_page_prefix(w, 33) == 0 && w[0] == 0xffffffffU && w[1] == 1U && w[2] == 0 && w[3] == 0)
        pass++;
    /* 3. prefix(128) */
    if (row_page_prefix(w, 128) == 0 && w[0] == 0xffffffffU && w[1] == 0xffffffffU &&
        w[2] == 0xffffffffU && w[3] == 0xffffffffU)
        pass++;
    /* 4. reserve on full -> 128 */
    if (row_page_reserve(w) == 0 && w[4] == 128U)
        pass++;
    /* 5. release(65) then reserve -> 65 */
    if (row_page_release(w, 65) == 0 && row_page_reserve(w) == 0 && w[4] == 65U)
        pass++;
    /* 6. fail-closed bounds */
    if (row_page_prefix(w, 129) == 3 && row_page_release(w, 128) == 3)
        pass++;

    if (pass != 6) {
        print_fd(2, "SELFTEST_FAIL\n");
        return 1;
    }
    print_fd(1, "SELFTEST_PASS=6/6\n");
    return 0;
}

int c_main(int64_t argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc < 3 || !str_eq(argv[1], "--op")) {
        print_fd(2, "usage: --selftest | --op <prefix|reserve|release>\n");
        return 2;
    }
    const char *op = argv[2];
    uint64_t nbytes = read_all_stdin();
    uint32_t w[5];

    if (str_eq(op, "reserve")) {
        /* 8-byte extent (must be 5) + 20-byte words[5] = 28 bytes */
        if (nbytes != 28) return 2;
        if (load_u64_le(g_in) != 5ULL) return 3;
        for (int i = 0; i < 5; i++) w[i] = load_u32_le(g_in + 8 + i * 4);
        int rc = row_page_reserve(w);
        if (rc != 0) return rc;
        write_words5(w);
        return 0;
    }
    if (str_eq(op, "prefix")) {
        /* 8-byte n (0..128) + 20-byte words[5] = 28 bytes */
        if (nbytes != 28) return 2;
        uint64_t n = load_u64_le(g_in);
        for (int i = 0; i < 5; i++) w[i] = load_u32_le(g_in + 8 + i * 4);
        int rc = row_page_prefix(w, n);
        if (rc != 0) return rc;
        write_words5(w);
        return 0;
    }
    if (str_eq(op, "release")) {
        /* 8-byte slot (0..127) + 20-byte words[5] = 28 bytes */
        if (nbytes != 28) return 2;
        uint64_t slot = load_u64_le(g_in);
        for (int i = 0; i < 5; i++) w[i] = load_u32_le(g_in + 8 + i * 4);
        int rc = row_page_release(w, slot);
        if (rc != 0) return rc;
        write_words5(w);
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
