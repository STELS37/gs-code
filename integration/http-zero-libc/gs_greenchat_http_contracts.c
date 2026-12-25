/*
 * gs_greenchat_http_contracts.c — Standalone zero-libc ELF64 replacement for
 * GreenChat pure-logic HTTP & ledger-bounds validators:
 *   1. dispute_http_errors.ts (45 reviewed 409 codes + CORRUPT_/INVALID_ rules)
 *   2. ledger-bounds.gs (is_purchase_money_amount, is_safe_positive_sqlite_rowid)
 *
 * Links selfhost-pure-gs/runtime/gs_rt_fs.s and gs_rt_arena.s.
 * No libc, no dynamic linker, no heap allocations.
 */

typedef unsigned char      u8;
typedef signed long long   i64;
typedef unsigned long long u64;

extern long gs_sys_write_all(long fd, const void *buf, unsigned long count);
extern void gs_arena_init(void *a, void *buf, unsigned long cap);
extern void gs_arena_append_cstr(void *a, const char *s);
extern void gs_arena_append_u64_dec(void *a, unsigned long val);

#define OUT_CAP 4096
#define I64_MAX 9223372036854775807LL
#define JS_MAX_SAFE_INT 9007199254740991LL

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} GsArena;

static u8 g_out[OUT_CAP];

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

static const char *const k_dispute_409[] = {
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
    0
};

static int dispute_http_status(const char *code) {
    if (!code) return 500;
    if (cstr_starts_with(code, "CORRUPT_") ||
        cstr_eq(code, "OUTCOME_REPLAY_MISMATCH") ||
        cstr_eq(code, "TRANSACTION_REQUIRED")) {
        return 500;
    }
    if (cstr_starts_with(code, "INVALID_")) {
        return 400;
    }
    for (int i = 0; k_dispute_409[i] != 0; i++) {
        if (cstr_eq(code, k_dispute_409[i])) {
            return 409;
        }
    }
    return 500;
}

static int parse_i64_strict(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    }
    if (!*s) return 0;
    u64 limit = neg ? ((u64)I64_MAX + 1ULL) : (u64)I64_MAX;
    u64 v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        u64 d = (u64)(*s - '0');
        if (v > (limit - d) / 10ULL) return 0;
        v = v * 10ULL + d;
        s++;
    }
    if (neg) {
        if (v == (u64)I64_MAX + 1ULL) {
            *out = (-I64_MAX - 1LL);
        } else {
            *out = -(i64)v;
        }
    } else {
        *out = (i64)v;
    }
    return 1;
}

int main_entry(int argc, char **argv) {
    GsArena a;
    gs_arena_init(&a, g_out, OUT_CAP);

    if (argc < 3) {
        gs_arena_append_cstr(&a, "{\"error\":\"missing_command_or_arg\"}\n");
        gs_sys_write_all(1, g_out, a.pos);
        return 2;
    }

    const char *cmd = argv[1];
    const char *arg = argv[2];

    if (cstr_eq(cmd, "dispute-status")) {
        int status = dispute_http_status(arg);
        gs_arena_append_cstr(&a, "{\"status\":");
        gs_arena_append_u64_dec(&a, (u64)status);
        gs_arena_append_cstr(&a, "}\n");
        gs_sys_write_all(1, g_out, a.pos);
        return 0;
    }

    if (cstr_eq(cmd, "is-purchase-money")) {
        i64 v = 0;
        int ok = 0;
        if (parse_i64_strict(arg, &v) && v > 0 && v <= I64_MAX) {
            ok = 1;
        }
        gs_arena_append_cstr(&a, "{\"ok\":");
        gs_arena_append_u64_dec(&a, (u64)ok);
        gs_arena_append_cstr(&a, "}\n");
        gs_sys_write_all(1, g_out, a.pos);
        return 0;
    }

    if (cstr_eq(cmd, "is-safe-rowid")) {
        i64 v = 0;
        int ok = 0;
        if (parse_i64_strict(arg, &v) && v >= 1 && v <= JS_MAX_SAFE_INT) {
            ok = 1;
        }
        gs_arena_append_cstr(&a, "{\"ok\":");
        gs_arena_append_u64_dec(&a, (u64)ok);
        gs_arena_append_cstr(&a, "}\n");
        gs_sys_write_all(1, g_out, a.pos);
        return 0;
    }

    gs_arena_append_cstr(&a, "{\"error\":\"unknown_command\"}\n");
    gs_sys_write_all(1, g_out, a.pos);
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "xor %%rbp, %%rbp\n\t"
        "mov (%%rsp), %%edi\n\t"
        "lea 8(%%rsp), %%rsi\n\t"
        "and $-16, %%rsp\n\t"
        "call main_entry\n\t"
        "mov %%eax, %%edi\n\t"
        "mov $60, %%eax\n\t"
        "syscall\n\t"
        :
        :
        : "memory"
    );
}
