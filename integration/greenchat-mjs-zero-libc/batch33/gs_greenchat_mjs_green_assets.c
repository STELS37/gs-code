/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-green-assets.mjs
 * Mirrors /srv/projects/green_chat/server/src/core/green_assets.ts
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

static const char *green_asset_issuance_mode(const char *asset_id, const char *kind) {
    if (!asset_id) return "external";
    if (my_streq(asset_id, "GCN")) return "fixed";
    if (my_streq(asset_id, "GUSD")) return "expandable";
    if (asset_id[0] != 'G') return "external";
    if (kind && my_streq(kind, "gfiat")) return "expandable";
    return "external";
}

static int run_selftest(void) {
    int ok = 0;
    if (my_streq(green_asset_issuance_mode("GCN", ""), "fixed")) ok++;
    if (my_streq(green_asset_issuance_mode("GCN", "gfiat"), "fixed")) ok++;
    if (my_streq(green_asset_issuance_mode("GUSD", "crypto"), "expandable")) ok++;
    if (my_streq(green_asset_issuance_mode("GEUR", "gfiat"), "expandable")) ok++;
    if (my_streq(green_asset_issuance_mode("GEUR", "crypto"), "external")) ok++;
    if (my_streq(green_asset_issuance_mode("BTC", "gfiat"), "external")) ok++;
    if (my_streq(green_asset_issuance_mode("gcn", "gfiat"), "external")) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--mode")) {
        if (argc != 4) return 2;
        const char *m = green_asset_issuance_mode(argv[2], argv[3]);
        write_str(1, m);
        write_str(1, "\n");
        return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
