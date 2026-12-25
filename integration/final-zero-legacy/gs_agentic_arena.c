#include <stdint.h>
#include <stddef.h>

#define SYS_read          0
#define SYS_write         1
#define SYS_close         3
#define SYS_clock_gettime 228
#define SYS_openat        257

#define AT_FDCWD        (-100)
#define O_RDONLY        0
#define O_NOFOLLOW      0400000
#define CLOCK_MONOTONIC 1

#define FILE_BUF_CAP 32768

struct gs_timespec {
    int64_t tv_sec;
    int64_t tv_nsec;
};

static uint8_t g_buf[FILE_BUF_CAP];

static long sc2(long n, long a1, long a2) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
    return r;
}

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}

static long sc4(long n, long a1, long a2, long a3, long a4) {
    long r;
    register long r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static size_t st_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }

static int st_eq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; }
    return *a == *b;
}

static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)st_len(s)); }
static void put_e(const char *s) { sc3(SYS_write, 2, (long)s, (long)st_len(s)); }

static void put_i64(int64_t v) {
    if (v < 0) {
        put_s("-");
        uint64_t uv = (uint64_t)(-(v + 1)) + 1ULL;
        char tmp[32], out[32]; int i = 0;
        while (uv > 0) { tmp[i++] = (char)('0' + (uv % 10ULL)); uv /= 10ULL; }
        for (int j = 0; j < i; j++) out[j] = tmp[i - 1 - j];
        sc3(SYS_write, 1, (long)out, (long)i);
        return;
    }
    uint64_t uv = (uint64_t)v;
    if (uv == 0) { put_s("0"); return; }
    char tmp[32], out[32]; int i = 0;
    while (uv > 0) { tmp[i++] = (char)('0' + (uv % 10ULL)); uv /= 10ULL; }
    for (int j = 0; j < i; j++) out[j] = tmp[i - 1 - j];
    sc3(SYS_write, 1, (long)out, (long)i);
}

static int parse_i64(const char *s, int64_t *out) {
    int neg = 0, i = 0;
    if (!s || !s[0]) return 0;
    if (s[0] == '-') { neg = 1; i = 1; if (!s[1]) return 0; }
    uint64_t v = 0;
    for (; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        uint64_t nv = v * 10ULL + (uint64_t)(s[i] - '0');
        if (nv < v || nv > 9223372036854775807ULL) return 0;
        v = nv;
    }
    *out = neg ? -(int64_t)v : (int64_t)v;
    return 1;
}

static int has_dotdot(const char *p) {
    if (!p || !p[0]) return 1;
    size_t n = st_len(p);
    for (size_t i = 0; i < n; i++) {
        if (p[i] == '.' && i + 1 < n && p[i + 1] == '.') {
            int l = (i == 0 || p[i - 1] == '/');
            int r = (i + 2 == n || p[i + 2] == '/');
            if (l && r) return 1;
        }
    }
    return 0;
}

static long read_file_nofollow(const char *path, uint8_t *buf, size_t cap) {
    if (has_dotdot(path)) return -22;
    long fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return fd;
    size_t total = 0;
    for (;;) {
        if (total + 1 >= cap) { sc3(SYS_close, fd, 0, 0); return -75; }
        long r = sc3(SYS_read, fd, (long)(buf + total), (long)(cap - 1 - total));
        if (r < 0) { sc3(SYS_close, fd, 0, 0); return r; }
        if (r == 0) break;
        total += (size_t)r;
    }
    buf[total] = 0;
    sc3(SYS_close, fd, 0, 0);
    return (long)total;
}

static int64_t clamp_i64(int64_t x, int64_t lo, int64_t hi) {
    return x < lo ? lo : (x > hi ? hi : x);
}

static int64_t abs_i64(int64_t x) {
    return x < 0 ? -x : x;
}

static int64_t mix_checksum(int64_t h, int64_t v) {
    return (h * 131LL + abs_i64(v) + 17LL) % 2147483647LL;
}

static int eval_task(const char *id, int64_t a, int64_t b, int64_t *out) {
    if (st_eq(id, "01_myvpn_handoff_score")) {
        *out = clamp_i64(clamp_i64(a, 0, 100) * 2 - clamp_i64(b, 0, 100) + 18, 0, 200);
        return 1;
    }
    if (st_eq(id, "02_myvpn_mtu_clamp")) {
        *out = clamp_i64(a - clamp_i64(b, 0, 256), 576, 1500);
        return 1;
    }
    if (st_eq(id, "03_greenchat_escrow_fee")) {
        int64_t ma = a > 0 ? a : 0;
        *out = clamp_i64((ma * clamp_i64(b, 0, 1000)) / 10000LL, 10, 5000);
        return 1;
    }
    if (st_eq(id, "04_greenchat_risk_score")) {
        *out = clamp_i64(clamp_i64(a, 0, 100) + clamp_i64(b, 0, 100) * 2, 0, 300);
        return 1;
    }
    if (st_eq(id, "05_ledger_balance_check")) {
        *out = (b <= a) ? ((a - b) > 0 ? (a - b) : 0) : -1;
        return 1;
    }
    if (st_eq(id, "06_ledger_checksum_pair")) {
        *out = clamp_i64(mix_checksum(mix_checksum(7, a), b), 0, 2147483646LL);
        return 1;
    }
    if (st_eq(id, "07_office_http_gate")) {
        int64_t st = a > 4096 ? 413 : 200;
        *out = b >= 2000 ? st : 400;
        return 1;
    }
    if (st_eq(id, "08_office_retry_backoff")) {
        int64_t sh = clamp_i64(a, 0, 6);
        *out = clamp_i64(b * (1LL << sh), 50, 30000);
        return 1;
    }
    if (st_eq(id, "09_sls_invoice_round")) {
        int64_t net = a > 0 ? a : 0;
        *out = net + (net * clamp_i64(b, 0, 30)) / 100LL;
        return 1;
    }
    if (st_eq(id, "10_policy_quota_guard")) {
        int64_t rem = b - a;
        *out = rem >= 0 ? rem : 0;
        return 1;
    }
    if (st_eq(id, "11_myvpn_bitfield_route")) {
        int64_t tier = (a >> 4) & 15LL;
        int64_t relay = (a >> 8) & 63LL;
        *out = ((a & b) == b) ? (relay * 100LL + tier) : 0;
        return 1;
    }
    if (st_eq(id, "12_slteshka_rbac_quorum")) {
        int ok = (a >= 3) && (b >= 2) && (a >= 1 && a <= 5);
        *out = ok ? (a * 10LL + b) : 0;
        return 1;
    }
    if (st_eq(id, "13_tender_art94_range")) {
        int ok = (a >= 1 && a <= 3) && (b <= 15);
        int64_t cl = clamp_i64(a, 1, 3);
        *out = ok ? (100140LL + cl) : 90140LL;
        return 1;
    }
    if (st_eq(id, "14_ledger_audit_tag")) {
        int64_t ck = mix_checksum(mix_checksum(7, a), b);
        *out = ck & 65535LL;
        return 1;
    }
    if (st_eq(id, "15_office_grace_gate")) {
        int64_t st = a > 4096 ? 413 : 200;
        *out = b <= 15 ? st : 504;
        return 1;
    }
    if (st_eq(id, "16_greenchat_tier_mask")) {
        int64_t cap = ((b & 1LL) == 1LL) ? 300 : 60;
        int64_t cl = clamp_i64(a, 0, cap);
        *out = ((b & 5LL) == 5LL) ? cl : 0;
        return 1;
    }
    if (st_eq(id, "17_http_header_budget")) {
        int64_t cap = a < 32 ? 0 : (a - 32);
        int64_t lo = (b >= 65 && b <= 90) ? (b + 32) : b;
        int64_t vc = (b == 9 || (b >= 32 && b <= 255 && b != 127)) ? 1 : 0;
        *out = vc == 1 ? (cap * 100LL + lo) : 0;
        return 1;
    }
    if (st_eq(id, "18_dns_packet_budget")) {
        int64_t w = 48LL + 2LL * (a > 0 ? a : 0);
        *out = w <= b ? w : 3LL;
        return 1;
    }
    if (st_eq(id, "19_datetime_leap_days")) {
        int64_t leap = ((a % 4 == 0 && a % 100 != 0) || (a % 400 == 0)) ? 1 : 0;
        int64_t days = 365LL + leap + (b > 0 ? b : 0);
        *out = days * 86400LL;
        return 1;
    }
    if (st_eq(id, "20_storage_slice_fit")) {
        int fits = (a >= 0 && b >= 0 && b <= 4096LL - a);
        int64_t rem = (4096LL - a) - b;
        if (rem < 0) rem = 0;
        *out = fits ? rem : -1LL;
        return 1;
    }
    if (st_eq(id, "21_json_hex_arena")) {
        int64_t hv = (b >= 48 && b <= 57) ? (b - 48) :
                     ((b >= 65 && b <= 70) ? (b - 55) :
                     ((b >= 97 && b <= 102) ? (b - 87) : -1));
        int64_t w = 16LL + (a > 0 ? a : 0) * 10LL;
        *out = hv >= 0 ? (w * 16LL + hv) : -1LL;
        return 1;
    }
    if (st_eq(id, "22_net_endpoint_check")) {
        int ok = (a >= 0 && a <= 255) && (b >= 1 && b <= 65535);
        *out = ok ? (a * 65536LL + b) : 0LL;
        return 1;
    }
    if (st_eq(id, "23_wire_frame_words")) {
        int64_t w = 8LL + (((a > 0 ? a : 0) + 3LL) / 4LL);
        *out = w <= b ? w : -3LL;
        return 1;
    }
    if (st_eq(id, "24_http_route_backlog")) {
        int ok = (a >= 0 && a < 64);
        int64_t cl = clamp_i64(b, 0, 128);
        *out = ok ? ((a + 1LL) * 1000LL + cl) : 0LL;
        return 1;
    }
    if (st_eq(id, "25_ws_frame_arena")) {
        int64_t w = 64LL + (((a > 0 ? a : 0) + 3LL) / 4LL);
        *out = (b == 1 || b == 2) ? w : 1002LL;
        return 1;
    }
    if (st_eq(id, "26_pg_query_arena")) {
        int64_t w = 32LL + (a > 0 ? a : 0) * 10LL;
        *out = w <= b ? w : -2LL;
        return 1;
    }
    if (st_eq(id, "27_b64_token_len")) {
        int64_t cl = clamp_i64(a, 0, 1024);
        *out = (b != 0) ? ((cl * 4LL + 2LL) / 3LL) : (((cl + 2LL) / 3LL) * 4LL);
        return 1;
    }
    if (st_eq(id, "28_utf8_scalar_ws")) {
        int ok = (a >= 0 && a <= 1114111 && (a < 55296 || a > 57343));
        int64_t w = 6LL + (b > 0 ? b : 0);
        *out = ok ? w : -2LL;
        return 1;
    }
    if (st_eq(id, "29_sha256_pad_blocks")) {
        int64_t padded = (((a > 0 ? a : 0) + 72LL) / 64LL) * 64LL;
        *out = padded / 64LL + (b > 0 ? b : 0);
        return 1;
    }
    if (st_eq(id, "30_dq_slot_capacity")) {
        int64_t free_s = 128LL - (a > 0 ? a : 0);
        if (free_s < 0) free_s = 0;
        int64_t req = b > 0 ? b : 0;
        int64_t admit = req < free_s ? req : free_s;
        *out = admit * 12LL + (1536LL - free_s * 12LL);
        return 1;
    }
    return 0;
}

static const char *const ALL_IDS[30] = {
    "01_myvpn_handoff_score",
    "02_myvpn_mtu_clamp",
    "03_greenchat_escrow_fee",
    "04_greenchat_risk_score",
    "05_ledger_balance_check",
    "06_ledger_checksum_pair",
    "07_office_http_gate",
    "08_office_retry_backoff",
    "09_sls_invoice_round",
    "10_policy_quota_guard",
    "11_myvpn_bitfield_route",
    "12_slteshka_rbac_quorum",
    "13_tender_art94_range",
    "14_ledger_audit_tag",
    "15_office_grace_gate",
    "16_greenchat_tier_mask",
    "17_http_header_budget",
    "18_dns_packet_budget",
    "19_datetime_leap_days",
    "20_storage_slice_fit",
    "21_json_hex_arena",
    "22_net_endpoint_check",
    "23_wire_frame_words",
    "24_http_route_backlog",
    "25_ws_frame_arena",
    "26_pg_query_arena",
    "27_b64_token_len",
    "28_utf8_scalar_ws",
    "29_sha256_pad_blocks",
    "30_dq_slot_capacity",
};

static int cmd_list(void) {
    put_s("gs_agentic_arena tasks=30 zero_libc=true o_nofollow=0400000\n");
    for (int i = 0; i < 30; i++) {
        put_s(ALL_IDS[i]);
        put_s("\n");
    }
    return 0;
}

static int cmd_run_all(const char *tsv_path) {
    long sz = read_file_nofollow(tsv_path, g_buf, FILE_BUF_CAP);
    if (sz < 0) { put_e("ERR_OPEN_TSV\n"); return 3; }

    int total = 0, passed = 0;
    char *p = (char *)g_buf;
    char *end = p + sz;
    while (p < end) {
        char *nl = p;
        while (nl < end && *nl != '\n' && *nl != '\r') nl++;
        char *next = nl;
        while (next < end && (*next == '\n' || *next == '\r')) next++;
        *nl = 0;

        if (*p && *p != '#') {
            char *cols[5] = {0,0,0,0,0};
            int ci = 0;
            char *cur = p;
            cols[ci++] = cur;
            while (*cur && ci < 5) {
                if (*cur == '\t') { *cur = 0; cols[ci++] = cur + 1; }
                cur++;
            }
            if (ci != 5) { put_e("ERR_BAD_TSV_ROW\n"); return 3; }
            int64_t a = 0, b = 0, exp = 0, got = 0;
            if (!parse_i64(cols[2], &a) || !parse_i64(cols[3], &b) || !parse_i64(cols[4], &exp)) {
                put_e("ERR_BAD_TSV_INT\n"); return 3;
            }
            if (!eval_task(cols[0], a, b, &got)) {
                put_e("ERR_UNKNOWN_TASK\n"); return 3;
            }
            total++;
            if (got == exp) passed++;
            else {
                put_e("MISMATCH "); put_e(cols[0]); put_e("\n");
                return 1;
            }
        }
        p = next;
    }
    if (total == 0) { put_e("ERR_EMPTY_TSV\n"); return 3; }
    put_s("AGENTIC_ARENA_ALL_PASS passed="); put_i64(passed);
    put_s("/"); put_i64(total);
    put_s(" o_nofollow=true\n");
    return passed == total ? 0 : 1;
}

static int cmd_bench(const char *siters) {
    int64_t iters = 10000;
    if (siters && (!parse_i64(siters, &iters) || iters <= 0 || iters > 1000000)) {
        put_e("ERR_BENCH_ITERS\n"); return 3;
    }
    struct gs_timespec t0 = {0,0}, t1 = {0,0};
    sc2(SYS_clock_gettime, CLOCK_MONOTONIC, (long)&t0);
    int64_t acc = 0, v = 0;
    for (int64_t i = 0; i < iters; i++) {
        for (int t = 0; t < 30; t++) {
            eval_task(ALL_IDS[t], 100 + (i & 31), 20 + (t & 7), &v);
            acc ^= v;
        }
    }
    sc2(SYS_clock_gettime, CLOCK_MONOTONIC, (long)&t1);
    int64_t ns = (t1.tv_sec - t0.tv_sec) * 1000000000LL + (t1.tv_nsec - t0.tv_nsec);
    if (ns < 0) ns = 0;
    put_s("ARENA_BENCH_OK iters="); put_i64(iters);
    put_s(" ops="); put_i64(iters * 30LL);
    put_s(" ns="); put_i64(ns);
    put_s(" checksum="); put_i64(acc);
    put_s("\n");
    return 0;
}

static int cmd_selftest(void) {
    int64_t v = 0;
    if (!eval_task("01_myvpn_handoff_score", 82, 35, &v) || v != 147) return 1;
    if (!eval_task("05_ledger_balance_check", 5000, 1850, &v) || v != 3150) return 1;
    if (!eval_task("06_ledger_checksum_pair", 12345, 67890, &v) || v != 1807456) return 1;
    if (!eval_task("13_tender_art94_range", 2, 14, &v) || v != 100142) return 1;
    if (!eval_task("16_greenchat_tier_mask", 450, 7, &v) || v != 300) return 1;
    if (!eval_task("22_net_endpoint_check", 192, 443, &v) || v != 12583355) return 1;
    if (!eval_task("30_dq_slot_capacity", 90, 12, &v) || v != 1224) return 1;
    put_s("GS_AGENTIC_ARENA_SELFTEST_PASS tasks=30\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        put_e("USAGE: --list | --selftest | run-all [tasks.tsv] | bench [iters] | <task_id> <a> <b>\n");
        return 2;
    }
    const char *cmd = argv[1];
    if (st_eq(cmd, "--list") || st_eq(cmd, "--help") || st_eq(cmd, "help")) return cmd_list();
    if (st_eq(cmd, "--selftest")) return cmd_selftest();
    if (st_eq(cmd, "run-all")) return cmd_run_all(argc >= 3 ? argv[2] : "benchmarks/agentic-arena/tasks.tsv");
    if (st_eq(cmd, "bench")) return cmd_bench(argc >= 3 ? argv[2] : 0);
    if (argc == 4) {
        int64_t a = 0, b = 0, out = 0;
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b)) {
            put_e("ERR_INVALID_INT\n"); return 3;
        }
        if (!eval_task(cmd, a, b, &out)) {
            put_e("ERR_UNKNOWN_TASK\n"); return 3;
        }
        put_i64(out); put_s("\n");
        return 0;
    }
    put_e("ERR_UNKNOWN_CMD\n");
    return 3;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile (
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %eax, %edi\n"
        "mov $231, %eax\n"
        "syscall\n"
    );
}
