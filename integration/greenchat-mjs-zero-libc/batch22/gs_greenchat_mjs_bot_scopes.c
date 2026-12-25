/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-bot-scopes.mjs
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

static int scope_bit(const char *s) {
    static const char *SCOPES[13] = {
        "updates", "messages", "message_manage", "chat_read", "chat_manage",
        "media", "files", "commands", "webhooks", "payments",
        "miniapps", "polls", "reactions"
    };
    for (int i = 0; i < 13; i++) {
        if (my_streq(s, SCOPES[i])) return i;
    }
    return -1;
}

static int run_selftest(void) {
    int ok = 0;
    if (scope_bit("updates") == 0) ok++;
    if (scope_bit("reactions") == 12) ok++;
    if (scope_bit("unknown") == -1) ok++;
    if (scope_bit("UPDATES") == -1) ok++;
    if (scope_bit(" updates") == -1) ok++;
    if (ok == 5) { write_str(1, "SELFTEST_OK=5/5\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

/* Modes:
 *   --selftest
 *   --bit <scope_name>         -> bit index (0..12) or -1
 *   --mask <s1> <s2> ...       -> "<ok:1|0> <bitmask>" (0 if any unknown scope)
 *   --classify <kind>          -> legacy_full | corrupt_root | corrupt_platform | corrupt_scopes | explicit_scopes
 */
int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --bit <s> | --mask [s...]\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--bit")) {
        if (argc != 3) return 2;
        write_i64(1, scope_bit(argv[2])); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--mask")) {
        uint64_t mask = 0;
        for (int i = 2; i < argc; i++) {
            int b = scope_bit(argv[i]);
            if (b < 0) { write_str(1, "0 0\n"); return 0; }
            mask |= (1ULL << b);
        }
        write_str(1, "1 "); write_i64(1, (int64_t)mask); write_str(1, "\n"); return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
