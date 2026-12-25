/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-message-request-contract.mjs
 * Mirrors /srv/projects/green_chat/server/src/core/message_request_contract.ts
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define CLIENT_MSG_ID_MAX 64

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
static char ascii_lower(char c) { return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : c; }

static int starts_with_ci(const char *s, const char *prefix) {
    while (*prefix) {
        if (ascii_lower(*s) != ascii_lower(*prefix)) return 0;
        s++; prefix++;
    }
    return 1;
}

static int kind_mime_ok(const char *kind, const char *mime) {
    if (my_streq(kind, "photo")) return starts_with_ci(mime, "image/");
    if (my_streq(kind, "video")) return starts_with_ci(mime, "video/");
    if (my_streq(kind, "voice") || my_streq(kind, "audio")) return starts_with_ci(mime, "audio/");
    return 1;
}

static const char *physical_kind(const char *kind) {
    if (my_streq(kind, "note") || my_streq(kind, "contact") || my_streq(kind, "location")) return "text";
    if (my_streq(kind, "audio")) return "file";
    return kind;
}

static int is_ascii_ws(char c) {
    return c == ' ' || c == '\t' || c == '\r' || c == '\n' || c == '\v' || c == '\f';
}

static int draft_gen_ok(const char *s, const char **out_start, size_t *out_len) {
    if (!s) return 0;
    while (*s && is_ascii_ws(*s)) s++;
    size_t n = my_strlen(s);
    while (n > 0 && is_ascii_ws(s[n - 1])) n--;
    if (n == 0 || n > CLIENT_MSG_ID_MAX) return 0;
    *out_start = s; *out_len = n;
    return 1;
}

static int pos_safe_int(const char *s) {
    if (!s || !*s || s[0] < '1' || s[0] > '9') return 0;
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
    if (kind_mime_ok("photo", "IMAGE/webp") == 1 && kind_mime_ok("photo", "video/mp4") == 0) ok++;
    if (kind_mime_ok("video", "VIDEO/MP4") == 1 && kind_mime_ok("voice", "AUDIO/ogg") == 1) ok++;
    if (my_streq(physical_kind("note"), "text") && my_streq(physical_kind("audio"), "file")) ok++;
    if (my_streq(physical_kind("photo"), "photo")) ok++;
    const char *st = NULL; size_t ln = 0;
    if (draft_gen_ok("  gen-1  ", &st, &ln) && ln == 5) ok++;
    if (!draft_gen_ok("   ", &st, &ln)) ok++;
    if (pos_safe_int("9007199254740991") == 1 && pos_safe_int("0") == 0) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--kind-mime")) {
        if (argc != 4) return 2;
        write_str(1, kind_mime_ok(argv[2], argv[3]) ? "OK\n" : "ERR\n");
        return 0;
    }
    if (my_streq(argv[1], "--physical")) {
        if (argc != 3) return 2;
        write_str(1, physical_kind(argv[2])); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--draft-gen")) {
        if (argc != 3) return 2;
        const char *st = NULL; size_t ln = 0;
        if (draft_gen_ok(argv[2], &st, &ln)) {
            write_str(1, "OK:"); sc3(SYS_write, 1, (long)st, (long)ln); write_str(1, "\n");
        } else {
            write_str(1, "ERR\n");
        }
        return 0;
    }
    if (my_streq(argv[1], "--pos-int")) {
        if (argc != 3) return 2;
        write_str(1, pos_safe_int(argv[2]) ? "OK\n" : "ERR\n");
        return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
