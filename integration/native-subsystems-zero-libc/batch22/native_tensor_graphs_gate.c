#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 22 (closes 100% of examples .gs):
 *  1. examples/native-tensor.gs
 *       q:f32(4,8), k:f32(4,8), v:f32(4,8), scale:f32()
 *       logits = mul(matmul(q, transpose(k)), scale)  -> (4,4)
 *       attention = matmul(softmax(logits), v)        -> (4,8)
 *       weights = softmax(logits)                     -> (4,4)
 *  2. examples/native-tensor-transformer.gs
 *       x:f32(3,4), w:f32(4), k:f32(5,4), v:f32(5,3), eps>0, scale, offset
 *       q = rmsnorm(x, w, eps)                        -> (3,4)
 *       result = causal_attention(q, k, v, scale, offset) -> (3,3)
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   171 = native-tensor attention shape / byte-size invariant failed
 *   172 = native-tensor-transformer rmsnorm / causal_attention invariant failed
 */

static void write_cstr(int64_t fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) (void)gs_sys_write_all(fd, s, n);
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la);
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    uint64_t i = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    else if (s[0] == '+') { i = 1; }
    if (!s[i]) return 0;
    uint64_t acc = 0;
    uint64_t limit = neg ? ((uint64_t)1 << 63) : (((uint64_t)1 << 63) - 1u);
    for (; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (acc > (limit - d) / 10u) return 0;
        acc = acc * 10u + d;
    }
    *out = neg ? ((acc == ((uint64_t)1 << 63)) ? (int64_t)acc : -(int64_t)acc) : (int64_t)acc;
    return 1;
}

static void write_u64(int64_t fd, uint64_t u) {
    char tmp[32], out[32];
    uint64_t k = 0, o = 0;
    if (u == 0) { out[o++] = '0'; (void)gs_sys_write_all(fd, out, o); return; }
    while (u > 0) { tmp[k++] = (char)('0' + (int)(u % 10u)); u /= 10u; }
    while (k > 0) out[o++] = tmp[--k];
    (void)gs_sys_write_all(fd, out, o);
}

static int mul_u64_checked(int64_t a, int64_t b, uint64_t *out) {
    if (a <= 0 || b <= 0) return 0;
    uint64_t ua = (uint64_t)a, ub = (uint64_t)b;
    if (ua > ((uint64_t)-1) / ub) return 0;
    *out = ua * ub;
    return 1;
}

/* 1. native-tensor.gs */
static int attn_check(int64_t qr, int64_t qc, int64_t kr, int64_t kc,
                      int64_t vr, int64_t vc,
                      uint64_t *logits_bytes, uint64_t *attn_bytes) {
    if (qr <= 0 || qc <= 0 || kr <= 0 || kc <= 0 || vr <= 0 || vc <= 0) return 171;
    if (qc != kc) return 171; /* matmul(q, transpose(k)) requires q.cols == k.cols */
    if (kr != vr) return 171; /* matmul(softmax(logits), v) requires k.rows == v.rows */
    uint64_t le = 0, ae = 0;
    if (!mul_u64_checked(qr, kr, &le) || !mul_u64_checked(qr, vc, &ae)) return 171;
    if (le > ((uint64_t)-1) / 4u || ae > ((uint64_t)-1) / 4u) return 171;
    *logits_bytes = le * 4u;
    *attn_bytes = ae * 4u;
    return 0;
}

/* 2. native-tensor-transformer.gs */
static int transformer_check(int64_t xr, int64_t xc, int64_t wlen,
                             int64_t kr, int64_t kc, int64_t vr, int64_t vc,
                             int64_t eps_pos, int64_t offset,
                             uint64_t *q_bytes, uint64_t *out_bytes, uint64_t *allowed) {
    if (xr <= 0 || xc <= 0 || wlen <= 0 || kr <= 0 || kc <= 0 || vr <= 0 || vc <= 0) return 172;
    if (wlen != xc) return 172;  /* rmsnorm(x, w, eps) requires w.len == x.cols */
    if (eps_pos <= 0) return 172; /* eps must be strictly positive */
    if (xc != kc) return 172;    /* matmul(q, k^T) requires q.cols == k.cols */
    if (kr != vr) return 172;    /* causal_attention requires k.rows == v.rows */
    if (offset < 0 || offset > kr) return 172;
    uint64_t qe = 0, oe = 0;
    if (!mul_u64_checked(xr, xc, &qe) || !mul_u64_checked(xr, vc, &oe)) return 172;
    if (qe > ((uint64_t)-1) / 4u || oe > ((uint64_t)-1) / 4u) return 172;
    uint64_t cnt = 0;
    for (int64_t i = 0; i < xr; i++) {
        for (int64_t j = 0; j < kr; j++) {
            if (j <= i + offset) cnt++;
        }
    }
    *q_bytes = qe * 4u;
    *out_bytes = oe * 4u;
    *allowed = cnt;
    return 0;
}

/* Exact causal mask string: rows separated by ';', '1' = allowed, '0' = masked */
static int write_causal_mask(int64_t qr, int64_t kr, int64_t offset) {
    if (qr <= 0 || kr <= 0 || qr > 16 || kr > 16 || offset < 0 || offset > kr) return 172;
    for (int64_t i = 0; i < qr; i++) {
        if (i > 0) write_cstr(1, ";");
        for (int64_t j = 0; j < kr; j++) {
            write_cstr(1, (j <= i + offset) ? "1" : "0");
        }
    }
    write_cstr(1, "\n");
    return 0;
}

static int run_selftest(void) {
    uint64_t lb = 0, ab = 0, qb = 0, ob = 0, al = 0;
    if (attn_check(4, 8, 4, 8, 4, 8, &lb, &ab) != 0 || lb != 64u || ab != 128u) return 30;
    if (attn_check(4, 8, 4, 7, 4, 8, &lb, &ab) != 171) return 30;
    if (attn_check(4, 8, 4, 8, 5, 8, &lb, &ab) != 171) return 30;
    if (attn_check(0, 8, 4, 8, 4, 8, &lb, &ab) != 171) return 30;
    if (transformer_check(3, 4, 4, 5, 4, 5, 3, 1, 0, &qb, &ob, &al) != 0 ||
        qb != 48u || ob != 36u || al != 6u) return 30;
    if (transformer_check(3, 4, 4, 5, 4, 5, 3, 1, 2, &qb, &ob, &al) != 0 || al != 12u) return 30;
    if (transformer_check(3, 4, 3, 5, 4, 5, 3, 1, 0, &qb, &ob, &al) != 172) return 30;
    if (transformer_check(3, 4, 4, 5, 4, 5, 3, 0, 0, &qb, &ob, &al) != 172) return 30;
    if (transformer_check(3, 4, 4, 5, 4, 5, 3, 1, -1, &qb, &ob, &al) != 172) return 30;
    if (transformer_check(3, 4, 4, 5, 4, 4, 3, 1, 0, &qb, &ob, &al) != 172) return 30;
    write_cstr(1, "SELFTEST_OK cases=10\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    const char *cmd = argv[1];

    if (cstr_eq(cmd, "--selftest") && argc == 2) return run_selftest();

    if (cstr_eq(cmd, "--attn-shapes") && argc == 8) {
        int64_t qr = 0, qc = 0, kr = 0, kc = 0, vr = 0, vc = 0;
        if (!parse_i64(argv[2], &qr) || !parse_i64(argv[3], &qc) ||
            !parse_i64(argv[4], &kr) || !parse_i64(argv[5], &kc) ||
            !parse_i64(argv[6], &vr) || !parse_i64(argv[7], &vc)) return 2;
        uint64_t lb = 0, ab = 0;
        if (attn_check(qr, qc, kr, kc, vr, vc, &lb, &ab) != 0) return 171;
        write_cstr(1, "{\"logits_bytes\":"); write_u64(1, lb);
        write_cstr(1, ",\"attn_bytes\":"); write_u64(1, ab);
        write_cstr(1, "}\n");
        return 0;
    }

    if (cstr_eq(cmd, "--transformer-shapes") && argc == 11) {
        int64_t xr = 0, xc = 0, wlen = 0, kr = 0, kc = 0, vr = 0, vc = 0, eps_pos = 0, offset = 0;
        if (!parse_i64(argv[2], &xr) || !parse_i64(argv[3], &xc) || !parse_i64(argv[4], &wlen) ||
            !parse_i64(argv[5], &kr) || !parse_i64(argv[6], &kc) || !parse_i64(argv[7], &vr) ||
            !parse_i64(argv[8], &vc) || !parse_i64(argv[9], &eps_pos) || !parse_i64(argv[10], &offset))
            return 2;
        uint64_t qb = 0, ob = 0, al = 0;
        if (transformer_check(xr, xc, wlen, kr, kc, vr, vc, eps_pos, offset, &qb, &ob, &al) != 0)
            return 172;
        write_cstr(1, "{\"q_bytes\":"); write_u64(1, qb);
        write_cstr(1, ",\"out_bytes\":"); write_u64(1, ob);
        write_cstr(1, ",\"allowed\":"); write_u64(1, al);
        write_cstr(1, "}\n");
        return 0;
    }

    if (cstr_eq(cmd, "--causal-mask") && argc == 5) {
        int64_t qr = 0, kr = 0, offset = 0;
        if (!parse_i64(argv[2], &qr) || !parse_i64(argv[3], &kr) || !parse_i64(argv[4], &offset))
            return 2;
        return write_causal_mask(qr, kr, offset);
    }

    return 2;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %eax\n"
    "  syscall\n"
);
