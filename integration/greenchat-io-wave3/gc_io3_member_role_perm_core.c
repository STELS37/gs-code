#include "gc_io_common.h"

/* Wave 3 #2: Membership / RBAC permission decision */
static const char *check_perm(u64 role, u64 req, u64 banned, u64 muted, u64 is_write) {
    if (banned != 0) return "DENY_BANNED";
    if (is_write != 0 && muted != 0) return "DENY_MUTED";
    if (role < req) return "DENY_ROLE";
    return "ALLOW";
}

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        if (!gc_streq(check_perm(3, 2, 0, 0, 1), "ALLOW")) return 10;
        if (!gc_streq(check_perm(5, 1, 1, 0, 0), "DENY_BANNED")) return 11;
        if (!gc_streq(check_perm(3, 1, 0, 1, 1), "DENY_MUTED")) return 12;
        if (!gc_streq(check_perm(1, 3, 0, 0, 0), "DENY_ROLE")) return 13;
        gc_puts(1, "OK selftest=gc_io3_member_role_perm_core\n");
        return 0;
    }
    if (argc == 7 && gc_streq(argv[1], "--check")) {
        u64 a[5];
        for (int i = 0; i < 5; i++) {
            if (!gc_parse_u64(argv[2 + i], &a[i])) { gc_puts(2, "ERR bad_input\n"); return 2; }
        }
        const char *res = check_perm(a[0], a[1], a[2], a[3], a[4]);
        gc_puts(1, res); gc_puts(1, "\n");
        return gc_streq(res, "ALLOW") ? 0 : 1;
    }
    gc_puts(2, "USAGE: --selftest | --check <role> <req> <banned> <muted> <is_write>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
