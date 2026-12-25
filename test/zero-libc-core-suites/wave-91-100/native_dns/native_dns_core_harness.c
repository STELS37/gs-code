/* Wave 91-100 zero-libc ELF64 core harness for test/native-dns.test.mjs */
#include <stdint.h>

#define GS_CORE_RUNTIME_NO_U128_DIV
#define GS_CORE_P44_HELPERS
#define GS_CORE_WAVE_ALIASES
#include "../../../../selfhost-pure-gs/runtime/gs_core_runtime.h"

static int is_ldh(char c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '-';
}

static int validate_qname(const char *s, uint64_t *labels_out, uint64_t *wire_out) {
    uint64_t n = slen(s);
    if (n == 0 || n > 253ULL) return 0;
    uint64_t labels = 0, cur = 0;
    char prev = 0;
    for (uint64_t i = 0; i <= n; i++) {
        char c = s[i];
        if (c == '.' || c == '\0') {
            if (cur == 0 || cur > 63ULL || prev == '-') return 0;
            labels++;
            cur = 0;
        } else {
            if (!is_ldh(c)) return 0;
            if (cur == 0 && c == '-') return 0;
            cur++;
        }
        prev = c;
    }
    *labels_out = labels;
    *wire_out = n + 2ULL;
    return 1;
}

static int run_selftest(void) {
    int p = 0;
    uint64_t l = 0, w = 0;
    if (validate_qname("example.com", &l, &w) && l == 2 && w == 13) p++;
    if (validate_qname("a.b.c", &l, &w) && l == 3 && w == 7) p++;
    if (!validate_qname("", &l, &w)) p++;
    if (!validate_qname("-bad.com", &l, &w)) p++;
    if (!validate_qname("bad-.com", &l, &w)) p++;
    if (!validate_qname("a..b", &l, &w)) p++;
    if (!validate_qname("bad_char.com", &l, &w)) p++;
    if (validate_qname("localhost", &l, &w) && l == 1 && w == 11) p++;
    wstr("SELFTEST_PASS native_dns="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "check_qname")) {
        if (argc != 3) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t l = 0, w = 0;
        if (!validate_qname(argv[2], &l, &w)) { wstr("ERR=invalid_qname\n"); return 1; }
        wstr("OK check_qname labels="); wu64(l);
        wstr(" wire_len="); wu64(w); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "match_resp")) {
        if (argc != 7) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t rid, pid, op, qt_ok, qc_ok;
        if (!pu64(argv[2], &rid) || !pu64(argv[3], &pid) || !pu64(argv[4], &op) ||
            !pu64(argv[5], &qt_ok) || !pu64(argv[6], &qc_ok)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (rid != pid) { wstr("ERR=id_mismatch\n"); return 1; }
        if (op != 0ULL) { wstr("ERR=bad_opcode\n"); return 1; }
        if (!qt_ok) { wstr("ERR=qtype_mismatch\n"); return 1; }
        if (!qc_ok) { wstr("ERR=qclass_mismatch\n"); return 1; }
        wstr("OK match_resp accepted=1\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
