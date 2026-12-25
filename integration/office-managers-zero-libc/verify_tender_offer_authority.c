/*
 * verify_tender_offer_authority.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-tender-offer-authority.mjs (18,751 B)
 *
 * Linked directly with ../../selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.o via:
 *   ld -static --no-dynamic-linker -s -nostdlib -e _start
 * Zero libc, zero Python, zero Node, zero heap allocator, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Modes:
 *   verify_tender_offer_authority.elf             Run all 33 parity + 12 fail-closed guard checks
 *   verify_tender_offer_authority.elf --json      Run all 45 checks and emit strict JSON report
 *   verify_tender_offer_authority.elf --eval price  <13 ints>   Print return code & exit 0
 *   verify_tender_offer_authority.elf --eval send   <10 ints>   Print return code & exit 0
 *   verify_tender_offer_authority.elf --eval expiry <3 ints>    Print return code & exit 0
 *   verify_tender_offer_authority.elf --self-test-negative      Run fail-closed negative checks
 */

typedef unsigned char  u8;
typedef unsigned short u16;
typedef unsigned int   u32;
typedef unsigned long  u64;
typedef long           i64;
typedef int            i32;

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} Arena;

/* Runtime imports: gs_rt_fs.s */
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 count);

/* Runtime imports: gs_rt_proc.s */
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

/* Runtime imports: gs_rt_arena.s */
extern void gs_arena_init(Arena *a, u8 *base, u64 cap);
extern i64  gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64  gs_cstr_len(const char *s);
extern i64  gs_arena_append_bytes(Arena *a, const u8 *src, u64 len);
extern i64  gs_arena_append_u8(Arena *a, u8 ch);
extern i64  gs_arena_append_cstr(Arena *a, const char *s);
extern i64  gs_arena_append_i64_dec(Arena *a, i64 val);

/* Runtime imports: gs_rt_json.s */
extern i64 gs_json_validate_strict(const u8 *buf, u64 len, Arena *scratch);
extern i64 gs_json_emit_kv_str(Arena *a, const u8 *k, u64 klen, const u8 *v, u64 vlen);
extern i64 gs_json_emit_kv_i64(Arena *a, const u8 *k, u64 klen, i64 val);

/* Runtime imports: gs_rt_crypto.s */
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

static u8 g_out_buf[16384];
static u8 g_jscratch_buf[2048];
static Arena g_out;
static Arena g_jscratch;

static int str_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return (int)gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}

static int parse_i64(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    u64 i = 0;
    if (s[0] == '-') {
        neg = 1;
        i = 1;
        if (!s[1]) return 0;
    }
    i64 val = 0;
    for (; s[i]; i++) {
        u8 c = (u8)s[i];
        if (c < '0' || c > '9') return 0;
        if (val > 900000000000000000L) return 0;
        val = val * 10 + (i64)(c - '0');
    }
    *out = neg ? -val : val;
    return 1;
}

static void write_cstr(i64 fd, const char *s) {
    (void)gs_sys_write_all(fd, s, gs_cstr_len(s));
}

static void write_i64_line(i64 fd, i64 v) {
    u8 buf[64];
    Arena a;
    gs_arena_init(&a, buf, sizeof(buf));
    (void)gs_arena_append_i64_dec(&a, v);
    (void)gs_arena_append_u8(&a, '\n');
    (void)gs_sys_write_all(fd, a.base, a.pos);
}

/* ---- Pure-logic core mirroring integration/office-managers/tender-offer-authority.gs ---- */

static inline int bool_flag_ok(i64 v) {
    return v == 0 || v == 1;
}

static i64 tender_check_price_core(
    i64 purpose_ok,
    i64 invalidated,
    i64 mode_road,
    i64 state_bootstrap,
    i64 manager_matches,
    i64 proof_matches,
    i64 opp_matches,
    i64 is_grid,
    i64 unit_code,
    i64 currency_ok,
    i64 tax_mode_ok,
    i64 expected_rate_x100,
    i64 supplied_rate_x100
) {
    if (!bool_flag_ok(purpose_ok)
        || !bool_flag_ok(invalidated)
        || !bool_flag_ok(mode_road)
        || !bool_flag_ok(state_bootstrap)
        || !bool_flag_ok(manager_matches)
        || !bool_flag_ok(proof_matches)
        || !bool_flag_ok(opp_matches)
        || !bool_flag_ok(is_grid)
        || !bool_flag_ok(currency_ok)
        || !bool_flag_ok(tax_mode_ok)
        || unit_code < 0 || unit_code > 2) {
        return -1;
    }
    if (purpose_ok == 0 || invalidated == 1 || mode_road == 0 || state_bootstrap == 0) return 1;
    if (manager_matches == 0) return 2;
    if (proof_matches == 0) return 3;
    if (opp_matches == 0) return 4;
    if (is_grid == 1 && unit_code != 1) return 5;
    if (is_grid == 0 && unit_code == 0) return 6;
    if (expected_rate_x100 <= 0 || expected_rate_x100 > 1000000000L) return 8;
    if (currency_ok == 0 || tax_mode_ok == 0) return 7;
    if (supplied_rate_x100 <= 0 || supplied_rate_x100 > 1000000000L) return 8;
    i64 diff = supplied_rate_x100 >= expected_rate_x100
        ? supplied_rate_x100 - expected_rate_x100
        : expected_rate_x100 - supplied_rate_x100;
    return diff <= (is_grid == 1 ? 1 : 0) ? 0 : 9;
}

static i64 tender_validate_send_core(
    i64 price_check_code,
    i64 has_mail_context,
    i64 reply_source_ok,
    i64 send_case_ok,
    i64 reply_plan_ok,
    i64 recipient_ok,
    i64 public_form_attached,
    i64 public_packet_ok,
    i64 lease_ok,
    i64 requested_override
) {
    if (!bool_flag_ok(has_mail_context)
        || !bool_flag_ok(reply_source_ok)
        || !bool_flag_ok(send_case_ok)
        || !bool_flag_ok(reply_plan_ok)
        || !bool_flag_ok(recipient_ok)
        || !bool_flag_ok(public_form_attached)
        || !bool_flag_ok(public_packet_ok)
        || !bool_flag_ok(lease_ok)
        || price_check_code < 0 || price_check_code > 9
        || requested_override < 0 || requested_override > 2) {
        return -1;
    }
    if (requested_override == 1) return 18;
    if (requested_override == 2) return 19;
    if (price_check_code != 0) return price_check_code;
    if (has_mail_context == 0) return 10;
    if (reply_source_ok == 0) return 11;
    if (send_case_ok == 0) return 12;
    if (reply_plan_ok == 0) return 13;
    if (recipient_ok == 0) return 14;
    if (public_form_attached == 0) return 15;
    if (public_packet_ok == 0) return 16;
    if (lease_ok == 0) return 17;
    return 0;
}

static int yyyymmdd_valid(i64 d) {
    if (d < 20000101L || d > 21001231L) return 0;
    i64 mm = (d % 10000L) / 100L;
    i64 dd = d % 100L;
    return mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31;
}

static i64 tender_expiry_core(i64 today, i64 deadline, i64 valid_until) {
    if (!yyyymmdd_valid(today) || !yyyymmdd_valid(deadline) || !yyyymmdd_valid(valid_until)) {
        return -1;
    }
    if (today > deadline) return 1;
    if (valid_until < deadline) return 2;
    return 0;
}

/* ---- Exact ABI wrappers matching tender-offer-authority.gs short-buffer guards ---- */

static i64 tender_check_price_code(const i64 *v, i64 len) {
    if (len < 13) return -1;
    return tender_check_price_core(
        v[0], v[1], v[2], v[3], v[4], v[5], v[6],
        v[7], v[8], v[9], v[10], v[11], v[12]
    );
}

static i64 tender_validate_send_code(const i64 *v, i64 len) {
    if (len < 10) return -1;
    return tender_validate_send_core(
        v[0], v[1], v[2], v[3], v[4],
        v[5], v[6], v[7], v[8], v[9]
    );
}

static i64 tender_expiry_code(const i64 *v, i64 len) {
    if (len < 3) return -1;
    return tender_expiry_core(v[0], v[1], v[2]);
}

/* ---- Test suites (33 parity + 12 negative fail-closed guards = 45 total) ---- */

typedef struct {
    const char *name;
    i64 len;
    i64 args[13];
    i64 expect;
} PriceCase;

typedef struct {
    const char *name;
    i64 len;
    i64 args[10];
    i64 expect;
} SendCase;

typedef struct {
    const char *name;
    i64 len;
    i64 args[3];
    i64 expect;
} ExpiryCase;

static const PriceCase PRICE_CASES[20] = {
    { "V1 exact allow",                 13, {1,0,1,1,1,1,1,0,1,1,1,150000,150000}, 0 },
    { "V1 exact non-RUB_TON unit",      13, {1,0,1,1,1,1,1,0,2,1,1,85000,85000},   0 },
    { "V2 grid exact allow",            13, {1,0,1,1,1,1,1,1,1,1,1,123456,123456}, 0 },
    { "V2 grid +0.01 tol allow",        13, {1,0,1,1,1,1,1,1,1,1,1,123456,123457}, 0 },
    { "V2 grid -0.01 tol allow",        13, {1,0,1,1,1,1,1,1,1,1,1,123456,123455}, 0 },
    { "V2 grid +0.02 drift denied",     13, {1,0,1,1,1,1,1,1,1,1,1,123456,123458}, 9 },
    { "V1 +0.01 drift denied",          13, {1,0,1,1,1,1,1,0,1,1,1,150000,150001}, 9 },
    { "wrong purpose denied",           13, {0,0,1,1,1,1,1,0,1,1,1,150000,150000}, 1 },
    { "invalidated denied",             13, {1,1,1,1,1,1,1,0,1,1,1,150000,150000}, 1 },
    { "non-ROAD mode denied",           13, {1,0,0,1,1,1,1,0,1,1,1,150000,150000}, 1 },
    { "non-bootstrap state denied",     13, {1,0,1,0,1,1,1,0,1,1,1,150000,150000}, 1 },
    { "wrong manager denied",           13, {1,0,1,1,0,1,1,0,1,1,1,150000,150000}, 2 },
    { "proof changed denied",           13, {1,0,1,1,1,0,1,0,1,1,1,150000,150000}, 3 },
    { "opportunity mismatch",           13, {1,0,1,1,1,1,0,0,1,1,1,150000,150000}, 4 },
    { "V2 grid unit != RUB_TON",        13, {1,0,1,1,1,1,1,1,2,1,1,123456,123456}, 5 },
    { "V1 unit mismatch",               13, {1,0,1,1,1,1,1,0,0,1,1,150000,150000}, 6 },
    { "currency mismatch",              13, {1,0,1,1,1,1,1,0,1,0,1,150000,150000}, 7 },
    { "tax mode invalid",               13, {1,0,1,1,1,1,1,0,1,1,0,150000,150000}, 7 },
    { "supplied rate zero invalid",     13, {1,0,1,1,1,1,1,0,1,1,1,150000,0},      8 },
    { "supplied rate negative invalid", 13, {1,0,1,1,1,1,1,0,1,1,1,150000,-100},   8 },
};

static const SendCase SEND_CASES[9] = {
    { "send allow all ok",          10, {0,1,1,1,1,1,1,1,1,0},  0 },
    { "send propagate price err 3", 10, {3,1,1,1,1,1,1,1,1,0},  3 },
    { "send propagate price err 9", 10, {9,1,1,1,1,1,1,1,1,0},  9 },
    { "send missing mail context",  10, {0,0,1,1,1,1,1,1,1,0}, 10 },
    { "send reply source mismatch", 10, {0,1,0,1,1,1,1,1,1,0}, 11 },
    { "send case mismatch",         10, {0,1,1,0,1,1,1,1,1,0}, 12 },
    { "send reply plan unavail",    10, {0,1,1,1,0,1,1,1,1,0}, 13 },
    { "send recipient changed",     10, {0,1,1,1,1,0,1,1,1,0}, 14 },
    { "send public form missing",   10, {0,1,1,1,1,1,0,1,1,0}, 15 },
};

static const ExpiryCase EXPIRY_CASES[4] = {
    { "valid same day deadline",    3, {20261223, 20261223, 20261223}, 0 },
    { "valid future deadline",      3, {20261223, 20261230, 20270115}, 0 },
    { "deadline passed",            3, {20261224, 20261223, 20270115}, 1 },
    { "validity before submission", 3, {20261223, 20261230, 20261229}, 2 },
};

static int run_negative_guards(i64 *passed, i64 *failed) {
    static const SendCase sguards[5] = {
        { "deny price_check send bypass",  10, {0,1,1,1,1,1,1,1,1,1}, 18 },
        { "deny non-binding flag override",10, {0,1,1,1,1,1,1,1,1,2}, 19 },
        { "deny invalid lease",            10, {0,1,1,1,1,1,1,1,0,0}, 17 },
        { "invalid override code",         10, {0,1,1,1,1,1,1,1,1,9}, -1 },
        { "short buffer send",              3, {0,1,1,0,0,0,0,0,0,0}, -1 },
    };
    static const PriceCase pguards[4] = {
        { "invalid bool purpose_ok",   13, {2,0,1,1,1,1,1,0,1,1,1,150000,150000},     -1 },
        { "invalid unit_code",         13, {1,0,1,1,1,1,1,0,5,1,1,150000,150000},     -1 },
        { "expected rate exceeds cap", 13, {1,0,1,1,1,1,1,0,1,1,1,1000000001,150000},  8 },
        { "short buffer price",         3, {1,0,1,0,0,0,0,0,0,0,0,0,0},               -1 },
    };
    static const ExpiryCase eguards[3] = {
        { "invalid expiry month 13", 3, {20261301, 20261230, 20270115}, -1 },
        { "invalid expiry day 00",   3, {20261200, 20261230, 20270115}, -1 },
        { "short buffer expiry",     2, {20261223, 20261230, 0},        -1 },
    };
    /* Also include public packet changed (case 10 from original suite) */
    i64 pkt_args[10] = {0,1,1,1,1,1,1,0,1,0};
    if (tender_validate_send_code(pkt_args, 10) == 16) (*passed)++; else (*failed)++;

    for (int i = 0; i < 5; i++) {
        i64 got = tender_validate_send_code(sguards[i].args, sguards[i].len);
        if (got == sguards[i].expect) (*passed)++; else (*failed)++;
    }
    for (int i = 0; i < 4; i++) {
        i64 got = tender_check_price_code(pguards[i].args, pguards[i].len);
        if (got == pguards[i].expect) (*passed)++; else (*failed)++;
    }
    for (int i = 0; i < 3; i++) {
        i64 got = tender_expiry_code(eguards[i].args, eguards[i].len);
        if (got == eguards[i].expect) (*passed)++; else (*failed)++;
    }
    return (*failed == 0) ? 0 : 1;
}

static void emit_kv_i64(Arena *a, const char *k, i64 v, int comma) {
    (void)gs_json_emit_kv_i64(a, (const u8 *)k, gs_cstr_len(k), v);
    if (comma) (void)gs_arena_append_u8(a, ',');
}

static void emit_kv_str(Arena *a, const char *k, const char *v, int comma) {
    (void)gs_json_emit_kv_str(a, (const u8 *)k, gs_cstr_len(k), (const u8 *)v, gs_cstr_len(v));
    if (comma) (void)gs_arena_append_u8(a, ',');
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--eval")) {
        if (argc < 3) {
            write_cstr(2, "ERR missing eval target\n");
            return 2;
        }
        i64 vals[16];
        i64 n = 0;
        for (i64 i = 3; i < argc && n < 16; i++) {
            if (!parse_i64(argv[i], &vals[n])) {
                write_cstr(2, "ERR invalid integer\n");
                return 2;
            }
            n++;
        }
        if (str_eq(argv[2], "price")) {
            write_i64_line(1, tender_check_price_code(vals, n));
            return 0;
        } else if (str_eq(argv[2], "send")) {
            write_i64_line(1, tender_validate_send_code(vals, n));
            return 0;
        } else if (str_eq(argv[2], "expiry")) {
            write_i64_line(1, tender_expiry_code(vals, n));
            return 0;
        }
        write_cstr(2, "ERR unknown eval target\n");
        return 2;
    }

    if (argc >= 2 && str_eq(argv[1], "--self-test-negative")) {
        i64 gpass = 0, gfail = 0;
        int rc = run_negative_guards(&gpass, &gfail);
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        (void)gs_arena_append_cstr(&g_out, "NEGATIVE_GUARDS passed=");
        (void)gs_arena_append_i64_dec(&g_out, gpass);
        (void)gs_arena_append_cstr(&g_out, " failed=");
        (void)gs_arena_append_i64_dec(&g_out, gfail);
        (void)gs_arena_append_u8(&g_out, '\n');
        (void)gs_sys_write_all(1, g_out.base, g_out.pos);
        return rc;
    }

    int want_json = (argc >= 2 && str_eq(argv[1], "--json"));
    i64 price_pass = 0, send_pass = 0, expiry_pass = 0;
    i64 guard_pass = 0, failed = 0;

    for (int i = 0; i < 20; i++) {
        if (tender_check_price_code(PRICE_CASES[i].args, PRICE_CASES[i].len) == PRICE_CASES[i].expect)
            price_pass++;
        else
            failed++;
    }
    for (int i = 0; i < 9; i++) {
        if (tender_validate_send_code(SEND_CASES[i].args, SEND_CASES[i].len) == SEND_CASES[i].expect)
            send_pass++;
        else
            failed++;
    }
    for (int i = 0; i < 4; i++) {
        if (tender_expiry_code(EXPIRY_CASES[i].args, EXPIRY_CASES[i].len) == EXPIRY_CASES[i].expect)
            expiry_pass++;
        else
            failed++;
    }
    (void)run_negative_guards(&guard_pass, &failed);

    i64 parity_pass = price_pass + send_pass + expiry_pass;
    i64 total_pass = parity_pass + guard_pass;

    /* Compute deterministic SHA-256 digest over test summary signature */
    static const char SIG[] = "tender-offer-authority-zero-libc-v1:price20:send9:expiry4:guards13";
    u8 digest[32];
    u8 hex[65];
    gs_sha256((const u8 *)SIG, gs_cstr_len(SIG), digest);
    gs_hex_encode(digest, 32, hex);
    hex[64] = 0;

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));

    if (want_json) {
        (void)gs_arena_append_u8(&g_out, '{');
        emit_kv_str(&g_out, "module", "tender-offer-authority", 1);
        emit_kv_str(&g_out, "status", failed == 0 ? "PASS" : "FAIL", 1);
        emit_kv_i64(&g_out, "price_passed", price_pass, 1);
        emit_kv_i64(&g_out, "send_passed", send_pass, 1);
        emit_kv_i64(&g_out, "expiry_passed", expiry_pass, 1);
        emit_kv_i64(&g_out, "parity_passed", parity_pass, 1);
        emit_kv_i64(&g_out, "guards_passed", guard_pass, 1);
        emit_kv_i64(&g_out, "total_passed", total_pass, 1);
        emit_kv_i64(&g_out, "failed", failed, 1);
        emit_kv_str(&g_out, "suite_sha256", (const char *)hex, 0);
        (void)gs_arena_append_u8(&g_out, '}');
        if (gs_json_validate_strict(g_out.base, g_out.pos, &g_jscratch) != 0) {
            write_cstr(2, "ERR strict JSON validation failed\n");
            return 3;
        }
        (void)gs_arena_append_u8(&g_out, '\n');
    } else {
        (void)gs_arena_append_cstr(&g_out, "OM_VERIFY_TENDER_OFFER_AUTHORITY ");
        (void)gs_arena_append_cstr(&g_out, failed == 0 ? "PASS" : "FAIL");
        (void)gs_arena_append_cstr(&g_out, " parity=");
        (void)gs_arena_append_i64_dec(&g_out, parity_pass);
        (void)gs_arena_append_cstr(&g_out, "/33 guards=");
        (void)gs_arena_append_i64_dec(&g_out, guard_pass);
        (void)gs_arena_append_cstr(&g_out, "/13 total=");
        (void)gs_arena_append_i64_dec(&g_out, total_pass);
        (void)gs_arena_append_cstr(&g_out, " failed=");
        (void)gs_arena_append_i64_dec(&g_out, failed);
        (void)gs_arena_append_u8(&g_out, '\n');
    }
    (void)gs_sys_write_all(1, g_out.base, g_out.pos);
    return failed == 0 ? 0 : 1;
}

/* Raw Linux x86-64 _start trampoline (no CRT, no libc) */
__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "    mov (%rsp), %rdi\n"
    "    lea 8(%rsp), %rsi\n"
    "    and $-16, %rsp\n"
    "    call gs_main\n"
    "    mov %rax, %rdi\n"
    "    call gs_sys_exit_group\n"
);
