#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN       1024
#define MAX_LOCS     64
#define MAX_TUPLES   64
#define MIN_CKPT_REC 32

/* Command opcodes: 32 bytes each (op, a0, a1, a2) LE u64 */
#define CMD_LOC_PUT      1  /* a0=key_hash, a1=obj_start, a2=obj_count */
#define CMD_LOC_GET      2  /* a0=key_hash -> out0=obj_start, out1=obj_count, out2=first_rev */
#define CMD_LOC_VERIFY   3  /* a0=key_hash, a1=claimed_start, a2=claimed_count */
#define CMD_TUPLE_PUT    4  /* a0=k0, a1=k1 -> out0=ordinal, out1=count, out2=inserted(1/0) */
#define CMD_TUPLE_GET    5  /* a0=k0, a1=k1 -> out0=ordinal */
#define CMD_CHECKPOINT   6  /* a0=record_count -> RC_OK if >=32 else RC_SKIPPED */
#define CMD_CHAIN_HASH   7  /* a0=prev_hash, a1=rev, a2=key_hash -> out0=new_commit */

/* Result codes */
#define RC_OK               0
#define RC_DUPLICATE_KEPT   1
#define RC_NOT_FOUND        2
#define RC_CORRUPT_FALLBACK 3
#define RC_SKIPPED          4
#define RC_FULL             5
#define RC_BAD_OP           6

typedef struct {
    uint64_t key_hash;
    uint64_t obj_start;
    uint64_t obj_count;
    uint64_t first_rev;
} LocEntry;

typedef struct {
    uint64_t k0;
    uint64_t k1;
    uint64_t ordinal;
} TupleEntry;

static uint8_t    g_in[MAX_IN];
static LocEntry   g_locs[MAX_LOCS];
static uint64_t   g_loc_count;
static uint64_t   g_next_rev;
static TupleEntry g_tuples[MAX_TUPLES];
static uint64_t   g_tuple_count;
static uint64_t   g_commit_hash;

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

static uint64_t mix_u64(uint64_t h, uint64_t v) {
    for (int i = 0; i < 8; i++) {
        h ^= (v >> (8 * i)) & 0xffULL;
        h *= 1099511628211ULL;
    }
    return h;
}

static uint64_t chain_commit(uint64_t prev, uint64_t rev, uint64_t key_hash) {
    uint64_t h = prev ? prev : 14695981039346656037ULL;
    h = mix_u64(h, rev);
    h = mix_u64(h, key_hash);
    return h;
}

static void reset_state(void) {
    g_loc_count = 0;
    g_next_rev = 0;
    g_tuple_count = 0;
    g_commit_hash = 14695981039346656037ULL;
}

static int find_loc(uint64_t key_hash) {
    for (uint64_t i = 0; i < g_loc_count; i++) {
        if (g_locs[i].key_hash == key_hash) return (int)i;
    }
    return -1;
}

static int find_tuple(uint64_t k0, uint64_t k1) {
    for (uint64_t i = 0; i < g_tuple_count; i++) {
        if (g_tuples[i].k0 == k0 && g_tuples[i].k1 == k1) return (int)i;
    }
    return -1;
}

static int exec_cmd(uint64_t op, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (op == CMD_LOC_PUT) {
        int idx = find_loc(a0);
        uint64_t rev = g_next_rev++;
        g_commit_hash = chain_commit(g_commit_hash, rev, a0);
        if (idx >= 0) {
            /* Preserve first-occurrence location */
            *out0 = g_locs[idx].obj_start;
            *out1 = g_locs[idx].obj_count;
            *out2 = g_locs[idx].first_rev;
            return RC_DUPLICATE_KEPT;
        }
        if (g_loc_count >= MAX_LOCS) return RC_FULL;
        g_locs[g_loc_count].key_hash = a0;
        g_locs[g_loc_count].obj_start = a1;
        g_locs[g_loc_count].obj_count = a2;
        g_locs[g_loc_count].first_rev = rev;
        g_loc_count++;
        *out0 = a1;
        *out1 = a2;
        *out2 = rev;
        return RC_OK;
    }

    if (op == CMD_LOC_GET) {
        int idx = find_loc(a0);
        if (idx < 0) return RC_NOT_FOUND;
        *out0 = g_locs[idx].obj_start;
        *out1 = g_locs[idx].obj_count;
        *out2 = g_locs[idx].first_rev;
        return RC_OK;
    }

    if (op == CMD_LOC_VERIFY) {
        int idx = find_loc(a0);
        if (idx < 0) return RC_NOT_FOUND;
        if (g_locs[idx].obj_start != a1 || g_locs[idx].obj_count != a2) {
            /* Damaged optional index entry must fall back, never suppress write */
            *out0 = g_locs[idx].obj_start;
            *out1 = g_locs[idx].obj_count;
            *out2 = g_locs[idx].first_rev;
            return RC_CORRUPT_FALLBACK;
        }
        *out0 = a1;
        *out1 = a2;
        *out2 = g_locs[idx].first_rev;
        return RC_OK;
    }

    if (op == CMD_TUPLE_PUT) {
        int idx = find_tuple(a0, a1);
        if (idx >= 0) {
            *out0 = g_tuples[idx].ordinal;
            *out1 = g_tuple_count;
            *out2 = 0;
            return RC_DUPLICATE_KEPT;
        }
        if (g_tuple_count >= MAX_TUPLES) return RC_FULL;
        uint64_t ord = g_tuple_count++;
        g_tuples[ord].k0 = a0;
        g_tuples[ord].k1 = a1;
        g_tuples[ord].ordinal = ord;
        *out0 = ord;
        *out1 = g_tuple_count;
        *out2 = 1;
        return RC_OK;
    }

    if (op == CMD_TUPLE_GET) {
        int idx = find_tuple(a0, a1);
        if (idx < 0) return RC_NOT_FOUND;
        *out0 = g_tuples[idx].ordinal;
        *out1 = g_tuple_count;
        return RC_OK;
    }

    if (op == CMD_CHECKPOINT) {
        /* Uneconomic indexes (< 32 records) are not persisted */
        if (a0 < MIN_CKPT_REC) {
            *out0 = a0;
            *out1 = MIN_CKPT_REC;
            return RC_SKIPPED;
        }
        *out0 = a0;
        *out1 = g_commit_hash;
        *out2 = g_loc_count;
        return RC_OK;
    }

    if (op == CMD_CHAIN_HASH) {
        *out0 = chain_commit(a0, a1, a2);
        return RC_OK;
    }

    return RC_BAD_OP;
}

static int run_selftest(void) {
    uint64_t o0, o1, o2;
    int rc;
    int pass = 0;

    reset_state();

    /* 1. First insert succeeds */
    rc = exec_cmd(CMD_LOC_PUT, 0xAAAULL, 10, 2, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 10 && o1 == 2 && o2 == 0) pass++;

    /* 2. Duplicate preserves first occurrence */
    rc = exec_cmd(CMD_LOC_PUT, 0xAAAULL, 99, 7, &o0, &o1, &o2);
    if (rc == RC_DUPLICATE_KEPT && o0 == 10 && o1 == 2 && o2 == 0) pass++;

    /* 3. Negative membership on absent key */
    rc = exec_cmd(CMD_LOC_GET, 0xBBBULL, 0, 0, &o0, &o1, &o2);
    if (rc == RC_NOT_FOUND) pass++;

    /* 4. Corrupted derived location triggers fallback */
    rc = exec_cmd(CMD_LOC_VERIFY, 0xAAAULL, 11, 2, &o0, &o1, &o2);
    if (rc == RC_CORRUPT_FALLBACK && o0 == 10) pass++;

    /* 5. Empty tuple domain negative lookup */
    rc = exec_cmd(CMD_TUPLE_GET, 1, 2, 0, &o0, &o1, &o2);
    if (rc == RC_NOT_FOUND) pass++;

    /* 6. Tuple dictionary preserves first ownership and insertion order */
    int r1 = exec_cmd(CMD_TUPLE_PUT, 100, 200, 0, &o0, &o1, &o2);
    int r2 = exec_cmd(CMD_TUPLE_PUT, 100, 200, 0, &o0, &o1, &o2);
    if (r1 == RC_OK && r2 == RC_DUPLICATE_KEPT && o0 == 0 && o2 == 0) pass++;

    /* 7. Uneconomic checkpoint skipped (< 32 records) */
    rc = exec_cmd(CMD_CHECKPOINT, 31, 0, 0, &o0, &o1, &o2);
    if (rc == RC_SKIPPED && o1 == 32) pass++;

    /* 8. Economic checkpoint seals (>= 32 records) */
    rc = exec_cmd(CMD_CHECKPOINT, 32, 0, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 32 && o1 != 0) pass++;

    if (pass == 8) {
        print_fd(1, "SELFTEST_PASS=8/8\n");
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
        uint64_t op = load_u64_le(g_in + off + 0);
        uint64_t a0 = load_u64_le(g_in + off + 8);
        uint64_t a1 = load_u64_le(g_in + off + 16);
        uint64_t a2 = load_u64_le(g_in + off + 24);
        uint64_t o0 = 0, o1 = 0, o2 = 0;
        int rc = exec_cmd(op, a0, a1, a2, &o0, &o1, &o2);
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
