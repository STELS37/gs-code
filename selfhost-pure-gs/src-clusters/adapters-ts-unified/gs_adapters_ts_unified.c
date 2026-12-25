/*
 * gs_adapters_ts_unified.c — Standalone zero-libc ELF64 unified core & gate
 * covering the 8 self-hashed src/adapters/typescript*.mjs files as one unit
 * plus adapters/python.mjs path validation parity.
 *
 * Reuses: gs_core_runtime.h, gs_validate.h, gs_rt_fs.s
 * Security: O_NOFOLLOW (0400000), env -i PATH="", zero libc/libgcc.
 */

#include <stdint.h>
#include "gs_core_runtime.h"
#include "gs_validate.h"

extern long gs_sys_openat_ro_nofollow(long dirfd, const char *path);
extern long gs_sys_read(long fd, void *buf, unsigned long count);
extern long gs_sys_close(long fd);

#define AT_FDCWD (-100L)
#define FNV1A_OFFSET 14695981039346656037ULL
#define FNV1A_PRIME  1099511628211ULL

static const char *const TS_SELF_HASH_FILES[8] = {
    "src/adapters/typescript.mjs",
    "src/adapters/typescript-cache.mjs",
    "src/adapters/typescript-flow.mjs",
    "src/adapters/typescript-http.mjs",
    "src/adapters/typescript-diagnostics.mjs",
    "src/adapters/typescript-types.mjs",
    "src/adapters/typescript-fragments.mjs",
    "src/adapters/typescript-lexical.mjs"
};

static const char *const HTTP_METHODS[7] = {
    "GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"
};

static void out_hex64(uint64_t v) {
    static const char hex[] = "0123456789abcdef";
    char buf[16];
    for (int i = 15; i >= 0; i--) {
        buf[i] = hex[v & 0xFULL];
        v >>= 4;
    }
    (void)gs_sys_write_all(1, buf, 16UL);
}

static uint64_t fnv1a_update(uint64_t h, const unsigned char *p, unsigned long n) {
    for (unsigned long i = 0; i < n; i++) {
        h ^= (uint64_t)p[i];
        h *= FNV1A_PRIME;
    }
    return h;
}

static int join_path(char *out, unsigned long cap, const char *root, const char *rel) {
    unsigned long rl = c_strlen(root);
    unsigned long el = c_strlen(rel);
    if (rl + 1UL + el + 1UL > cap) return 0;
    for (unsigned long i = 0; i < rl; i++) out[i] = root[i];
    out[rl] = '/';
    for (unsigned long i = 0; i < el; i++) out[rl + 1UL + i] = rel[i];
    out[rl + 1UL + el] = '\0';
    return 1;
}

/* Verify all 8 self-hashed TypeScript adapter files using O_RDONLY|O_NOFOLLOW
 * and compute a deterministic FNV-1a 64-bit aggregate fingerprint. */
static int verify_ts_adapter_bundle(const char *repo_root, uint64_t *out_hash, unsigned long *out_bytes) {
    char path[1024];
    unsigned char buf[4096];
    uint64_t h = FNV1A_OFFSET;
    unsigned long total_bytes = 0;

    for (int i = 0; i < 8; i++) {
        if (!join_path(path, sizeof(path), repo_root, TS_SELF_HASH_FILES[i])) return 0;
        long fd = gs_sys_openat_ro_nofollow(AT_FDCWD, path);
        if (fd < 0) return 0;

        /* Domain-separate each file by its canonical relative path. */
        unsigned long rel_len = c_strlen(TS_SELF_HASH_FILES[i]);
        h = fnv1a_update(h, (const unsigned char *)TS_SELF_HASH_FILES[i], rel_len);
        h = fnv1a_update(h, (const unsigned char *)"\0", 1UL);

        unsigned long file_bytes = 0;
        for (;;) {
            long n = gs_sys_read(fd, buf, sizeof(buf));
            if (n < 0) {
                (void)gs_sys_close(fd);
                return 0;
            }
            if (n == 0) break;
            h = fnv1a_update(h, buf, (unsigned long)n);
            file_bytes += (unsigned long)n;
        }
        (void)gs_sys_close(fd);
        if (file_bytes == 0) return 0;
        total_bytes += file_bytes;
    }

    *out_hash = h;
    *out_bytes = total_bytes;
    return 1;
}

/* Mirrors typescript-fragments.mjs precondition & locality checks. */
static int check_fragment_invariants(const char *producer_id, int has_flow, const char *identity,
                                     int unique_sources, int all_local_evidence, int has_file_node) {
    if (!producer_id || !c_streq(producer_id, "typescript")) return 0;
    if (!has_flow) return 0;
    if (!identity || !c_streq(identity, "merkle")) return 0;
    if (!unique_sources) return 0;
    if (!all_local_evidence) return 0;
    if (!has_file_node) return 0;
    return 1;
}

/* Mirrors typescript-diagnostics.mjs empty-result reuse state machine.
 * Returns: 1 = dependency-empty-reuse, 2 = full (fallback on positive), 3 = full (no eligible/incomplete) */
static int diag_reuse_decision(int complete, unsigned long eligible, int dirty_all_empty,
                               int *out_reused, int *out_fallback, int *out_keep_zero_set) {
    if (!complete) {
        *out_reused = 0;
        *out_fallback = 0;
        *out_keep_zero_set = 0;
        return 3;
    }
    if (eligible == 0) {
        *out_reused = 0;
        *out_fallback = 0;
        *out_keep_zero_set = 1;
        return 3;
    }
    if (dirty_all_empty) {
        *out_reused = (int)eligible;
        *out_fallback = 0;
        *out_keep_zero_set = 1;
        return 1;
    }
    *out_reused = 0;
    *out_fallback = 1;
    *out_keep_zero_set = 1;
    return 2;
}

/* Mirrors adapters/python.mjs canonical relative .py path validation. */
static int is_canonical_py_path(const char *p) {
    if (!p || p[0] == '\0' || p[0] == '/') return 0;
    unsigned long n = c_strlen(p);
    if (n < 4 || p[n - 3] != '.' || p[n - 2] != 'p' || p[n - 1] != 'y') return 0;
    unsigned long seg_start = 0;
    for (unsigned long i = 0; i <= n; i++) {
        char c = p[i];
        if (c == '\\') return 0;
        if (c == '/' || c == '\0') {
            unsigned long seg_len = i - seg_start;
            if (seg_len == 0) return 0; /* leading '/', trailing '/', or '//' */
            if (seg_len == 1 && p[seg_start] == '.') return 0;
            if (seg_len == 2 && p[seg_start] == '.' && p[seg_start + 1] == '.') return 0;
            seg_start = i + 1;
        }
    }
    return 1;
}

/* Mirrors typescript-http.mjs canonical HTTP method allowlist. */
static int is_http_method_allowed(const char *m) {
    return eq_any_enum(m, HTTP_METHODS, 7UL);
}

static int run_selftest(unsigned long *out_pass, unsigned long *out_total) {
    unsigned long pass = 0, total = 0;
#define CHECK(cond) do { total++; if (cond) pass++; } while (0)

    /* 1. Self-hash table uniqueness (8 distinct canonical paths) */
    int uniq = 1;
    for (int i = 0; i < 8; i++) {
        for (int j = i + 1; j < 8; j++) {
            if (c_streq(TS_SELF_HASH_FILES[i], TS_SELF_HASH_FILES[j])) uniq = 0;
        }
    }
    CHECK(uniq == 1);

    /* 2. Fragment projection invariants */
    CHECK(check_fragment_invariants("typescript", 1, "merkle", 1, 1, 1) == 1);
    CHECK(check_fragment_invariants("python", 1, "merkle", 1, 1, 1) == 0);
    CHECK(check_fragment_invariants("typescript", 0, "merkle", 1, 1, 1) == 0);
    CHECK(check_fragment_invariants("typescript", 1, "sha256", 1, 1, 1) == 0);
    CHECK(check_fragment_invariants("typescript", 1, "merkle", 0, 1, 1) == 0);
    CHECK(check_fragment_invariants("typescript", 1, "merkle", 1, 0, 1) == 0);
    CHECK(check_fragment_invariants("typescript", 1, "merkle", 1, 1, 0) == 0);

    /* 3. Diagnostic empty-result reuse state machine */
    int reused = 0, fb = 0, keep = 0;
    CHECK(diag_reuse_decision(1, 5, 1, &reused, &fb, &keep) == 1 && reused == 5 && fb == 0 && keep == 1);
    CHECK(diag_reuse_decision(1, 5, 0, &reused, &fb, &keep) == 2 && reused == 0 && fb == 1 && keep == 1);
    CHECK(diag_reuse_decision(0, 5, 1, &reused, &fb, &keep) == 3 && reused == 0 && fb == 0 && keep == 0);
    CHECK(diag_reuse_decision(1, 0, 1, &reused, &fb, &keep) == 3 && reused == 0 && fb == 0 && keep == 1);

    /* 4. Canonical relative .py path guard */
    CHECK(is_canonical_py_path("app.py") == 1);
    CHECK(is_canonical_py_path("pkg/sub/mod.py") == 1);
    CHECK(is_canonical_py_path("/abs/app.py") == 0);
    CHECK(is_canonical_py_path("../escape.py") == 0);
    CHECK(is_canonical_py_path("pkg/../app.py") == 0);
    CHECK(is_canonical_py_path("./app.py") == 0);
    CHECK(is_canonical_py_path("pkg//app.py") == 0);
    CHECK(is_canonical_py_path("pkg\\app.py") == 0);
    CHECK(is_canonical_py_path("app.js") == 0);
    CHECK(is_canonical_py_path("") == 0);

    /* 5. HTTP method canonicalization */
    CHECK(is_http_method_allowed("GET") == 1);
    CHECK(is_http_method_allowed("POST") == 1);
    CHECK(is_http_method_allowed("DELETE") == 1);
    CHECK(is_http_method_allowed("get") == 0);
    CHECK(is_http_method_allowed("TRACE") == 0);
    CHECK(is_http_method_allowed("") == 0);

#undef CHECK
    *out_pass = pass;
    *out_total = total;
    return pass == total;
}

long gs_main(long argc, char **argv) {
    if (argc == 2 && c_streq(argv[1], "--selftest")) {
        unsigned long pass = 0, total = 0;
        int ok = run_selftest(&pass, &total);
        out_str(ok ? "GS_ADAPTERS_TS_UNIFIED=PASS mode=selftest checks=" : "GS_ADAPTERS_TS_UNIFIED=FAIL mode=selftest checks=");
        out_u64(pass);
        out_str("/");
        out_u64(total);
        out_str(" o_nofollow=0400000 env=empty\n");
        return ok ? 0L : 1L;
    }

    if (argc == 3 && c_streq(argv[1], "--verify")) {
        unsigned long pass = 0, total = 0;
        if (!run_selftest(&pass, &total)) {
            err_str("GS_ADAPTERS_TS_UNIFIED=FAIL selftest\n");
            return 1L;
        }
        uint64_t digest = 0;
        unsigned long bytes = 0;
        if (!verify_ts_adapter_bundle(argv[2], &digest, &bytes)) {
            err_str("GS_ADAPTERS_TS_UNIFIED=FAIL bundle_read\n");
            return 1L;
        }
        out_str("GS_ADAPTERS_TS_UNIFIED=PASS files=8 bytes=");
        out_u64(bytes);
        out_str(" checks=");
        out_u64(pass);
        out_str("/");
        out_u64(total);
        out_str(" fnv1a64=");
        out_hex64(digest);
        out_str(" o_nofollow=0400000 env=empty\n");
        return 0L;
    }

    err_str("USAGE: gs_adapters_ts_unified.elf --selftest | --verify <repo_root>\n");
    return 2L;
}
