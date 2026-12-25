#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN       2048
#define PAGE_SIZE    4
#define NUM_PAGES    8
#define TOTAL_CELLS  (PAGE_SIZE * NUM_PAGES)
#define MAX_PAGES    128
#define MAX_VERS     64

/* Command opcodes: 32 bytes each (cmd, a0, a1, a2) LE u64 */
/* CMD_INIT:  initializes v0 with cell[i] = a0 + i -> out0=ver(0), out1=root_hash, out2=phys_pages */
#define CMD_INIT       1
/* CMD_GET:   a0=ver, a1=idx -> out0=value(s32 as u64), out1=page_id, out2=root_hash */
#define CMD_GET        2
/* CMD_SET:   a0=base_ver, a1=idx, a2=new_val(s32) -> out0=new_ver, out1=copied_cells, out2=root_hash */
#define CMD_SET        3
/* CMD_STATS: -> out0=num_vers, out1=phys_pages, out2=total_logical_cells */
#define CMD_STATS      4
/* CMD_SHARING: a0=ver_a, a1=ver_b -> out0=shared_pages, out1=diff_pages, out2=same_root(0/1) */
#define CMD_SHARING    5

/* Result codes */
#define RC_OK          0
#define RC_NOT_FOUND   1
#define RC_OOB         2
#define RC_FULL        3
#define RC_BAD_OP      4

typedef struct {
    int32_t  cells[PAGE_SIZE];
    uint64_t hash;
    uint8_t  valid;
} Page;

typedef struct {
    uint16_t pages[NUM_PAGES];
    uint64_t root_hash;
    uint8_t  valid;
} Version;

static uint8_t  g_in[MAX_IN];
static Page     g_pages[MAX_PAGES];
static uint32_t g_page_count;
static Version  g_vers[MAX_VERS];
static uint32_t g_ver_count;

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

static uint64_t fnv1a_mix(uint64_t h, uint64_t v) {
    for (int i = 0; i < 8; i++) {
        h ^= (v >> (8 * i)) & 0xffULL;
        h *= 1099511628211ULL;
    }
    return h;
}

static uint64_t compute_page_hash(const int32_t cells[PAGE_SIZE]) {
    uint64_t h = 14695981039346656037ULL;
    for (int i = 0; i < PAGE_SIZE; i++) {
        h = fnv1a_mix(h, (uint64_t)(int64_t)cells[i]);
    }
    return h;
}

static uint64_t compute_root_hash(const uint16_t pages[NUM_PAGES]) {
    uint64_t h = 0xcbf29ce484222325ULL;
    for (int i = 0; i < NUM_PAGES; i++) {
        h = fnv1a_mix(h, g_pages[pages[i]].hash);
    }
    return h;
}

static void reset_state(void) {
    g_page_count = 0;
    g_ver_count = 0;
    for (uint32_t i = 0; i < MAX_PAGES; i++) g_pages[i].valid = 0;
    for (uint32_t i = 0; i < MAX_VERS; i++) g_vers[i].valid = 0;
}

static int exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (cmd == CMD_INIT) {
        reset_state();
        int32_t base = (int32_t)a0;
        for (uint32_t p = 0; p < NUM_PAGES; p++) {
            uint32_t pid = g_page_count++;
            for (int j = 0; j < PAGE_SIZE; j++) {
                g_pages[pid].cells[j] = base + (int32_t)(p * PAGE_SIZE + (uint32_t)j);
            }
            g_pages[pid].hash = compute_page_hash(g_pages[pid].cells);
            g_pages[pid].valid = 1;
            g_vers[0].pages[p] = (uint16_t)pid;
        }
        g_vers[0].root_hash = compute_root_hash(g_vers[0].pages);
        g_vers[0].valid = 1;
        g_ver_count = 1;
        *out0 = 0;
        *out1 = g_vers[0].root_hash;
        *out2 = (uint64_t)g_page_count;
        return RC_OK;
    }

    if (cmd == CMD_GET) {
        if (a0 >= (uint64_t)g_ver_count || !g_vers[a0].valid) return RC_NOT_FOUND;
        if (a1 >= (uint64_t)TOTAL_CELLS) return RC_OOB;
        uint32_t p = (uint32_t)(a1 / PAGE_SIZE);
        uint32_t off = (uint32_t)(a1 % PAGE_SIZE);
        uint16_t pid = g_vers[a0].pages[p];
        *out0 = (uint64_t)(int64_t)g_pages[pid].cells[off];
        *out1 = (uint64_t)pid;
        *out2 = g_vers[a0].root_hash;
        return RC_OK;
    }

    if (cmd == CMD_SET) {
        if (a0 >= (uint64_t)g_ver_count || !g_vers[a0].valid) return RC_NOT_FOUND;
        if (a1 >= (uint64_t)TOTAL_CELLS) return RC_OOB;
        uint32_t p = (uint32_t)(a1 / PAGE_SIZE);
        uint32_t off = (uint32_t)(a1 % PAGE_SIZE);
        uint16_t old_pid = g_vers[a0].pages[p];
        int32_t new_val = (int32_t)a2;
        if (g_pages[old_pid].cells[off] == new_val) {
            /* No-op write returns base version untouched with 0 copied cells */
            *out0 = a0;
            *out1 = 0;
            *out2 = g_vers[a0].root_hash;
            return RC_OK;
        }
        if (g_page_count >= MAX_PAGES || g_ver_count >= MAX_VERS) return RC_FULL;
        uint32_t new_pid = g_page_count++;
        for (int j = 0; j < PAGE_SIZE; j++) g_pages[new_pid].cells[j] = g_pages[old_pid].cells[j];
        g_pages[new_pid].cells[off] = new_val;
        g_pages[new_pid].hash = compute_page_hash(g_pages[new_pid].cells);
        g_pages[new_pid].valid = 1;

        uint32_t new_vid = g_ver_count++;
        for (uint32_t i = 0; i < NUM_PAGES; i++) g_vers[new_vid].pages[i] = g_vers[a0].pages[i];
        g_vers[new_vid].pages[p] = (uint16_t)new_pid;
        g_vers[new_vid].root_hash = compute_root_hash(g_vers[new_vid].pages);
        g_vers[new_vid].valid = 1;

        *out0 = (uint64_t)new_vid;
        *out1 = (uint64_t)PAGE_SIZE;
        *out2 = g_vers[new_vid].root_hash;
        return RC_OK;
    }

    if (cmd == CMD_STATS) {
        *out0 = (uint64_t)g_ver_count;
        *out1 = (uint64_t)g_page_count;
        *out2 = (uint64_t)TOTAL_CELLS;
        return RC_OK;
    }

    if (cmd == CMD_SHARING) {
        if (a0 >= (uint64_t)g_ver_count || !g_vers[a0].valid) return RC_NOT_FOUND;
        if (a1 >= (uint64_t)g_ver_count || !g_vers[a1].valid) return RC_NOT_FOUND;
        uint32_t shared = 0, diff = 0;
        for (uint32_t i = 0; i < NUM_PAGES; i++) {
            if (g_vers[a0].pages[i] == g_vers[a1].pages[i]) shared++;
            else diff++;
        }
        *out0 = (uint64_t)shared;
        *out1 = (uint64_t)diff;
        *out2 = (g_vers[a0].root_hash == g_vers[a1].root_hash) ? 1ULL : 0ULL;
        return RC_OK;
    }

    return RC_BAD_OP;
}

static int run_selftest(void) {
    uint64_t o0, o1, o2, rh0, rh1;
    int rc, pass = 0;
    reset_state();

    /* 1. Init v0 with 8 pages (32 cells) */
    rc = exec_cmd(CMD_INIT, 10, 0, 0, &o0, &rh0, &o2);
    if (rc == RC_OK && o0 == 0 && o2 == NUM_PAGES) pass++;

    /* 2. Read cell[5] == 15 */
    rc = exec_cmd(CMD_GET, 0, 5, 0, &o0, &o1, &o2);
    if (rc == RC_OK && (int64_t)o0 == 15) pass++;

    /* 3. No-op set reuses v0 with 0 copied cells */
    rc = exec_cmd(CMD_SET, 0, 5, 15, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 0 && o1 == 0 && o2 == rh0) pass++;

    /* 4. Mutate cell[5] -> 99 copies only 1 page (4 cells) */
    rc = exec_cmd(CMD_SET, 0, 5, 99, &o0, &o1, &rh1);
    if (rc == RC_OK && o0 == 1 && o1 == PAGE_SIZE && rh1 != rh0) pass++;

    /* 5. Version isolation: v0[5] is still 15, v1[5] is 99 */
    exec_cmd(CMD_GET, 0, 5, 0, &o0, &o1, &o2);
    if ((int64_t)o0 == 15) pass++;
    exec_cmd(CMD_GET, 1, 5, 0, &o0, &o1, &o2);
    if ((int64_t)o0 == 99) pass++;

    /* 6. Structural sharing: 7 shared pages, 1 diff page */
    rc = exec_cmd(CMD_SHARING, 0, 1, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 7 && o1 == 1 && o2 == 0) pass++;

    /* 7. OOB index rejected */
    rc = exec_cmd(CMD_GET, 0, TOTAL_CELLS, 0, &o0, &o1, &o2);
    if (rc == RC_OOB) pass++;

    /* 8. Unknown version rejected */
    rc = exec_cmd(CMD_SET, 99, 0, 1, &o0, &o1, &o2);
    if (rc == RC_NOT_FOUND) pass++;

    if (pass == 9) {
        print_fd(1, "SELFTEST_PASS=9/9\n");
        return 0;
    }
    print_fd(2, "SELFTEST_FAIL\n");
    return 1;
}

static void emit_resp(int rc, uint64_t out0, uint64_t out1, uint64_t out2) {
    uint8_t buf[32];
    store_u64_le(buf + 0,  (uint64_t)(uint32_t)rc);
    store_u64_le(buf + 8,  out0);
    store_u64_le(buf + 16, out1);
    store_u64_le(buf + 24, out2);
    gs_sys_write_all(1, buf, 32);
}

static int c_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc >= 2) {
        print_fd(2, "ERR_BAD_ARG\n");
        return 4;
    }

    uint64_t n = read_all_stdin();
    if (n == 0 || (n % 32ULL) != 0) {
        print_fd(2, "ERR_BAD_LEN\n");
        return 3;
    }

    reset_state();
    for (uint64_t off = 0; off < n; off += 32ULL) {
        uint64_t cmd = load_u64_le(g_in + off + 0);
        uint64_t a0  = load_u64_le(g_in + off + 8);
        uint64_t a1  = load_u64_le(g_in + off + 16);
        uint64_t a2  = load_u64_le(g_in + off + 24);
        uint64_t o0 = 0, o1 = 0, o2 = 0;
        int rc = exec_cmd(cmd, a0, a1, a2, &o0, &o1, &o2);
        emit_resp(rc, o0, o1, o2);
    }
    return 0;
}

__attribute__((used))
static void c_entry(uint64_t *sp) {
    int argc = (int)sp[0];
    char **argv = (char **)(sp + 1);
    gs_sys_exit_group((int64_t)c_main(argc, argv));
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  mov %rsp, %rdi\n"
    "  and $-16, %rsp\n"
    "  call c_entry\n"
);
