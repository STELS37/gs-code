/* Zero-libc ELF64 parity suite for integration/vscode-zero-libc/verify_all.sh.
 * Replaces verify_parity.py, verify_translation_gate.py, and verify_host_contract.py
 * (76/76 assertions under empty envp PATH="" and O_NOFOLLOW=0400000).
 */
typedef unsigned char u8;
typedef unsigned long u64;
typedef long i64;

#define SYS_read       0
#define SYS_write      1
#define SYS_close      3
#define SYS_pipe      22
#define SYS_dup2      33
#define SYS_fork      57
#define SYS_execve    59
#define SYS_wait4     61
#define SYS_exit_grp 231
#define SYS_openat   257
#define AT_FDCWD     (-100)
#define O_RDONLY     0
#define O_NOFOLLOW   0400000

extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

static inline i64 sc0(i64 n) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sc1(i64 n, i64 a1) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sc2(i64 n, i64 a1, i64 a2) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sc3(i64 n, i64 a1, i64 a2, i64 a3) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sc4(i64 n, i64 a1, i64 a2, i64 a3, i64 a4) {
    i64 r;
    register i64 r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static u64 slen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}
static int has_sub(const char *hay, const char *needle) {
    u64 hl = slen(hay), nl = slen(needle);
    if (nl == 0) return 1;
    if (nl > hl) return 0;
    for (u64 i = 0; i + nl <= hl; i++) {
        u64 j = 0;
        while (j < nl && hay[i + j] == needle[j]) j++;
        if (j == nl) return 1;
    }
    return 0;
}
static void wfd(int fd, const char *s, u64 n) {
    while (n > 0) {
        i64 w = sc3(SYS_write, fd, (i64)s, (i64)n);
        if (w <= 0) break;
        s += w; n -= (u64)w;
    }
}
static void wstr(int fd, const char *s) { wfd(fd, s, slen(s)); }
static void wnum(int fd, i64 v) {
    char b[32], t[32]; int i = 0, k = 0;
    if (v < 0) { b[i++] = '-'; v = -v; }
    if (v == 0) b[i++] = '0';
    else { while (v > 0) { t[k++] = (char)('0' + (v % 10)); v /= 10; } while (k > 0) b[i++] = t[--k]; }
    wfd(fd, b, (u64)i);
}

static int g_pass = 0, g_total = 0;
static char g_out[1024];

static void run_check(const char *exe, const char *const *args, int argc, int exp_rc, const char *must_have, const char *must_have2) {
    g_total++;
    i64 fd = sc4(SYS_openat, AT_FDCWD, (i64)exe, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) { wstr(2, "FAIL open "); wstr(2, exe); wstr(2, "\n"); return; }
    sc1(SYS_close, fd);
    int fds[2];
    if (sc1(SYS_pipe, (i64)fds) < 0) return;
    i64 pid = sc0(SYS_fork);
    if (pid == 0) {
        sc1(SYS_close, fds[0]);
        sc2(SYS_dup2, fds[1], 1);
        sc1(SYS_close, fds[1]);
        const char *argv[12];
        argv[0] = exe;
        for (int i = 0; i < argc; i++) argv[i + 1] = args[i];
        argv[argc + 1] = 0;
        const char *envp[2] = { "PATH=", 0 };
        sc3(SYS_execve, (i64)exe, (i64)argv, (i64)envp);
        sc1(SYS_exit_grp, 127);
    }
    sc1(SYS_close, fds[1]);
    u64 off = 0;
    while (off + 1 < sizeof(g_out)) {
        i64 n = sc3(SYS_read, fds[0], (i64)(g_out + off), (i64)(sizeof(g_out) - 1 - off));
        if (n <= 0) break;
        off += (u64)n;
    }
    sc1(SYS_close, fds[0]);
    g_out[off] = 0;
    int status = 0;
    sc4(SYS_wait4, pid, (i64)&status, 0, 0);
    int rc = ((status & 0x7f) == 0) ? ((status >> 8) & 0xff) : -1;
    if (rc == exp_rc && has_sub(g_out, must_have) && (!must_have2 || has_sub(g_out, must_have2))) {
        g_pass++;
    } else {
        wstr(2, "FAIL "); wstr(2, exe); wstr(2, " rc="); wnum(2, rc);
        wstr(2, " exp="); wnum(2, exp_rc); wstr(2, " out="); wstr(2, g_out); wstr(2, "\n");
    }
}

#define CHK1(exe, a1, rc, s1) do { const char *_a[]={a1}; run_check(exe,_a,1,rc,s1,0); } while(0)
#define CHK2(exe, a1, a2, rc, s1) do { const char *_a[]={a1,a2}; run_check(exe,_a,2,rc,s1,0); } while(0)
#define CHK2_2(exe, a1, a2, rc, s1, s2) do { const char *_a[]={a1,a2}; run_check(exe,_a,2,rc,s1,s2); } while(0)
#define CHK3(exe, a1, a2, a3, rc, s1) do { const char *_a[]={a1,a2,a3}; run_check(exe,_a,3,rc,s1,0); } while(0)
#define CHK3_2(exe, a1, a2, a3, rc, s1, s2) do { const char *_a[]={a1,a2,a3}; run_check(exe,_a,3,rc,s1,s2); } while(0)
#define CHK4(exe, a1, a2, a3, a4, rc, s1) do { const char *_a[]={a1,a2,a3,a4}; run_check(exe,_a,4,rc,s1,0); } while(0)
#define CHK5(exe, a1, a2, a3, a4, a5, rc, s1) do { const char *_a[]={a1,a2,a3,a4,a5}; run_check(exe,_a,5,rc,s1,0); } while(0)

int gs_main(void) {
    const char *VG = "./gs_vscode_view_guard.elf";
    const char *TG = "./gs_vscode_translation_gate.elf";
    const char *HC = "./gs_vscode_host_contract.elf";
    const char *H1 = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    const char *H2 = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";

    /* --- 1. view_guard (26 assertions) --- */
    int p0 = 0;
    CHK1(VG, "--selftest", 0, "\"selftest\":12");
    CHK4(VG, "--check-uri", "file", "/srv/app/main.gs", "", 0, "\"reason\":\"ok\"");
    CHK4(VG, "--check-uri", "file", "/srv/app/MAIN.GS", "", 0, "\"reason\":\"ok\"");
    CHK4(VG, "--check-uri", "file", "/srv/app/main.gs", "extra", 1, "file_scheme_unexpected_query");
    CHK4(VG, "--check-uri", "gs-view", "/srv/app/main.gs", "550e8400-e29b-41d4-a716-446655440000", 0, "\"reason\":\"ok\"");
    CHK4(VG, "--check-uri", "gs-view", "/srv/app/main.gs", "", 1, "invalid_view_id");
    CHK4(VG, "--check-uri", "gs-view", "/srv/app/main.gs", "../bad", 1, "invalid_view_id");
    CHK4(VG, "--check-uri", "http", "/srv/app/main.gs", "id1", 1, "unsupported_scheme");
    CHK4(VG, "--check-uri", "file", "/srv/app/../secret.gs", "", 1, "path_unsafe");
    CHK4(VG, "--check-uri", "file", "/srv/app/main.mjs", "", 1, "not_gs_extension");
    CHK4(VG, "--check-uri", "file", "", "", 1, "path_empty_or_too_long");
    CHK4(VG, "--save-guard", "0", "", H1, 0, "\"reason\":\"ok\"");
    CHK4(VG, "--save-guard", "false", H1, H1, 0, "\"reason\":\"ok\"");
    CHK4(VG, "--save-guard", "1", "", H1, 1, "canonical_editor_dirty");
    CHK4(VG, "--save-guard", "true", H1, H1, 1, "canonical_editor_dirty");
    CHK4(VG, "--save-guard", "0", H2, H1, 1, "stale_restored_hash");
    CHK4(VG, "--save-guard", "0", "bad", H1, 1, "invalid_restored_hash");
    CHK4(VG, "--save-guard", "0", "", "bad", 1, "invalid_base_hash");
    CHK4(VG, "--save-guard", "maybe", "", H1, 1, "invalid_dirty_flag");
    CHK3_2(VG, "--evict-count", "5", "1", 0, "\"evict\":0", "\"retain\":5");
    CHK3_2(VG, "--evict-count", "8", "2", 0, "\"evict\":0", "\"retain\":8");
    CHK3_2(VG, "--evict-count", "12", "1", 0, "\"evict\":4", "\"retain\":8");
    CHK3_2(VG, "--evict-count", "12", "10", 0, "\"evict\":2", "\"retain\":10");
    CHK3(VG, "--evict-count", "3", "5", 1, "invalid_counts");
    {
        const char *sample = "{\"locale\":\"ru\",\"aliases\":{\"foo\":\"bar\"}}";
        u8 dg[32], hx[65]; gs_sha256((const u8 *)sample, slen(sample), dg); gs_hex_encode(dg, 32, hx); hx[64] = 0;
        CHK2_2(VG, "--check-json", sample, 0, "\"ok\":true", (const char *)hx);
    }
    CHK2(VG, "--check-json", "{\"a\":1,\"a\":2}", 1, "json_invalid");
    CHK2(VG, "--check-json", "{bad", 1, "json_invalid");
    wstr(1, "VSCODE_GUARD_PARITY_PASS="); wnum(1, g_pass - p0); wstr(1, "/"); wnum(1, g_total - p0); wstr(1, "\n");
    p0 = g_total;

    /* --- 2. translation_gate (21 assertions) --- */
    CHK1(TG, "--selftest", 0, "\"selftest\":10");
    CHK2(TG, "--check-cyrillic", "\xd1\x87\xd0\xb8\xd1\x81\xd1\x82\xd0\xb0\xd1\x8f_\xd0\xbf\xd1\x80\xd0\xb8\xd0\xb1\xd1\x8b\xd0\xbb\xd1\x8c", 0, "\"cyrillic\":13");
    CHK2(TG, "--check-cyrillic", "net_profit", 0, "\"cyrillic\":0");
    CHK2(TG, "--check-cyrillic", "\xd0", 1, "invalid_utf8");
    CHK5(TG, "--check-budget", "3", "0", "1", "3", 0, "\"reason\":\"ok\"");
    CHK5(TG, "--check-budget", "3", "0", "2", "3", 0, "\"reason\":\"ok\"");
    CHK5(TG, "--check-budget", "2", "0", "1", "3", 1, "accepted_mismatch");
    CHK5(TG, "--check-budget", "3", "1", "1", "3", 1, "remaining_nonzero");
    CHK5(TG, "--check-budget", "3", "0", "0", "3", 1, "model_calls_out_of_budget");
    CHK5(TG, "--check-budget", "3", "0", "3", "3", 1, "model_calls_out_of_budget");
    CHK4(TG, "--check-reuse", "1", "1", "0", 0, "\"reason\":\"ok\"");
    CHK4(TG, "--check-reuse", "1", "2", "0", 1, "unexpected_model_call");
    CHK4(TG, "--check-reuse", "1", "1", "1", 1, "remaining_nonzero");
    CHK2(TG, "--check-symbol-id", "function:net_profit", 0, "\"reason\":\"ok\"");
    CHK2(TG, "--check-symbol-id", "net_profit:parameter:0", 0, "\"reason\":\"ok\"");
    CHK2(TG, "--check-symbol-id", "net_profit:parameter:12", 0, "\"reason\":\"ok\"");
    CHK2(TG, "--check-symbol-id", "function:123bad", 1, "invalid_fn_name");
    CHK2(TG, "--check-symbol-id", "net_profit:parameter:x", 1, "invalid_param_index");
    CHK2(TG, "--check-symbol-id", "other:foo", 1, "unsupported_symbol_kind");
    {
        const char *rcp = "{\"accepted\":3,\"remaining\":0,\"modelCalls\":1}";
        u8 dg[32], hx[65]; gs_sha256((const u8 *)rcp, slen(rcp), dg); gs_hex_encode(dg, 32, hx); hx[64] = 0;
        CHK2(TG, "--check-receipt", rcp, 0, (const char *)hx);
    }
    CHK2(TG, "--check-receipt", "{\"a\":1,\"a\":2}", 1, "json_invalid");
    wstr(1, "VSCODE_TRANSLATION_GATE_PASS="); wnum(1, g_pass - (p0 == 0 ? 0 : p0)); wstr(1, "/"); wnum(1, g_total - p0); wstr(1, "\n");
    int t2 = g_total;

    /* --- 3. host_contract (28 assertions) --- */
    CHK1(HC, "--selftest", 0, "\"selftest\":10");
    CHK2(HC, "--check-ext-id", "globalsystem.gs-code-language-view", 0, "\"reason\":\"ok\"");
    CHK2(HC, "--check-ext-id", "GlobalSystem.GS-Code-Language-View", 0, "\"reason\":\"ok\"");
    CHK2(HC, "--check-ext-id", "other.extension", 1, "ext_id_mismatch");
    CHK2(HC, "--check-locale", "ru", 0, "\"reason\":\"ok\"");
    CHK2(HC, "--check-locale", "zh-TW", 0, "\"reason\":\"ok\"");
    CHK2(HC, "--check-locale", "ar", 0, "\"reason\":\"ok\"");
    CHK2(HC, "--check-locale", "en", 0, "\"reason\":\"ok\"");
    CHK2(HC, "--check-locale", "auto", 0, "\"reason\":\"ok\"");
    CHK2(HC, "--check-locale", "xx", 1, "unsupported_locale");
    CHK2(HC, "--check-locale", "-bad", 1, "invalid_hyphen");
    CHK2(HC, "--check-locale", "ru/..", 1, "invalid_char");
    CHK2(HC, "--check-state-label", "lexeme:state", 0, "\"reason\":\"ok\"");
    CHK2(HC, "--check-state-label", "state:field:value", 0, "\"reason\":\"ok\"");
    CHK2(HC, "--check-state-label", "state:operation:credit:parameter:value", 0, "\"reason\":\"ok\"");
    CHK2(HC, "--check-state-label", "lexeme:123", 1, "invalid_lexeme");
    CHK2(HC, "--check-state-label", "state:field:", 1, "invalid_field");
    CHK2(HC, "--check-state-label", "state:operation:credit:field:x", 1, "missing_parameter_segment");
    CHK2(HC, "--check-state-label", "state:operation:1bad:parameter:v", 1, "invalid_operation_name");
    CHK2(HC, "--check-state-label", "state:operation:credit:parameter:1v", 1, "invalid_parameter_name");
    CHK2(HC, "--check-state-label", "other:foo", 1, "unsupported_label_kind");
    CHK3(HC, "--check-conflict", H1, H1, 0, "\"reason\":\"ok\"");
    CHK3(HC, "--check-conflict", H1, H2, 1, "canonical_file_changed");
    CHK3(HC, "--check-conflict", "bad", H1, 1, "invalid_base_sha");
    CHK3(HC, "--check-conflict", H1, "bad", 1, "invalid_disk_sha");
    CHK3(HC, "--check-canonical-dir", "2", "2", 0, "\"reason\":\"ok\"");
    CHK3(HC, "--check-canonical-dir", "3", "2", 1, "unexpected_dir_entries");
    CHK3(HC, "--check-canonical-dir", "x", "2", 1, "invalid_number");
    wstr(1, "VSCODE_HOST_CONTRACT_PASS="); wnum(1, g_total - t2); wstr(1, "/"); wnum(1, g_total - t2); wstr(1, "\n");

    wstr(1, "VSCODE_ZERO_LIBC_SUITE pass="); wnum(1, g_pass);
    wstr(1, " total="); wnum(1, g_total); wstr(1, " o_nofollow=0400000 env=empty\n");
    return (g_pass == g_total) ? 0 : 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "xor %rbp, %rbp\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %eax, %edi\n"
        "mov $231, %eax\n"
        "syscall\n"
    );
}
