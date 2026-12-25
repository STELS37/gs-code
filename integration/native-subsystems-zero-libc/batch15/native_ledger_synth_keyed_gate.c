#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 15:
 *  1. examples/native-ledger-app.gs (transfer, total, available)
 *  2. examples/native-ledger-synthesis.gs (synthesized transfer, prefer weights)
 *  3. examples/native-keyed-app.gs (select, replace, 2*identity.right == frame.width-12)
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   150 = ledger-app invariant / precondition violated
 *   151 = ledger-synthesis invariant / layout violated
 *   152 = keyed-app invariant / precondition violated
 */

typedef __int128 i128;

static void write_cstr(int64_t fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) (void)gs_sys_write_all(fd, s, n);
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la);
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    uint64_t i = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    else if (s[0] == '+') { i = 1; }
    if (!s[i]) return 0;
    uint64_t acc = 0;
    uint64_t limit = neg ? ((uint64_t)1 << 63) : (((uint64_t)1 << 63) - 1u);
    for (; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (acc > (limit - d) / 10u) return 0;
        acc = acc * 10u + d;
    }
    *out = neg ? ((acc == ((uint64_t)1 << 63)) ? (int64_t)acc : -(int64_t)acc) : (int64_t)acc;
    return 1;
}

static void write_u64(int64_t fd, uint64_t u) {
    char tmp[32], out[32];
    uint64_t k = 0, o = 0;
    if (u == 0) { out[o++] = '0'; (void)gs_sys_write_all(fd, out, o); return; }
    while (u > 0) { tmp[k++] = (char)('0' + (int)(u % 10u)); u /= 10u; }
    while (k > 0) out[o++] = tmp[--k];
    (void)gs_sys_write_all(fd, out, o);
}

static void write_i64(int64_t fd, int64_t v) {
    if (v < 0) {
        write_cstr(fd, "-");
        write_u64(fd, (uint64_t)(-(v + 1)) + 1u);
    } else {
        write_u64(fd, (uint64_t)v);
    }
}

/* 1. native-ledger-app.gs */
static int ledger_app_transfer(int64_t bal, int64_t sav, int64_t frozen, int64_t amt,
                               int64_t *out_bal, int64_t *out_sav, int64_t *out_total) {
    if (bal < 0 || sav < 0 || frozen != 0 || amt < 0 || amt > bal) return 150;
    i128 abal = (i128)bal - (i128)amt;
    i128 asav = (i128)sav + (i128)amt;
    i128 total = abal + asav;
    if (total != (i128)bal + (i128)sav || total > (i128)INT64_MAX) return 150;
    *out_bal = (int64_t)abal;
    *out_sav = (int64_t)asav;
    *out_total = (int64_t)total;
    return 0;
}

/* 2. native-ledger-synthesis.gs */
static int synth_pref_score(int64_t frame_w, int64_t *out_score) {
    if (frame_w <= 0) return 151;
    int64_t score = 0;
    /* prefer panorama 12: route.w >= 320, move.w >= 230, gap 16 => ~frame_w >= 640 */
    if (frame_w >= 640) score += 12;
    /* prefer paired 6: cash.w >= 140, savings.w >= 140, gap 12 => frame_w >= 292 */
    if (frame_w >= 292) score += 6;
    /* prefer controls 4: move.w >= 210, freeze.w >= 210, gap 12 => frame_w >= 432 */
    if (frame_w >= 432) score += 4;
    *out_score = score;
    return 0;
}

static int synth_default_transfer(int64_t amt, int64_t *out_bal, int64_t *out_sav) {
    int64_t bal = 120000, sav = 80000;
    if (amt < 0 || amt > bal) return 151;
    int64_t abal = bal - amt;
    int64_t asav = sav + amt;
    if (abal + amt != bal || abal + asav != 200000) return 151;
    *out_bal = abal;
    *out_sav = asav;
    return 0;
}

/* 3. native-keyed-app.gs */
static int keyed_select(int64_t avail, int64_t total, int64_t key, int64_t amt,
                        int64_t *out_chosen, int64_t *out_total) {
    if (avail == 0 || total < 0 || amt < 0) return 152;
    i128 next = (i128)total + (i128)amt;
    if (next < 0 || next > (i128)INT64_MAX) return 152;
    *out_chosen = key;
    *out_total = (int64_t)next;
    return 0;
}

static int keyed_split(int64_t frame_w, int64_t id_right) {
    if (frame_w <= 0 || id_right < 0) return 152;
    if ((i128)2 * (i128)id_right != (i128)frame_w - (i128)12) return 152;
    return 0;
}

static int run_selftest(void) {
    int passed = 0;
    int64_t b = 0, s = 0, t = 0, sc = 0, ch = 0;

    /* 1. ledger-app */
    if (ledger_app_transfer(120, 80, 0, 20, &b, &s, &t) != 0 || b != 100 || s != 100 || t != 200) return 30;
    passed++;
    if (ledger_app_transfer(120, 80, 1, 20, &b, &s, &t) != 150) return 30;
    passed++;

    /* 2. ledger-synthesis */
    if (synth_default_transfer(50000, &b, &s) != 0 || b != 70000 || s != 130000) return 30;
    passed++;
    if (synth_default_transfer(120001, &b, &s) != 151) return 30;
    passed++;
    if (synth_pref_score(680, &sc) != 0 || sc != 22) return 30;
    passed++;
    if (synth_pref_score(480, &sc) != 0 || sc != 10) return 30;
    passed++;
    if (synth_pref_score(300, &sc) != 0 || sc != 6) return 30;
    passed++;

    /* 3. keyed-app */
    if (keyed_select(1, 50, 7, 25, &ch, &t) != 0 || ch != 7 || t != 75) return 30;
    passed++;
    if (keyed_select(0, 50, 7, 25, &ch, &t) != 152) return 30;
    passed++;
    if (keyed_split(492, 240) != 0) return 30;
    passed++;
    if (keyed_split(492, 241) != 152) return 30;
    passed++;

    write_cstr(1, "SELFTEST_OK cases=");
    write_i64(1, passed);
    write_cstr(1, "\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && cstr_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 6 && cstr_eq(argv[1], "--app-transfer")) {
        int64_t bal = 0, sav = 0, frz = 0, amt = 0, b = 0, s = 0, t = 0;
        if (!parse_i64(argv[2], &bal) || !parse_i64(argv[3], &sav) ||
            !parse_i64(argv[4], &frz) || !parse_i64(argv[5], &amt)) return 2;
        int rc = ledger_app_transfer(bal, sav, frz, amt, &b, &s, &t);
        if (rc != 0) return rc;
        write_cstr(1, "{\"balance\":"); write_i64(1, b);
        write_cstr(1, ",\"savings\":"); write_i64(1, s);
        write_cstr(1, ",\"total\":"); write_i64(1, t);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 3 && cstr_eq(argv[1], "--synth-score")) {
        int64_t fw = 0, sc = 0;
        if (!parse_i64(argv[2], &fw)) return 2;
        int rc = synth_pref_score(fw, &sc);
        if (rc != 0) return rc;
        write_i64(1, sc); write_cstr(1, "\n"); return 0;
    }
    if (argc == 3 && cstr_eq(argv[1], "--synth-transfer")) {
        int64_t amt = 0, b = 0, s = 0;
        if (!parse_i64(argv[2], &amt)) return 2;
        int rc = synth_default_transfer(amt, &b, &s);
        if (rc != 0) return rc;
        write_cstr(1, "{\"balance\":"); write_i64(1, b);
        write_cstr(1, ",\"savings\":"); write_i64(1, s);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 6 && cstr_eq(argv[1], "--keyed-select")) {
        int64_t avail = 0, total = 0, key = 0, amt = 0, ch = 0, t = 0;
        if (!parse_i64(argv[2], &avail) || !parse_i64(argv[3], &total) ||
            !parse_i64(argv[4], &key) || !parse_i64(argv[5], &amt)) return 2;
        int rc = keyed_select(avail, total, key, amt, &ch, &t);
        if (rc != 0) return rc;
        write_cstr(1, "{\"chosen\":"); write_i64(1, ch);
        write_cstr(1, ",\"total\":"); write_i64(1, t);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 4 && cstr_eq(argv[1], "--keyed-split")) {
        int64_t fw = 0, ir = 0;
        if (!parse_i64(argv[2], &fw) || !parse_i64(argv[3], &ir)) return 2;
        int rc = keyed_split(fw, ir);
        if (rc != 0) return rc;
        write_cstr(1, "SPLIT_OK\n");
        return 0;
    }
    return 2;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %eax\n"
    "  syscall\n"
);
