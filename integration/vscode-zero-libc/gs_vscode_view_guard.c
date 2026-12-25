#include <stdint.h>

typedef struct {
    uint8_t *base;
    uint64_t cap;
    uint64_t pos;
} Arena;

extern void gs_arena_init(Arena *a, uint8_t *base, uint64_t cap);
extern int64_t gs_json_validate_strict(const uint8_t *buf, uint64_t len, Arena *tmp);
extern void gs_sha256(const uint8_t *data, uint64_t len, uint8_t out[32]);
extern void gs_hex_encode(const uint8_t *src, uint64_t len, uint8_t *dst);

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

static void write_str(int fd, const char *s) {
    sys_write(fd, s, slen(s));
}

static void write_buf(int fd, const uint8_t *s, uint64_t n) {
    sys_write(fd, s, n);
}

static uint8_t g_arena_buf[65536];

static int is_ascii_lower(char c) {
    return (c >= 'A' && c <= 'Z') ? (c + 32) : c;
}

static int ends_with_gs_ci(const char *s, uint64_t n) {
    if (n < 3) return 0;
    return s[n - 3] == '.' && is_ascii_lower(s[n - 2]) == 'g' && is_ascii_lower(s[n - 1]) == 's';
}

static int is_safe_view_id(const char *s, uint64_t n) {
    if (n == 0 || n > 128) return 0;
    for (uint64_t i = 0; i < n; i++) {
        unsigned char c = (unsigned char)s[i];
        int ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
                 (c >= '0' && c <= '9') || c == '-' || c == '_';
        if (!ok) return 0;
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

static int has_traversal_or_ctrl(const char *s, uint64_t n) {
    for (uint64_t i = 0; i < n; i++) {
        unsigned char c = (unsigned char)s[i];
        if (c < 0x20 || c == 0x7f) return 1;
        if (i + 1 < n && s[i] == '.' && s[i + 1] == '.') return 1;
    }
    return 0;
}

static int validate_uri(const char *scheme, const char *path, const char *query, const char **err_out) {
    uint64_t plen = slen(path);
    uint64_t qlen = slen(query);
    if (plen == 0 || plen > 4096) { *err_out = "path_empty_or_too_long"; return 1; }
    if (has_traversal_or_ctrl(path, plen)) { *err_out = "path_unsafe"; return 1; }
    if (!ends_with_gs_ci(path, plen)) { *err_out = "not_gs_extension"; return 1; }
    if (seq(scheme, "file")) {
        if (qlen != 0) { *err_out = "file_scheme_unexpected_query"; return 1; }
        *err_out = "";
        return 0;
    }
    if (seq(scheme, "gs-view")) {
        if (!is_safe_view_id(query, qlen)) { *err_out = "invalid_view_id"; return 1; }
        *err_out = "";
        return 0;
    }
    *err_out = "unsupported_scheme";
    return 1;
}

static int check_save_guard(const char *canonical_dirty, const char *restored_hash, const char *base_hash, const char **err_out) {
    if (seq(canonical_dirty, "1") || seq(canonical_dirty, "true")) {
        *err_out = "canonical_editor_dirty";
        return 1;
    }
    if (!seq(canonical_dirty, "0") && !seq(canonical_dirty, "false")) {
        *err_out = "invalid_dirty_flag";
        return 1;
    }
    uint64_t rlen = slen(restored_hash);
    uint64_t blen = slen(base_hash);
    if (!is_hex64(base_hash, blen)) {
        *err_out = "invalid_base_hash";
        return 1;
    }
    if (rlen > 0) {
        if (!is_hex64(restored_hash, rlen)) {
            *err_out = "invalid_restored_hash";
            return 1;
        }
        if (!seq(restored_hash, base_hash)) {
            *err_out = "stale_restored_hash";
            return 1;
        }
    }
    *err_out = "";
    return 0;
}

static void write_u64(int fd, uint64_t v) {
    char buf[24];
    int i = 0;
    if (v == 0) { write_str(fd, "0"); return; }
    while (v > 0) { buf[i++] = (char)('0' + (v % 10)); v /= 10; }
    char rev[24];
    for (int j = 0; j < i; j++) rev[j] = buf[i - 1 - j];
    sys_write(fd, rev, (uint64_t)i);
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

static int run_selftest(void) {
    const char *err = "";
    int passed = 0;
    const char *h1 = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const char *h2 = "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210";

    if (validate_uri("file", "/srv/app/main.gs", "", &err) == 0) passed++;
    if (validate_uri("gs-view", "/srv/app/main.GS", "gen_uuid-1234", &err) == 0) passed++;
    if (validate_uri("gs-view", "/srv/app/main.gs", "", &err) != 0) passed++;
    if (validate_uri("http", "/srv/app/main.gs", "id1", &err) != 0) passed++;
    if (validate_uri("file", "/srv/app/../evil.gs", "", &err) != 0) passed++;
    if (validate_uri("file", "/srv/app/main.js", "", &err) != 0) passed++;
    if (check_save_guard("0", "", h1, &err) == 0) passed++;
    if (check_save_guard("0", h1, h1, &err) == 0) passed++;
    if (check_save_guard("1", "", h1, &err) != 0) passed++;
    if (check_save_guard("0", h2, h1, &err) != 0) passed++;

    Arena a;
    gs_arena_init(&a, g_arena_buf, sizeof(g_arena_buf));
    const char *good_json = "{\"locale\":\"ru\",\"aliases\":{\"a\":\"b\"}}";
    if (gs_json_validate_strict((const uint8_t *)good_json, slen(good_json), &a) == 0) passed++;
    gs_arena_init(&a, g_arena_buf, sizeof(g_arena_buf));
    const char *dup_json = "{\"a\":1,\"a\":2}";
    if (gs_json_validate_strict((const uint8_t *)dup_json, slen(dup_json), &a) != 0) passed++;

    if (passed == 12) {
        write_str(1, "{\"ok\":true,\"selftest\":12}\n");
        return 0;
    }
    write_str(1, "{\"ok\":false,\"selftest\":");
    write_u64(1, (uint64_t)passed);
    write_str(1, "}\n");
    return 1;
}

__attribute__((used)) void gs_main(uint64_t argc, char **argv) {
    if (argc < 2) {
        write_str(2, "usage: --selftest | --check-uri <scheme> <path> <query> | --save-guard <dirty> <restored_hash> <base_hash> | --evict-count <total> <live> | --check-json <json>\n");
        sys_exit(2);
    }
    const char *cmd = argv[1];
    if (seq(cmd, "--selftest")) {
        sys_exit(run_selftest());
    }
    if (seq(cmd, "--check-uri") && argc == 5) {
        const char *err = "";
        int rc = validate_uri(argv[2], argv[3], argv[4], &err);
        if (rc == 0) {
            write_str(1, "{\"ok\":true,\"reason\":\"ok\"}\n");
            sys_exit(0);
        }
        write_str(1, "{\"ok\":false,\"reason\":\"");
        write_str(1, err);
        write_str(1, "\"}\n");
        sys_exit(1);
    }
    if (seq(cmd, "--save-guard") && argc == 5) {
        const char *err = "";
        int rc = check_save_guard(argv[2], argv[3], argv[4], &err);
        if (rc == 0) {
            write_str(1, "{\"ok\":true,\"reason\":\"ok\"}\n");
            sys_exit(0);
        }
        write_str(1, "{\"ok\":false,\"reason\":\"");
        write_str(1, err);
        write_str(1, "\"}\n");
        sys_exit(1);
    }
    if (seq(cmd, "--evict-count") && argc == 4) {
        uint64_t total = 0, live = 0;
        if (!parse_u64_strict(argv[2], &total) || !parse_u64_strict(argv[3], &live) || live > total) {
            write_str(1, "{\"ok\":false,\"reason\":\"invalid_counts\"}\n");
            sys_exit(1);
        }
        uint64_t candidate_window = total > 8 ? total - 8 : 0;
        uint64_t non_live_in_window = candidate_window;
        if (live >= total) non_live_in_window = 0;
        else if (non_live_in_window > (total - live)) non_live_in_window = total - live;
        uint64_t retain = total - non_live_in_window;
        write_str(1, "{\"ok\":true,\"evict\":");
        write_u64(1, non_live_in_window);
        write_str(1, ",\"retain\":");
        write_u64(1, retain);
        write_str(1, "}\n");
        sys_exit(0);
    }
    if (seq(cmd, "--check-json") && argc == 3) {
        const uint8_t *j = (const uint8_t *)argv[2];
        uint64_t jlen = slen(argv[2]);
        Arena a;
        gs_arena_init(&a, g_arena_buf, sizeof(g_arena_buf));
        int64_t rc = gs_json_validate_strict(j, jlen, &a);
        if (rc != 0) {
            write_str(1, "{\"ok\":false,\"reason\":\"json_invalid\"}\n");
            sys_exit(1);
        }
        uint8_t digest[32];
        uint8_t hex[64];
        gs_sha256(j, jlen, digest);
        gs_hex_encode(digest, 32, hex);
        write_str(1, "{\"ok\":true,\"sha256\":\"");
        write_buf(1, hex, 64);
        write_str(1, "\"}\n");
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
