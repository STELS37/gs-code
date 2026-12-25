#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc ELF64 gate for:
 *   1. src/adapters/typescript-diagnostics.mjs empty-result semantic
 *      diagnostic reuse state machine (dependency-empty-reuse vs full+fallback)
 *      and incomplete-domain zeroSemanticDiagnostics clearing rule.
 *   2. src/adapters/typescript.mjs persistent compiler host IO hook allowlist (8 hooks).
 *
 * Modes:
 *   --selftest
 *   --sim <total_files> <eligible_reuse> <dirty_has_diags> <complete>
 *   --check-io <hook_name>
 *
 * Exit codes:
 *   0   = PASS / valid
 *   2   = usage error
 *   30  = selftest failure
 *   201 = disallowed IO hook
 */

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

static void write_u64(int64_t fd, uint64_t u) {
    char tmp[32], out[32];
    uint64_t k = 0, o = 0;
    if (u == 0) {
        out[o++] = '0';
        (void)gs_sys_write_all(fd, out, o);
        return;
    }
    while (u > 0) {
        tmp[k++] = (char)('0' + (int)(u % 10u));
        u /= 10u;
    }
    while (k > 0) out[o++] = tmp[--k];
    (void)gs_sys_write_all(fd, out, o);
}

static int parse_u64(const char *s, uint64_t *out) {
    uint64_t n = gs_cstr_len(s);
    if (n == 0) return 0;
    uint64_t v = 0;
    for (uint64_t i = 0; i < n; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (v > (UINT64_MAX - d) / 10u) return 0;
        v = v * 10u + d;
    }
    *out = v;
    return 1;
}

static const char *const TS_IO_HOOKS[] = {
    "readFile",
    "fileExists",
    "directoryExists",
    "getDirectories",
    "readDirectory",
    "realpath",
    "getCurrentDirectory",
    "getEnvironmentVariable"
};
#define N_TS_IO_HOOKS ((uint64_t)(sizeof(TS_IO_HOOKS) / sizeof(TS_IO_HOOKS[0])))

static int is_ts_io_hook(const char *name) {
    for (uint64_t i = 0; i < N_TS_IO_HOOKS; i++) {
        if (cstr_eq(name, TS_IO_HOOKS[i])) return 1;
    }
    return 0;
}

typedef struct {
    int      reuse_mode;  /* 1=dependency-empty-reuse, 0=full */
    int      fallback;
    uint64_t checked;
    uint64_t reused;
    uint64_t zero_saved;
} diag_sim;

static diag_sim sim_diagnostics(uint64_t total, uint64_t eligible, uint64_t dirty_diags, uint64_t complete) {
    diag_sim r;
    if (eligible > total) eligible = total;
    if (eligible > 0 && dirty_diags == 0) {
        r.reuse_mode = 1;
        r.fallback = 0;
        r.checked = total - eligible;
        r.reused = eligible;
        r.zero_saved = complete ? total : 0;
    } else if (eligible > 0 && dirty_diags > 0) {
        r.reuse_mode = 0;
        r.fallback = 1;
        r.checked = total;
        r.reused = 0;
        r.zero_saved = complete ? (total - dirty_diags) : 0;
        if (dirty_diags > total) r.zero_saved = 0;
    } else {
        r.reuse_mode = 0;
        r.fallback = 0;
        r.checked = total;
        r.reused = 0;
        r.zero_saved = complete ? (dirty_diags <= total ? total - dirty_diags : 0) : 0;
    }
    return r;
}

static int run_selftest(void) {
    uint64_t pass = 0, fail = 0;
    diag_sim s;

    /* 1. Full empty reuse */
    s = sim_diagnostics(10, 8, 0, 1);
    if (s.reuse_mode == 1 && s.fallback == 0 && s.checked == 2 && s.reused == 8 && s.zero_saved == 10) pass++; else fail++;
    /* 2. Dirty file triggers fallback to full phase */
    s = sim_diagnostics(10, 8, 1, 1);
    if (s.reuse_mode == 0 && s.fallback == 1 && s.checked == 10 && s.reused == 0 && s.zero_saved == 9) pass++; else fail++;
    /* 3. Incomplete domain never persists zeroSemanticDiagnostics */
    s = sim_diagnostics(10, 8, 0, 0);
    if (s.reuse_mode == 1 && s.zero_saved == 0) pass++; else fail++;
    /* 4. Cold run (eligible=0) */
    s = sim_diagnostics(5, 0, 0, 1);
    if (s.reuse_mode == 0 && s.fallback == 0 && s.checked == 5 && s.reused == 0 && s.zero_saved == 5) pass++; else fail++;
    /* 5. Eligible clamped to total */
    s = sim_diagnostics(4, 9, 0, 1);
    if (s.checked == 0 && s.reused == 4 && s.zero_saved == 4) pass++; else fail++;
    /* 6. Cold run with diagnostics */
    s = sim_diagnostics(5, 0, 2, 1);
    if (s.reuse_mode == 0 && s.fallback == 0 && s.zero_saved == 3) pass++; else fail++;
    /* 7. All 8 TS IO hooks accepted */
    {
        int ok = 1;
        for (uint64_t i = 0; i < N_TS_IO_HOOKS; i++) if (!is_ts_io_hook(TS_IO_HOOKS[i])) ok = 0;
        if (ok && N_TS_IO_HOOKS == 8) pass++; else fail++;
    }
    /* 8-12. Disallowed IO hooks rejected */
    if (!is_ts_io_hook("writeFile")) pass++; else fail++;
    if (!is_ts_io_hook("unlink")) pass++; else fail++;
    if (!is_ts_io_hook("spawn")) pass++; else fail++;
    if (!is_ts_io_hook("")) pass++; else fail++;
    if (!is_ts_io_hook("readfile")) pass++; else fail++;

    write_cstr(1, "DIAG_REUSE_SELFTEST=");
    write_cstr(1, (fail == 0) ? "PASS:" : "FAIL:");
    write_u64(1, pass);
    write_cstr(1, " FAIL:");
    write_u64(1, fail);
    write_cstr(1, "\n");
    return (fail == 0) ? 0 : 30;
}

int64_t gs_main(int64_t argc, char **argv) {
    if (argc < 2) return 2;
    const char *cmd = argv[1];

    if (cstr_eq(cmd, "--selftest") && argc == 2) {
        return run_selftest();
    }
    if (cstr_eq(cmd, "--sim") && argc == 6) {
        uint64_t tot, elig, dirty, comp;
        if (!parse_u64(argv[2], &tot) || !parse_u64(argv[3], &elig) ||
            !parse_u64(argv[4], &dirty) || !parse_u64(argv[5], &comp)) return 2;
        diag_sim s = sim_diagnostics(tot, elig, dirty, comp);
        write_cstr(1, "{\"mode\":\"");
        write_cstr(1, s.reuse_mode ? "dependency-empty-reuse" : "full");
        write_cstr(1, "\",\"fallback\":");
        write_u64(1, (uint64_t)s.fallback);
        write_cstr(1, ",\"checked\":");
        write_u64(1, s.checked);
        write_cstr(1, ",\"reused\":");
        write_u64(1, s.reused);
        write_cstr(1, ",\"zero_saved\":");
        write_u64(1, s.zero_saved);
        write_cstr(1, "}\n");
        return 0;
    }
    if (cstr_eq(cmd, "--check-io") && argc == 3) {
        if (!is_ts_io_hook(argv[2])) {
            write_cstr(2, "IO_DISALLOWED=1\n");
            return 201;
        }
        write_cstr(1, "IO_OK=1\n");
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
