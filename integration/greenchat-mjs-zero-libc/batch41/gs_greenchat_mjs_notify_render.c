/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-notify-render.mjs
 * Mirrors /srv/projects/green_chat/clients/core/src/notify_render.ts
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

static const char *norm_mode(const char *v) {
    if (v && (my_streq(v, "full") || my_streq(v, "name") || my_streq(v, "generic"))) return v;
    return "full";
}

static const char *norm_stored_mode(const char *v, int is_undef) {
    if (is_undef) return "full";
    if (v && (my_streq(v, "full") || my_streq(v, "name") || my_streq(v, "generic"))) return v;
    return "generic";
}

static const char *generic_body_for_kind(const char *kind) {
    if (!kind) return "\xd0\x9d\xd0\xbe\xd0\xb2\xd0\xbe\xd0\xb5 \xd1\x81\xd0\xbe\xd0\xbe\xd0\xb1\xd1\x89\xd0\xb5\xd0\xbd\xd0\xb8\xd0\xb5"; /* Новое сообщение */
    if (my_streq(kind, "call")) return "\xd0\x92\xd1\x85\xd0\xbe\xd0\xb4\xd1\x8f\xd1\x89\xd0\xb8\xd0\xb9 \xd0\xb7\xd0\xb2\xd0\xbe\xd0\xbd\xd0\xbe\xd0\xba"; /* Входящий звонок */
    if (my_streq(kind, "wallet_deposit_credited")) return "\xd0\xa1\xd1\x80\xd0\xb5\xd0\xb4\xd1\x81\xd1\x82\xd0\xb2\xd0\xb0 \xd0\xb7\xd0\xb0\xd1\x87\xd0\xb8\xd1\x81\xd0\xbb\xd0\xb5\xd0\xbd\xd1\x8b"; /* Средства зачислены */
    if (my_streq(kind, "wallet_deposit_seen")) return "\xd0\x9f\xd0\xbe\xd1\x81\xd1\x82\xd1\x83\xd0\xbf\xd0\xbb\xd0\xb5\xd0\xbd\xd0\xb8\xd0\xb5 \xd0\xbe\xd0\xb1\xd0\xbd\xd0\xb0\xd1\x80\xd1\x83\xd0\xb6\xd0\xb5\xd0\xbd\xd0\xbe"; /* Поступление обнаружено */
    if (my_streq(kind, "wallet_deposit_orphaned")) return "\xd0\x9f\xd0\xbe\xd1\x81\xd1\x82\xd1\x83\xd0\xbf\xd0\xbb\xd0\xb5\xd0\xbd\xd0\xb8\xd0\xb5 \xd0\xbd\xd0\xb5 \xd0\xbf\xd0\xbe\xd0\xb4\xd1\x82\xd0\xb2\xd0\xb5\xd1\x80\xd0\xb4\xd0\xb8\xd0\xbb\xd0\xbe\xd1\x81\xd1\x8c"; /* Поступление не подтвердилось */
    return "\xd0\x9d\xd0\xbe\xd0\xb2\xd0\xbe\xd0\xb5 \xd1\x81\xd0\xbe\xd0\xbe\xd0\xb1\xd1\x89\xd0\xb5\xd0\xbd\xd0\xb8\xd0\xb5";
}

static int run_selftest(void) {
    int ok = 0;
    if (my_streq(norm_mode("bad"), "full")) ok++;
    if (my_streq(norm_mode("name"), "name")) ok++;
    if (my_streq(norm_stored_mode("", 1), "full")) ok++;
    if (my_streq(norm_stored_mode("corrupted", 0), "generic")) ok++;
    if (my_streq(norm_stored_mode("name", 0), "name")) ok++;
    if (my_streq(generic_body_for_kind("call"), "\xd0\x92\xd1\x85\xd0\xbe\xd0\xb4\xd1\x8f\xd1\x89\xd0\xb8\xd0\xb9 \xd0\xb7\xd0\xb2\xd0\xbe\xd0\xbd\xd0\xbe\xd0\xba")) ok++;
    if (my_streq(generic_body_for_kind("message"), "\xd0\x9d\xd0\xbe\xd0\xb2\xd0\xbe\xd0\xb5 \xd1\x81\xd0\xbe\xd0\xbe\xd0\xb1\xd1\x89\xd0\xb5\xd0\xbd\xd0\xb8\xd0\xb5")) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

/* --render <mode> <hidden:0|1> <kind> <title_or_empty> <body_or_empty> <chat_id_or_empty> */
int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--mode")) {
        if (argc != 3) return 2;
        write_str(1, norm_mode(argv[2])); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--stored-mode")) {
        if (argc != 4) return 2;
        int is_undef = my_streq(argv[2], "1");
        write_str(1, norm_stored_mode(argv[3], is_undef)); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--render")) {
        if (argc != 8) return 2;
        const char *mode = argv[2];
        int hidden = my_streq(argv[3], "1");
        const char *kind = argv[4];
        const char *stitle = argv[5];
        const char *sbody = argv[6];
        const char *chat_id = argv[7];
        const char *m = hidden ? "generic" : norm_mode(mode);
        int is_call = my_streq(kind, "call");
        const char *title = my_streq(m, "generic") ? "Green Chat" : (stitle[0] ? stitle : "Green Chat");
        const char *body = (my_streq(m, "full") && sbody[0]) ? sbody : generic_body_for_kind(kind);
        write_str(1, title); write_str(1, "\t");
        write_str(1, body); write_str(1, "\t");
        if (!is_call && chat_id[0]) { write_str(1, "gc-chat-"); write_str(1, chat_id); }
        else write_str(1, "NONE");
        write_str(1, "\t");
        write_str(1, is_call ? "ACTIONS" : "NOACTIONS");
        write_str(1, "\n");
        return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
