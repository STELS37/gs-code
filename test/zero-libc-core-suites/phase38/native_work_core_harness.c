#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN     4096U
#define MAX_CLAIMS 16U
#define MAX_CACHE  32U

/* Command opcodes: 40 bytes each (cmd, a0, a1, a2, a3) LE u64 */
#define CMD_RESET           1U /* a0=max_permits (1..8, 0->default 2) */
#define CMD_ACQUIRE_CLAIM   2U /* a0=ns, a1=key, a2=owner -> o0=slot, o1=hits, o2=waits, o3=permits_used */
#define CMD_RELEASE_CLAIM   3U /* a0=ns, a1=key, a2=owner, a3=result_hash -> commits cache & releases claim */
#define CMD_QUERY_CACHE     4U /* a0=ns, a1=key -> o0=hit(0/1), o1=result_hash, o2=cache_count, o3=hits */
#define CMD_ACQUIRE_PERMIT  5U /* a0=owner, a1=cost(1..max) -> o0=permits_used, o1=max_permits, o2=solver_claims */
#define CMD_RELEASE_PERMIT  6U /* a0=owner, a1=cost -> o0=permits_used, o1=max_permits */
#define CMD_KILL_OWNER      7U /* a0=owner -> releases all held claims (no cache commit) & permits for owner */
#define CMD_GET_STATS       8U /* -> o0=active_claims, o1=cache_count, o2=waits, o3=permits_used */
#define CMD_CHECK_EXACT_KEY 9U /* a0=ns, a1=key -> o0=is_held(0/1), o1=holder_owner, o2=is_cached(0/1), o3=cached_hash */

/* Result codes */
#define RC_OK               0U
#define RC_CLAIM_BUSY       1U
#define RC_NOT_OWNER        2U
#define RC_NOT_FOUND        3U
#define RC_PERMIT_EXHAUSTED 4U
#define RC_OVERFLOW         5U
#define RC_BAD_OP           6U

typedef struct {
    int      in_use;
    uint64_t ns;
    uint64_t key;
    uint64_t owner;
} Claim;

typedef struct {
    int      in_use;
    uint64_t ns;
    uint64_t key;
    uint64_t result_hash;
} CacheEntry;

typedef struct {
    int      in_use;
    uint64_t owner;
    uint64_t cost;
} PermitHold;

static uint8_t    g_in[MAX_IN];
static Claim      g_claims[MAX_CLAIMS];
static CacheEntry g_cache[MAX_CACHE];
static PermitHold g_permits[MAX_CLAIMS];
static uint64_t   g_max_permits;
static uint64_t   g_permits_used;
static uint64_t   g_waits;
static uint64_t   g_hits;
static uint64_t   g_solver_claims;
static uint64_t   g_bypasses;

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

static void state_reset(uint64_t max_permits) {
    for (uint64_t i = 0; i < MAX_CLAIMS; i++) {
        g_claims[i].in_use = 0;
        g_claims[i].ns = 0; g_claims[i].key = 0; g_claims[i].owner = 0;
        g_permits[i].in_use = 0;
        g_permits[i].owner = 0; g_permits[i].cost = 0;
    }
    for (uint64_t i = 0; i < MAX_CACHE; i++) {
        g_cache[i].in_use = 0;
        g_cache[i].ns = 0; g_cache[i].key = 0; g_cache[i].result_hash = 0;
    }
    g_max_permits = (max_permits == 0) ? 2U : max_permits;
    g_permits_used = 0;
    g_waits = 0;
    g_hits = 0;
    g_solver_claims = 0;
    g_bypasses = 0;
}

static int find_claim(uint64_t ns, uint64_t key) {
    for (uint64_t i = 0; i < MAX_CLAIMS; i++) {
        if (g_claims[i].in_use && g_claims[i].ns == ns && g_claims[i].key == key) {
            return (int)i;
        }
    }
    return -1;
}

static int find_cache(uint64_t ns, uint64_t key) {
    for (uint64_t i = 0; i < MAX_CACHE; i++) {
        if (g_cache[i].in_use && g_cache[i].ns == ns && g_cache[i].key == key) {
            return (int)i;
        }
    }
    return -1;
}

static uint64_t count_claims(void) {
    uint64_t c = 0;
    for (uint64_t i = 0; i < MAX_CLAIMS; i++) if (g_claims[i].in_use) c++;
    return c;
}

static uint64_t count_cache(void) {
    uint64_t c = 0;
    for (uint64_t i = 0; i < MAX_CACHE; i++) if (g_cache[i].in_use) c++;
    return c;
}

static void exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2, uint64_t a3,
                     uint64_t *rc, uint64_t *o0, uint64_t *o1, uint64_t *o2, uint64_t *o3) {
    *rc = RC_OK;
    *o0 = 0; *o1 = 0; *o2 = 0; *o3 = 0;

    switch (cmd) {
    case CMD_RESET:
        if (a0 > 8U) { *rc = RC_BAD_OP; return; }
        state_reset(a0);
        *o0 = g_max_permits;
        break;
    case CMD_ACQUIRE_CLAIM: {
        if (a2 == 0) { *rc = RC_BAD_OP; return; }
        int cidx = find_claim(a0, a1);
        if (cidx >= 0) {
            if (g_claims[cidx].owner != a2) {
                g_waits++;
                *rc = RC_CLAIM_BUSY;
                *o0 = g_claims[cidx].owner;
                *o1 = g_hits;
                *o2 = g_waits;
                *o3 = g_permits_used;
                return;
            }
            /* Re-entrant same owner */
            *o0 = (uint64_t)cidx;
            *o1 = g_hits;
            *o2 = g_waits;
            *o3 = g_permits_used;
            return;
        }
        int free_slot = -1;
        for (uint64_t i = 0; i < MAX_CLAIMS; i++) {
            if (!g_claims[i].in_use) { free_slot = (int)i; break; }
        }
        if (free_slot < 0) { *rc = RC_OVERFLOW; return; }
        g_claims[free_slot].in_use = 1;
        g_claims[free_slot].ns = a0;
        g_claims[free_slot].key = a1;
        g_claims[free_slot].owner = a2;
        *o0 = (uint64_t)free_slot;
        *o1 = g_hits;
        *o2 = g_waits;
        *o3 = g_permits_used;
        break;
    }
    case CMD_RELEASE_CLAIM: {
        int cidx = find_claim(a0, a1);
        if (cidx < 0) { *rc = RC_NOT_FOUND; return; }
        if (g_claims[cidx].owner != a2) { *rc = RC_NOT_OWNER; return; }
        g_claims[cidx].in_use = 0;
        g_claims[cidx].ns = 0;
        g_claims[cidx].key = 0;
        g_claims[cidx].owner = 0;
        /* Commit authenticated result hash to cache */
        int kidx = find_cache(a0, a1);
        if (kidx >= 0) {
            g_cache[kidx].result_hash = a3;
        } else {
            int f = -1;
            for (uint64_t i = 0; i < MAX_CACHE; i++) {
                if (!g_cache[i].in_use) { f = (int)i; break; }
            }
            if (f < 0) { *rc = RC_OVERFLOW; return; }
            g_cache[f].in_use = 1;
            g_cache[f].ns = a0;
            g_cache[f].key = a1;
            g_cache[f].result_hash = a3;
        }
        *o0 = count_claims();
        *o1 = count_cache();
        *o2 = a3;
        *o3 = g_waits;
        break;
    }
    case CMD_QUERY_CACHE: {
        int kidx = find_cache(a0, a1);
        if (kidx >= 0) {
            g_hits++;
            *o0 = 1U;
            *o1 = g_cache[kidx].result_hash;
            *o2 = count_cache();
            *o3 = g_hits;
        } else {
            *o0 = 0;
            *o1 = 0;
            *o2 = count_cache();
            *o3 = g_hits;
        }
        break;
    }
    case CMD_ACQUIRE_PERMIT: {
        if (a0 == 0 || a1 == 0) { *rc = RC_BAD_OP; return; }
        if (a1 > g_max_permits || g_permits_used + a1 > g_max_permits) {
            *rc = RC_PERMIT_EXHAUSTED;
            *o0 = g_permits_used;
            *o1 = g_max_permits;
            *o2 = g_solver_claims;
            return;
        }
        int f = -1;
        for (uint64_t i = 0; i < MAX_CLAIMS; i++) {
            if (!g_permits[i].in_use) { f = (int)i; break; }
        }
        if (f < 0) { *rc = RC_OVERFLOW; return; }
        g_permits[f].in_use = 1;
        g_permits[f].owner = a0;
        g_permits[f].cost = a1;
        g_permits_used += a1;
        g_solver_claims++;
        *o0 = g_permits_used;
        *o1 = g_max_permits;
        *o2 = g_solver_claims;
        break;
    }
    case CMD_RELEASE_PERMIT: {
        if (a0 == 0 || a1 == 0) { *rc = RC_BAD_OP; return; }
        int found = -1;
        for (uint64_t i = 0; i < MAX_CLAIMS; i++) {
            if (g_permits[i].in_use && g_permits[i].owner == a0 && g_permits[i].cost == a1) {
                found = (int)i;
                break;
            }
        }
        if (found < 0) { *rc = RC_NOT_OWNER; return; }
        g_permits[found].in_use = 0;
        g_permits[found].owner = 0;
        g_permits[found].cost = 0;
        g_permits_used -= a1;
        *o0 = g_permits_used;
        *o1 = g_max_permits;
        break;
    }
    case CMD_KILL_OWNER: {
        if (a0 == 0) { *rc = RC_BAD_OP; return; }
        uint64_t rel_claims = 0;
        uint64_t rel_permits = 0;
        for (uint64_t i = 0; i < MAX_CLAIMS; i++) {
            if (g_claims[i].in_use && g_claims[i].owner == a0) {
                g_claims[i].in_use = 0;
                g_claims[i].ns = 0; g_claims[i].key = 0; g_claims[i].owner = 0;
                rel_claims++;
            }
            if (g_permits[i].in_use && g_permits[i].owner == a0) {
                rel_permits += g_permits[i].cost;
                g_permits_used -= g_permits[i].cost;
                g_permits[i].in_use = 0;
                g_permits[i].owner = 0; g_permits[i].cost = 0;
            }
        }
        *o0 = rel_claims;
        *o1 = rel_permits;
        *o2 = count_claims();
        *o3 = g_permits_used;
        break;
    }
    case CMD_GET_STATS:
        *o0 = count_claims();
        *o1 = count_cache();
        *o2 = g_waits;
        *o3 = g_permits_used;
        break;
    case CMD_CHECK_EXACT_KEY: {
        int cidx = find_claim(a0, a1);
        int kidx = find_cache(a0, a1);
        *o0 = (cidx >= 0) ? 1U : 0;
        *o1 = (cidx >= 0) ? g_claims[cidx].owner : 0;
        *o2 = (kidx >= 0) ? 1U : 0;
        *o3 = (kidx >= 0) ? g_cache[kidx].result_hash : 0;
        break;
    }
    default:
        *rc = RC_BAD_OP;
        break;
    }
}

static int run_selftest(void) {
    uint64_t rc, o0, o1, o2, o3;
    state_reset(2U);

    /* Owner 1 acquires claim (1, 100) */
    exec_cmd(CMD_ACQUIRE_CLAIM, 1, 100, 1, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK) return 1;

    /* Owner 2 blocked on same key -> waits increments */
    exec_cmd(CMD_ACQUIRE_CLAIM, 1, 100, 2, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_CLAIM_BUSY || o2 != 1U) return 2;

    /* Owner 2 cannot release Owner 1's claim */
    exec_cmd(CMD_RELEASE_CLAIM, 1, 100, 2, 0xABCD, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_NOT_OWNER) return 3;

    /* Disjoint key (1, 200) succeeds for Owner 2 */
    exec_cmd(CMD_ACQUIRE_CLAIM, 1, 200, 2, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK) return 4;

    /* Kill Owner 1 releases claim (1, 100) without writing cache */
    exec_cmd(CMD_KILL_OWNER, 1, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 1U) return 5;
    exec_cmd(CMD_QUERY_CACHE, 1, 100, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 0) return 6;

    /* Owner 2 now acquires (1, 100) and commits hash */
    exec_cmd(CMD_ACQUIRE_CLAIM, 1, 100, 2, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK) return 7;
    exec_cmd(CMD_RELEASE_CLAIM, 1, 100, 2, 0xCAFEBABE, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK) return 8;
    exec_cmd(CMD_QUERY_CACHE, 1, 100, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 1U || o1 != 0xCAFEBABE) return 9;

    /* Permit exhaustion guard */
    exec_cmd(CMD_ACQUIRE_PERMIT, 3, 2, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 2U) return 10;
    exec_cmd(CMD_ACQUIRE_PERMIT, 4, 1, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_PERMIT_EXHAUSTED) return 11;

    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        int sr = run_selftest();
        if (sr != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            gs_sys_exit_group(sr);
        }
        print_fd(1, "SELFTEST_PASS native_work=11/11\n");
        return 0;
    }

    uint64_t n = read_all_stdin();
    if (n % 40U != 0U) {
        print_fd(2, "BAD_INPUT_LEN\n");
        gs_sys_exit_group(4);
    }

    state_reset(2U);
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
