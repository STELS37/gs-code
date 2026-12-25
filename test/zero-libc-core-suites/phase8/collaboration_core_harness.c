#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN    256
#define MAX_SLOTS 32

/* Handoff states */
#define ST_EMPTY      0
#define ST_PENDING    1
#define ST_INTEGRATED 2
#define ST_FORGOTTEN  3

/* Result codes */
#define RC_OK                0
#define RC_ALREADY           1
#define RC_NOT_FOUND         2
#define RC_CONFLICT_REJECT   3

/* Command opcodes in binary protocol: (op, id, arg0, arg1) -> 32 bytes each */
#define CMD_PROPOSE   1
#define CMD_ACCEPT    2
#define CMD_INTEGRATE 3
#define CMD_FORGET    4

typedef struct {
    uint64_t id;
    uint64_t target_path;
    uint64_t accepted_rev;
    uint64_t receipts;
    uint8_t  state;
} Handoff;

typedef struct {
    uint64_t head_rev;
    uint64_t count;
    Handoff  slots[MAX_SLOTS];
} CollabState;

static uint8_t g_in[MAX_IN];
static CollabState g_st;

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

static void state_reset(CollabState *s) {
    s->head_rev = 0;
    s->count = 0;
    for (uint64_t i = 0; i < MAX_SLOTS; i++) {
        s->slots[i].id = 0;
        s->slots[i].target_path = 0;
        s->slots[i].accepted_rev = 0;
        s->slots[i].receipts = 0;
        s->slots[i].state = ST_EMPTY;
    }
}

static int find_slot(const CollabState *s, uint64_t id) {
    for (uint64_t i = 0; i < s->count; i++) {
        if (s->slots[i].id == id) return (int)i;
    }
    return -1;
}

static int cmd_propose(CollabState *s, uint64_t id, uint64_t target_path) {
    if (id == 0) return RC_CONFLICT_REJECT;
    int idx = find_slot(s, id);
    if (idx >= 0) {
        if (s->slots[idx].state == ST_PENDING && s->slots[idx].target_path == target_path) {
            return RC_ALREADY; /* idempotent canonical handoff per intent */
        }
        return RC_CONFLICT_REJECT;
    }
    if (s->count >= MAX_SLOTS) return RC_CONFLICT_REJECT;
    Handoff *h = &s->slots[s->count++];
    h->id = id;
    h->target_path = target_path;
    h->accepted_rev = 0;
    h->receipts = 0;
    h->state = ST_PENDING;
    return RC_OK;
}

static int cmd_accept(CollabState *s, uint64_t id, uint64_t expected_rev) {
    if (expected_rev != s->head_rev) return RC_CONFLICT_REJECT;
    int idx = find_slot(s, id);
    if (idx < 0) return RC_NOT_FOUND;
    Handoff *h = &s->slots[idx];
    if (h->state != ST_PENDING) return RC_CONFLICT_REJECT;
    s->head_rev++;
    h->state = ST_INTEGRATED;
    h->accepted_rev = s->head_rev;
    h->receipts = 1;
    return RC_OK;
}

static int cmd_integrate(CollabState *s, uint64_t id) {
    int idx = find_slot(s, id);
    if (idx < 0) return RC_NOT_FOUND;
    Handoff *h = &s->slots[idx];
    if (h->state == ST_INTEGRATED) return RC_ALREADY; /* exactly-once integration */
    if (h->state != ST_PENDING) return RC_CONFLICT_REJECT; /* cannot publish forgotten */
    s->head_rev++;
    h->state = ST_INTEGRATED;
    h->accepted_rev = s->head_rev;
    h->receipts = 1;
    return RC_OK;
}

static int cmd_forget(CollabState *s, uint64_t id) {
    int idx = find_slot(s, id);
    if (idx < 0) return RC_NOT_FOUND;
    Handoff *h = &s->slots[idx];
    if (h->state == ST_INTEGRATED) return RC_CONFLICT_REJECT; /* cannot delete accepted */
    if (h->state == ST_FORGOTTEN) return RC_ALREADY;
    h->state = ST_FORGOTTEN;
    return RC_OK;
}

static int run_selftest(void) {
    CollabState s;
    state_reset(&s);
    int pass = 0;

    /* 1. propose + duplicate dedupe */
    if (cmd_propose(&s, 101, 0) == RC_OK && cmd_propose(&s, 101, 0) == RC_ALREADY) pass++;
    /* 2. disjoint proposal */
    if (cmd_propose(&s, 102, 1) == RC_OK) pass++;
    /* 3. stale expected_rev rejected */
    if (cmd_accept(&s, 101, 99) == RC_CONFLICT_REJECT) pass++;
    /* 4. accept 101 at rev 0 -> rev 1 */
    if (cmd_accept(&s, 101, 0) == RC_OK && s.head_rev == 1) pass++;
    /* 5. integrate 102 twice -> exactly-once (rev 2, receipts 1) */
    if (cmd_integrate(&s, 102) == RC_OK && cmd_integrate(&s, 102) == RC_ALREADY &&
        s.head_rev == 2 && s.slots[1].receipts == 1) pass++;
    /* 6. cannot forget integrated proposal */
    if (cmd_forget(&s, 101) == RC_CONFLICT_REJECT && s.slots[0].state == ST_INTEGRATED) pass++;
    /* 7. forget pending then integrate fails closed */
    if (cmd_propose(&s, 103, 2) == RC_OK && cmd_forget(&s, 103) == RC_OK &&
        cmd_integrate(&s, 103) == RC_CONFLICT_REJECT && s.head_rev == 2) pass++;
    /* 8. zero id & unknown id fail closed */
    if (cmd_propose(&s, 0, 0) == RC_CONFLICT_REJECT && cmd_integrate(&s, 999) == RC_NOT_FOUND) pass++;

    if (pass != 8) {
        print_fd(2, "SELFTEST_FAIL\n");
        return 1;
    }
    print_fd(1, "SELFTEST_PASS=8/8\n");
    return 0;
}

int c_main(int64_t argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc < 3 || !str_eq(argv[1], "--op") || !str_eq(argv[2], "run")) {
        print_fd(2, "usage: --selftest | --op run\n");
        return 2;
    }
    uint64_t n = read_all_stdin();
    if ((n % 32) != 0) return 2;
    uint64_t steps = n / 32;
    if (steps == 0 || steps > 8) return 3;

    state_reset(&g_st);
    uint64_t last_rc = 0;
    for (uint64_t i = 0; i < steps; i++) {
        const uint8_t *p = g_in + i * 32;
        uint64_t cmd = load_u64_le(p);
        uint64_t id  = load_u64_le(p + 8);
        uint64_t a0  = load_u64_le(p + 16);
        int rc = 2;
        if (cmd == CMD_PROPOSE)        rc = cmd_propose(&g_st, id, a0);
        else if (cmd == CMD_ACCEPT)    rc = cmd_accept(&g_st, id, a0);
        else if (cmd == CMD_INTEGRATE) rc = cmd_integrate(&g_st, id);
        else if (cmd == CMD_FORGET)    rc = cmd_forget(&g_st, id);
        else return 2;
        last_rc = (uint64_t)rc;
    }

    uint64_t pending = 0, integrated = 0, forgotten = 0, total_receipts = 0;
    for (uint64_t i = 0; i < g_st.count; i++) {
        if (g_st.slots[i].state == ST_PENDING) pending++;
        else if (g_st.slots[i].state == ST_INTEGRATED) integrated++;
        else if (g_st.slots[i].state == ST_FORGOTTEN) forgotten++;
        total_receipts += g_st.slots[i].receipts;
    }

    uint8_t out[48];
    store_u64_le(out + 0,  last_rc);
    store_u64_le(out + 8,  g_st.head_rev);
    store_u64_le(out + 16, pending);
    store_u64_le(out + 24, integrated);
    store_u64_le(out + 32, forgotten);
    store_u64_le(out + 40, total_receipts);
    if (gs_sys_write_all(1, out, 48) < 0) return 2;
    return 0;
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
