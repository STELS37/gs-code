/*
 * Standalone zero-libc ELF64 kernel for GreenChat evm_fee_components.ts
 * (batch38 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/evm-fee-components.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out_str(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static void out_u64(u64 v) {
    char buf[32]; int i = 0;
    if (v == 0) buf[i++] = '0';
    else while (v > 0) { buf[i++] = (char)('0' + (v % 10)); v /= 10; }
    char rev[32];
    for (int j = 0; j < i; j++) rev[j] = buf[i - 1 - j];
    gs_sys_write_all(1, rev, (u64)i);
}
static int streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}
static int parse_i64(const char *s, i64 *out) {
    if (!s || !s[0]) return 0;
    int neg = 0;
    u64 i = 0;
    if (s[0] == '-') { neg = 1; i = 1; if (!s[1]) return 0; }
    u64 acc = 0;
    for (; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 d = (u64)(s[i] - '0');
        if (acc > (9223372036854775807ULL - d) / 10ULL) return 0;
        acc = acc * 10ULL + d;
    }
    *out = neg ? -(i64)acc : (i64)acc;
    return 1;
}

static int evm_model_code(i64 chain_id) {
    if (chain_id == 10 || chain_id == 8453 || chain_id == 42220) return 2;
    if (chain_id == 1 || chain_id == 56 || chain_id == 137 ||
        chain_id == 42161 || chain_id == 43114) return 1;
    return 0;
}

static u64 evm_buf125(u64 raw) {
    if (raw > 1000000000000000ULL) raw = 1000000000000000ULL;
    return (raw * 5ULL + 3ULL) >> 2;
}

static void evm_split_u64(u64 v, u64 *lo, u64 *hi) {
    if (v > 4500000000000000000ULL) v = 4500000000000000000ULL;
    u64 h = v >> 32;
    if (h > 2147483647ULL) h = 2147483647ULL;
    *hi = h;
    *lo = v - (h << 32);
}

static int evm_eval(i64 chain_id, i64 raw_gl, i64 raw_gp, i64 raw_l1_in, i64 raw_op_in, u64 out[10]) {
    u64 gl = (raw_gl >= 0 && raw_gl <= 2000000000LL) ? (u64)raw_gl : 0ULL;
    u64 gp = (raw_gp >= 0 && raw_gp <= 2000000000LL) ? (u64)raw_gp : 0ULL;
    u64 raw_l1 = (raw_l1_in >= 0 && raw_l1_in <= 1000000000000000LL) ? (u64)raw_l1_in : 0ULL;
    u64 raw_op = (raw_op_in >= 0 && raw_op_in <= 1000000000000000LL) ? (u64)raw_op_in : 0ULL;
    int model = evm_model_code(chain_id);
    u64 exec_u = gl * gp;
    u64 l1_u = (model == 2) ? evm_buf125(raw_l1) : 0ULL;
    u64 op_u = (model == 2) ? evm_buf125(raw_op) : 0ULL;
    u64 total_u = exec_u + l1_u + op_u;
    int valid = (model > 0 && gl > 0 && gp > 0) ? 1 : 0;
    out[0] = (u64)valid;
    out[1] = (u64)model;
    evm_split_u64(exec_u, &out[2], &out[3]);
    evm_split_u64(l1_u, &out[4], &out[5]);
    evm_split_u64(op_u, &out[6], &out[7]);
    evm_split_u64(total_u, &out[8], &out[9]);
    return valid;
}

static int run_selftest(void) {
    u64 o[10];
    if (evm_eval(10, 21000, 1000, 100, 4, o) != 1) return 1;
    if (o[1] != 2 || o[2] != 21000000ULL || o[3] != 0 || o[4] != 125ULL || o[6] != 5ULL || o[8] != 21000130ULL) return 1;
    if (evm_eval(1, 21000, 1000, 100, 4, o) != 1) return 1;
    if (o[1] != 1 || o[4] != 0 || o[6] != 0 || o[8] != 21000000ULL) return 1;
    if (evm_eval(999, 21000, 1000, 0, 0, o) != 0) return 1;
    out_str("SELFTEST_OK=3/3\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc != 7 || !streq(argv[1], "eval")) { out_str("ERR_USAGE\n"); return 2; }
    i64 p[5];
    for (int i = 0; i < 5; i++) {
        if (!parse_i64(argv[2 + i], &p[i])) { out_str("ERR_INT\n"); return 2; }
    }
    u64 o[10];
    int valid = evm_eval(p[0], p[1], p[2], p[3], p[4], o);
    for (int i = 0; i < 10; i++) {
        if (i > 0) out_str(",");
        out_u64(o[i]);
    }
    out_str("\n");
    return valid ? 0 : 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %eax, %edi\n"
        "call gs_sys_exit_group\n"
    );
}
