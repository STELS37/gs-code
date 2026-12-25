/*
 * Standalone zero-libc ELF64 kernel for GreenChat dispute_http_errors.ts
 * (batch47 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/dispute-http-errors.gs.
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
static int starts_with(const char *s, const char *pfx) {
    for (u64 i = 0; pfx[i]; i++) {
        if (s[i] == '\0' || s[i] != pfx[i]) return 0;
    }
    return 1;
}

static const char *const CONFLICT_CODES[] = {
    "APPEAL_ALREADY_RECORDED", "APPEAL_LIMIT_REACHED", "APPEAL_PANEL_TOO_SMALL",
    "APPEAL_REQUIRED", "APPEAL_WINDOW_CLOSED", "APPELLANT_NOT_PARTICIPANT",
    "CASE_BINDING_MISMATCH", "CASE_NOT_FOUND", "CASE_NOT_IN_JURY",
    "CASE_PHASE_CONFLICT", "CASE_VERSION_CONFLICT", "COMMITMENT_ALREADY_RECORDED",
    "COMMITMENT_MISMATCH", "COMMIT_PHASE_CLOSED", "DECISION_CONTEXT_MISMATCH",
    "DECISION_NOT_DERIVABLE", "EVENT_TIME_REGRESSION", "EVENT_TOO_LARGE",
    "FACTS_CONTEXT_MISMATCH", "FINAL_REPLAY_MISMATCH", "JURY_NOT_SETTLEMENT_READY",
    "MISSING_COMMITMENT", "NON_PANEL_JUROR", "OBJECTION_ALREADY_RECORDED",
    "OBJECTION_WINDOW_CLOSED", "OBJECTOR_NOT_PARTICIPANT", "OPERATION_KEY_CONFLICT",
    "OUTCOME_NOT_APPEALABLE", "PRELIMINARY_CONFLICT", "PRELIMINARY_NOT_FOUND",
    "PREVIOUS_ROUND_NOT_TERMINAL", "PRIOR_JURORS_INVALID", "PRIOR_JURORS_MISMATCH",
    "REVEAL_ALREADY_RECORDED", "REVEAL_PHASE_CLOSED", "REVEAL_PHASE_NOT_OPEN",
    "ROUND_CONFLICT", "ROUND_NOT_FOUND", "ROUND_SEQUENCE_INVALID",
    "ROUND_SUPERSEDED", "ROUND_TERMINAL", "RULE_NOT_SETTLEMENT_READY",
    "SELECTION_TOO_LARGE", "STALE_NEW_PRELIMINARY", "STALE_SELECTION_SNAPSHOT",
    (const char *)0
};

static int dispute_http_status(const char *code) {
    if (starts_with(code, "CORRUPT_") ||
        streq(code, "OUTCOME_REPLAY_MISMATCH") ||
        streq(code, "TRANSACTION_REQUIRED")) {
        return 500;
    }
    if (starts_with(code, "INVALID_")) return 400;
    for (int i = 0; CONFLICT_CODES[i]; i++) {
        if (streq(code, CONFLICT_CODES[i])) return 409;
    }
    return 500;
}

static int run_selftest(void) {
    if (dispute_http_status("CORRUPT_STATE") != 500) return 1;
    if (dispute_http_status("INVALID_INPUT") != 400) return 1;
    if (dispute_http_status("CASE_NOT_FOUND") != 409) return 1;
    if (dispute_http_status("UNKNOWN_BOOM") != 500) return 1;
    out_str("SELFTEST_OK=4/4\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 3 && streq(argv[1], "status")) {
        int st = dispute_http_status(argv[2]);
        out_u64((u64)st); out_str("\n");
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
