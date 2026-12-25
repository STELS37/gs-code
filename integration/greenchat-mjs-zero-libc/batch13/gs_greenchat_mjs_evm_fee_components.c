/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-evm-fee-components.mjs
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define SYS_exit_g 231

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t my_strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int my_streq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }
static void write_i64(int fd, int64_t v) {
    char buf[32]; size_t n = 0; uint64_t u;
    if (v < 0) { buf[n++] = '-'; u = (uint64_t)(-(v + 1)) + 1u; } else u = (uint64_t)v;
    if (u == 0) buf[n++] = '0';
    else { char t[32]; size_t k = 0; while (u > 0) { t[k++] = (char)('0' + (u % 10u)); u /= 10u; } while (k > 0) buf[n++] = t[--k]; }
    sc3(SYS_write, fd, (long)buf, (long)n);
}
static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0; if (*s == '-') { neg = 1; s++; } if (!*s) return 0;
    uint64_t v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (9223372036854775807ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d; s++;
    }
    *out = neg ? ((v == 9223372036854775808ULL) ? (-9223372036854775807LL - 1LL) : -(int64_t)v) : (int64_t)v;
    return 1;
}

static int chain_model(int64_t chain_id) {
    /* 1 = op_stack, 2 = execution, 0 = unknown */
    if (chain_id == 10 || chain_id == 8453 || chain_id == 42220) return 1;
    if (chain_id == 1 || chain_id == 56 || chain_id == 137 || chain_id == 42161 || chain_id == 43114) return 2;
    return 0;
}

static void evm_fee_eval(int64_t chain_id, int64_t gas_limit, int64_t gas_price,
                         int64_t raw_l1, int64_t raw_op,
                         int *ok, int *model, int64_t *exec_u, int64_t *l1_u, int64_t *op_u, int64_t *total_u) {
    *model = chain_model(chain_id);
    *ok = (*model != 0 && gas_limit > 0 && gas_price > 0) ? 1 : 0;
    *exec_u = gas_limit * gas_price;
    if (*model == 1) {
        *l1_u = (raw_l1 * 5LL + 3LL) / 4LL;
        *op_u = (raw_op * 5LL + 3LL) / 4LL;
    } else {
        *l1_u = 0;
        *op_u = 0;
    }
    *total_u = *exec_u + *l1_u + *op_u;
}

static int run_selftest(void) {
    int ok_cnt = 0;
    int ok, model; int64_t ex, l1, op, tot;

    /* op_stack Optimism (10) */
    evm_fee_eval(10, 21000, 1000000, 100, 777, &ok, &model, &ex, &l1, &op, &tot);
    if (ok == 1 && model == 1 && ex == 21000000000LL && l1 == 125 && op == 972 && tot == ex + l1 + op) ok_cnt++;

    /* execution Ethereum (1) ignores L1/op */
    evm_fee_eval(1, 21000, 1000000, 99999, 777, &ok, &model, &ex, &l1, &op, &tot);
    if (ok == 1 && model == 2 && ex == 21000000000LL && l1 == 0 && op == 0 && tot == ex) ok_cnt++;

    /* unknown chain fails closed */
    evm_fee_eval(999, 21000, 1000000, 100, 777, &ok, &model, &ex, &l1, &op, &tot);
    if (ok == 0 && model == 0 && l1 == 0 && op == 0) ok_cnt++;

    /* non-positive gas fails closed */
    evm_fee_eval(8453, 0, 1000000, 1, 1, &ok, &model, &ex, &l1, &op, &tot);
    if (ok == 0 && model == 1 && l1 == 2 && op == 2) ok_cnt++;

    if (ok_cnt == 4) { write_str(1, "SELFTEST_OK=4/4\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --eval <chain> <gasLimit> <gasPrice> <rawL1> <rawOp>\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--eval")) {
        if (argc != 7) { write_str(2, "invalid_args\n"); return 2; }
        int64_t a[5];
        for (int i = 0; i < 5; i++) if (!parse_i64(argv[2 + i], &a[i])) { write_str(2, "invalid_int\n"); return 2; }
        int ok, model; int64_t ex, l1, op, tot;
        evm_fee_eval(a[0], a[1], a[2], a[3], a[4], &ok, &model, &ex, &l1, &op, &tot);
        write_i64(1, ok); write_str(1, " ");
        write_str(1, model == 1 ? "op_stack" : (model == 2 ? "execution" : "null")); write_str(1, " ");
        write_i64(1, ex); write_str(1, " ");
        write_i64(1, l1); write_str(1, " ");
        write_i64(1, op); write_str(1, " ");
        write_i64(1, tot); write_str(1, "\n");
        return 0;
    }
    write_str(2, "invalid_mode\n"); return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
