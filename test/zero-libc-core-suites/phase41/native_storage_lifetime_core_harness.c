#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN     4096U
#define MAX_BLOCKS 32U
#define MAX_OBJS   32U

/* Command opcodes: 40 bytes each (cmd, a0, a1, a2, a3) LE u64 */
#define CMD_ARENA_INIT    1U /* a0=alignment (>=1), a1=capacity */
#define CMD_ARENA_ALLOC   2U /* a0=bytes (>0) -> o0=offset, o1=aligned_size, o2=byte_len, o3=live_count */
#define CMD_ARENA_FREE    3U /* a0=offset, a1=bytes -> coalesces adjacent free holes; o0=byte_len, o1=live_count */
#define CMD_ARENA_STATS   4U /* -> o0=byte_len, o1=live_count, o2=capacity, o3=alignment */
#define CMD_LIFE_RESET    5U /* a0=alignment (>=1), a1=capacity */
#define CMD_LIFE_ADD_OBJ  6U /* a0=bytes (>0), a1=start, a2=end (>start), a3=offset -> o0=obj_count */
#define CMD_LIFE_VERIFY   7U /* -> o0=peak_live_bytes, o1=required_bytes, o2=separate_bytes, o3=compared_pairs */

/* Result codes */
#define RC_OK                 0U
#define RC_BAD_INPUT          1U
#define RC_CAPACITY           2U
#define RC_MISMATCHED_RELEASE 3U
#define RC_ALIGN_ERROR        4U
#define RC_OVERLAP            5U
#define RC_OVERFLOW           6U
#define RC_BAD_OP             7U

typedef struct {
    int      in_use;
    uint64_t off;
    uint64_t size;
} Block;

typedef struct {
    uint64_t bytes;
    uint64_t start;
    uint64_t end;
    uint64_t off;
} LifeObj;

static uint8_t  g_in[MAX_IN];
static uint64_t g_align;
static uint64_t g_cap;
static uint64_t g_byte_len;
static Block    g_live[MAX_BLOCKS];

static uint64_t g_life_align;
static uint64_t g_life_cap;
static LifeObj  g_objs[MAX_OBJS];
static uint64_t g_obj_count;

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

static uint64_t align_up(uint64_t n, uint64_t align) {
    uint64_t rem = n % align;
    return rem == 0 ? n : (n + (align - rem));
}

static void arena_init(uint64_t align, uint64_t cap) {
    g_align = align;
    g_cap = cap;
    g_byte_len = 0;
    for (uint64_t i = 0; i < MAX_BLOCKS; i++) {
        g_live[i].in_use = 0;
        g_live[i].off = 0;
        g_live[i].size = 0;
    }
}

static uint64_t live_count(void) {
    uint64_t c = 0;
    for (uint64_t i = 0; i < MAX_BLOCKS; i++) if (g_live[i].in_use) c++;
    return c;
}

static int interval_free(uint64_t off, uint64_t size) {
    if (off + size > g_cap) return 0;
    for (uint64_t i = 0; i < MAX_BLOCKS; i++) {
        if (!g_live[i].in_use) continue;
        uint64_t a = g_live[i].off;
        uint64_t b = a + g_live[i].size;
        if (off < b && a < off + size) return 0;
    }
    return 1;
}

static uint64_t arena_alloc(uint64_t bytes, uint64_t *out_off, uint64_t *out_sz) {
    if (bytes == 0 || g_align == 0) return RC_BAD_INPUT;
    uint64_t sz = align_up(bytes, g_align);
    if (sz > g_cap) return RC_CAPACITY;

    /* Find first-fit aligned offset among 0 and live block ends */
    uint64_t best = g_cap + 1ULL;
    if (interval_free(0, sz)) best = 0;
    for (uint64_t i = 0; i < MAX_BLOCKS; i++) {
        if (!g_live[i].in_use) continue;
        uint64_t cand = align_up(g_live[i].off + g_live[i].size, g_align);
        if (cand < best && cand <= g_cap - sz && interval_free(cand, sz)) {
            best = cand;
        }
    }
    if (best > g_cap) return RC_CAPACITY;

    int slot = -1;
    for (uint64_t i = 0; i < MAX_BLOCKS; i++) {
        if (!g_live[i].in_use) { slot = (int)i; break; }
    }
    if (slot < 0) return RC_OVERFLOW;
    g_live[slot].in_use = 1;
    g_live[slot].off = best;
    g_live[slot].size = sz;
    if (best + sz > g_byte_len) g_byte_len = best + sz;
    *out_off = best;
    *out_sz = sz;
    return RC_OK;
}

static uint64_t arena_free(uint64_t off, uint64_t bytes) {
    if (bytes == 0 || g_align == 0) return RC_BAD_INPUT;
    uint64_t sz = align_up(bytes, g_align);
    for (uint64_t i = 0; i < MAX_BLOCKS; i++) {
        if (g_live[i].in_use && g_live[i].off == off && g_live[i].size == sz) {
            g_live[i].in_use = 0;
            g_live[i].off = 0;
            g_live[i].size = 0;
            return RC_OK;
        }
    }
    return RC_MISMATCHED_RELEASE;
}

static uint64_t verify_lifetimes(uint64_t *peak_out, uint64_t *req_out,
                                 uint64_t *sep_out, uint64_t *pairs_out) {
    uint64_t sep = 0;
    uint64_t req = 0;
    uint64_t pairs = 0;
    uint64_t peak = 0;

    for (uint64_t i = 0; i < g_obj_count; i++) {
        uint64_t sz = align_up(g_objs[i].bytes, g_life_align);
        if (g_objs[i].off % g_life_align != 0) return RC_ALIGN_ERROR;
        if (g_objs[i].off + sz > g_life_cap) return RC_CAPACITY;
        sep += sz;
        if (g_objs[i].off + sz > req) req = g_objs[i].off + sz;

        /* Peak live at object i's start */
        uint64_t live_here = 0;
        for (uint64_t k = 0; k < g_obj_count; k++) {
            if (g_objs[k].start <= g_objs[i].start && g_objs[i].start < g_objs[k].end) {
                live_here += align_up(g_objs[k].bytes, g_life_align);
            }
        }
        if (live_here > peak) peak = live_here;

        /* Pairwise overlap check */
        for (uint64_t j = 0; j < i; j++) {
            if (g_objs[i].start < g_objs[j].end && g_objs[j].start < g_objs[i].end) {
                pairs++;
                uint64_t a0 = g_objs[i].off;
                uint64_t a1 = a0 + sz;
                uint64_t b0 = g_objs[j].off;
                uint64_t b1 = b0 + align_up(g_objs[j].bytes, g_life_align);
                if (a0 < b1 && b0 < a1) return RC_OVERLAP;
            }
        }
    }
    *peak_out = peak;
    *req_out = req;
    *sep_out = sep;
    *pairs_out = pairs;
    return RC_OK;
}

static void exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2, uint64_t a3,
                     uint64_t *rc, uint64_t *o0, uint64_t *o1, uint64_t *o2, uint64_t *o3) {
    *rc = RC_OK;
    *o0 = 0; *o1 = 0; *o2 = 0; *o3 = 0;

    switch (cmd) {
    case CMD_ARENA_INIT:
        if (a0 == 0 || a1 == 0) { *rc = RC_BAD_INPUT; return; }
        arena_init(a0, a1);
        *o0 = a0;
        *o1 = a1;
        break;
    case CMD_ARENA_ALLOC: {
        uint64_t off = 0, sz = 0;
        *rc = arena_alloc(a0, &off, &sz);
        if (*rc == RC_OK) {
            *o0 = off;
            *o1 = sz;
        }
        *o2 = g_byte_len;
        *o3 = live_count();
        break;
    }
    case CMD_ARENA_FREE:
        *rc = arena_free(a0, a1);
        *o0 = g_byte_len;
        *o1 = live_count();
        break;
    case CMD_ARENA_STATS:
        *o0 = g_byte_len;
        *o1 = live_count();
        *o2 = g_cap;
        *o3 = g_align;
        break;
    case CMD_LIFE_RESET:
        if (a0 == 0 || a1 == 0) { *rc = RC_BAD_INPUT; return; }
        g_life_align = a0;
        g_life_cap = a1;
        g_obj_count = 0;
        *o0 = a0;
        *o1 = a1;
        break;
    case CMD_LIFE_ADD_OBJ:
        if (a0 == 0 || a2 <= a1 || g_life_align == 0) { *rc = RC_BAD_INPUT; return; }
        if (g_obj_count >= MAX_OBJS) { *rc = RC_OVERFLOW; return; }
        g_objs[g_obj_count].bytes = a0;
        g_objs[g_obj_count].start = a1;
        g_objs[g_obj_count].end = a2;
        g_objs[g_obj_count].off = a3;
        g_obj_count++;
        *o0 = g_obj_count;
        break;
    case CMD_LIFE_VERIFY: {
        if (g_life_align == 0) { *rc = RC_BAD_INPUT; return; }
        uint64_t peak = 0, req = 0, sep = 0, pairs = 0;
        *rc = verify_lifetimes(&peak, &req, &sep, &pairs);
        if (*rc == RC_OK) {
            *o0 = peak;
            *o1 = req;
            *o2 = sep;
            *o3 = pairs;
        }
        break;
    }
    default:
        *rc = RC_BAD_OP;
        break;
    }
}

static int run_selftest(void) {
    uint64_t rc, o0, o1, o2, o3;
    exec_cmd(CMD_ARENA_INIT, 16, 128, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_ARENA_ALLOC, 17, 0, 0, 0, &rc, &o0, &o1, &o2, &o3); /* off=0, sz=32 */
    if (rc != RC_OK || o0 != 0 || o1 != 32) return 1;
    exec_cmd(CMD_ARENA_ALLOC, 16, 0, 0, 0, &rc, &o0, &o1, &o2, &o3); /* off=32 */
    if (rc != RC_OK || o0 != 32) return 2;
    exec_cmd(CMD_ARENA_ALLOC, 16, 0, 0, 0, &rc, &o0, &o1, &o2, &o3); /* off=48 */
    if (rc != RC_OK || o0 != 48) return 3;
    exec_cmd(CMD_ARENA_FREE, 32, 16, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_ARENA_FREE, 48, 16, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_ARENA_ALLOC, 80, 0, 0, 0, &rc, &o0, &o1, &o2, &o3); /* coalesces -> off=32, byte_len=112 */
    if (rc != RC_OK || o0 != 32 || o2 != 112) return 4;
    exec_cmd(CMD_ARENA_FREE, 32, 16, 0, 0, &rc, &o0, &o1, &o2, &o3); /* mismatched size */
    if (rc != RC_MISMATCHED_RELEASE) return 5;
    exec_cmd(CMD_ARENA_FREE, 32, 80, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_ARENA_FREE, 32, 80, 0, 0, &rc, &o0, &o1, &o2, &o3); /* double free */
    if (rc != RC_MISMATCHED_RELEASE) return 6;

    /* Lifetime verification: valid reuse */
    exec_cmd(CMD_LIFE_RESET, 16, 48, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_LIFE_ADD_OBJ, 32, 0, 4, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_LIFE_ADD_OBJ, 16, 2, 5, 32, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_LIFE_ADD_OBJ, 32, 5, 8, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_LIFE_VERIFY, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 48 || o1 != 48 || o2 != 80 || o3 != 1) return 7;

    /* Overlapping live objects rejected */
    exec_cmd(CMD_LIFE_RESET, 16, 48, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_LIFE_ADD_OBJ, 32, 0, 4, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_LIFE_ADD_OBJ, 16, 2, 5, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_LIFE_VERIFY, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OVERLAP) return 8;

    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        int sr = run_selftest();
        if (sr != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            gs_sys_exit_group(sr);
        }
        print_fd(1, "SELFTEST_PASS storage_lifetime=8/8\n");
        return 0;
    }

    uint64_t n = read_all_stdin();
    if (n % 40U != 0U) {
        print_fd(2, "BAD_INPUT_LEN\n");
        gs_sys_exit_group(4);
    }

    arena_init(16U, 128U);
    g_life_align = 16U;
    g_life_cap = 48U;
    g_obj_count = 0;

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
