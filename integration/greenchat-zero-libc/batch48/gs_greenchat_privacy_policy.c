/*
 * Standalone zero-libc ELF64 kernel for GreenChat privacy-policy.ts
 * (batch48 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/privacy-policy.gs.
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
    i64 sign = 1;
    u64 i = 0;
    if (s[0] == '-') { sign = -1; i = 1; if (!s[1]) return 0; }
    u64 acc = 0;
    for (; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        u64 d = (u64)(c - '0');
        if (acc > 922337203685477580ULL) return 0;
        acc = acc * 10 + d;
    }
    *out = sign < 0 ? -(i64)acc : (i64)acc;
    return 1;
}

static int is_toggle_key(const char *key) {
    return streq(key, "read_receipts") || streq(key, "typing_indicator") ||
           streq(key, "forward_privacy") || streq(key, "incognito_mode");
}
static int is_reach_key(const char *key) {
    return streq(key, "who_can_message");
}
static int is_scope_value(const char *val) {
    return streq(val, "everyone") || streq(val, "contacts") || streq(val, "nobody");
}
static int is_toggle_value(const char *val) {
    return streq(val, "on") || streq(val, "off");
}
static int is_reach_value(const char *val) {
    return streq(val, "everyone") || streq(val, "contacts");
}
static int is_allowed_value(const char *key, const char *val) {
    if (is_toggle_key(key)) return is_toggle_value(val);
    if (is_reach_key(key)) return is_reach_value(val);
    return is_scope_value(val);
}

static int privacy_default_code(const char *key) {
    if (streq(key, "last_seen") || streq(key, "profile_photo") ||
        streq(key, "group_invite") || streq(key, "find_by_name") ||
        streq(key, "who_can_message") || streq(key, "calls")) {
        return 1;
    }
    if (streq(key, "find_by_phone") || streq(key, "find_by_email") ||
        streq(key, "birthday")) {
        return 2;
    }
    if (streq(key, "read_receipts") || streq(key, "typing_indicator")) {
        return 4;
    }
    if (streq(key, "forward_privacy") || streq(key, "incognito_mode")) {
        return 5;
    }
    return 0;
}

static int privacy_effective_stored(const char *key, const char *stored, i64 stored_state) {
    if (stored_state == 0) return 0;
    if (stored_state == 1 && is_allowed_value(key, stored)) return 1;
    if (streq(key, "who_can_message")) return 2;
    if (streq(key, "read_receipts") || streq(key, "typing_indicator")) return 3;
    if (streq(key, "forward_privacy") || streq(key, "incognito_mode")) return 4;
    return 5;
}

static int run_selftest(void) {
    if (privacy_default_code("last_seen") != 1) return 1;
    if (privacy_default_code("find_by_phone") != 2) return 1;
    if (privacy_default_code("read_receipts") != 4) return 1;
    if (privacy_default_code("incognito_mode") != 5) return 1;
    if (privacy_default_code("unknown") != 0) return 1;
    if (privacy_effective_stored("who_can_message", "nobody", 1) != 2) return 1;
    if (privacy_effective_stored("read_receipts", "bogus", 2) != 3) return 1;
    if (privacy_effective_stored("forward_privacy", "off", 1) != 1) return 1;
    if (privacy_effective_stored("last_seen", "x", 0) != 0) return 1;
    if (privacy_effective_stored("calls", "bogus", 2) != 5) return 1;
    out_str("SELFTEST_OK=10/10\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 3 && streq(argv[1], "default")) {
        out_u64((u64)privacy_default_code(argv[2])); out_str("\n");
        return 0;
    }
    if (argc == 4 && streq(argv[1], "allowed")) {
        out_u64((u64)is_allowed_value(argv[2], argv[3])); out_str("\n");
        return 0;
    }
    if (argc == 5 && streq(argv[1], "effective")) {
        i64 st = 0;
        if (!parse_i64(argv[4], &st) || st < 0 || st > 2) {
            out_str("ERR_STATE\n");
            return 2;
        }
        out_u64((u64)privacy_effective_stored(argv[2], argv[3], st)); out_str("\n");
        return 0;
    }
    out_str("ERR_USAGE\n");
    return 2;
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
