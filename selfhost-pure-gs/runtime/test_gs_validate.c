#include "gs_validate.h"

/*
 * Zero-libc selftest for selfhost-pure-gs/runtime/gs_validate.h
 * Compile: gcc -O2 -ffreestanding -fno-builtin -nostdlib -nostartfiles -static \
 *              -Wall -Wextra -Werror test_gs_validate.c -o test_gs_validate.elf
 * Run: env -i PATH="" ./test_gs_validate.elf
 */

static inline long gs_sys_write(long fd, const void *buf, unsigned long len) {
    long ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(1L), "D"(fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static void write_str(const char *s) {
    gs_sys_write(1, s, (unsigned long)gs_val_strlen(s));
}

static int g_pass = 0;
static int g_fail = 0;

static void check(int cond, const char *name) {
    if (cond) {
        g_pass++;
    } else {
        g_fail++;
        write_str("FAIL ");
        write_str(name);
        write_str("\n");
    }
}

int main_entry(void) {
    const char *sha_ok = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const char *sha_upper = "0123456789ABCDEF0123456789abcdef0123456789abcdef0123456789abcdef";
    const char *sha_short = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcde";
    const char *sha_long = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0";
    check(is_sha256_lower(sha_ok) == 1, "sha_ok");
    check(is_sha256_lower(sha_upper) == 0, "sha_upper");
    check(is_sha256_lower(sha_short) == 0, "sha_short");
    check(is_sha256_lower(sha_long) == 0, "sha_long");
    check(is_sha256_lower(0) == 0, "sha_null");

    check(is_hex32_prefix(sha_ok) == 1, "hex32_from_64");
    check(is_hex32_prefix("0123456789abcdef0123456789abcdef") == 1, "hex32_exact");
    check(is_hex32_prefix("0123456789abcdef0123456789abcde") == 0, "hex32_short");
    check(is_hex32_prefix("0123456789abcdef0123456789abcdeG") == 0, "hex32_badchar");
    check(is_hex32_prefix(0) == 0, "hex32_null");

    uint64_t v = 0;
    check(parse_u64_strict("0", &v) == 1 && v == 0, "u64_zero");
    check(parse_u64_strict("42", &v) == 1 && v == 42, "u64_42");
    check(parse_u64_strict("18446744073709551615", &v) == 1 && v == 18446744073709551615ULL, "u64_max");
    check(parse_u64_strict("18446744073709551616", &v) == 0, "u64_overflow");
    check(parse_u64_strict("+1", &v) == 0, "u64_plus");
    check(parse_u64_strict("-1", &v) == 0, "u64_minus");
    check(parse_u64_strict("12a", &v) == 0, "u64_alpha");
    check(parse_u64_strict("", &v) == 0, "u64_empty");

    char buf[24];
    check(fmt_u64(0, buf, sizeof(buf)) == 1 && gs_val_streq(buf, "0"), "fmt_0");
    check(fmt_u64(1234567890ULL, buf, sizeof(buf)) == 10 && gs_val_streq(buf, "1234567890"), "fmt_mid");
    check(fmt_u64(18446744073709551615ULL, buf, sizeof(buf)) == 20 && gs_val_streq(buf, "18446744073709551615"), "fmt_max");
    check(fmt_u64(123, buf, 2) == 0, "fmt_small_buf");

    check(is_pos_int_str("1") == 1, "pos_1");
    check(is_pos_int_str("99999") == 1, "pos_99999");
    check(is_pos_int_str("0") == 0, "pos_0");
    check(is_pos_int_str("01") == 0, "pos_lead0");
    check(is_pos_int_str("-5") == 0, "pos_neg");
    check(is_pos_int_str("18446744073709551616") == 0, "pos_overflow");

    const char *allowed[] = { "queued", "running", "completed" };
    check(eq_any_enum("running", allowed, 3) == 1, "enum_hit");
    check(eq_any_enum("failed", allowed, 3) == 0, "enum_miss");
    check(eq_any_enum("", allowed, 3) == 0, "enum_empty");
    check(eq_any_enum(0, allowed, 3) == 0, "enum_null");

    write_str("GS_VALIDATE_SELFTEST=");
    write_str(g_fail == 0 ? "PASS" : "FAIL");
    write_str(" ");
    fmt_u64((uint64_t)g_pass, buf, sizeof(buf));
    write_str(buf);
    write_str("/");
    fmt_u64((uint64_t)(g_pass + g_fail), buf, sizeof(buf));
    write_str(buf);
    write_str("\n");
    return g_fail == 0 ? 0 : 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "and $-16, %rsp\n"
        "call main_entry\n"
        "mov %rax, %rdi\n"
        "mov $60, %rax\n"
        "syscall\n"
    );
}
