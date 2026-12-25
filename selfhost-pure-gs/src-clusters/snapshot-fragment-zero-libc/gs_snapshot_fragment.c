/*
 * gs_snapshot_fragment.c — Standalone zero-libc ELF64 replacing:
 *   - src/fragment-impact.mjs (150 LOC)
 *   - src/fragment-routing.mjs (101 LOC)
 *   - src/snapshot-review.mjs (79 LOC)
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

static const char *const TOPOLOGY_SCHEMA = "gs-code/fragment-impact-topology-v1";
static const char *const ROUTING_SCHEMA  = "gs-code/fragment-boundary-routing-v1";

static int c_strcmp_lex(const char *a, const char *b) {
    unsigned long i = 0;
    while (a[i] && b[i]) {
        if ((unsigned char)a[i] < (unsigned char)b[i]) return -1;
        if ((unsigned char)a[i] > (unsigned char)b[i]) return 1;
        i++;
    }
    if (a[i] == '\0' && b[i] == '\0') return 0;
    return a[i] == '\0' ? -1 : 1;
}

static int parse_u64_ok(const char *s, unsigned long *out) {
    if (!s || !s[0]) return 0;
    unsigned long v = 0;
    for (unsigned long i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        unsigned long d = (unsigned long)(s[i] - '0');
        if (v > (0xffffffffffffffffUL - d) / 10UL) return 0;
        v = v * 10UL + d;
    }
    *out = v;
    return 1;
}

/* Exact binary search matching src/fragment-impact.mjs:ordinalOf */
static long ordinal_of_csv(const char *csv, const char *target) {
    if (!csv || !target) return -1;
    const char *starts[256];
    unsigned long lens[256];
    long n = 0;
    const char *p = csv;
    if (*p != '\0') {
        while (n < 256) {
            const char *q = p;
            while (*q && *q != ',') q++;
            starts[n] = p;
            lens[n] = (unsigned long)(q - p);
            /* Enforce strictly increasing order */
            if (n > 0) {
                unsigned long l1 = lens[n - 1], l2 = lens[n];
                unsigned long ml = l1 < l2 ? l1 : l2;
                int cmp = 0;
                for (unsigned long k = 0; k < ml; k++) {
                    if ((unsigned char)starts[n - 1][k] < (unsigned char)starts[n][k]) { cmp = -1; break; }
                    if ((unsigned char)starts[n - 1][k] > (unsigned char)starts[n][k]) { cmp = 1; break; }
                }
                if (cmp == 0) cmp = l1 < l2 ? -1 : (l1 > l2 ? 1 : 0);
                if (cmp >= 0) return -2; /* unordered or duplicate */
            }
            n++;
            if (*q == '\0') break;
            p = q + 1;
        }
    }
    unsigned long tlen = c_strlen(target);
    long lo = 0, hi = n;
    while (lo < hi) {
        long mid = (lo + hi) >> 1;
        unsigned long mlen = lens[mid];
        unsigned long ml = mlen < tlen ? mlen : tlen;
        int cmp = 0;
        for (unsigned long k = 0; k < ml; k++) {
            if ((unsigned char)starts[mid][k] < (unsigned char)target[k]) { cmp = -1; break; }
            if ((unsigned char)starts[mid][k] > (unsigned char)target[k]) { cmp = 1; break; }
        }
        if (cmp == 0) cmp = mlen < tlen ? -1 : (mlen > tlen ? 1 : 0);
        if (cmp < 0) lo = mid + 1;
        else hi = mid;
    }
    if (lo < n && lens[lo] == tlen) {
        int eq = 1;
        for (unsigned long k = 0; k < tlen; k++) {
            if (starts[lo][k] != target[k]) { eq = 0; break; }
        }
        if (eq) return lo;
    }
    return -1;
}

/* Topology arc bounds check matching src/fragment-impact.mjs:validateFragmentTopology */
static int validate_arc(unsigned long a, unsigned long k, unsigned long b,
                        unsigned long endpoints, unsigned long kinds) {
    if (a >= endpoints || b >= endpoints || k >= kinds) return 0;
    return 1;
}

/* Boundary owner check matching src/fragment-routing.mjs:validateBoundaryRouting */
static int validate_boundary_owner(unsigned long owner, unsigned long n_frags,
                                   unsigned long is_external) {
    if (owner >= n_frags) return 0;
    if (is_external != 0) return 0;
    return 1;
}

/* Review cache key validation matching src/snapshot-review.mjs */
static int valid_review_hashes(const char *before_h, const char *after_h) {
    return is_sha256_lower(before_h) && is_sha256_lower(after_h);
}

/* Memory weight matching src/snapshot-review.mjs:sealReport */
static unsigned long compute_seal_weight(unsigned long str_count, unsigned long str_chars,
                                         unsigned long obj_count, unsigned long arr_len,
                                         unsigned long prim_count, unsigned long key_count,
                                         unsigned long key_chars) {
    return str_count * 24UL + str_chars * 2UL +
           obj_count * 64UL + arr_len * 8UL +
           prim_count * 8UL + key_count * 24UL + key_chars * 2UL;
}

/* Cache admission policy matching src/snapshot-review.mjs:review */
static int review_policy_decide(unsigned long bytes, unsigned long budget,
                                unsigned long estimated_bytes,
                                unsigned long *evict_target_out) {
    if (bytes > budget) {
        *evict_target_out = 0;
        return 0; /* bypass */
    }
    if (estimated_bytes > budget || bytes > budget - estimated_bytes) {
        *evict_target_out = budget - bytes;
        return 2; /* evict to target */
    }
    *evict_target_out = 0;
    return 1; /* accept */
}

/* Symlink-safe zero-libc file existence/read check using O_NOFOLLOW */
static int verify_nofollow_file(const char *path) {
    long fd = gs_sys_openat_ro_nofollow(AT_FDCWD, path);
    if (fd < 0) return 0;
    char buf[16];
    long n = gs_sys_read(fd, buf, sizeof(buf));
    (void)gs_sys_close(fd);
    return n >= 0;
}

static void out_i64(long v) {
    if (v < 0) {
        out_str("-");
        out_u64((unsigned long)(-v));
    } else {
        out_u64((unsigned long)v);
    }
}

static int run_selftest(void) {
    int checks = 0;
    int fails = 0;

    #define CHK(cond) do { checks++; if (!(cond)) { fails++; } } while (0)

    /* Schema constants */
    CHK(c_streq(TOPOLOGY_SCHEMA, "gs-code/fragment-impact-topology-v1"));
    CHK(c_streq(ROUTING_SCHEMA,  "gs-code/fragment-boundary-routing-v1"));

    /* Lexicographic comparator */
    CHK(c_strcmp_lex("a", "b") < 0);
    CHK(c_strcmp_lex("b", "a") > 0);
    CHK(c_strcmp_lex("file:a.mjs", "file:a.mjs") == 0);
    CHK(c_strcmp_lex("file:a.mjs", "file:b.mjs") < 0);

    /* ordinal_of_csv (fragment-impact.mjs:ordinalOf) */
    CHK(ordinal_of_csv("a,b,c,d", "a") == 0);
    CHK(ordinal_of_csv("a,b,c,d", "c") == 2);
    CHK(ordinal_of_csv("a,b,c,d", "d") == 3);
    CHK(ordinal_of_csv("a,b,c,d", "e") == -1);
    CHK(ordinal_of_csv("a,b,c,d", "0") == -1);
    CHK(ordinal_of_csv("", "a") == -1);
    CHK(ordinal_of_csv("b,a", "a") == -2); /* unordered rejected */
    CHK(ordinal_of_csv("a,a,b", "a") == -2); /* duplicate rejected */

    /* validate_arc (fragment-impact.mjs:validateFragmentTopology) */
    CHK(validate_arc(0, 0, 1, 3, 2) == 1);
    CHK(validate_arc(2, 1, 0, 3, 2) == 1);
    CHK(validate_arc(3, 0, 0, 3, 2) == 0);
    CHK(validate_arc(0, 2, 0, 3, 2) == 0);
    CHK(validate_arc(0, 0, 3, 3, 2) == 0);

    /* validate_boundary_owner (fragment-routing.mjs:validateBoundaryRouting) */
    CHK(validate_boundary_owner(0, 4, 0) == 1);
    CHK(validate_boundary_owner(3, 4, 0) == 1);
    CHK(validate_boundary_owner(4, 4, 0) == 0);
    CHK(validate_boundary_owner(1, 4, 1) == 0); /* external cannot own */

    /* valid_review_hashes (snapshot-review.mjs) */
    const char *h1 = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const char *h2 = "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210";
    const char *hbad = "0123456789ABCDEF0123456789abcdef0123456789abcdef0123456789abcdef";
    CHK(valid_review_hashes(h1, h2) == 1);
    CHK(valid_review_hashes(h1, hbad) == 0);
    CHK(valid_review_hashes("short", h2) == 0);

    /* compute_seal_weight (snapshot-review.mjs:sealReport) */
    CHK(compute_seal_weight(1, 5, 1, 2, 1, 1, 3) == (24UL + 10UL + 64UL + 16UL + 8UL + 24UL + 6UL));
    CHK(compute_seal_weight(0, 0, 0, 0, 0, 0, 0) == 0UL);

    /* review_policy_decide (snapshot-review.mjs:review) */
    unsigned long target = 0;
    CHK(review_policy_decide(100, 1000, 500, &target) == 1);
    CHK(review_policy_decide(1200, 1000, 0, &target) == 0);
    CHK(review_policy_decide(600, 1000, 700, &target) == 2 && target == 400);
    CHK(review_policy_decide(1000, 1000, 1, &target) == 2 && target == 0);
    CHK(review_policy_decide(1000, 1000, 0, &target) == 1);

    #undef CHK

    if (fails == 0) {
        out_str("GS_SNAPSHOT_FRAGMENT_SELFTEST=PASS checks=");
        out_u64((unsigned long)checks);
        out_str(" fail=0\n");
        return 0;
    }
    err_str("GS_SNAPSHOT_FRAGMENT_SELFTEST=FAIL fails=");
    out_u64((unsigned long)fails);
    out_str("\n");
    return 1;
}

long gs_main(long argc, char **argv) {
    if (argc < 2) {
        err_str("usage: gs_snapshot_fragment.elf <--selftest|check-arc|ordinal-of|check-boundary|review-key|review-policy|seal-weight|verify-file>\n");
        return 2;
    }
    const char *cmd = argv[1];

    if (c_streq(cmd, "--selftest")) {
        return run_selftest();
    }
    if (c_streq(cmd, "check-arc") && argc == 7) {
        unsigned long a, k, b, endpoints, kinds;
        if (!parse_u64_ok(argv[2], &a) || !parse_u64_ok(argv[3], &k) ||
            !parse_u64_ok(argv[4], &b) || !parse_u64_ok(argv[5], &endpoints) ||
            !parse_u64_ok(argv[6], &kinds)) return 2;
        if (!validate_arc(a, k, b, endpoints, kinds)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "ordinal-of") && argc == 4) {
        long ord = ordinal_of_csv(argv[2], argv[3]);
        if (ord == -2) { err_str("UNORDERED\n"); return 2; }
        out_i64(ord);
        out_str("\n");
        return 0;
    }
    if (c_streq(cmd, "check-boundary") && argc == 5) {
        unsigned long n_frags, owner, is_ext;
        if (!parse_u64_ok(argv[2], &n_frags) || !parse_u64_ok(argv[3], &owner) ||
            !parse_u64_ok(argv[4], &is_ext)) return 2;
        if (!validate_boundary_owner(owner, n_frags, is_ext)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "review-key") && argc == 4) {
        if (!valid_review_hashes(argv[2], argv[3])) { err_str("INVALID\n"); return 1; }
        out_str(argv[2]);
        out_str(":");
        out_str(argv[3]);
        out_str("\n");
        return 0;
    }
    if (c_streq(cmd, "review-policy") && argc == 5) {
        unsigned long bytes, budget, est, target = 0;
        if (!parse_u64_ok(argv[2], &bytes) || !parse_u64_ok(argv[3], &budget) ||
            !parse_u64_ok(argv[4], &est)) return 2;
        int d = review_policy_decide(bytes, budget, est, &target);
        if (d == 0) { out_str("bypass\n"); return 0; }
        if (d == 2) { out_str("evict "); out_u64(target); out_str("\n"); return 0; }
        out_str("accept\n");
        return 0;
    }
    if (c_streq(cmd, "seal-weight") && argc == 9) {
        unsigned long sc, s_ch, oc, al, pc, kc, k_ch;
        if (!parse_u64_ok(argv[2], &sc) || !parse_u64_ok(argv[3], &s_ch) ||
            !parse_u64_ok(argv[4], &oc) || !parse_u64_ok(argv[5], &al) ||
            !parse_u64_ok(argv[6], &pc) || !parse_u64_ok(argv[7], &kc) ||
            !parse_u64_ok(argv[8], &k_ch)) return 2;
        out_u64(compute_seal_weight(sc, s_ch, oc, al, pc, kc, k_ch));
        out_str("\n");
        return 0;
    }
    if (c_streq(cmd, "verify-file") && argc == 3) {
        if (!verify_nofollow_file(argv[2])) { out_str("REJECTED\n"); return 1; }
        out_str("OK\n");
        return 0;
    }

    err_str("invalid command or arguments\n");
    return 2;
}
