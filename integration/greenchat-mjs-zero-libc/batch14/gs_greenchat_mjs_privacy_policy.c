/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-privacy-policy.mjs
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

static const char *privacy_default(const char *key) {
    if (my_streq(key, "last_seen")) return "everyone";
    if (my_streq(key, "profile_photo")) return "everyone";
    if (my_streq(key, "group_invite")) return "everyone";
    if (my_streq(key, "find_by_name")) return "everyone";
    if (my_streq(key, "find_by_phone")) return "contacts";
    if (my_streq(key, "find_by_email")) return "contacts";
    if (my_streq(key, "birthday")) return "contacts";
    if (my_streq(key, "read_receipts")) return "on";
    if (my_streq(key, "typing_indicator")) return "on";
    if (my_streq(key, "who_can_message")) return "everyone";
    if (my_streq(key, "calls")) return "everyone";
    if (my_streq(key, "forward_privacy")) return "off";
    if (my_streq(key, "incognito_mode")) return "off";
    return "UNDEFINED";
}

static int is_toggle_key(const char *key) {
    return my_streq(key, "read_receipts") || my_streq(key, "typing_indicator") ||
           my_streq(key, "forward_privacy") || my_streq(key, "incognito_mode");
}

static int value_allowed(const char *key, const char *val) {
    if (is_toggle_key(key)) {
        return my_streq(val, "on") || my_streq(val, "off");
    }
    if (my_streq(key, "who_can_message")) {
        return my_streq(val, "everyone") || my_streq(val, "contacts");
    }
    return my_streq(val, "everyone") || my_streq(val, "contacts") || my_streq(val, "nobody");
}

static const char *effective_stored(const char *key, int is_undef, int is_str,
                                    const char *stored, const char *missing_default) {
    if (is_undef) return missing_default;
    if (is_str && value_allowed(key, stored)) return stored;
    if (my_streq(key, "who_can_message")) return "contacts";
    if (my_streq(key, "read_receipts") || my_streq(key, "typing_indicator")) return "off";
    if (my_streq(key, "forward_privacy") || my_streq(key, "incognito_mode")) return "on";
    return "nobody";
}

static int run_selftest(void) {
    int ok = 0;
    if (my_streq(privacy_default("last_seen"), "everyone")) ok++;
    if (my_streq(privacy_default("forward_privacy"), "off")) ok++;
    if (my_streq(privacy_default("unknown_key"), "UNDEFINED")) ok++;
    if (my_streq(effective_stored("who_can_message", 0, 1, "nobody", "everyone"), "contacts")) ok++;
    if (my_streq(effective_stored("read_receipts", 0, 0, "", "on"), "off")) ok++;
    if (my_streq(effective_stored("incognito_mode", 0, 1, "bogus", "off"), "on")) ok++;
    if (my_streq(effective_stored("last_seen", 1, 0, "", "everyone"), "everyone")) ok++;
    if (my_streq(effective_stored("last_seen", 0, 1, "EVERYONE", "everyone"), "nobody")) ok++;
    if (ok == 8) { write_str(1, "SELFTEST_OK=8/8\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --default <key> | --effective <key> <kind:undef|non|str> <stored> <fallback>\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--default")) {
        if (argc != 3) { write_str(2, "invalid_args\n"); return 2; }
        write_str(1, privacy_default(argv[2])); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--effective")) {
        if (argc != 6) { write_str(2, "invalid_args\n"); return 2; }
        int is_undef = my_streq(argv[3], "undef");
        int is_str = my_streq(argv[3], "str");
        if (!is_undef && !is_str && !my_streq(argv[3], "non")) { write_str(2, "invalid_kind\n"); return 2; }
        write_str(1, effective_stored(argv[2], is_undef, is_str, argv[4], argv[5])); write_str(1, "\n");
        return 0;
    }
    write_str(2, "invalid_mode\n"); return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
