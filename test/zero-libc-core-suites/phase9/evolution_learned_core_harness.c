#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN    1024
#define MAX_RULES 32

/* Rule kinds */
#define KIND_ORDINARY 0
#define KIND_LEARNED  1

/* Rule states */
#define ST_EMPTY   0
#define ST_ACTIVE  1
#define ST_REVOKED 2

/* Command opcodes: 32 bytes each (op, id, arg0, arg1) LE u64 */
#define CMD_PREVIEW 1
#define CMD_PUBLISH 2
#define CMD_MATCH   3
#define CMD_DISCARD 4
#define CMD_EXPORT  5
#define CMD_IMPORT  6
#define CMD_QUERY   7

/* Result codes */
#define RC_OK              0
#define RC_REUSED          1
#define RC_NOT_FOUND       2
#define RC_REVOKED         3
#define RC_TRUNCATED       4
#define RC_PARTIAL_REJECT  5
#define RC_SKIPPED         6
#define RC_BAD_OP          7

typedef struct {
    uint64_t id;
    uint64_t kind;      /* KIND_ORDINARY or KIND_LEARNED */
    uint64_t form_id;   /* normalized parametric form id */
    uint64_t coord_id;  /* coordinate namespace id */
    uint64_t coeff_k;   /* representative coefficient k */
    uint64_t epoch;
    uint8_t  state;
} LearnedRule;

typedef struct {
    uint64_t count;
    uint64_t neg_cache_count;
    uint64_t bundle_id;
    uint64_t bundle_kind;
    uint64_t bundle_form;
    uint64_t bundle_coord;
    uint64_t bundle_k;
    uint64_t bundle_valid;
    LearnedRule rules[MAX_RULES];
} EvoState;

static uint8_t  g_in[MAX_IN];
static EvoState g_st;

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

/* Core invariant: parametric transition rule (before.result + k) * k */
static uint64_t eval_parametric(uint64_t x, uint64_t k) {
    return (x + k) * k;
}

/* Only "learned" kind is portable across knowledge bundles */
static uint64_t portable_evolution_kind(uint64_t kind) {
    return (kind == KIND_LEARNED) ? 1ULL : 0ULL;
}

static void reset_state(void) {
    g_st.count = 0;
    g_st.neg_cache_count = 0;
    g_st.bundle_id = 0;
    g_st.bundle_kind = 0;
    g_st.bundle_form = 0;
    g_st.bundle_coord = 0;
    g_st.bundle_k = 0;
    g_st.bundle_valid = 0;
    for (int i = 0; i < MAX_RULES; i++) {
        g_st.rules[i].id = 0;
        g_st.rules[i].kind = 0;
        g_st.rules[i].form_id = 0;
        g_st.rules[i].coord_id = 0;
        g_st.rules[i].coeff_k = 0;
        g_st.rules[i].epoch = 0;
        g_st.rules[i].state = ST_EMPTY;
    }
}

static int find_by_id(uint64_t id) {
    for (uint64_t i = 0; i < g_st.count; i++) {
        if (g_st.rules[i].id == id) return (int)i;
    }
    return -1;
}

static int find_by_norm_key(uint64_t form_id, uint64_t coord_id) {
    for (uint64_t i = 0; i < g_st.count; i++) {
        if (g_st.rules[i].form_id == form_id && g_st.rules[i].coord_id == coord_id) {
            return (int)i;
        }
    }
    return -1;
}

static uint64_t count_active_learned(void) {
    uint64_t n = 0;
    for (uint64_t i = 0; i < g_st.count; i++) {
        if (g_st.rules[i].state == ST_ACTIVE && g_st.rules[i].kind == KIND_LEARNED) n++;
    }
    return n;
}

/* arg0 packing for publish: (form_id << 32) | (coord_id << 16) | (coeff_k & 0xffff)
 * arg1 packing for publish: (kind << 1) | satisfied_flag
 */
static int exec_cmd(uint64_t op, uint64_t id, uint64_t arg0, uint64_t arg1,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (op == CMD_PREVIEW) {
        /* Preview evaluates (x + k) * k without recording any learned rule */
        uint64_t y = eval_parametric(arg0, arg1);
        *out0 = y;
        *out1 = g_st.count;
        *out2 = 0;
        return RC_OK;
    }

    if (op == CMD_PUBLISH) {
        uint64_t form_id  = (arg0 >> 32) & 0xffffffffULL;
        uint64_t coord_id = (arg0 >> 16) & 0xffffULL;
        uint64_t coeff_k  = arg0 & 0xffffULL;
        uint64_t satisfied = arg1 & 1ULL;
        uint64_t kind      = (arg1 >> 1) & 0xffULL;

        /* Hybrid completion never learns a partially satisfied task */
        if (!satisfied) {
            *out0 = g_st.count;
            *out1 = 0;
            *out2 = 0;
            return RC_PARTIAL_REJECT;
        }

        int existing = find_by_norm_key(form_id, coord_id);
        if (existing >= 0 && g_st.rules[existing].state == ST_ACTIVE) {
            /* Parametric rule deduplication across coefficients */
            *out0 = g_st.rules[existing].id;
            *out1 = g_st.count;
            *out2 = 0; /* checks == 0 on reused parametric match */
            return RC_REUSED;
        }

        if (g_st.count >= MAX_RULES) return RC_BAD_OP;
        uint64_t idx = g_st.count++;
        g_st.rules[idx].id = id;
        g_st.rules[idx].kind = kind;
        g_st.rules[idx].form_id = form_id;
        g_st.rules[idx].coord_id = coord_id;
        g_st.rules[idx].coeff_k = coeff_k;
        g_st.rules[idx].epoch = 1;
        g_st.rules[idx].state = ST_ACTIVE;

        *out0 = id;
        *out1 = g_st.count;
        *out2 = 1;
        return RC_OK;
    }

    if (op == CMD_MATCH) {
        /* arg0: (form_id << 32) | (coord_id << 16) | (coeff_k & 0xffff)
         * arg1: (stale_cache_hint << 16) | (budget & 0xffff)
         */
        uint64_t form_id  = (arg0 >> 32) & 0xffffffffULL;
        uint64_t coord_id = (arg0 >> 16) & 0xffffULL;
        uint64_t budget   = arg1 & 0xffffULL;
        uint64_t cache_hint = (arg1 >> 16) & 0xffffULL;

        /* Budget-truncated knowledge search never becomes a durable negative match */
        if (budget == 0) {
            *out0 = 0;
            *out1 = g_st.neg_cache_count;
            *out2 = 0;
            return RC_TRUNCATED;
        }

        int idx = find_by_norm_key(form_id, coord_id);
        if (idx < 0) {
            *out0 = 0;
            *out1 = g_st.neg_cache_count;
            *out2 = 1;
            return RC_NOT_FOUND;
        }

        /* Local proof cache is NOT authority to reuse discarded/revoked knowledge */
        if (g_st.rules[idx].state == ST_REVOKED) {
            *out0 = g_st.rules[idx].id;
            *out1 = cache_hint; /* explicitly ignored as authority */
            *out2 = 0;
            return RC_REVOKED;
        }

        *out0 = g_st.rules[idx].id;
        *out1 = 0; /* checks == 0 on parametric reuse */
        *out2 = 1; /* reused */
        return RC_REUSED;
    }

    if (op == CMD_DISCARD) {
        int idx = find_by_id(id);
        if (idx < 0) return RC_NOT_FOUND;
        g_st.rules[idx].state = ST_REVOKED;
        g_st.rules[idx].epoch++;
        *out0 = g_st.rules[idx].id;
        *out1 = g_st.rules[idx].epoch;
        *out2 = count_active_learned();
        return RC_OK;
    }

    if (op == CMD_EXPORT) {
        /* Only explicitly selected portable learned identity is exported */
        int idx = find_by_id(id);
        if (idx < 0) return RC_NOT_FOUND;
        if (!portable_evolution_kind(g_st.rules[idx].kind) ||
            g_st.rules[idx].state != ST_ACTIVE) {
            g_st.bundle_valid = 0;
            *out0 = 0; /* exported == 0 */
            *out1 = portable_evolution_kind(g_st.rules[idx].kind);
            *out2 = 0;
            return RC_SKIPPED;
        }
        g_st.bundle_id = g_st.rules[idx].id;
        g_st.bundle_kind = g_st.rules[idx].kind;
        g_st.bundle_form = g_st.rules[idx].form_id;
        g_st.bundle_coord = g_st.rules[idx].coord_id;
        g_st.bundle_k = g_st.rules[idx].coeff_k;
        g_st.bundle_valid = 1;
        *out0 = 1; /* exported == 1 */
        *out1 = g_st.bundle_id;
        *out2 = 1;
        return RC_OK;
    }

    if (op == CMD_IMPORT) {
        if (!g_st.bundle_valid) {
            *out0 = 0;
            *out1 = 0;
            *out2 = 0;
            return RC_NOT_FOUND;
        }
        int existing = find_by_norm_key(g_st.bundle_form, g_st.bundle_coord);
        if (existing >= 0 && g_st.rules[existing].state == ST_ACTIVE) {
            *out0 = 1; /* knowledgeChecked */
            *out1 = 0; /* inserted (already active) */
            *out2 = g_st.rules[existing].id;
            return RC_REUSED;
        }
        if (g_st.count >= MAX_RULES) return RC_BAD_OP;
        uint64_t idx = g_st.count++;
        g_st.rules[idx].id = id ? id : g_st.bundle_id;
        g_st.rules[idx].kind = g_st.bundle_kind;
        g_st.rules[idx].form_id = g_st.bundle_form;
        g_st.rules[idx].coord_id = g_st.bundle_coord;
        g_st.rules[idx].coeff_k = g_st.bundle_k;
        g_st.rules[idx].epoch = 1;
        g_st.rules[idx].state = ST_ACTIVE;
        *out0 = 1; /* knowledgeChecked */
        *out1 = 1; /* inserted */
        *out2 = g_st.rules[idx].id;
        return RC_OK;
    }

    if (op == CMD_QUERY) {
        *out0 = g_st.count;
        *out1 = count_active_learned();
        *out2 = g_st.neg_cache_count;
        return RC_OK;
    }

    return RC_BAD_OP;
}

static int run_selftest(void) {
    uint64_t o0, o1, o2;
    int rc;
    int pass = 0;

    reset_state();

    /* 1. Preview does not learn */
    rc = exec_cmd(CMD_PREVIEW, 0, 10, 7, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 119 && o1 == 0) pass++;

    /* 2. Partial task never learns */
    uint64_t p0 = (1ULL << 32) | (2ULL << 16) | 3ULL;
    rc = exec_cmd(CMD_PUBLISH, 101, p0, (KIND_LEARNED << 1) | 0ULL, &o0, &o1, &o2);
    if (rc == RC_PARTIAL_REJECT && o0 == 0) pass++;

    /* 3. Satisfied publish learns rule */
    rc = exec_cmd(CMD_PUBLISH, 101, p0, (KIND_LEARNED << 1) | 1ULL, &o0, &o1, &o2);
    if (rc == RC_OK && o0 == 101 && o1 == 1) pass++;

    /* 4. Parametric deduplication across different coefficient k=7, same (form=1, coord=2) */
    uint64_t p1 = (1ULL << 32) | (2ULL << 16) | 7ULL;
    rc = exec_cmd(CMD_MATCH, 0, p1, 10ULL, &o0, &o1, &o2);
    if (rc == RC_REUSED && o0 == 101 && o1 == 0) pass++;

    /* 5. Coordinate isolation: (form=1, coord=3) does NOT match (form=1, coord=2) */
    uint64_t p2 = (1ULL << 32) | (3ULL << 16) | 7ULL;
    rc = exec_cmd(CMD_MATCH, 0, p2, 10ULL, &o0, &o1, &o2);
    if (rc == RC_NOT_FOUND) pass++;

    /* 6. Budget-truncated search never records durable negative cache */
    rc = exec_cmd(CMD_MATCH, 0, p2, 0ULL, &o0, &o1, &o2);
    if (rc == RC_TRUNCATED && o1 == 0) pass++;

    /* 7. Discard revokes authority even when stale local cache hint is provided */
    rc = exec_cmd(CMD_DISCARD, 101, 0, 0, &o0, &o1, &o2);
    if (rc == RC_OK && o2 == 0) {
        rc = exec_cmd(CMD_MATCH, 0, p1, (1ULL << 16) | 10ULL, &o0, &o1, &o2);
        if (rc == RC_REVOKED && o0 == 101) pass++;
    }

    /* 8. Portability: ordinary proposal skipped; explicit learned rule exported & imported */
    uint64_t p_ord = (9ULL << 32) | (1ULL << 16) | 5ULL;
    uint64_t p_lrn = (4ULL << 32) | (5ULL << 16) | 7ULL;
    exec_cmd(CMD_PUBLISH, 200, p_ord, (KIND_ORDINARY << 1) | 1ULL, &o0, &o1, &o2);
    exec_cmd(CMD_PUBLISH, 201, p_lrn, (KIND_LEARNED << 1) | 1ULL, &o0, &o1, &o2);
    int r_ord = exec_cmd(CMD_EXPORT, 200, 0, 0, &o0, &o1, &o2);
    int r_lrn = exec_cmd(CMD_EXPORT, 201, 0, 0, &o0, &o1, &o2);
    /* Save exported bundle across target store reset */
    uint64_t b_id = g_st.bundle_id;
    uint64_t b_kind = g_st.bundle_kind;
    uint64_t b_form = g_st.bundle_form;
    uint64_t b_coord = g_st.bundle_coord;
    uint64_t b_k = g_st.bundle_k;
    uint64_t b_valid = g_st.bundle_valid;
    reset_state();
    g_st.bundle_id = b_id;
    g_st.bundle_kind = b_kind;
    g_st.bundle_form = b_form;
    g_st.bundle_coord = b_coord;
    g_st.bundle_k = b_k;
    g_st.bundle_valid = b_valid;
    int r_imp = exec_cmd(CMD_IMPORT, 301, 0, 0, &o0, &o1, &o2);
    if (r_ord == RC_SKIPPED && r_lrn == RC_OK && r_imp == RC_OK && o0 == 1 && o1 == 1 && o2 == 301) {
        pass++;
    }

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
        uint64_t op   = load_u64_le(g_in + off + 0);
        uint64_t id   = load_u64_le(g_in + off + 8);
        uint64_t arg0 = load_u64_le(g_in + off + 16);
        uint64_t arg1 = load_u64_le(g_in + off + 24);
        uint64_t o0 = 0, o1 = 0, o2 = 0;
        int rc = exec_cmd(op, id, arg0, arg1, &o0, &o1, &o2);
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
