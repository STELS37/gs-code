#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN     2048
#define MAX_FNS    64

/* Op codes for canonical binary expression */
#define OP_ADD     1   /* commutative */
#define OP_MUL     2   /* commutative */
#define OP_SUB     3   /* non-commutative */
#define OP_LT      4   /* non-commutative */
#define OP_LE      5   /* non-commutative */
#define OP_CAT     6   /* non-commutative */

/* Type signature encoding: bits [0..1]=t0, [2..3]=t1 (0=int, 1=bool, 2=text) */

/* Command opcodes: 32 bytes each (cmd, a0, a1, a2) LE u64 */
/* CMD_ADD_FN: a0 = (op<<32)|(sig<<16)|(lhs<<8)|rhs, a1 = (total<<8)|contract_ok, a2 = forged_fp (0=auto) */
#define CMD_ADD_FN        1   /* -> out0=fn_id, out1=canon_key, out2=impl_id (or UINT64_MAX if partial) */
#define CMD_RESOLVE_IMPL  2   /* a0 = fn_id -> out0=impl_id, out1=canon_key, out2=is_shared(0/1) */
#define CMD_STATS         3   /* -> out0=total_fns, out1=unique_impls, out2=shared_fns */
#define CMD_EVAL_FN       4   /* a0 = fn_id, a1 = x(s64), a2 = y(s64) -> out0=result(s64), out1=impl_id, out2=contract_ok */
#define CMD_CHECK_FP      5   /* a0 = fn_id, a1 = expected_fp -> out0=actual_fp, out1=match(0/1), out2=0 */
#define CMD_FORGE_OP      6   /* a0 = fn_id, a1 = new_op -> mutates stored op without updating fp */

/* Result codes */
#define RC_OK               0
#define RC_NOT_FOUND        1
#define RC_FULL             2
#define RC_BAD_ARG          3
#define RC_PARTIAL_EXCLUDED 4
#define RC_BAD_FINGERPRINT  5
#define RC_BAD_OP           6

typedef struct {
    uint32_t op;
    uint32_t sig;
    uint8_t  lhs;
    uint8_t  rhs;
    uint8_t  total;
    uint8_t  contract_ok;
    uint64_t canon_key;
    uint64_t fp;
    uint32_t impl_id;
    uint8_t  shared;
    uint8_t  valid;
} FnEntry;

static uint8_t  g_in[MAX_IN];
static FnEntry  g_fns[MAX_FNS];
static uint32_t g_fn_count;
static uint32_t g_impl_count;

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

static int is_commutative(uint32_t op) {
    return (op == OP_ADD || op == OP_MUL);
}

static uint64_t compute_canon_key(uint32_t op, uint32_t sig, uint8_t lhs, uint8_t rhs) {
    uint8_t a = lhs, b = rhs;
    if (is_commutative(op) && a > b) {
        uint8_t tmp = a;
        a = b;
        b = tmp;
    }
    uint64_t h = 14695981039346656037ULL;
    h = fnv1a_mix(h, (uint64_t)op);
    h = fnv1a_mix(h, (uint64_t)sig);
    h = fnv1a_mix(h, (uint64_t)a);
    h = fnv1a_mix(h, (uint64_t)b);
    return h;
}

static uint64_t compute_fp(uint32_t op, uint32_t sig, uint8_t lhs, uint8_t rhs, uint8_t total) {
    uint64_t h = 0xcbf29ce484222325ULL;
    h = fnv1a_mix(h, (uint64_t)op);
    h = fnv1a_mix(h, (uint64_t)sig);
    h = fnv1a_mix(h, (uint64_t)lhs);
    h = fnv1a_mix(h, (uint64_t)rhs);
    h = fnv1a_mix(h, (uint64_t)total);
    return h;
}

static void reset_state(void) {
    for (uint32_t i = 0; i < MAX_FNS; i++) {
        g_fns[i].op = 0;
        g_fns[i].sig = 0;
        g_fns[i].lhs = 0;
        g_fns[i].rhs = 0;
        g_fns[i].total = 0;
        g_fns[i].contract_ok = 0;
        g_fns[i].canon_key = 0;
        g_fns[i].fp = 0;
        g_fns[i].impl_id = 0;
        g_fns[i].shared = 0;
        g_fns[i].valid = 0;
    }
    g_fn_count = 0;
    g_impl_count = 0;
}

static int exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (cmd == CMD_ADD_FN) {
        if (g_fn_count >= MAX_FNS) return RC_FULL;
        uint32_t op  = (uint32_t)((a0 >> 32) & 0xffffffffULL);
        uint32_t sig = (uint32_t)((a0 >> 16) & 0xffffULL);
        uint8_t  lhs = (uint8_t)((a0 >> 8) & 0xffULL);
        uint8_t  rhs = (uint8_t)(a0 & 0xffULL);
        uint8_t  total = (uint8_t)((a1 >> 8) & 0x1ULL);
        uint8_t  cok   = (uint8_t)(a1 & 0x1ULL);

        if (op < OP_ADD || op > OP_CAT) return RC_BAD_ARG;

        uint64_t expected_fp = compute_fp(op, sig, lhs, rhs, total);
        if (a2 != 0 && a2 != expected_fp) return RC_BAD_FINGERPRINT;

        uint32_t id = g_fn_count++;
        FnEntry *f = &g_fns[id];
        f->op = op;
        f->sig = sig;
        f->lhs = lhs;
        f->rhs = rhs;
        f->total = total;
        f->contract_ok = cok;
        f->fp = expected_fp;
        f->valid = 1;

        if (!total) {
            /* Partial/precondition-guarded functions are excluded from sharing */
            f->canon_key = 0;
            f->impl_id = g_impl_count++;
            f->shared = 0;
            *out0 = (uint64_t)id;
            *out1 = 0;
            *out2 = 0xffffffffffffffffULL;
            return RC_PARTIAL_EXCLUDED;
        }

        uint64_t key = compute_canon_key(op, sig, lhs, rhs);
        f->canon_key = key;

        int found = -1;
        for (uint32_t i = 0; i < id; i++) {
            if (g_fns[i].valid && g_fns[i].total && g_fns[i].canon_key == key) {
                found = (int)i;
                break;
            }
        }
        if (found >= 0) {
            f->impl_id = g_fns[found].impl_id;
            f->shared = 1;
            g_fns[found].shared = 1;
        } else {
            f->impl_id = g_impl_count++;
            f->shared = 0;
        }

        *out0 = (uint64_t)id;
        *out1 = f->canon_key;
        *out2 = (uint64_t)f->impl_id;
        return RC_OK;
    }

    if (cmd == CMD_RESOLVE_IMPL) {
        if (a0 >= (uint64_t)g_fn_count || !g_fns[a0].valid) return RC_NOT_FOUND;
        FnEntry *f = &g_fns[a0];
        if (compute_fp(f->op, f->sig, f->lhs, f->rhs, f->total) != f->fp) {
            return RC_BAD_FINGERPRINT;
        }
        *out0 = (uint64_t)f->impl_id;
        *out1 = f->canon_key;
        *out2 = (uint64_t)f->shared;
        return RC_OK;
    }

    if (cmd == CMD_STATS) {
        uint32_t shared_cnt = 0;
        for (uint32_t i = 0; i < g_fn_count; i++) {
            if (g_fns[i].valid && g_fns[i].shared) shared_cnt++;
        }
        *out0 = (uint64_t)g_fn_count;
        *out1 = (uint64_t)g_impl_count;
        *out2 = (uint64_t)shared_cnt;
        return RC_OK;
    }

    if (cmd == CMD_EVAL_FN) {
        if (a0 >= (uint64_t)g_fn_count || !g_fns[a0].valid) return RC_NOT_FOUND;
        FnEntry *f = &g_fns[a0];
        if (compute_fp(f->op, f->sig, f->lhs, f->rhs, f->total) != f->fp) {
            return RC_BAD_FINGERPRINT;
        }
        int64_t args[2] = { (int64_t)a1, (int64_t)a2 };
        int64_t v0 = args[f->lhs & 1U];
        int64_t v1 = args[f->rhs & 1U];
        int64_t res = 0;
        if (f->op == OP_ADD) res = v0 + v1;
        else if (f->op == OP_MUL) res = v0 * v1;
        else if (f->op == OP_SUB) res = v0 - v1;
        else if (f->op == OP_LT)  res = (v0 < v1) ? 1 : 0;
        else if (f->op == OP_LE)  res = (v0 <= v1) ? 1 : 0;
        else if (f->op == OP_CAT) res = (v0 << 32) | (v1 & 0xffffffffLL);

        *out0 = (uint64_t)res;
        *out1 = (uint64_t)f->impl_id;
        *out2 = (uint64_t)f->contract_ok;
        return RC_OK;
    }

    if (cmd == CMD_CHECK_FP) {
        if (a0 >= (uint64_t)g_fn_count || !g_fns[a0].valid) return RC_NOT_FOUND;
        FnEntry *f = &g_fns[a0];
        uint64_t actual = compute_fp(f->op, f->sig, f->lhs, f->rhs, f->total);
        uint64_t match = (actual == f->fp && (a1 == 0 || actual == a1)) ? 1ULL : 0ULL;
        *out0 = actual;
        *out1 = match;
        *out2 = 0;
        return match ? RC_OK : RC_BAD_FINGERPRINT;
    }

    if (cmd == CMD_FORGE_OP) {
        if (a0 >= (uint64_t)g_fn_count || !g_fns[a0].valid) return RC_NOT_FOUND;
        g_fns[a0].op = (uint32_t)a1;
        *out0 = a0;
        return RC_OK;
    }

    return RC_BAD_OP;
}

static uint64_t pack_spec(uint32_t op, uint32_t sig, uint8_t lhs, uint8_t rhs) {
    return ((uint64_t)op << 32) | ((uint64_t)sig << 16) | ((uint64_t)lhs << 8) | (uint64_t)rhs;
}

static int run_selftest(void) {
    uint64_t o0, o1, o2, impl0, impl1, impl2, impl3;
    int rc, pass = 0;
    reset_state();

    /* 1. Commutative add(x,y) and add(y,x) share one implementation */
    rc = exec_cmd(CMD_ADD_FN, pack_spec(OP_ADD, 0, 0, 1), 0x101, 0, &o0, &o1, &impl0);
    if (rc == RC_OK && o0 == 0) pass++;
    rc = exec_cmd(CMD_ADD_FN, pack_spec(OP_ADD, 0, 1, 0), 0x100, 0, &o0, &o1, &impl1);
    if (rc == RC_OK && impl1 == impl0) pass++;

    /* 2. Non-commutative sub(x,y) and sub(y,x) stay distinct */
    exec_cmd(CMD_ADD_FN, pack_spec(OP_SUB, 0, 0, 1), 0x101, 0, &o0, &o1, &impl2);
    exec_cmd(CMD_ADD_FN, pack_spec(OP_SUB, 0, 1, 0), 0x101, 0, &o0, &o1, &impl3);
    if (impl2 != impl3) pass++;

    /* 3. Eval preserves declaration contract_ok independently of sharing */
    rc = exec_cmd(CMD_EVAL_FN, 1, 7, 5, &o0, &o1, &o2);
    if (rc == RC_OK && (int64_t)o0 == 12 && o1 == impl0 && o2 == 0) pass++;

    /* 4. Non-commutative eval ordering */
    rc = exec_cmd(CMD_EVAL_FN, 2, 9, 2, &o0, &o1, &o2);
    if (rc == RC_OK && (int64_t)o0 == 7) pass++;
    rc = exec_cmd(CMD_EVAL_FN, 3, 9, 2, &o0, &o1, &o2);
    if (rc == RC_OK && (int64_t)o0 == -7) pass++;

    /* 5. Partial function excluded from sharing */
    rc = exec_cmd(CMD_ADD_FN, pack_spec(OP_ADD, 0, 0, 1), 0x001, 0, &o0, &o1, &o2);
    if (rc == RC_PARTIAL_EXCLUDED && o2 == 0xffffffffffffffffULL) pass++;

    /* 6. Distinct type signature keeps distinct key */
    exec_cmd(CMD_ADD_FN, pack_spec(OP_ADD, 1, 0, 1), 0x101, 0, &o0, &o1, &o2);
    if (o2 != impl0) pass++;

    /* 7. Tampered op fails fingerprint check fail-closed */
    exec_cmd(CMD_FORGE_OP, 0, OP_MUL, 0, &o0, &o1, &o2);
    rc = exec_cmd(CMD_RESOLVE_IMPL, 0, 0, 0, &o0, &o1, &o2);
    if (rc == RC_BAD_FINGERPRINT) pass++;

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
