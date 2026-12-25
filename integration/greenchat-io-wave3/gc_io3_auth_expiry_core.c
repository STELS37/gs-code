#include "gc_io_common.h"

/* Wave 3 #1: Auth token expiry, clock-skew & revocation gate */
static const char *check_auth(u64 now_s, u64 exp_s, u64 iat_s, u64 skew_s, u64 revoked) {
    if (revoked != 0) return "REVOKED";
    if (exp_s < iat_s) return "INVALID_WINDOW";
    if (iat_s > now_s && iat_s - now_s > skew_s) return "NOT_YET_VALID";
    if (now_s >= exp_s && now_s - exp_s >= skew_s) return "EXPIRED";
    return "VALID";
}

static int gc_main(int argc, char **argv) {
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        if (!gc_streq(check_auth(1000, 2000, 900, 30, 0), "VALID")) return 10;
        if (!gc_streq(check_auth(1000, 2000, 900, 30, 1), "REVOKED")) return 11;
        if (!gc_streq(check_auth(2030, 2000, 900, 30, 0), "EXPIRED")) return 12;
        if (!gc_streq(check_auth(800, 2000, 900, 30, 0), "NOT_YET_VALID")) return 13;
        gc_puts(1, "OK selftest=gc_io3_auth_expiry_core\n");
        return 0;
    }
    if (argc == 7 && gc_streq(argv[1], "--check")) {
        u64 a[5];
        for (int i = 0; i < 5; i++) {
            if (!gc_parse_u64(argv[2 + i], &a[i])) { gc_puts(2, "ERR bad_input\n"); return 2; }
        }
        const char *res = check_auth(a[0], a[1], a[2], a[3], a[4]);
        gc_puts(1, res); gc_puts(1, "\n");
        return gc_streq(res, "VALID") ? 0 : 1;
    }
    gc_puts(2, "USAGE: --selftest | --check <now_s> <exp_s> <iat_s> <skew_s> <revoked>\n");
    return 2;
}

GC_DEFINE_START(gc_main)
