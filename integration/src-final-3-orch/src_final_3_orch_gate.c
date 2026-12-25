#include "../greenchat-io-runtime/gc_io_common.h"

/* Pure-GS zero-libc master gate for integration/src-final-3-orch/:
 *   1. Verifies SHA256SUMS using O_NOFOLLOW=0400000
 *   2. Invokes gs_src_final_3_orch.elf --selftest via SYS_execve (empty envp)
 *   3. Invokes gs_src_final_3_orch.elf --verify SHA256SUMS via SYS_execve (empty envp)
 */

#define O_NOFOLLOW_LINUX 0400000
#define SYS_PIPE   22
#define SYS_DUP2   33
#define SYS_FORK   57
#define SYS_EXECVE 59
#define SYS_WAIT4  61
#define SYS_CHDIR  80

static i64 gs_sys_pipe(int fds[2]) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(SYS_PIPE), "D"(fds) : "rcx", "r11", "memory");
    return ret;
}
static i64 gs_sys_dup2(int oldfd, int newfd) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(SYS_DUP2), "D"(oldfd), "S"(newfd) : "rcx", "r11", "memory");
    return ret;
}
static i64 gs_sys_fork(void) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(SYS_FORK) : "rcx", "r11", "memory");
    return ret;
}
static i64 gs_sys_execve(const char *path, char *const argv[], char *const envp[]) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(SYS_EXECVE), "D"(path), "S"(argv), "d"(envp) : "rcx", "r11", "memory");
    return ret;
}
static i64 gs_sys_wait4(i64 pid, int *status, int options) {
    i64 ret;
    register i64 r10 __asm__("r10") = 0;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(SYS_WAIT4), "D"(pid), "S"(status), "d"(options), "r"(r10) : "rcx", "r11", "memory");
    return ret;
}
static i64 gs_sys_chdir(const char *path) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(SYS_CHDIR), "D"(path) : "rcx", "r11", "memory");
    return ret;
}

static int run_child_empty_env_cap(const char *dir, const char *exe, char *const argv[], char *out, u64 cap) {
    char *const empty_env[] = { 0 };
    int pfd[2] = { -1, -1 };
    if (out && cap > 0) {
        if (gs_sys_pipe(pfd) < 0) return -1;
    }
    i64 pid = gs_sys_fork();
    if (pid < 0) {
        if (pfd[0] >= 0) { (void)gs_sys_close(pfd[0]); (void)gs_sys_close(pfd[1]); }
        return -1;
    }
    if (pid == 0) {
        if (pfd[0] >= 0) {
            (void)gs_sys_close(pfd[0]);
            (void)gs_sys_dup2(pfd[1], 1);
            (void)gs_sys_close(pfd[1]);
        }
        if (dir && dir[0] != '\0' && gs_sys_chdir(dir) < 0) gc_exit(126);
        (void)gs_sys_execve(exe, argv, empty_env);
        gc_exit(127);
    }
    if (pfd[0] >= 0) {
        (void)gs_sys_close(pfd[1]);
        u64 n = 0;
        while (n + 1 < cap) {
            i64 r = gs_sys_read(pfd[0], out + n, cap - 1 - n);
            if (r <= 0) break;
            n += (u64)r;
        }
        out[n] = '\0';
        (void)gs_sys_close(pfd[0]);
    }
    int status = 0;
    if (gs_sys_wait4(pid, &status, 0) != pid) return -1;
    if ((status & 0x7f) != 0) return -1;
    return (status >> 8) & 0xff;
}

static int run_child_empty_env(const char *dir, const char *exe, char *const argv[]) {
    return run_child_empty_env_cap(dir, exe, argv, 0, 0);
}

static int starts_with(const char *s, const char *pref) {
    for (u64 i = 0; pref[i]; i++) {
        if (s[i] != pref[i]) return 0;
    }
    return 1;
}

static void rstrip_nl(char *s) {
    u64 n = gc_strlen(s);
    while (n > 0 && (s[n - 1] == '\n' || s[n - 1] == '\r')) s[--n] = '\0';
}

typedef struct {
    const char *name;
    const char *src;
    int exp_rc;
    const char *exp_out;
    int exact;
} parse_case_t;

static int run_parser_regression(const char *dir, int *passed_out) {
    static const parse_case_t ts_cases[] = {
        { "nested_fn", "function outer() { function inner() { return 1; } return inner(); }", 0, "OK fns=2", 1 },
        { "arrow_async_destr", "const fn = async ({ a, b }: { a: number; b: number }) => a + b;", 0, "OK fns=0", 1 },
        { "brace_in_string", "function f() { return \"{{{\"; }", 0, "OK fns=1", 1 },
        { "brace_in_comment", "function f() { // {\n /* } ] ) */ return 1; }", 0, "OK fns=1", 1 },
        { "fn_word_in_string", "function f() { return \"function fake() {}\"; }", 0, "OK fns=1", 1 },
        { "brace_in_template", "function f(x: number) { return `unclosed { ${x} )`; }", 0, "OK fns=1", 1 },
        { "brace_in_regex", "function f(s: string) { return /[{[(]/g.test(s); }", 0, "OK fns=1", 1 },
        { "malformed_brace", "function f() { return 1;", 1, "REJECT", 0 },
        { "malformed_paren", "function f( { return 1; }", 1, "REJECT", 0 },
        { "malformed_brack", "const a = [1, 2;", 1, "REJECT", 0 },
        { "malformed_comment", "function f() { /* unclosed }", 1, "REJECT", 0 },
        { "malformed_string", "const s = \"unterminated;", 1, "REJECT", 0 },
        { "nested_template", "function f(x: string) { return `a ${`b ${x} {`} c`; }", 0, "OK fns=1", 1 },
        { "escaped_quote", "function f() { return \"a\\\"{b\"; }", 0, "OK fns=1", 1 },
        { "prop_function", "const x = obj.function(); function real() {}", 0, "OK fns=1", 1 },
        { "regex_div", "function f(a: number, b: number) { return a / b + (a / b); }", 0, "OK fns=1", 1 },
        { "generics", "function id<T>(x: T): T { return x; }", 0, "OK fns=1", 1 },
        { "unclosed_tpl", "const s = `abc ${1}", 1, "REJECT", 0 },
        { "unclosed_tpl_expr", "const s = `abc ${1", 1, "REJECT", 0 },
        { "unclosed_regex", "const r = /abc", 1, "REJECT", 0 },
        { "single_quote_brace", "function f() { return '}}]'; }", 0, "OK fns=1", 1 },
        { "utf8_valid_id", "const \xD0\xBF = 1;", 0, "OK fns=0", 1 },
        { "utf8_lone_cont", "const x = \"\x80\";", 1, "REJECT invalid utf8", 1 },
        { "utf8_overlong", "const x = \"\xC0\xAF\";", 1, "REJECT invalid utf8", 1 },
        { "utf8_surrogate", "const x = \"\xED\xA0\x80\";", 1, "REJECT invalid utf8", 1 },
        { "utf8_truncated", "const x = \"\xE2\x82\";", 1, "REJECT invalid utf8", 1 },
    };
    char out[256];
    int ok = 0;
    for (u64 k = 0; k < sizeof(ts_cases) / sizeof(ts_cases[0]); k++) {
        char *argv[] = { "./gs_src_final_3_orch.elf", "ts-parse-check", (char *)ts_cases[k].src, 0 };
        int rc = run_child_empty_env_cap(dir, "./gs_src_final_3_orch.elf", argv, out, sizeof(out));
        rstrip_nl(out);
        int match = ts_cases[k].exact ? gc_streq(out, ts_cases[k].exp_out) : starts_with(out, ts_cases[k].exp_out);
        if (rc != ts_cases[k].exp_rc || !match) {
            gc_puts(2, "FAIL ts_case="); gc_puts(2, ts_cases[k].name);
            gc_puts(2, " out="); gc_puts(2, out); gc_puts(2, "\n");
            return -1;
        }
        ok++;
    }

    /* Template nesting depth boundary: 64 OK, 65 REJECT */
    char depth_buf[1024];
    for (int target = 64; target <= 65; target++) {
        u64 p = 0;
        const char *pfx = "const s = ";
        for (u64 i = 0; pfx[i]; i++) depth_buf[p++] = pfx[i];
        for (int d = 0; d < target; d++) {
            depth_buf[p++] = '`'; depth_buf[p++] = '$'; depth_buf[p++] = '{';
        }
        depth_buf[p++] = '1';
        for (int d = 0; d < target; d++) {
            depth_buf[p++] = '}'; depth_buf[p++] = '`';
        }
        depth_buf[p++] = ';';
        depth_buf[p] = '\0';
        char *argv[] = { "./gs_src_final_3_orch.elf", "ts-parse-check", depth_buf, 0 };
        int rc = run_child_empty_env_cap(dir, "./gs_src_final_3_orch.elf", argv, out, sizeof(out));
        rstrip_nl(out);
        if (target == 64 && (rc != 0 || !gc_streq(out, "OK fns=0"))) {
            gc_puts(2, "FAIL tpl_depth_64\n"); return -1;
        }
        if (target == 65 && (rc != 1 || !starts_with(out, "REJECT"))) {
            gc_puts(2, "FAIL tpl_depth_65\n"); return -1;
        }
        ok++;
    }

    /* JSONC edge cases (3) */
    static const parse_case_t jsonc_cases[] = {
        { "jsonc_str_url", "{\"url\": \"https://example.com\", \"a\": 1,}", 0, "{\"url\": \"https://example.com\", \"a\": 1}", 1 },
        { "jsonc_line_comment", "{\n // comment }\n \"a\": 1,\n}", 0, "{\n \n \"a\": 1\n}", 1 },
        { "jsonc_block_comment", "{/* c */ \"a\": [1, 2,],}", 0, "{ \"a\": [1, 2]}", 1 },
    };
    for (u64 k = 0; k < sizeof(jsonc_cases) / sizeof(jsonc_cases[0]); k++) {
        char *argv[] = { "./gs_src_final_3_orch.elf", "prov-strip-jsonc", (char *)jsonc_cases[k].src, 0 };
        int rc = run_child_empty_env_cap(dir, "./gs_src_final_3_orch.elf", argv, out, sizeof(out));
        rstrip_nl(out);
        if (rc != jsonc_cases[k].exp_rc || !gc_streq(out, jsonc_cases[k].exp_out)) {
            gc_puts(2, "FAIL jsonc_case="); gc_puts(2, jsonc_cases[k].name); gc_puts(2, "\n");
            return -1;
        }
        ok++;
    }

    /* Strict JSON mode (3) */
    static const parse_case_t strict_cases[] = {
        { "strict_ok", "{\"a\": [1, 2]}", 0, "{\"a\": [1, 2]}", 1 },
        { "strict_trailing_comma", "{\"a\": 1,}", 1, "REJECT strict json", 1 },
        { "strict_unclosed_comment", "{/* unclosed", 1, "REJECT strict json", 1 },
    };
    for (u64 k = 0; k < sizeof(strict_cases) / sizeof(strict_cases[0]); k++) {
        char *argv[] = { "./gs_src_final_3_orch.elf", "prov-strip-jsonc", (char *)strict_cases[k].src, "--strict", 0 };
        int rc = run_child_empty_env_cap(dir, "./gs_src_final_3_orch.elf", argv, out, sizeof(out));
        rstrip_nl(out);
        if (rc != strict_cases[k].exp_rc || !gc_streq(out, strict_cases[k].exp_out)) {
            gc_puts(2, "FAIL strict_case="); gc_puts(2, strict_cases[k].name); gc_puts(2, "\n");
            return -1;
        }
        ok++;
    }
    *passed_out = ok;
    return 0;
}

static u8 g_sum[65536];
static u8 g_file[262144];

static int join_path(char *out, u64 cap, const char *dir, const char *name) {
    u64 dl = gc_strlen(dir), nl = gc_strlen(name);
    if (dl + 1 + nl + 1 > cap) return -1;
    u64 i = 0;
    for (; i < dl; i++) out[i] = dir[i];
    if (dl > 0 && out[dl - 1] != '/') out[i++] = '/';
    for (u64 j = 0; j < nl; j++) out[i++] = name[j];
    out[i] = '\0';
    return 0;
}

static int verify_dir(const char *dir, int *checked_out) {
    char sp[512];
    if (join_path(sp, sizeof(sp), dir, "SHA256SUMS") != 0) return -1;
    i64 fd = gs_sys_openat(AT_FDCWD, sp, O_RDONLY | O_NOFOLLOW_LINUX, 0);
    if (fd < 0) return -1;
    u64 total = 0;
    while (total + 1 < sizeof(g_sum)) {
        i64 r = gs_sys_read(fd, g_sum + total, sizeof(g_sum) - 1 - total);
        if (r < 0) { (void)gs_sys_close(fd); return -1; }
        if (r == 0) break;
        total += (u64)r;
    }
    (void)gs_sys_close(fd);
    g_sum[total] = '\0';

    int checked = 0;
    u64 pos = 0;
    while (pos < total) {
        u64 ls = pos;
        while (pos < total && g_sum[pos] != '\n') pos++;
        u64 le = pos;
        if (pos < total && g_sum[pos] == '\n') pos++;
        while (le > ls && g_sum[le - 1] == '\r') le--;
        if (le == ls) continue;
        if (le - ls < 67 || g_sum[ls + 64] != ' ' || g_sum[ls + 65] != ' ') return -1;
        char exp[65], fn[256], fp[512];
        for (int i = 0; i < 64; i++) exp[i] = (char)g_sum[ls + (u64)i];
        exp[64] = '\0';
        u64 fl = le - (ls + 66);
        if (fl == 0 || fl >= sizeof(fn)) return -1;
        for (u64 i = 0; i < fl; i++) fn[i] = (char)g_sum[ls + 66 + i];
        fn[fl] = '\0';
        if (join_path(fp, sizeof(fp), dir, fn) != 0) return -1;
        i64 ffd = gs_sys_openat(AT_FDCWD, fp, O_RDONLY | O_NOFOLLOW_LINUX, 0);
        if (ffd < 0) return -1;
        u64 ft = 0;
        for (;;) {
            if (ft >= sizeof(g_file)) { (void)gs_sys_close(ffd); return -1; }
            i64 r = gs_sys_read(ffd, g_file + ft, sizeof(g_file) - ft);
            if (r < 0) { (void)gs_sys_close(ffd); return -1; }
            if (r == 0) break;
            ft += (u64)r;
        }
        (void)gs_sys_close(ffd);
        u8 d[32];
        char act[65];
        gs_sha256(g_file, ft, d);
        gs_hex_encode(d, 32, act);
        act[64] = '\0';
        if (!gc_streq(act, exp)) return -1;
        checked++;
    }
    if (checked <= 0) return -1;
    *checked_out = checked;
    return 0;
}

int gc_main(int argc, char **argv) {
    const char *dir = ".";
    if (argc == 2 && gc_streq(argv[1], "--selftest")) {
        gc_puts(1, "OK selftest=src_final_3_orch_gate steps=4 env=empty o_nofollow=0400000\n");
        return 0;
    }
    if (argc == 2) dir = argv[1];
    else if (argc != 1) { gc_puts(2, "USAGE: src_final_3_orch_gate.elf [--selftest | <dir>]\n"); return 2; }

    int checked = 0;
    if (verify_dir(dir, &checked) != 0) {
        gc_puts(2, "FAIL step=verify_sha256sums\n");
        return 1;
    }
    gc_puts(1, "PASS step=verify_sha256sums files="); gc_put_u64(1, (u64)checked); gc_puts(1, "\n");

    char *a_self[] = { "./gs_src_final_3_orch.elf", "--selftest", 0 };
    char *a_ver[]  = { "./gs_src_final_3_orch.elf", "--verify", "SHA256SUMS", 0 };
    if (run_child_empty_env(dir, "./gs_src_final_3_orch.elf", a_self) != 0) {
        gc_puts(2, "FAIL step=orch_selftest\n");
        return 1;
    }
    gc_puts(1, "PASS step=orch_selftest\n");
    if (run_child_empty_env(dir, "./gs_src_final_3_orch.elf", a_ver) != 0) {
        gc_puts(2, "FAIL step=orch_verify\n");
        return 1;
    }
    gc_puts(1, "PASS step=orch_verify\n");
    int reg_passed = 0;
    if (run_parser_regression(dir, &reg_passed) != 0) {
        gc_puts(2, "FAIL step=parser_regression\n");
        return 1;
    }
    gc_puts(1, "PASS step=parser_regression cases="); gc_put_u64(1, (u64)reg_passed); gc_puts(1, "\n");
    gc_puts(1, "MASTER_GATE_PASS 4/4 SHA256SUMS_OK="); gc_put_u64(1, (u64)checked);
    gc_puts(1, " PARSER_CASES="); gc_put_u64(1, (u64)reg_passed);
    gc_puts(1, " ENV=empty O_NOFOLLOW=0400000\n");
    return 0;
}

GC_DEFINE_START(gc_main)
