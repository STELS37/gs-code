/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-dispute-http-errors.mjs
 * Mirrors /srv/projects/green_chat/server/src/core/dispute_http_errors.ts (45 reviewed cases)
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
static int starts_with(const char *s, const char *p) {
    while (*p) { if (*s != *p) return 0; s++; p++; } return 1;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }
static void write_u64(int fd, uint64_t v) {
    char buf[24]; size_t n = 0;
    if (v == 0) buf[n++] = '0';
    else { char t[24]; size_t k = 0; while (v > 0) { t[k++] = (char)('0' + (v % 10u)); v /= 10u; } while (k > 0) buf[n++] = t[--k]; }
    sc3(SYS_write, fd, (long)buf, (long)n);
}

static const char *const REVIEWED_409[45] = {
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
};

static int dispute_http_status(const char *code) {
    if (!code) return 500;
    if (starts_with(code, "CORRUPT_") || my_streq(code, "OUTCOME_REPLAY_MISMATCH") || my_streq(code, "TRANSACTION_REQUIRED"))
        return 500;
    if (starts_with(code, "INVALID_")) return 400;
    for (int i = 0; i < 45; i++) {
        if (my_streq(code, REVIEWED_409[i])) return 409;
    }
    return 500;
}

static int run_selftest(void) {
    int ok = 0;
    if (dispute_http_status("CORRUPT_STATE") == 500) ok++;
    if (dispute_http_status("OUTCOME_REPLAY_MISMATCH") == 500) ok++;
    if (dispute_http_status("TRANSACTION_REQUIRED") == 500) ok++;
    if (dispute_http_status("INVALID_CASE_ID") == 400) ok++;
    if (dispute_http_status("CASE_NOT_FOUND") == 409) ok++;
    if (dispute_http_status("STALE_SELECTION_SNAPSHOT") == 409) ok++;
    if (dispute_http_status("UNKNOWN_CODE") == 500) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--status")) {
        if (argc != 3) return 2;
        write_u64(1, (uint64_t)dispute_http_status(argv[2]));
        write_str(1, "\n");
        return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
