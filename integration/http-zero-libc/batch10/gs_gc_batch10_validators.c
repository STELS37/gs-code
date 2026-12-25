/*
 * gs_gc_batch10_validators.c — Standalone zero-libc ELF64 replacement for:
 *   1. dispute-http-errors.gs       (dispute_runtime_http_status)
 *   2. asset-network.gs             (wallet_legacy_chain_present, is_internal_ledger_gusd)
 *   3. finance-technical-preflight.gs (finance_rail_preflight_mask, finance_preflight_all_ready)
 *
 * Links /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_fs.s and gs_rt_arena.s.
 * No libc, no dynamic linker, no heap allocation.
 */

typedef unsigned long  u64;
typedef unsigned int   u32;
typedef unsigned char  u8;
typedef long           i64;

/* Raw Linux x86_64 syscalls */
static inline i64 sys_write(int fd, const void *buf, u64 len) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(1), "D"(fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static inline __attribute__((noreturn)) void sys_exit(int code) {
    __asm__ volatile(
        "syscall"
        :
        : "a"(60), "D"(code)
        : "rcx", "r11", "memory"
    );
    __builtin_unreachable();
}

/* Minimal string helpers */
static u64 cstr_len(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int cstr_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static int cstr_starts_with(const char *s, const char *prefix) {
    while (*prefix) {
        if (*s != *prefix) return 0;
        s++;
        prefix++;
    }
    return 1;
}

static void write_str(int fd, const char *s) {
    (void)sys_write(fd, s, cstr_len(s));
}

static void write_i64(int fd, i64 v) {
    char buf[32];
    int i = 0;
    u64 mag;
    if (v < 0) {
        buf[i++] = '-';
        mag = (u64)(-(v + 1)) + 1ULL;
    } else {
        mag = (u64)v;
    }
    char rev[24];
    int r = 0;
    if (mag == 0) {
        rev[r++] = '0';
    } else {
        while (mag > 0) {
            rev[r++] = (char)('0' + (mag % 10ULL));
            mag /= 10ULL;
        }
    }
    while (r > 0) buf[i++] = rev[--r];
    (void)sys_write(fd, buf, (u64)i);
}

static int parse_i64_strict(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    u64 i = 0;
    if (s[0] == '-') {
        neg = 1;
        i = 1;
    } else if (s[0] == '+') {
        i = 1;
    }
    if (!s[i]) return 0;
    u64 acc = 0;
    u64 limit = neg ? (1ULL << 63) : ((1ULL << 63) - 1ULL);
    while (s[i]) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 d = (u64)(s[i] - '0');
        if (acc > (limit - d) / 10ULL) return 0;
        acc = acc * 10ULL + d;
        i++;
    }
    if (neg) {
        if (acc == (1ULL << 63)) {
            *out = (i64)(1ULL << 63);
        } else {
            *out = -(i64)acc;
        }
    } else {
        *out = (i64)acc;
    }
    return 1;
}

/* =====================================================================
 * 1. dispute-http-errors.gs
 *    Fail-closed: unknown runtime codes MUST return 500.
 * ===================================================================== */
static int is_dispute_500_override(const char *code) {
    if (cstr_starts_with(code, "CORRUPT_")) return 1;
    if (cstr_eq(code, "OUTCOME_REPLAY_MISMATCH")) return 1;
    if (cstr_eq(code, "TRANSACTION_REQUIRED")) return 1;
    return 0;
}

static int is_dispute_invalid(const char *code) {
    return cstr_starts_with(code, "INVALID_");
}

static const char *const k_reviewed_conflicts[] = {
    "APPEAL_ALREADY_RECORDED",
    "APPEAL_LIMIT_REACHED",
    "APPEAL_PANEL_TOO_SMALL",
    "APPEAL_REQUIRED",
    "APPEAL_WINDOW_CLOSED",
    "APPELLANT_NOT_PARTICIPANT",
    "CASE_BINDING_MISMATCH",
    "CASE_NOT_FOUND",
    "CASE_NOT_IN_JURY",
    "CASE_PHASE_CONFLICT",
    "CASE_VERSION_CONFLICT",
    "COMMITMENT_ALREADY_RECORDED",
    "COMMITMENT_MISMATCH",
    "COMMIT_PHASE_CLOSED",
    "DECISION_CONTEXT_MISMATCH",
    "DECISION_NOT_DERIVABLE",
    "EVENT_TIME_REGRESSION",
    "EVENT_TOO_LARGE",
    "FACTS_CONTEXT_MISMATCH",
    "FINAL_REPLAY_MISMATCH",
    "JURY_NOT_SETTLEMENT_READY",
    "MISSING_COMMITMENT",
    "NON_PANEL_JUROR",
    "OBJECTION_ALREADY_RECORDED",
    "OBJECTION_WINDOW_CLOSED",
    "OBJECTOR_NOT_PARTICIPANT",
    "OPERATION_KEY_CONFLICT",
    "OUTCOME_NOT_APPEALABLE",
    "PRELIMINARY_CONFLICT",
    "PRELIMINARY_NOT_FOUND",
    "PREVIOUS_ROUND_NOT_TERMINAL",
    "PRIOR_JURORS_INVALID",
    "PRIOR_JURORS_MISMATCH",
    "REVEAL_ALREADY_RECORDED",
    "REVEAL_PHASE_CLOSED",
    "REVEAL_PHASE_NOT_OPEN",
    "ROUND_CONFLICT",
    "ROUND_NOT_FOUND",
    "ROUND_SEQUENCE_INVALID",
    "ROUND_SUPERSEDED",
    "ROUND_TERMINAL",
    "RULE_NOT_SETTLEMENT_READY",
    "SELECTION_TOO_LARGE",
    "STALE_NEW_PRELIMINARY",
    "STALE_SELECTION_SNAPSHOT",
    (const char *)0
};

static int is_dispute_reviewed_conflict(const char *code) {
    for (int i = 0; k_reviewed_conflicts[i]; i++) {
        if (cstr_eq(code, k_reviewed_conflicts[i])) return 1;
    }
    return 0;
}

static int dispute_runtime_http_status(const char *code) {
    if (is_dispute_500_override(code)) return 500;
    if (is_dispute_invalid(code)) return 400;
    if (is_dispute_reviewed_conflict(code)) return 409;
    return 500;
}

/* =====================================================================
 * 2. asset-network.gs
 *    Exact JS Unicode whitespace scan over UTF-8 input.
 * ===================================================================== */
static int is_js_ws(u32 c) {
    return (c >= 9 && c <= 13) || c == 32 || c == 160 || c == 5760 ||
           (c >= 8192 && c <= 8202) || c == 8232 || c == 8233 ||
           c == 8239 || c == 8287 || c == 12288 || c == 65279;
}

static int has_non_ws_utf8(const char *s) {
    const u8 *p = (const u8 *)s;
    while (*p) {
        u32 cp = 0;
        if (p[0] < 0x80) {
            cp = p[0];
            p += 1;
        } else if ((p[0] & 0xE0) == 0xC0 && (p[1] & 0xC0) == 0x80) {
            cp = ((u32)(p[0] & 0x1F) << 6) | (u32)(p[1] & 0x3F);
            p += 2;
        } else if ((p[0] & 0xF0) == 0xE0 && (p[1] & 0xC0) == 0x80 && (p[2] & 0xC0) == 0x80) {
            cp = ((u32)(p[0] & 0x0F) << 12) | ((u32)(p[1] & 0x3F) << 6) | (u32)(p[2] & 0x3F);
            p += 3;
        } else if ((p[0] & 0xF8) == 0xF0 && (p[1] & 0xC0) == 0x80 &&
                   (p[2] & 0xC0) == 0x80 && (p[3] & 0xC0) == 0x80) {
            cp = ((u32)(p[0] & 0x07) << 18) | ((u32)(p[1] & 0x3F) << 12) |
                 ((u32)(p[2] & 0x3F) << 6) | (u32)(p[3] & 0x3F);
            p += 4;
        } else {
            return 1; /* invalid UTF-8 byte is non-ws */
        }
        if (!is_js_ws(cp)) return 1;
    }
    return 0;
}

static int wallet_legacy_chain_present(const char *asset_id, const char *legacy_chain, i64 has_legacy) {
    if (cstr_eq(asset_id, "GUSD")) return 0;
    return (has_legacy != 0 && has_non_ws_utf8(legacy_chain)) ? 1 : 0;
}

static int is_internal_ledger_gusd(const char *asset_id, const char *legacy_chain, i64 has_legacy) {
    return (cstr_eq(asset_id, "GUSD") &&
            wallet_legacy_chain_present(asset_id, legacy_chain, has_legacy) == 0) ? 1 : 0;
}

/* =====================================================================
 * 3. finance-technical-preflight.gs
 * ===================================================================== */
static i64 rail_mask_core(
    i64 present,
    i64 configured,
    i64 rpc_ready,
    i64 signer_ready,
    i64 watcher_ready,
    i64 gas_ready,
    i64 assets_ready,
    i64 backup_ready,
    i64 has_reason
) {
    if (present != 1) return 1;
    return (configured == 1 ? 0 : 2)
         + (rpc_ready == 1 ? 0 : 4)
         + (signer_ready == 1 ? 0 : 8)
         + (watcher_ready == 1 ? 0 : 16)
         + (gas_ready == 1 ? 0 : 32)
         + (assets_ready == 1 ? 0 : 64)
         + (backup_ready == 1 ? 0 : 128)
         + (has_reason == 0 ? 0 : 256);
}

static int usage_err(void) {
    write_str(2, "ERR_ARGS\n");
    return 2;
}

int c_main(int argc, char **argv) {
    if (argc < 2) return usage_err();
    const char *cmd = argv[1];

    /* dispute-status <code> */
    if (cstr_eq(cmd, "dispute-status")) {
        if (argc != 3) return usage_err();
        write_i64(1, dispute_runtime_http_status(argv[2]));
        write_str(1, "\n");
        return 0;
    }

    /* asset-legacy-present <asset_id> <legacy_chain> <has_legacy> */
    if (cstr_eq(cmd, "asset-legacy-present")) {
        if (argc != 5) return usage_err();
        i64 has_legacy = 0;
        if (!parse_i64_strict(argv[4], &has_legacy)) return usage_err();
        write_i64(1, wallet_legacy_chain_present(argv[2], argv[3], has_legacy));
        write_str(1, "\n");
        return 0;
    }

    /* asset-internal-gusd <asset_id> <legacy_chain> <has_legacy> */
    if (cstr_eq(cmd, "asset-internal-gusd")) {
        if (argc != 5) return usage_err();
        i64 has_legacy = 0;
        if (!parse_i64_strict(argv[4], &has_legacy)) return usage_err();
        write_i64(1, is_internal_ledger_gusd(argv[2], argv[3], has_legacy));
        write_str(1, "\n");
        return 0;
    }

    /* rail-mask <present> <configured> <rpc> <signer> <watcher> <gas> <assets> <backup> <has_reason> */
    if (cstr_eq(cmd, "rail-mask")) {
        if (argc != 11) return usage_err();
        i64 v[9];
        for (int i = 0; i < 9; i++) {
            if (!parse_i64_strict(argv[2 + i], &v[i])) return usage_err();
        }
        i64 m = rail_mask_core(v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8]);
        write_i64(1, m);
        write_str(1, "\n");
        return 0;
    }

    /* preflight-all <n> [9*n ints] */
    if (cstr_eq(cmd, "preflight-all")) {
        if (argc < 3) return usage_err();
        i64 n = 0;
        if (!parse_i64_strict(argv[2], &n)) return usage_err();
        if (n < 0 || n > 4) {
            write_str(1, "-1\n");
            return 0;
        }
        if (n == 0) {
            write_str(1, "1\n");
            return 0;
        }
        if (argc != 3 + (int)(n * 9)) return usage_err();
        int ok = 1;
        for (i64 r = 0; r < n; r++) {
            i64 v[9];
            for (int i = 0; i < 9; i++) {
                if (!parse_i64_strict(argv[3 + (int)(r * 9) + i], &v[i])) return usage_err();
            }
            if (rail_mask_core(v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8]) != 0) {
                ok = 0;
            }
        }
        write_i64(1, ok);
        write_str(1, "\n");
        return 0;
    }

    write_str(2, "ERR_UNKNOWN_CMD\n");
    return 2;
}

__attribute__((naked, noreturn)) void _start(void) {
    __asm__ volatile(
        "xor %%rbp, %%rbp\n"
        "mov (%%rsp), %%rdi\n"
        "lea 8(%%rsp), %%rsi\n"
        "and $-16, %%rsp\n"
        "call c_main\n"
        "mov %%eax, %%edi\n"
        "mov $60, %%eax\n"
        "syscall\n"
        ::: "memory"
    );
}
