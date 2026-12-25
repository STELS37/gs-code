#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN       2048
#define MAX_ENTRIES  64

/* Entry statuses */
#define ST_UNSAT     1  /* valid refutation -> proof */
#define ST_SAT       2  /* counterexample -> failed claim */

/* Command opcodes: 32 bytes each (cmd, a0, a1, a2) LE u64 */
/* CMD_STORE:      a0=formula_key, a1=(status<<32)|branches, a2=source_hash */
#define CMD_STORE        1  /* -> out0=entry_id, out1=writes, out2=proof_hash */
/* CMD_QUERY:      a0=formula_key, a1=source_hash -> out0=hit(0/1), out1=status, out2=proof_hash */
#define CMD_QUERY        2
/* CMD_VERIFY_CERT: a0=formula_key, a1=source_hash, a2=cert_proof_hash -> out0=verified(0/1), out1=0, out2=0 */
#define CMD_VERIFY_CERT  3
/* CMD_CORRUPT:    a0=formula_key -> zeroes branches count to simulate invalid stored refutation */
#define CMD_CORRUPT      4
/* CMD_STATS:      -> out0=entries, out1=writes, out2=(hits<<32)|invalid_rejects */
#define CMD_STATS        5

/* Result codes */
#define RC_OK            0
#define RC_MISS          1
#define RC_FULL          2
#define RC_BAD_ARG       3
#define RC_FALSE_CLAIM   4
#define RC_INVALID_CERT  5
#define RC_CERT_MISMATCH 6
#define RC_BAD_OP        7

typedef struct {
    uint64_t formula_key;
    uint32_t status;
    uint32_t branches;
    uint64_t src_hash;
    uint64_t proof_hash;
    uint8_t  valid;
} KnowEntry;

static uint8_t   g_in[MAX_IN];
static KnowEntry g_entries[MAX_ENTRIES];
static uint32_t  g_entry_count;
static uint64_t  g_writes;
static uint64_t  g_hits;
static uint64_t  g_invalid_rejects;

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

static uint64_t make_proof_hash(uint64_t formula_key, uint64_t src_hash, uint32_t branches) {
    uint64_t h = 14695981039346656037ULL;
    h = fnv1a_mix(h, formula_key);
    h = fnv1a_mix(h, src_hash);
    h = fnv1a_mix(h, (uint64_t)branches);
    return h;
}

static void reset_state(void) {
    for (uint32_t i = 0; i < MAX_ENTRIES; i++) {
        g_entries[i].formula_key = 0;
        g_entries[i].status = 0;
        g_entries[i].branches = 0;
        g_entries[i].src_hash = 0;
        g_entries[i].proof_hash = 0;
        g_entries[i].valid = 0;
    }
    g_entry_count = 0;
    g_writes = 0;
    g_hits = 0;
    g_invalid_rejects = 0;
}

static int find_entry(uint64_t key) {
    for (uint32_t i = 0; i < g_entry_count; i++) {
        if (g_entries[i].valid && g_entries[i].formula_key == key) return (int)i;
    }
    return -1;
}

static int exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (cmd == CMD_STORE) {
        uint32_t status   = (uint32_t)((a1 >> 32) & 0xffffffffULL);
        uint32_t branches = (uint32_t)(a1 & 0xffffffffULL);
        if (a0 == 0 || (status != ST_UNSAT && status != ST_SAT)) return RC_BAD_ARG;
        if (status == ST_SAT) {
            /* False claims are never cached as reusable proof */
            return RC_FALSE_CLAIM;
        }
        if (branches == 0) {
            g_invalid_rejects++;
            return RC_INVALID_CERT;
        }
        int idx = find_entry(a0);
        if (idx < 0) {
            if (g_entry_count >= MAX_ENTRIES) return RC_FULL;
            idx = (int)g_entry_count++;
        }
        uint64_t ph = make_proof_hash(a0, a2, branches);
        g_entries[idx].formula_key = a0;
        g_entries[idx].status = status;
        g_entries[idx].branches = branches;
        g_entries[idx].src_hash = a2;
        g_entries[idx].proof_hash = ph;
        g_entries[idx].valid = 1;
        g_writes++;
        *out0 = (uint64_t)idx;
        *out1 = g_writes;
        *out2 = ph;
        return RC_OK;
    }

    if (cmd == CMD_QUERY) {
        int idx = find_entry(a0);
        if (idx < 0) return RC_MISS;
        KnowEntry *e = &g_entries[idx];
        if (e->status != ST_UNSAT || e->branches == 0) {
            g_invalid_rejects++;
            return RC_INVALID_CERT;
        }
        g_hits++;
        *out0 = 1;
        *out1 = (uint64_t)e->status;
        *out2 = make_proof_hash(a0, a1, e->branches);
        return RC_OK;
    }

    if (cmd == CMD_VERIFY_CERT) {
        int idx = find_entry(a0);
        if (idx < 0) return RC_MISS;
        KnowEntry *e = &g_entries[idx];
        if (e->status != ST_UNSAT || e->branches == 0) {
            g_invalid_rejects++;
            return RC_INVALID_CERT;
        }
        uint64_t expected_ph = make_proof_hash(a0, a1, e->branches);
        if (a2 != expected_ph) {
            *out0 = 0;
            return RC_CERT_MISMATCH;
        }
        *out0 = 1;
        *out2 = expected_ph;
        return RC_OK;
    }

    if (cmd == CMD_CORRUPT) {
        int idx = find_entry(a0);
        if (idx < 0) return RC_MISS;
        g_entries[idx].branches = 0;
        *out0 = (uint64_t)idx;
        return RC_OK;
    }

    if (cmd == CMD_STATS) {
        *out0 = (uint64_t)g_entry_count;
        *out1 = g_writes;
        *out2 = (g_hits << 32) | (g_invalid_rejects & 0xffffffffULL);
        return RC_OK;
    }

    return RC_BAD_OP;
}

static int run_selftest(void) {
    uint64_t o0, o1, o2, ph_a, ph_b;
    int rc, pass = 0;
    reset_state();

    /* 1. Store valid unsat refutation */
    rc = exec_cmd(CMD_STORE, 0x1234ULL, ((uint64_t)ST_UNSAT << 32) | 3ULL, 0xAAAULL, &o0, &o1, &ph_a);
    if (rc == RC_OK && o0 == 0 && o1 == 1) pass++;

    /* 2. Query from distinct obligation reuses refutation with distinct proofHash */
    rc = exec_cmd(CMD_QUERY, 0x1234ULL, 0xBBBULL, 0, &o0, &o1, &ph_b);
    if (rc == RC_OK && o0 == 1 && o1 == ST_UNSAT && ph_b != ph_a) pass++;

    /* 3. Verify portable cert matches own source and rejects cross-source cert */
    rc = exec_cmd(CMD_VERIFY_CERT, 0x1234ULL, 0xBBBULL, ph_b, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 1) pass++;
    rc = exec_cmd(CMD_VERIFY_CERT, 0x1234ULL, 0xBBBULL, ph_a, &o0, &o1, &o2);
    if (rc == RC_CERT_MISMATCH && o0 == 0) pass++;

    /* 4. False claim (SAT) is never stored as proof */
    rc = exec_cmd(CMD_STORE, 0x5678ULL, ((uint64_t)ST_SAT << 32) | 1ULL, 0xCCCULL, &o0, &o1, &o2);
    if (rc == RC_FALSE_CLAIM) pass++;

    /* 5. Empty refutation (branches=0) rejected fail-closed */
    rc = exec_cmd(CMD_STORE, 0x9999ULL, ((uint64_t)ST_UNSAT << 32) | 0ULL, 0xDDDULL, &o0, &o1, &o2);
    if (rc == RC_INVALID_CERT) pass++;

    /* 6. Corrupted stored refutation fails query and verify fail-closed */
    exec_cmd(CMD_CORRUPT, 0x1234ULL, 0, 0, &o0, &o1, &o2);
    rc = exec_cmd(CMD_QUERY, 0x1234ULL, 0xBBBULL, 0, &o0, &o1, &o2);
    if (rc == RC_INVALID_CERT) pass++;
    rc = exec_cmd(CMD_VERIFY_CERT, 0x1234ULL, 0xBBBULL, ph_b, &o0, &o1, &o2);
    if (rc == RC_INVALID_CERT) pass++;

    /* 7. Repair by storing fresh valid refutation */
    rc = exec_cmd(CMD_STORE, 0x1234ULL, ((uint64_t)ST_UNSAT << 32) | 4ULL, 0xEEEULL, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 0 && o1 == 2) pass++;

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
