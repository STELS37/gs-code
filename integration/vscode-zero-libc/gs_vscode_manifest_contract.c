typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

/* Minimal Linux x86_64 syscalls (zero-libc, freestanding) */
static inline i64 sys_read(int fd, void *buf, u64 len) {
    i64 ret;
    __asm__ volatile("syscall"
                     : "=a"(ret)
                     : "a"(0L), "D"((i64)fd), "S"(buf), "d"(len)
                     : "rcx", "r11", "memory");
    return ret;
}

static inline i64 sys_write(int fd, const void *buf, u64 len) {
    i64 ret;
    __asm__ volatile("syscall"
                     : "=a"(ret)
                     : "a"(1L), "D"((i64)fd), "S"(buf), "d"(len)
                     : "rcx", "r11", "memory");
    return ret;
}

static u64 c_strlen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int c_streq(const char *a, const char *b) {
    while (*a && *a == *b) { a++; b++; }
    return *a == *b;
}

static int c_contains(const u8 *hay, u32 hlen, const char *needle) {
    u64 nlen = c_strlen(needle);
    if (nlen == 0) return 1;
    if (nlen > hlen) return 0;
    for (u32 i = 0; i <= hlen - (u32)nlen; i++) {
        u64 k = 0;
        while (k < nlen && hay[i + k] == (u8)needle[k]) k++;
        if (k == nlen) return 1;
    }
    return 0;
}

static void write_all(int fd, const void *buf, u64 len) {
    const u8 *p = (const u8 *)buf;
    while (len > 0) {
        i64 n = sys_write(fd, p, len);
        if (n <= 0) return;
        p += (u64)n;
        len -= (u64)n;
    }
}

static void write_str(int fd, const char *s) {
    write_all(fd, s, c_strlen(s));
}

#define MAX_STDIN 65536U
static u8 g_stdin[MAX_STDIN];

static i64 read_all_stdin(void) {
    u64 total = 0;
    for (;;) {
        if (total >= MAX_STDIN) {
            u8 probe;
            if (sys_read(0, &probe, 1) > 0) return -1;
            return (i64)total;
        }
        i64 n = sys_read(0, g_stdin + total, MAX_STDIN - total);
        if (n < 0) return -1;
        if (n == 0) break;
        total += (u64)n;
    }
    return (i64)total;
}

/* Contributed contract tables from integration/vscode/package.json */
static int is_valid_command(const char *cmd) {
    return c_streq(cmd, "gsCode.openLanguageView") ||
           c_streq(cmd, "gsCode.switchLanguage") ||
           c_streq(cmd, "gsCode.translateNames") ||
           c_streq(cmd, "gsCode.openCanonical") ||
           c_streq(cmd, "gsCode.refreshLanguageView");
}

static int is_valid_activation(const char *ev) {
    return c_streq(ev, "onStartupFinished") ||
           c_streq(ev, "onLanguage:gs-code") ||
           c_streq(ev, "onFileSystem:gs-view");
}

static int is_valid_config(const char *key, const char *typ) {
    if (c_streq(key, "gsCode.language")) return c_streq(typ, "string");
    if (c_streq(key, "gsCode.autoLocalizedView")) return c_streq(typ, "boolean");
    if (c_streq(key, "gsCode.installationPath")) return c_streq(typ, "string");
    if (c_streq(key, "gsCode.profiles")) return c_streq(typ, "object");
    if (c_streq(key, "gsCode.autoTranslateNames")) return c_streq(typ, "boolean");
    return 0;
}

/* Lightweight RFC 8259 structural balance & string-literal sanity check */
static int json_struct_ok(const u8 *s, u32 n) {
    if (n < 2) return 0;
    u32 i = 0;
    while (i < n && (s[i] == ' ' || s[i] == '\t' || s[i] == '\r' || s[i] == '\n')) i++;
    if (i >= n || s[i] != '{') return 0;
    int depth = 0;
    int in_str = 0;
    int esc = 0;
    for (; i < n; i++) {
        u8 c = s[i];
        if (in_str) {
            if (esc) { esc = 0; continue; }
            if (c == '\\') { esc = 1; continue; }
            if (c == '"') { in_str = 0; continue; }
            if (c < 0x20) return 0;
        } else {
            if (c == '"') in_str = 1;
            else if (c == '{' || c == '[') { depth++; if (depth > 64) return 0; }
            else if (c == '}' || c == ']') { depth--; if (depth < 0) return 0; }
        }
    }
    return (!in_str && depth == 0);
}

static int check_manifest(const u8 *s, u32 n) {
    if (!json_struct_ok(s, n)) return 0;
    if (!c_contains(s, n, "\"name\": \"gs-code-language-view\"") &&
        !c_contains(s, n, "\"name\":\"gs-code-language-view\"")) return 0;
    if (!c_contains(s, n, "GlobalSystem")) return 0;
    if (!c_contains(s, n, "./extension.cjs")) return 0;
    if (!c_contains(s, n, "\"vscode\"")) return 0;
    if (!c_contains(s, n, "onStartupFinished") ||
        !c_contains(s, n, "onLanguage:gs-code") ||
        !c_contains(s, n, "onFileSystem:gs-view")) return 0;
    if (!c_contains(s, n, "gs-code") || !c_contains(s, n, "\".gs\"")) return 0;
    if (!c_contains(s, n, "gsCode.openLanguageView") ||
        !c_contains(s, n, "gsCode.switchLanguage") ||
        !c_contains(s, n, "gsCode.translateNames") ||
        !c_contains(s, n, "gsCode.openCanonical") ||
        !c_contains(s, n, "gsCode.refreshLanguageView")) return 0;
    if (!c_contains(s, n, "gsCode.language") ||
        !c_contains(s, n, "gsCode.autoLocalizedView") ||
        !c_contains(s, n, "gsCode.installationPath") ||
        !c_contains(s, n, "gsCode.profiles") ||
        !c_contains(s, n, "gsCode.autoTranslateNames")) return 0;
    if (!c_contains(s, n, "\"machine\"")) return 0;
    return 1;
}

static int run_selftest(void) {
    int ok = 1;
    ok &= is_valid_command("gsCode.openLanguageView");
    ok &= is_valid_command("gsCode.switchLanguage");
    ok &= is_valid_command("gsCode.translateNames");
    ok &= is_valid_command("gsCode.openCanonical");
    ok &= is_valid_command("gsCode.refreshLanguageView");
    ok &= !is_valid_command("gsCode.evilCommand");
    ok &= is_valid_activation("onStartupFinished");
    ok &= is_valid_activation("onLanguage:gs-code");
    ok &= is_valid_activation("onFileSystem:gs-view");
    ok &= !is_valid_activation("*");
    ok &= is_valid_config("gsCode.installationPath", "string");
    ok &= !is_valid_config("gsCode.installationPath", "boolean");
    if (ok) {
        write_str(1, "SELFTEST 12/12 PASS\n");
        return 0;
    }
    write_str(2, "SELFTEST FAIL\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "ERR usage\n"); return 2; }
    const char *cmd = argv[1];

    if (c_streq(cmd, "selftest")) {
        if (argc != 2) { write_str(2, "ERR argc\n"); return 2; }
        return run_selftest();
    }
    if (c_streq(cmd, "check-command")) {
        if (argc != 3) { write_str(2, "ERR argc\n"); return 2; }
        write_str(1, is_valid_command(argv[2]) ? "1\n" : "0\n");
        return 0;
    }
    if (c_streq(cmd, "check-activation")) {
        if (argc != 3) { write_str(2, "ERR argc\n"); return 2; }
        write_str(1, is_valid_activation(argv[2]) ? "1\n" : "0\n");
        return 0;
    }
    if (c_streq(cmd, "check-config")) {
        if (argc != 4) { write_str(2, "ERR argc\n"); return 2; }
        write_str(1, is_valid_config(argv[2], argv[3]) ? "1\n" : "0\n");
        return 0;
    }
    if (c_streq(cmd, "check-manifest")) {
        if (argc != 2) { write_str(2, "ERR argc\n"); return 2; }
        i64 n = read_all_stdin();
        if (n < 0) { write_str(2, "ERR stdin\n"); return 2; }
        write_str(1, check_manifest(g_stdin, (u32)n) ? "1\n" : "0\n");
        return 0;
    }

    write_str(2, "ERR unknown_cmd\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "xor %%rbp, %%rbp\n"
        "mov (%%rsp), %%rdi\n"
        "lea 8(%%rsp), %%rsi\n"
        "and $-16, %%rsp\n"
        "call gs_main\n"
        "mov %%eax, %%edi\n"
        "mov $231, %%eax\n"
        "syscall\n"
        : : : "memory"
    );
}
