/*
 * Standalone zero-libc ELF64 kernel for GreenChat green_assets.ts
 * (batch56 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/green-assets.gs.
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

static int green_asset_issuance_mode(const char *asset_id, const char *db_kind) {
    if (streq(asset_id, "GCN")) return 1;
    if (streq(asset_id, "GUSD")) return 2;
    if (asset_id[0] != 'G') return 0;
    if (streq(db_kind, "gfiat")) return 2;
    return 0;
}

static int run_selftest(void) {
    if (green_asset_issuance_mode("GCN", "external") != 1) return 1;
    if (green_asset_issuance_mode("GUSD", "external") != 2) return 1;
    if (green_asset_issuance_mode("GEUR", "gfiat") != 2) return 1;
    if (green_asset_issuance_mode("GEUR", "other") != 0) return 1;
    if (green_asset_issuance_mode("USDT", "gfiat") != 0) return 1;
    out_str("SELFTEST_OK=5/5\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 4 && streq(argv[1], "mode")) {
        out_u64((u64)green_asset_issuance_mode(argv[2], argv[3])); out_str("\n");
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
