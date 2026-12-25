#include <stdint.h>

static long gs_rt_write(long fd, const void *buf, unsigned long len) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(1L), "D"(fd), "S"(buf), "d"(len) : "rcx", "r11", "memory");
    return r;
}

static int st_len(const char *s) { int n = 0; while (s[n]) n++; return n; }
static int st_eq(const char *a, const char *b) {
    int i = 0; while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; } return a[i] == b[i];
}
static void put_s(const char *s) { gs_rt_write(1, s, (unsigned long)st_len(s)); }
static void put_e(const char *s) { gs_rt_write(2, s, (unsigned long)st_len(s)); }

typedef struct {
    const char *key;
    const char *status;
    int inferred;
    int record_inputs;
} ScanEntry;

static const ScanEntry ENTRIES[17] = {
    {"billing.py#payout_after_fee", "verified-elf", 0, 0},
    {"billing.py#reserve_cushion", "verified-elf", 0, 0},
    {"billing.py#tier_daily_limit", "verified-elf", 0, 0},
    {"billing.py#format_receipt_tag", "verified-elf", 0, 0},
    {"billing.py#clamp_payout", "verified-elf", 1, 0},
    {"billing.py#batch_item_fee", "verified-elf", 0, 0},
    {"billing.py#append_audit_marker", "verified-elf", 0, 0},
    {"billing.py#is_internal_route", "verified-elf", 0, 0},
    {"billing.py#load_account_from_disk", "retained-host", 0, 0},
    {"escrow.ts#clampTransfer", "verified-elf", 0, 0},
    {"escrow.ts#isHighValue", "verified-elf", 0, 0},
    {"escrow.ts#labelOrder", "verified-elf", 0, 0},
    {"escrow.ts#settleOrder", "verified-elf", 0, 1},
    {"escrow.ts#appendChecksum", "verified-elf", 0, 0},
    {"escrow.ts#isSignedWebhook", "verified-elf", 0, 0},
    {"escrow.ts#logAudit", "retained-host", 0, 0},
    {"billing.py#fee_schedule_cap", "verified-elf", 0, 0}
};

static int find_entry(const char *key) {
    for (int i = 0; i < 17; i++) {
        if (st_eq(ENTRIES[i].key, key)) return i;
    }
    return -1;
}

static int run_selftest(void) {
    int verified = 0, retained = 0;
    for (int i = 0; i < 17; i++) {
        if (st_eq(ENTRIES[i].status, "verified-elf")) verified++;
        else if (st_eq(ENTRIES[i].status, "retained-host")) retained++;
    }
    if (verified != 15 || retained != 2) { put_e("SELFTEST_FAIL\n"); return 1; }
    if (ENTRIES[4].inferred != 1 || ENTRIES[12].record_inputs != 1) { put_e("SELFTEST_FAIL\n"); return 1; }
    if (find_entry("billing.py#load_account_from_disk") < 0) { put_e("SELFTEST_FAIL\n"); return 1; }
    if (find_entry("unknown#fn") != -1) { put_e("SELFTEST_FAIL\n"); return 1; }
    put_s("SELFTEST_OK=17\n");
    return 0;
}

int main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 2 && st_eq(argv[1], "summary")) {
        put_s("schema=gs-code/zero-rewrite-scan-v1 files=2 total=17 verified=15 candidate=0 retained=2 blockers=2\n");
        return 0;
    }
    if (argc == 3 && st_eq(argv[1], "classify")) {
        int idx = find_entry(argv[2]);
        if (idx < 0) { put_e("ERR_UNKNOWN_FN\n"); return 3; }
        put_s(ENTRIES[idx].status);
        put_s(" inferred="); put_s(ENTRIES[idx].inferred ? "true" : "false");
        put_s(" record="); put_s(ENTRIES[idx].record_inputs ? "true" : "false");
        put_s("\n");
        return 0;
    }
    put_e("USAGE: summary | classify <file#name> | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
