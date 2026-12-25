#include <stdint.h>

static inline int64_t sys_write(int fd, const void *buf, uint64_t len) {
    int64_t ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(1), "D"(fd), "S"(buf), "d"(len) : "rcx", "r11", "memory");
    return ret;
}

static inline __attribute__((noreturn)) void sys_exit(int code) {
    __asm__ volatile("syscall" : : "a"(60), "D"(code) : "memory");
    __builtin_unreachable();
}

static uint64_t slen(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static int seq(const char *a, const char *b) {
    while (*a && *a == *b) { a++; b++; }
    return *a == *b;
}

static char to_lower(char c) {
    return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : c;
}

static int seq_ci(const char *a, const char *b) {
    while (*a && to_lower(*a) == to_lower(*b)) { a++; b++; }
    return to_lower(*a) == to_lower(*b);
}

static int starts_with(const char *s, const char *prefix) {
    while (*prefix) {
        if (*s != *prefix) return 0;
        s++;
        prefix++;
    }
    return 1;
}

static void write_str(int fd, const char *s) {
    sys_write(fd, s, slen(s));
}

static int is_ident_start(unsigned char c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_';
}

static int is_ident_char(unsigned char c) {
    return is_ident_start(c) || (c >= '0' && c <= '9');
}

static int is_valid_ident_range(const char *s, uint64_t start, uint64_t end) {
    if (end <= start) return 0;
    if (!is_ident_start((unsigned char)s[start])) return 0;
    for (uint64_t i = start + 1; i < end; i++) {
        if (!is_ident_char((unsigned char)s[i])) return 0;
    }
    return 1;
}

static int is_hex64(const char *s, uint64_t n) {
    if (n != 64) return 0;
    for (uint64_t i = 0; i < n; i++) {
        unsigned char c = (unsigned char)s[i];
        int ok = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
        if (!ok) return 0;
    }
    return 1;
}

static int parse_u64_strict(const char *s, uint64_t *out) {
    if (!s[0]) return 0;
    uint64_t v = 0;
    for (uint64_t i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        uint64_t d = (uint64_t)(s[i] - '0');
        if (v > (UINT64_MAX - d) / 10) return 0;
        v = v * 10 + d;
    }
    *out = v;
    return 1;
}

static int check_ext_id(const char *s) {
    return seq_ci(s, "globalsystem.gs-code-language-view") ? 0 : 1;
}

static int check_locale(const char *s, const char **err_out) {
    uint64_t n = slen(s);
    if (n < 2 || n > 16) { *err_out = "invalid_length"; return 1; }
    for (uint64_t i = 0; i < n; i++) {
        unsigned char c = (unsigned char)s[i];
        if (!((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '-')) {
            *err_out = "invalid_char";
            return 1;
        }
    }
    if (s[0] == '-' || s[n - 1] == '-') { *err_out = "invalid_hyphen"; return 1; }
    if (seq(s, "ru") || seq(s, "zh-TW") || seq(s, "ar") || seq(s, "en") || seq(s, "auto")) {
        *err_out = "";
        return 0;
    }
    *err_out = "unsupported_locale";
    return 1;
}

static int check_state_label(const char *s, const char **err_out) {
    uint64_t n = slen(s);
    if (n == 0 || n > 256) { *err_out = "invalid_length"; return 1; }
    if (starts_with(s, "lexeme:")) {
        if (!is_valid_ident_range(s, 7, n)) { *err_out = "invalid_lexeme"; return 1; }
        *err_out = "";
        return 0;
    }
    if (starts_with(s, "state:field:")) {
        if (!is_valid_ident_range(s, 12, n)) { *err_out = "invalid_field"; return 1; }
        *err_out = "";
        return 0;
    }
    if (starts_with(s, "state:operation:")) {
        const char *mid = ":parameter:";
        int pos = -1;
        for (uint64_t i = 16; i + 11 < n; i++) {
            if (starts_with(s + i, mid)) { pos = (int)i; break; }
        }
        if (pos <= 16) { *err_out = "missing_parameter_segment"; return 1; }
        if (!is_valid_ident_range(s, 16, (uint64_t)pos)) { *err_out = "invalid_operation_name"; return 1; }
        if (!is_valid_ident_range(s, (uint64_t)pos + 11, n)) { *err_out = "invalid_parameter_name"; return 1; }
        *err_out = "";
        return 0;
    }
    *err_out = "unsupported_label_kind";
    return 1;
}

static int check_conflict(const char *base_sha, const char *disk_sha, const char **err_out) {
    if (!is_hex64(base_sha, slen(base_sha))) { *err_out = "invalid_base_sha"; return 1; }
    if (!is_hex64(disk_sha, slen(disk_sha))) { *err_out = "invalid_disk_sha"; return 1; }
    if (!seq(base_sha, disk_sha)) { *err_out = "canonical_file_changed"; return 1; }
    *err_out = "";
    return 0;
}

static int run_selftest(void) {
    int passed = 0;
    const char *err = "";
    const char *h1 = "1111111111111111111111111111111111111111111111111111111111111111";
    const char *h2 = "2222222222222222222222222222222222222222222222222222222222222222";

    if (check_ext_id("GlobalSystem.gs-code-language-view") == 0) passed++;
    if (check_ext_id("other.ext") != 0) passed++;
    if (check_locale("ru", &err) == 0) passed++;
    if (check_locale("zh-TW", &err) == 0) passed++;
    if (check_locale("xx", &err) != 0) passed++;
    if (check_state_label("lexeme:state", &err) == 0) passed++;
    if (check_state_label("state:field:value", &err) == 0) passed++;
    if (check_state_label("state:operation:credit:parameter:value", &err) == 0) passed++;
    if (check_state_label("state:bad:foo", &err) != 0) passed++;
    if (check_conflict(h1, h2, &err) != 0 && check_conflict(h1, h1, &err) == 0) passed++;

    if (passed == 10) {
        write_str(1, "{\"ok\":true,\"selftest\":10}\n");
        return 0;
    }
    write_str(1, "{\"ok\":false}\n");
    return 1;
}

__attribute__((used)) void gs_main(uint64_t argc, char **argv) {
    if (argc < 2) {
        write_str(2, "usage: --selftest | --check-ext-id <id> | --check-locale <loc> | --check-state-label <lbl> | --check-conflict <base_sha> <disk_sha> | --check-canonical-dir <actual> <expected>\n");
        sys_exit(2);
    }
    const char *cmd = argv[1];
    if (seq(cmd, "--selftest")) sys_exit(run_selftest());
    if (seq(cmd, "--check-ext-id") && argc == 3) {
        if (check_ext_id(argv[2]) == 0) { write_str(1, "{\"ok\":true,\"reason\":\"ok\"}\n"); sys_exit(0); }
        write_str(1, "{\"ok\":false,\"reason\":\"ext_id_mismatch\"}\n");
        sys_exit(1);
    }
    if (seq(cmd, "--check-locale") && argc == 3) {
        const char *err = "";
        if (check_locale(argv[2], &err) == 0) { write_str(1, "{\"ok\":true,\"reason\":\"ok\"}\n"); sys_exit(0); }
        write_str(1, "{\"ok\":false,\"reason\":\""); write_str(1, err); write_str(1, "\"}\n"); sys_exit(1);
    }
    if (seq(cmd, "--check-state-label") && argc == 3) {
        const char *err = "";
        if (check_state_label(argv[2], &err) == 0) { write_str(1, "{\"ok\":true,\"reason\":\"ok\"}\n"); sys_exit(0); }
        write_str(1, "{\"ok\":false,\"reason\":\""); write_str(1, err); write_str(1, "\"}\n"); sys_exit(1);
    }
    if (seq(cmd, "--check-conflict") && argc == 4) {
        const char *err = "";
        if (check_conflict(argv[2], argv[3], &err) == 0) { write_str(1, "{\"ok\":true,\"reason\":\"ok\"}\n"); sys_exit(0); }
        write_str(1, "{\"ok\":false,\"reason\":\""); write_str(1, err); write_str(1, "\"}\n"); sys_exit(1);
    }
    if (seq(cmd, "--check-canonical-dir") && argc == 4) {
        uint64_t act = 0, exp = 0;
        if (!parse_u64_strict(argv[2], &act) || !parse_u64_strict(argv[3], &exp)) {
            write_str(1, "{\"ok\":false,\"reason\":\"invalid_number\"}\n");
            sys_exit(1);
        }
        if (act != exp) {
            write_str(1, "{\"ok\":false,\"reason\":\"unexpected_dir_entries\"}\n");
            sys_exit(1);
        }
        write_str(1, "{\"ok\":true,\"reason\":\"ok\"}\n");
        sys_exit(0);
    }
    write_str(2, "invalid args\n");
    sys_exit(2);
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov $60, %eax\n"
    "  xor %edi, %edi\n"
    "  syscall\n"
);
