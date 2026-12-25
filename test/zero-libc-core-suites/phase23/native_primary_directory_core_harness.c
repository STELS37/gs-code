#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN      4096
#define PAGE_WIDTH  128U
#define DIR_CAP     256U

/* Command opcodes: 32 bytes each (cmd, a0, a1, a2) LE u64 */
#define CMD_WIDTH       1
#define CMD_SLOT        2
#define CMD_PAGE_RESET  3
#define CMD_PAGE_SET    4
#define CMD_PAGE_GET    5
#define CMD_PATCH_SET   6
#define CMD_PAGE_APPLY  7
#define CMD_DIR_RESET   8
#define CMD_DIR_PUT     9
#define CMD_DIR_GET     10
#define CMD_DIR_DEL     11
#define CMD_DIR_SIZE    12

/* Result codes */
#define RC_OK           0
#define RC_OOB          1
#define RC_OCCUPIED     2
#define RC_NOT_FOUND    3
#define RC_BAD_OP       4

static uint8_t  g_in[MAX_IN];
static uint32_t g_page[PAGE_WIDTH];
static uint32_t g_patch_slots[PAGE_WIDTH];
static uint32_t g_patch_vals[PAGE_WIDTH];

static int64_t  g_dir_keys[DIR_CAP];
static uint64_t g_dir_addrs[DIR_CAP];
static uint32_t g_dir_len = 0;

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

static uint32_t page_slot(int64_t value) {
    int64_t r = value % (int64_t)PAGE_WIDTH;
    if (r < 0) r += (int64_t)PAGE_WIDTH;
    return (uint32_t)r;
}

static uint64_t dir_order_hash(void) {
    uint64_t h = 14695981039346656037ULL;
    for (uint32_t i = 0; i < g_dir_len; i++) {
        uint64_t k = (uint64_t)g_dir_keys[i];
        for (int b = 0; b < 8; b++) {
            h ^= (k >> (8 * b)) & 0xffULL;
            h *= 1099511628211ULL;
        }
    }
    return h;
}

static void reset_state(void) {
    for (uint32_t i = 0; i < PAGE_WIDTH; i++) {
        g_page[i] = 0;
        g_patch_slots[i] = 0;
        g_patch_vals[i] = 0;
    }
    g_dir_len = 0;
}

static int exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (cmd == CMD_WIDTH) {
        *out0 = (uint64_t)PAGE_WIDTH;
        return RC_OK;
    }

    if (cmd == CMD_SLOT) {
        *out0 = (uint64_t)page_slot((int64_t)a0);
        return RC_OK;
    }

    if (cmd == CMD_PAGE_RESET) {
        for (uint32_t i = 0; i < PAGE_WIDTH; i++) {
            g_page[i] = 0;
            g_patch_slots[i] = 0;
            g_patch_vals[i] = 0;
        }
        return RC_OK;
    }

    if (cmd == CMD_PAGE_SET) {
        if (a0 >= (uint64_t)PAGE_WIDTH) return RC_OOB;
        g_page[(uint32_t)a0] = (uint32_t)a1;
        *out0 = (uint64_t)g_page[(uint32_t)a0];
        return RC_OK;
    }

    if (cmd == CMD_PAGE_GET) {
        uint32_t s = page_slot((int64_t)a0);
        *out0 = (uint64_t)g_page[s];
        return RC_OK;
    }

    if (cmd == CMD_PATCH_SET) {
        if (a0 >= (uint64_t)PAGE_WIDTH) return RC_OOB;
        g_patch_slots[(uint32_t)a0] = (uint32_t)a1;
        g_patch_vals[(uint32_t)a0] = (uint32_t)a2;
        *out0 = a0;
        return RC_OK;
    }

    if (cmd == CMD_PAGE_APPLY) {
        if (a0 > (uint64_t)PAGE_WIDTH) return RC_OOB;
        uint32_t applied = 0;
        uint32_t n = (uint32_t)a0;
        for (uint32_t j = 0; j < n; j++) {
            uint32_t s = g_patch_slots[j];
            if (s < PAGE_WIDTH) {
                g_page[s] = g_patch_vals[j];
                applied++;
            }
        }
        *out0 = (uint64_t)applied;
        return RC_OK;
    }

    if (cmd == CMD_DIR_RESET) {
        g_dir_len = 0;
        return RC_OK;
    }

    if (cmd == CMD_DIR_PUT) {
        int64_t k = (int64_t)a0;
        uint64_t addr = a1;
        int32_t found = -1;
        for (uint32_t i = 0; i < g_dir_len; i++) {
            if (g_dir_keys[i] == k) {
                found = (int32_t)i;
            } else if (g_dir_addrs[i] == addr) {
                return RC_OCCUPIED;
            }
        }
        if (found >= 0) {
            g_dir_addrs[(uint32_t)found] = addr;
        } else {
            if (g_dir_len >= DIR_CAP) return RC_OOB;
            g_dir_keys[g_dir_len] = k;
            g_dir_addrs[g_dir_len] = addr;
            g_dir_len++;
        }
        *out0 = (uint64_t)g_dir_len;
        *out1 = dir_order_hash();
        return RC_OK;
    }

    if (cmd == CMD_DIR_GET) {
        int64_t k = (int64_t)a0;
        for (uint32_t i = 0; i < g_dir_len; i++) {
            if (g_dir_keys[i] == k) {
                *out0 = g_dir_addrs[i];
                return RC_OK;
            }
        }
        return RC_NOT_FOUND;
    }

    if (cmd == CMD_DIR_DEL) {
        int64_t k = (int64_t)a0;
        for (uint32_t i = 0; i < g_dir_len; i++) {
            if (g_dir_keys[i] == k) {
                for (uint32_t j = i + 1; j < g_dir_len; j++) {
                    g_dir_keys[j - 1] = g_dir_keys[j];
                    g_dir_addrs[j - 1] = g_dir_addrs[j];
                }
                g_dir_len--;
                *out0 = (uint64_t)g_dir_len;
                *out1 = dir_order_hash();
                return RC_OK;
            }
        }
        return RC_NOT_FOUND;
    }

    if (cmd == CMD_DIR_SIZE) {
        *out0 = (uint64_t)g_dir_len;
        *out1 = dir_order_hash();
        return RC_OK;
    }

    return RC_BAD_OP;
}

static int run_selftest(void) {
    uint64_t o0, o1, o2;
    reset_state();

    if (exec_cmd(CMD_WIDTH, 0, 0, 0, &o0, &o1, &o2) != RC_OK || o0 != 128ULL) return 1;
    if (exec_cmd(CMD_SLOT, (uint64_t)(-1LL), 0, 0, &o0, &o1, &o2) != RC_OK || o0 != 127ULL) return 2;
    if (exec_cmd(CMD_SLOT, (uint64_t)(-128LL), 0, 0, &o0, &o1, &o2) != RC_OK || o0 != 0ULL) return 3;
    if (exec_cmd(CMD_SLOT, (uint64_t)(-129LL), 0, 0, &o0, &o1, &o2) != RC_OK || o0 != 127ULL) return 4;
    if (exec_cmd(CMD_SLOT, 9007199254740991ULL, 0, 0, &o0, &o1, &o2) != RC_OK || o0 != 127ULL) return 5;
    if (exec_cmd(CMD_SLOT, (uint64_t)(-9007199254740991LL), 0, 0, &o0, &o1, &o2) != RC_OK || o0 != 1ULL) return 6;

    /* Batched patch: valid slot + ignored out-of-range slot */
    if (exec_cmd(CMD_PATCH_SET, 0, 5, 4242, &o0, &o1, &o2) != RC_OK) return 7;
    if (exec_cmd(CMD_PATCH_SET, 1, 140, 9999, &o0, &o1, &o2) != RC_OK) return 8;
    if (exec_cmd(CMD_PAGE_APPLY, 2, 0, 0, &o0, &o1, &o2) != RC_OK || o0 != 1ULL) return 9;
    if (exec_cmd(CMD_PAGE_GET, (uint64_t)(-123LL), 0, 0, &o0, &o1, &o2) != RC_OK || o0 != 4242ULL) return 10;
    if (exec_cmd(CMD_PAGE_APPLY, 129, 0, 0, &o0, &o1, &o2) != RC_OOB) return 11;

    /* Adaptive directory: >uint32 coords, stable order, occupied reject */
    if (exec_cmd(CMD_DIR_PUT, (uint64_t)(-200LL), (1ULL << 32) + 7ULL, 0, &o0, &o1, &o2) != RC_OK) return 12;
    if (exec_cmd(CMD_DIR_PUT, 1000000000000ULL, 9007199254740991ULL, 0, &o0, &o1, &o2) != RC_OK) return 13;
    if (exec_cmd(CMD_DIR_PUT, 999ULL, (1ULL << 32) + 7ULL, 0, &o0, &o1, &o2) != RC_OCCUPIED) return 14;
    if (exec_cmd(CMD_DIR_GET, 1000000000000ULL, 0, 0, &o0, &o1, &o2) != RC_OK || o0 != 9007199254740991ULL) return 15;
    if (exec_cmd(CMD_DIR_DEL, 123456ULL, 0, 0, &o0, &o1, &o2) != RC_NOT_FOUND) return 16;
    if (exec_cmd(CMD_DIR_DEL, (uint64_t)(-200LL), 0, 0, &o0, &o1, &o2) != RC_OK || o0 != 1ULL) return 17;
    if (exec_cmd(99, 0, 0, 0, &o0, &o1, &o2) != RC_BAD_OP) return 18;

    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && str_eq(argv[1], "--selftest")) {
        int rc = run_selftest();
        if (rc != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            return rc;
        }
        print_fd(1, "SELFTEST_PASS\n");
        return 0;
    }
    if (argc != 1) {
        return 4;
    }

    uint64_t n = read_all_stdin();
    if (n == 0 || (n % 32ULL) != 0) {
        return 3;
    }

    reset_state();
    uint8_t out_buf[32];
    for (uint64_t off = 0; off < n; off += 32ULL) {
        uint64_t cmd = load_u64_le(g_in + off);
        uint64_t a0  = load_u64_le(g_in + off + 8);
        uint64_t a1  = load_u64_le(g_in + off + 16);
        uint64_t a2  = load_u64_le(g_in + off + 24);
        uint64_t o0 = 0, o1 = 0, o2 = 0;
        int rc = exec_cmd(cmd, a0, a1, a2, &o0, &o1, &o2);
        store_u64_le(out_buf,      (uint64_t)(uint32_t)rc);
        store_u64_le(out_buf + 8,  o0);
        store_u64_le(out_buf + 16, o1);
        store_u64_le(out_buf + 24, o2);
        if (gs_sys_write_all(1, out_buf, 32) < 0) return 2;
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
