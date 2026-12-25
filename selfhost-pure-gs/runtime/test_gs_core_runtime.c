/* Selftest for canonical selfhost-pure-gs/runtime/gs_core_runtime.h */
#include "gs_core_runtime.h"

extern void gs_sys_exit_group(long code) __attribute__((noreturn));

int gs_main(int argc, char **argv) {
    (void)argc; (void)argv;
    if (c_strlen("gs-core") != 7) { err_str("FAIL_STRLEN\n"); return 1; }
    if (!c_streq("ok", "ok") || c_streq("ok", "no")) { err_str("FAIL_STREQ\n"); return 2; }
    unsigned long v = 0;
    if (!parse_u64("18446744073709551615", &v) || v != 0xffffffffffffffffUL) { err_str("FAIL_PARSE_MAX\n"); return 3; }
    if (parse_u64("18446744073709551616", &v)) { err_str("FAIL_PARSE_OVF\n"); return 4; }
    if (parse_u64("", &v) || parse_u64("12a", &v)) { err_str("FAIL_PARSE_BAD\n"); return 5; }
    u128_div_t big = ((u128_div_t)12345678901234567890ULL) * ((u128_div_t)1000000000ULL) + (u128_div_t)42;
    u128_div_t q = big / (u128_div_t)1000000000ULL;
    u128_div_t r = big % (u128_div_t)1000000000ULL;
    if (q != (u128_div_t)12345678901234567890ULL || r != (u128_div_t)42) { err_str("FAIL_U128_DIV\n"); return 6; }
    out_str("GS_CORE_RUNTIME_SELFTEST=PASS max=");
    out_u64(v);
    out_str(" u128_rem=");
    out_u64((unsigned long)r);
    out_str("\n");
    return 0;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %rax, %rdi\n call gs_sys_exit_group\n");
}
