#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN    4096U
#define MAX_SEQ   64U
#define MAX_EDITS 8U

/* Command opcodes: 40 bytes each (cmd, a0, a1, a2, a3) LE u64 */
#define CMD_RESET            1U
#define CMD_INIT_SEQ         2U /* a0=len (<=MAX_SEQ), a1=seed_start -> sets g_seq[i]=seed_start+i, g_rev=0 */
#define CMD_GET_META         3U /* -> o0=len, o1=rev, o2=hash, o3=first_elem_or_0 */
#define CMD_GET_AT           4U /* a0=idx -> o0=val, o1=len, o2=rev, o3=hash */
#define CMD_BEGIN_PATCH      5U /* a0=base_len, a1=exp_rev (UINT64_MAX=ignore) -> starts patch transaction */
#define CMD_STAGE_EDIT       6U /* a0=start, a1=del_count, a2=ins_count (0 or 1), a3=ins_val -> stages one edit */
#define CMD_COMMIT_PATCH     7U /* -> validates & applies atomically; o0=len, o1=rev, o2=hash, o3=edits_applied */
#define CMD_APPLY_SINGLE     8U /* a0=base_len, a1=start, a2=del_count, a3=ins_val (ins_count=1 if a3!=INT64_MIN else 0) */
#define CMD_CHECK_DELTA_REV  9U /* a0=delta_base_rev -> RC_OK if match else RC_DELTA_BASE_MISMATCH */
#define CMD_PLAN_DIFF1      10U /* a0=idx, a1=new_val -> returns o0=1 if changed (start=idx,del=1,ins=1), o1=start, o2=del, o3=new_val; else o0=0 */

/* Result codes */
#define RC_OK                  0U
#define RC_BASE_LEN_MISMATCH   1U
#define RC_EMPTY_EDITS         2U
#define RC_OOB_EDIT            3U
#define RC_NONCANONICAL_EDIT   4U
#define RC_NOOP_EDIT           5U
#define RC_DELTA_BASE_MISMATCH 6U
#define RC_OVERFLOW            7U
#define RC_BAD_OP              8U

#define NO_INS_SENTINEL  ((uint64_t)0x8000000000000000ULL)
#define IGNORE_REV       ((uint64_t)0xFFFFFFFFFFFFFFFFULL)

typedef struct {
    uint64_t start;
    uint64_t del_count;
    uint64_t ins_count;
    int64_t  ins_val;
} Edit;

static uint8_t  g_in[MAX_IN];
static int64_t  g_seq[MAX_SEQ];
static uint64_t g_len;
static uint64_t g_rev;

static int      g_patch_active;
static uint64_t g_patch_base_len;
static uint64_t g_patch_exp_rev;
static uint64_t g_patch_edit_count;
static Edit     g_patch_edits[MAX_EDITS];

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

static uint64_t mix64(uint64_t x) {
    x ^= (x >> 30);
    x *= 0xbf58476d1ce4e5b9ULL;
    x ^= (x >> 27);
    x *= 0x94d049bb133111ebULL;
    x ^= (x >> 31);
    return x;
}

static uint64_t seq_hash(void) {
    uint64_t h = mix64(g_len ^ 0x51a7e123ULL);
    for (uint64_t i = 0; i < g_len; i++) {
        h = mix64(h ^ ((uint64_t)g_seq[i] + i * 0x9e3779b97f4a7c15ULL));
    }
    return h;
}

static void state_reset(void) {
    g_len = 0;
    g_rev = 0;
    g_patch_active = 0;
    g_patch_base_len = 0;
    g_patch_exp_rev = IGNORE_REV;
    g_patch_edit_count = 0;
    for (uint64_t i = 0; i < MAX_SEQ; i++) g_seq[i] = 0;
}

static uint64_t validate_and_apply(uint64_t base_len, uint64_t exp_rev,
                                   const Edit *edits, uint64_t edit_count) {
    if (exp_rev != IGNORE_REV && exp_rev != g_rev) return RC_DELTA_BASE_MISMATCH;
    if (base_len != g_len) return RC_BASE_LEN_MISMATCH;
    if (edit_count == 0) return RC_EMPTY_EDITS;

    int64_t next_seq[MAX_SEQ];
    uint64_t src = 0;
    uint64_t dst = 0;
    uint64_t prev_end = 0;

    for (uint64_t i = 0; i < edit_count; i++) {
        const Edit *e = &edits[i];
        if (e->ins_count > 1U) return RC_BAD_OP;
        if (e->start > base_len || e->del_count > base_len - e->start) {
            return RC_OOB_EDIT;
        }
        /* Strictly non-overlapping, non-adjacent, ascending order */
        if (i > 0 && e->start <= prev_end) {
            return RC_NONCANONICAL_EDIT;
        }
        /* No-op and identity single-element replacement rejected */
        if (e->del_count == 0 && e->ins_count == 0) {
            return RC_NOOP_EDIT;
        }
        if (e->del_count == 1U && e->ins_count == 1U && g_seq[e->start] == e->ins_val) {
            return RC_NOOP_EDIT;
        }

        /* Copy unchanged prefix [src, e->start) */
        while (src < e->start) {
            if (dst >= MAX_SEQ) return RC_OVERFLOW;
            next_seq[dst++] = g_seq[src++];
        }
        /* Skip deleted range */
        src += e->del_count;
        /* Insert new value if present */
        if (e->ins_count == 1U) {
            if (dst >= MAX_SEQ) return RC_OVERFLOW;
            next_seq[dst++] = e->ins_val;
        }
        prev_end = e->start + e->del_count;
    }

    /* Copy trailing suffix */
    while (src < g_len) {
        if (dst >= MAX_SEQ) return RC_OVERFLOW;
        next_seq[dst++] = g_seq[src++];
    }

    /* Commit atomically */
    for (uint64_t i = 0; i < dst; i++) g_seq[i] = next_seq[i];
    g_len = dst;
    g_rev++;
    return RC_OK;
}

static void exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2, uint64_t a3,
                     uint64_t *rc, uint64_t *o0, uint64_t *o1, uint64_t *o2, uint64_t *o3) {
    *rc = RC_OK;
    *o0 = 0; *o1 = 0; *o2 = 0; *o3 = 0;

    switch (cmd) {
    case CMD_RESET:
        state_reset();
        break;
    case CMD_INIT_SEQ:
        if (a0 > MAX_SEQ) { *rc = RC_OVERFLOW; return; }
        g_len = a0;
        g_rev = 0;
        g_patch_active = 0;
        g_patch_edit_count = 0;
        for (uint64_t i = 0; i < g_len; i++) g_seq[i] = (int64_t)a1 + (int64_t)i;
        *o0 = g_len;
        *o1 = g_rev;
        *o2 = seq_hash();
        *o3 = g_len > 0 ? (uint64_t)g_seq[0] : 0;
        break;
    case CMD_GET_META:
        *o0 = g_len;
        *o1 = g_rev;
        *o2 = seq_hash();
        *o3 = g_len > 0 ? (uint64_t)g_seq[0] : 0;
        break;
    case CMD_GET_AT:
        if (a0 >= g_len) { *rc = RC_OOB_EDIT; return; }
        *o0 = (uint64_t)g_seq[a0];
        *o1 = g_len;
        *o2 = g_rev;
        *o3 = seq_hash();
        break;
    case CMD_BEGIN_PATCH:
        g_patch_active = 1;
        g_patch_base_len = a0;
        g_patch_exp_rev = a1;
        g_patch_edit_count = 0;
        *o0 = g_patch_base_len;
        *o1 = g_patch_exp_rev;
        break;
    case CMD_STAGE_EDIT:
        if (!g_patch_active) { *rc = RC_BAD_OP; return; }
        if (g_patch_edit_count >= MAX_EDITS) { *rc = RC_OVERFLOW; return; }
        if (a2 > 1U) { *rc = RC_BAD_OP; return; }
        g_patch_edits[g_patch_edit_count].start = a0;
        g_patch_edits[g_patch_edit_count].del_count = a1;
        g_patch_edits[g_patch_edit_count].ins_count = a2;
        g_patch_edits[g_patch_edit_count].ins_val = (int64_t)a3;
        g_patch_edit_count++;
        *o0 = g_patch_edit_count;
        break;
    case CMD_COMMIT_PATCH: {
        if (!g_patch_active) { *rc = RC_BAD_OP; return; }
        uint64_t applied = g_patch_edit_count;
        uint64_t r = validate_and_apply(g_patch_base_len, g_patch_exp_rev,
                                        g_patch_edits, g_patch_edit_count);
        g_patch_active = 0;
        g_patch_edit_count = 0;
        *rc = r;
        *o0 = g_len;
        *o1 = g_rev;
        *o2 = seq_hash();
        *o3 = (r == RC_OK) ? applied : 0;
        break;
    }
    case CMD_APPLY_SINGLE: {
        Edit e;
        e.start = a1;
        e.del_count = a2;
        if (a3 == NO_INS_SENTINEL) {
            e.ins_count = 0;
            e.ins_val = 0;
        } else {
            e.ins_count = 1U;
            e.ins_val = (int64_t)a3;
        }
        uint64_t r = validate_and_apply(a0, IGNORE_REV, &e, 1U);
        *rc = r;
        *o0 = g_len;
        *o1 = g_rev;
        *o2 = seq_hash();
        *o3 = (r == RC_OK) ? 1U : 0;
        break;
    }
    case CMD_CHECK_DELTA_REV:
        if (a0 != g_rev) *rc = RC_DELTA_BASE_MISMATCH;
        *o0 = g_rev;
        *o1 = g_len;
        *o2 = seq_hash();
        break;
    case CMD_PLAN_DIFF1:
        if (a0 >= g_len) { *rc = RC_OOB_EDIT; return; }
        if (g_seq[a0] == (int64_t)a1) {
            *o0 = 0;
        } else {
            *o0 = 1U;
            *o1 = a0;
            *o2 = 1U;
            *o3 = a1;
        }
        break;
    default:
        *rc = RC_BAD_OP;
        break;
    }
}

static int run_selftest(void) {
    uint64_t rc, o0, o1, o2, o3;
    state_reset();
    exec_cmd(CMD_INIT_SEQ, 5, 1, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 5 || o1 != 0) return 1;
    uint64_t h0 = o2;

    /* Base length mismatch -> atomic no mutation */
    exec_cmd(CMD_APPLY_SINGLE, 4, 0, 1, 99, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_BASE_LEN_MISMATCH || o0 != 5 || o1 != 0 || o2 != h0) return 2;

    /* OOB edit */
    exec_cmd(CMD_APPLY_SINGLE, 5, 4, 2, 99, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OOB_EDIT || o2 != h0) return 3;

    /* No-op & identity edit */
    exec_cmd(CMD_APPLY_SINGLE, 5, 0, 0, NO_INS_SENTINEL, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_NOOP_EDIT) return 4;
    exec_cmd(CMD_APPLY_SINGLE, 5, 0, 1, 1, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_NOOP_EDIT) return 5;

    /* Adjacent non-canonical multi-edit rejected */
    exec_cmd(CMD_BEGIN_PATCH, 5, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_STAGE_EDIT, 0, 1, 1, 7, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_STAGE_EDIT, 1, 1, 1, 8, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_COMMIT_PATCH, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_NONCANONICAL_EDIT || o1 != 0 || o2 != h0) return 6;

    /* Empty edits rejected */
    exec_cmd(CMD_BEGIN_PATCH, 5, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_COMMIT_PATCH, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_EMPTY_EDITS || o1 != 0) return 7;

    /* Valid distant two-edit patch commits atomically */
    exec_cmd(CMD_BEGIN_PATCH, 5, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_STAGE_EDIT, 0, 1, 1, 70, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_STAGE_EDIT, 3, 1, 1, (uint64_t)-99LL, &rc, &o0, &o1, &o2, &o3);
    exec_cmd(CMD_COMMIT_PATCH, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_OK || o0 != 5 || o1 != 1 || o3 != 2) return 8;

    /* Stale replica delta rejected */
    exec_cmd(CMD_CHECK_DELTA_REV, 0, 0, 0, 0, &rc, &o0, &o1, &o2, &o3);
    if (rc != RC_DELTA_BASE_MISMATCH) return 9;

    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        int sr = run_selftest();
        if (sr != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            gs_sys_exit_group(sr);
        }
        print_fd(1, "SELFTEST_PASS sequence_delta=9/9\n");
        return 0;
    }

    uint64_t n = read_all_stdin();
    if (n % 40U != 0U) {
        print_fd(2, "BAD_INPUT_LEN\n");
        gs_sys_exit_group(4);
    }

    state_reset();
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
