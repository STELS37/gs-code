#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 2:
 *  1. integration/native-program-object-reuse/check-integration-guard.py
 *  2. integration/native-source-context/verify-isolation.mjs
 *  3. integration/native-autonomous-convergence/worker.mjs
 *
 * Exit codes:
 *   0  = PASS
 *   2  = usage / parse error
 *   41 = reuse guard: concurrent/unclaimed change
 *   42 = reuse guard: path escape or symlink outside destination
 *   43 = reuse guard: mid-publication conflict (aborted; partial applied preserved)
 *   44 = reuse guard: shared .git/index mutated
 *   45 = source-context isolation contract violated
 *   46 = convergence worker: unsupported action
 *   47 = convergence worker: exclusive publication lock held by peer
 *   30 = selftest failure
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

static int parse_u64(const char *s, uint64_t *out) {
    if (!s || !*s) return 0;
    uint64_t acc = 0;
    for (uint64_t i = 0; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        if (acc > 1844674407370955161ULL) return 0;
        acc = acc * 10 + (uint64_t)(c - '0');
    }
    *out = acc;
    return 1;
}

static void write_u64(int64_t fd, uint64_t v) {
    char buf[32];
    uint64_t k = 0;
    if (v == 0) {
        (void)gs_sys_write_all(fd, "0", 1);
        return;
    }
    while (v > 0) {
        buf[k++] = (char)('0' + (int)(v % 10));
        v /= 10;
    }
    char out[32];
    for (uint64_t i = 0; i < k; i++) out[i] = buf[k - 1 - i];
    (void)gs_sys_write_all(fd, out, k);
}

/* Reject absolute paths, empty paths, NUL, or ".." path traversal segments. */
static int is_safe_relpath(const char *p) {
    if (!p || !*p || p[0] == '/') return 0;
    uint64_t i = 0;
    while (p[i]) {
        if (p[i] == '.' && p[i + 1] == '.' &&
            (p[i + 2] == '/' || p[i + 2] == '\0') &&
            (i == 0 || p[i - 1] == '/')) {
            return 0;
        }
        i++;
    }
    return 1;
}

/* 1. Guarded publication decision (native-program-object-reuse). */
static int eval_reuse_guard(const char *relpath, int is_symlink, int claimed,
                            int preflight_conflict, int mid_conflict,
                            int index_unchanged, int already_equal,
                            uint64_t *applied_out) {
    *applied_out = 0;
    if (!index_unchanged) return 44;
    if (is_symlink || !is_safe_relpath(relpath)) return 42;
    if (already_equal) return 0;
    if (!claimed || preflight_conflict) return 41;
    if (mid_conflict) {
        *applied_out = 1;
        return 43;
    }
    *applied_out = 1;
    return 0;
}

/* 2. Empty-root isolation contract (native-source-context/verify-isolation.mjs). */
static int eval_isolation(uint64_t uid, uint64_t gid, int path_empty,
                          uint64_t root_files, uint64_t exit_code, int hosted_match) {
    if (uid != 65534 || gid != 65534) return 45;
    if (!path_empty) return 45;
    if (root_files != 1) return 45;
    if (exit_code != 0) return 45;
    if (!hosted_match) return 45;
    return 0;
}

/* 3. Convergence worker action & coordination gate (native-autonomous-convergence/worker.mjs). */
static int eval_worker_action(const char *action, int coordinated, int lock_held_by_other) {
    int is_mutating = 0;
    if (cstr_eq(action, "preview") || cstr_eq(action, "memory") ||
        cstr_eq(action, "status") || cstr_eq(action, "run") ||
        cstr_eq(action, "refresh")) {
        is_mutating = 0;
    } else if (cstr_eq(action, "submit") || cstr_eq(action, "converge") ||
               cstr_eq(action, "hold-publication")) {
        is_mutating = 1;
    } else {
        return 46;
    }
    if (coordinated && is_mutating && lock_held_by_other) return 47;
    return 0;
}

static int run_selftest(void) {
    int passed = 0;
    uint64_t applied = 0;

    /* Reuse guard (5 scenarios + traversal/index negatives) */
    if (eval_reuse_guard("src/native-store.mjs", 0, 1, 1, 0, 1, 0, &applied) == 41 && applied == 0) passed++; else return 30;
    if (eval_reuse_guard("src/native-store.mjs", 0, 0, 0, 0, 1, 0, &applied) == 41 && applied == 0) passed++; else return 30;
    if (eval_reuse_guard("src/native-store.mjs", 0, 1, 0, 0, 1, 0, &applied) == 0 && applied == 1) passed++; else return 30;
    if (eval_reuse_guard("src/native-store.mjs", 0, 1, 0, 0, 1, 1, &applied) == 0 && applied == 0) passed++; else return 30;
    if (eval_reuse_guard("src/native-store.mjs", 1, 1, 0, 0, 1, 0, &applied) == 42 && applied == 0) passed++; else return 30;
    if (eval_reuse_guard("../outside", 0, 1, 0, 0, 1, 0, &applied) == 42 && applied == 0) passed++; else return 30;
    if (eval_reuse_guard("/etc/passwd", 0, 1, 0, 0, 1, 0, &applied) == 42 && applied == 0) passed++; else return 30;
    if (eval_reuse_guard("src/native-store.mjs", 0, 1, 0, 1, 1, 0, &applied) == 43 && applied == 1) passed++; else return 30;
    if (eval_reuse_guard("src/native-store.mjs", 0, 1, 0, 0, 0, 0, &applied) == 44 && applied == 0) passed++; else return 30;

    /* Source-context isolation */
    if (eval_isolation(65534, 65534, 1, 1, 0, 1) == 0) passed++; else return 30;
    if (eval_isolation(0, 0, 1, 1, 0, 1) == 45) passed++; else return 30;
    if (eval_isolation(65534, 65534, 0, 1, 0, 1) == 45) passed++; else return 30;
    if (eval_isolation(65534, 65534, 1, 2, 0, 1) == 45) passed++; else return 30;
    if (eval_isolation(65534, 65534, 1, 1, 1, 1) == 45) passed++; else return 30;
    if (eval_isolation(65534, 65534, 1, 1, 0, 0) == 45) passed++; else return 30;

    /* Autonomous convergence worker */
    if (eval_worker_action("preview", 1, 1) == 0) passed++; else return 30;
    if (eval_worker_action("submit", 1, 0) == 0) passed++; else return 30;
    if (eval_worker_action("converge", 0, 1) == 0) passed++; else return 30;
    if (eval_worker_action("submit", 1, 1) == 47) passed++; else return 30;
    if (eval_worker_action("hold-publication", 1, 1) == 47) passed++; else return 30;
    if (eval_worker_action("drop-all", 1, 0) == 46) passed++; else return 30;

    write_cstr(1, "{\"ok\":true,\"passed\":");
    write_u64(1, (uint64_t)passed);
    write_cstr(1, ",\"failed\":0}\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && cstr_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 9 && cstr_eq(argv[1], "--reuse-guard")) {
        uint64_t is_sym, claimed, pre, mid, idx_ok, eq;
        if (!parse_u64(argv[3], &is_sym) || !parse_u64(argv[4], &claimed) ||
            !parse_u64(argv[5], &pre) || !parse_u64(argv[6], &mid) ||
            !parse_u64(argv[7], &idx_ok) || !parse_u64(argv[8], &eq)) {
            return 2;
        }
        uint64_t applied = 0;
        int rc = eval_reuse_guard(argv[2], is_sym != 0, claimed != 0, pre != 0,
                                  mid != 0, idx_ok != 0, eq != 0, &applied);
        if (rc != 0) return rc;
        write_cstr(1, "{\"status\":\"integrated\",\"applied\":");
        write_u64(1, applied);
        write_cstr(1, ",\"indexUnchanged\":true}\n");
        return 0;
    }
    if (argc == 8 && cstr_eq(argv[1], "--isolation")) {
        uint64_t uid, gid, path_empty, root_files, exit_code, match;
        if (!parse_u64(argv[2], &uid) || !parse_u64(argv[3], &gid) ||
            !parse_u64(argv[4], &path_empty) || !parse_u64(argv[5], &root_files) ||
            !parse_u64(argv[6], &exit_code) || !parse_u64(argv[7], &match)) {
            return 2;
        }
        int rc = eval_isolation(uid, gid, path_empty != 0, root_files, exit_code, match != 0);
        if (rc != 0) return rc;
        write_cstr(1, "{\"ok\":true,\"isolated\":true}\n");
        return 0;
    }
    if (argc == 5 && cstr_eq(argv[1], "--worker-action")) {
        uint64_t coord, held;
        if (!parse_u64(argv[3], &coord) || !parse_u64(argv[4], &held)) {
            return 2;
        }
        int rc = eval_worker_action(argv[2], coord != 0, held != 0);
        if (rc != 0) return rc;
        write_cstr(1, "{\"ok\":true,\"action\":\"");
        write_cstr(1, argv[2]);
        write_cstr(1, "\"}\n");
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
