/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-telegram-compat.mjs
 * Mirrors /srv/projects/green_chat/server/src/core/telegram_compat.ts
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1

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

static int safe_telegram_id_str(const char *s) {
    if (!s || !*s) return 0;
    if (s[0] < '1' || s[0] > '9') return 0;
    size_t len = 0;
    for (const char *p = s; *p; p++) {
        if (*p < '0' || *p > '9') return 0;
        len++;
    }
    if (len > 16) return 0;
    if (len == 16) {
        const char *max_s = "9007199254740991";
        for (size_t i = 0; i < 16; i++) {
            if (s[i] < max_s[i]) return 1;
            if (s[i] > max_s[i]) return 0;
        }
    }
    return 1;
}

static int run_selftest(void) {
    int ok = 0;
    if (safe_telegram_id_str("1") == 1) ok++;
    if (safe_telegram_id_str("9007199254740991") == 1) ok++;
    if (safe_telegram_id_str("9007199254740992") == 0) ok++;
    if (safe_telegram_id_str("01") == 0) ok++;
    if (safe_telegram_id_str("+1") == 0) ok++;
    if (safe_telegram_id_str("1e3") == 0) ok++;
    if (safe_telegram_id_str("0") == 0 && safe_telegram_id_str(" 1") == 0) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--id-str")) {
        if (argc != 3) return 2;
        if (safe_telegram_id_str(argv[2])) {
            write_str(1, argv[2]); write_str(1, "\n");
        } else {
            write_str(1, "NULL\n");
        }
        return 0;
    }
    if (my_streq(argv[1], "--id-num")) {
        if (argc != 3) return 2;
        if (safe_telegram_id_str(argv[2])) {
            write_str(1, argv[2]); write_str(1, "\n");
        } else {
            write_str(1, "NULL\n");
        }
        return 0;
    }
    if (my_streq(argv[1], "--id-other")) {
        if (argc != 3) return 2;
        (void)argv[2];
        write_str(1, "NULL\n");
        return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
