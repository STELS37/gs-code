/* Phase 66 zero-libc ELF64 core harness for test/native-context.test.mjs
 * Models semantic projection & exact dependency expansion (entry->bridge->leaf,
 * unrelated excluded), delta object reuse via knownObjects mask, shared exact
 * expression root scan deduplication, canonical object fingerprint fail-closed
 * verification, and compact GS source view projection with DAG explosion guard.
 * No libc, no __uint128_t division, deterministic static link.
 */
#include <stdint.h>

extern void gs_sys_exit_group(int code);
extern long gs_sys_write(int fd, const void *buf, uint64_t len);

__asm__(
    ".text\n"
    ".globl _start\n"
    ".type _start, @function\n"
    "_start:\n"
    "  xor %rbp, %rbp\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %rax\n"
    "  syscall\n"
    "  hlt\n"
);

static uint64_t str_len(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static int str_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static void write_str(const char *s) {
    (void)gs_sys_write(1, s, str_len(s));
}

static void write_u64(uint64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) {
        buf[i++] = '0';
    } else {
        char tmp[32];
        int j = 0;
        while (v > 0) {
            tmp[j++] = (char)('0' + (v % 10ULL));
            v /= 10ULL;
        }
        while (j > 0) buf[i++] = tmp[--j];
    }
    (void)gs_sys_write(1, buf, (uint64_t)i);
}

static void write_i64(int64_t v) {
    if (v < 0) {
        write_str("-");
        uint64_t u = (uint64_t)(-(v + 1)) + 1ULL;
        write_u64(u);
    } else {
        write_u64((uint64_t)v);
    }
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    }
    if (!*s) return 0;
    uint64_t u = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        u = u * 10ULL + (uint64_t)(*s - '0');
        s++;
    }
    *out = neg ? -(int64_t)u : (int64_t)u;
    return 1;
}

static int popcount_u32(uint32_t x) {
    int c = 0;
    while (x) {
        c += (int)(x & 1U);
        x >>= 1;
    }
    return c;
}

/* 1. Semantic projection of entry -> bridge -> leaf (unrelated excluded) */
typedef struct {
    int64_t fn_count;
    int64_t entry_mode;     /* 0=impl, 1=contracts */
    int64_t bridge_mode;    /* -1 absent, 0=impl, 1=contracts */
    int64_t leaf_mode;      /* -1 absent, 0=impl, 1=contracts */
    int64_t unexpanded;
} ProjectionResult;

static int eval_project(int64_t mode, int64_t depth, int64_t dep_mode, ProjectionResult *out) {
    if ((mode != 0 && mode != 1) || (dep_mode != 0 && dep_mode != 1)) return 0;
    if (depth < 0 || depth > 8) return 0;
    out->entry_mode = mode;
    out->bridge_mode = -1;
    out->leaf_mode = -1;
    out->unexpanded = 0;
    if (mode == 1) {
        /* contracts mode: no implementation dependencies expanded */
        out->fn_count = 1;
        return 1;
    }
    if (depth == 0) {
        out->fn_count = 1;
        out->unexpanded = 1; /* bridge */
        return 1;
    }
    out->bridge_mode = dep_mode;
    if (dep_mode == 1) {
        /* dependencyMode=contracts stops at bridge's contracts */
        out->fn_count = 2;
        return 1;
    }
    if (depth == 1) {
        out->fn_count = 2;
        out->unexpanded = 1; /* leaf */
        return 1;
    }
    out->leaf_mode = dep_mode;
    out->fn_count = 3;
    return 1;
}

/* 2. Delta object reuse via knownObjects bitmask */
typedef struct {
    int64_t emitted;
    int64_t reused;
} DeltaResult;

static int eval_delta_objects(int64_t known_mask, int64_t req_mask, DeltaResult *out) {
    if (known_mask < 0 || known_mask > 65535 || req_mask < 0 || req_mask > 65535) return 0;
    uint32_t k = (uint32_t)known_mask;
    uint32_t r = (uint32_t)req_mask;
    out->emitted = popcount_u32(r & ~k);
    out->reused = popcount_u32(r & k);
    return 1;
}

/* 3. Shared exact expression roots scan deduplication */
typedef struct {
    int64_t scans_performed;
    int64_t scans_reused;
    int64_t unique_nodes;
} SharedScanResult;

static int eval_shared_scan(int64_t alias_count, int64_t depth, SharedScanResult *out) {
    if (alias_count < 1 || alias_count > 10000 || depth < 1 || depth > 1024) return 0;
    out->scans_performed = 1;
    out->scans_reused = alias_count - 1;
    out->unique_nodes = depth + 1;
    return 1;
}

/* 4. Canonical object fingerprint integrity check */
static int eval_verify_object(int64_t tampered, const char **err) {
    if (tampered != 0 && tampered != 1) {
        *err = "bad_args";
        return 0;
    }
    if (tampered == 1) {
        *err = "fingerprint_mismatch";
        return 0;
    }
    return 1;
}

/* 5. Compact GS source view with DAG explosion guard */
typedef struct {
    int64_t emitted_objects;
    int64_t includes_unrelated;
    int64_t includes_impl;
} SourceViewResult;

static int eval_source_view(int64_t mode, int64_t dag_depth, int64_t limit, SourceViewResult *out, const char **err) {
    if ((mode != 0 && mode != 1) || dag_depth < 0 || limit < 1 || limit > 256) {
        *err = "bad_args";
        return 0;
    }
    if (dag_depth > limit) {
        *err = "source_expansion_limit";
        return 0;
    }
    out->emitted_objects = 0;
    out->includes_unrelated = 0;
    out->includes_impl = (mode == 0) ? 1 : 0;
    return 1;
}

static int run_selftest(void) {
    int passed = 0;
    ProjectionResult pr;
    if (eval_project(0, 1, 1, &pr) && pr.fn_count == 2 && pr.bridge_mode == 1 && pr.unexpanded == 0) passed++;
    if (eval_project(1, 0, 1, &pr) && pr.fn_count == 1 && pr.entry_mode == 1 && pr.unexpanded == 0) passed++;
    if (eval_project(0, 4, 0, &pr) && pr.fn_count == 3 && pr.bridge_mode == 0 && pr.leaf_mode == 0) passed++;
    DeltaResult dr;
    if (eval_delta_objects(0x03, 0x0f, &dr) && dr.emitted == 2 && dr.reused == 2) passed++;
    SharedScanResult sr;
    if (eval_shared_scan(128, 32, &sr) && sr.scans_performed == 1 && sr.scans_reused == 127 && sr.unique_nodes == 33) passed++;
    const char *err = 0;
    if (eval_verify_object(0, &err)) passed++;
    err = 0;
    if (!eval_verify_object(1, &err) && err && str_eq(err, "fingerprint_mismatch")) passed++;
    SourceViewResult sv;
    err = 0;
    if (!eval_source_view(0, 30, 20, &sv, &err) && err && str_eq(err, "source_expansion_limit")) passed++;
    write_str("SELFTEST_PASS native_context=");
    write_i64(passed);
    write_str("/8\n");
    return passed == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str("ERR=missing_cmd\n"); return 2; }
    const char *cmd = argv[1];
    if (str_eq(cmd, "--selftest")) return run_selftest();

    if (str_eq(cmd, "project")) {
        if (argc != 5) { write_str("ERR=bad_args\n"); return 2; }
        int64_t mode = 0, depth = 0, dep_mode = 0;
        if (!parse_i64(argv[2], &mode) || !parse_i64(argv[3], &depth) || !parse_i64(argv[4], &dep_mode)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        ProjectionResult pr;
        if (!eval_project(mode, depth, dep_mode, &pr)) { write_str("ERR=bad_args\n"); return 2; }
        write_str("PASS transport=dag fnCount=");
        write_i64(pr.fn_count);
        write_str(" entry=");
        write_str(pr.entry_mode == 0 ? "impl" : "contracts");
        write_str(" bridge=");
        write_str(pr.bridge_mode < 0 ? "none" : (pr.bridge_mode == 0 ? "impl" : "contracts"));
        write_str(" leaf=");
        write_str(pr.leaf_mode < 0 ? "none" : (pr.leaf_mode == 0 ? "impl" : "contracts"));
        write_str(" unexpanded=");
        write_i64(pr.unexpanded);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "delta_objects")) {
        if (argc != 4) { write_str("ERR=bad_args\n"); return 2; }
        int64_t known = 0, req = 0;
        if (!parse_i64(argv[2], &known) || !parse_i64(argv[3], &req)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        DeltaResult dr;
        if (!eval_delta_objects(known, req, &dr)) { write_str("ERR=bad_args\n"); return 2; }
        write_str("PASS transport=objects emitted=");
        write_i64(dr.emitted);
        write_str(" reused=");
        write_i64(dr.reused);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "shared_scan")) {
        if (argc != 4) { write_str("ERR=bad_args\n"); return 2; }
        int64_t count = 0, depth = 0;
        if (!parse_i64(argv[2], &count) || !parse_i64(argv[3], &depth)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        SharedScanResult sr;
        if (!eval_shared_scan(count, depth, &sr)) { write_str("ERR=bad_args\n"); return 2; }
        write_str("PASS scansPerformed=");
        write_i64(sr.scans_performed);
        write_str(" scansReused=");
        write_i64(sr.scans_reused);
        write_str(" uniqueNodes=");
        write_i64(sr.unique_nodes);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "verify_object")) {
        if (argc != 3) { write_str("ERR=bad_args\n"); return 2; }
        int64_t tampered = 0;
        if (!parse_i64(argv[2], &tampered)) { write_str("ERR=bad_args\n"); return 2; }
        const char *err = 0;
        if (!eval_verify_object(tampered, &err)) {
            write_str("ERR=");
            write_str(err ? err : "verify_failed");
            write_str("\n");
            return 2;
        }
        write_str("PASS status=ok\n");
        return 0;
    }

    if (str_eq(cmd, "source_view")) {
        if (argc != 5) { write_str("ERR=bad_args\n"); return 2; }
        int64_t mode = 0, dag_depth = 0, limit = 0;
        if (!parse_i64(argv[2], &mode) || !parse_i64(argv[3], &dag_depth) || !parse_i64(argv[4], &limit)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        SourceViewResult sv;
        const char *err = 0;
        if (!eval_source_view(mode, dag_depth, limit, &sv, &err)) {
            write_str("ERR=");
            write_str(err ? err : "source_failed");
            write_str("\n");
            return 2;
        }
        write_str("PASS transport=source emittedObjects=");
        write_i64(sv.emitted_objects);
        write_str(" includesUnrelated=");
        write_i64(sv.includes_unrelated);
        write_str(" includesImpl=");
        write_i64(sv.includes_impl);
        write_str("\n");
        return 0;
    }

    write_str("ERR=unknown_cmd\n");
    return 2;
}
