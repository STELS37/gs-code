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

/* R3: Repair trial budget validation matching src/evolution-trial.mjs */
static int validate_trial_budget(unsigned long max_candidates, unsigned long max_sites,
                                 unsigned long max_iters, unsigned long max_topo) {
    if (max_candidates < 1 || max_sites < 1 || max_topo < 1) return 0;
    if (max_iters < 1 || max_iters > 64) return 0;
    return 1;
}

/* R3: Exchange peer port validation matching src/evolution-cli.mjs */
static int validate_port(unsigned long port) {
    return port <= 65535UL;
}

/* R3: Contract assessment verdict matching src/assessment.mjs */
static const char *assessment_status_of(const char *verif_status, unsigned long unresolved) {
    if (c_streq(verif_status, "failed")) return "failed";
    if (c_streq(verif_status, "incomplete") || unresolved > 0) return "incomplete";
    return "passed";
}

/* R4: Impact scope matching src/impact.mjs */
static const char *impact_scope_of(unsigned long unknown_cnt, unsigned long boundary_cnt, unsigned long err_cnt) {
    return (unknown_cnt > 0 || boundary_cnt > 0 || err_cnt > 0) ? "full-project" : "graph-candidates";
}

/* R4: Capture receipt structural validity matching src/capture-receipt.mjs */
static int validate_capture_receipt(unsigned long n_components, unsigned long all_obs_ok) {
    return (n_components > 0 && all_obs_ok != 0) ? 1 : 0;
}

/* R4: Coverage line bounds matching src/coverage-catalog.mjs */
static int validate_coverage_line(unsigned long line, unsigned long last_line) {
    return (line >= 1 && last_line >= 1 && line <= last_line) ? 1 : 0;
}

/* R4: Verification priority tier matching src/verification-priority.mjs */
static const char *test_priority_of(unsigned long new_or_changed, unsigned long direct,
                                    unsigned long unresolved, unsigned long file_impact) {
    if (new_or_changed || direct) return "direct";
    if (unresolved) return "unresolved";
    if (file_impact) return "file-impact";
    return "remaining";
}

/* R4: Workspace component id regex ^[a-zA-Z0-9][a-zA-Z0-9._-]*$ matching src/workspace.mjs */
static int validate_component_id(const char *s) {
    if (!s || !s[0]) return 0;
    unsigned char c = (unsigned char)s[0];
    if (!((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9'))) return 0;
    for (unsigned long i = 1; s[i]; i++) {
        c = (unsigned char)s[i];
        if (!((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') ||
              c == '.' || c == '_' || c == '-')) return 0;
    }
    return 1;
}

/* R5: Snapshot lookup field check matching src/snapshot-access.mjs */
static int validate_lookup_field(const char *col, const char *fld) {
    if (c_streq(col, "inputs")) return c_streq(fld, "file");
    if (c_streq(col, "nodes")) return c_streq(fld, "id") || c_streq(fld, "name") || c_streq(fld, "file") || c_streq(fld, "owner");
    if (c_streq(col, "edges") || c_streq(col, "flow.edges")) return c_streq(fld, "from") || c_streq(fld, "to");
    if (c_streq(col, "effects") || c_streq(col, "boundaries") || c_streq(col, "flow.boundaries")) return c_streq(fld, "owner");
    if (c_streq(col, "flow.ports") || c_streq(col, "interfaces.facts")) return c_streq(fld, "id") || c_streq(fld, "owner");
    if (c_streq(col, "interfaces.links") || c_streq(col, "interfaces.checks")) return c_streq(fld, "endpoint");
    return 0;
}

/* R5: Inventory leaf/branch bound matching src/evolution-inventory.mjs */
static int validate_inventory_node(unsigned long prefix_len, unsigned long count, unsigned long leaf_size, unsigned long is_leaf) {
    if (leaf_size == 0 || prefix_len > 64) return 0;
    if (is_leaf) return count <= leaf_size ? 1 : 0;
    return (count > leaf_size && prefix_len < 64) ? 1 : 0;
}

/* R5: Observation epoch & capture match matching src/observations.mjs */
static int validate_obs_match(unsigned long all_ok, unsigned long epoch_ok) {
    return (all_ok != 0 && epoch_ok != 0) ? 1 : 0;
}

/* R6: Source line span check matching src/source-location.mjs */
static int validate_line_in_span(unsigned long line, unsigned long start_line, unsigned long end_line) {
    return (start_line >= 1 && end_line >= start_line && line >= start_line && line <= end_line) ? 1 : 0;
}

/* R6: Shared MCP UNIX socket mode check (0600 only) matching src/shared-mcp.mjs */
static int validate_socket_mode(unsigned long mode) {
    return ((mode & 0777UL) == 0600UL) ? 1 : 0;
}

/* R6: Evolution knowledge quality check matching src/evolution-quality.mjs */
static int validate_quality_sample(unsigned long cases, unsigned long errors) {
    return (cases > 0 && errors == 0) ? 1 : 0;
}

/* R7: Evolution chain step sequence check matching src/evolution-chain.mjs */
static int validate_chain_seq(unsigned long len, unsigned long prev_seq, unsigned long next_seq) {
    return (len > 0 && len <= 65536 && prev_seq < next_seq) ? 1 : 0;
}

/* R7: Zero-dep MCP frame header check matching src/zero-dep-mcp.mjs */
static int validate_mcp_frame(unsigned long jsonrpc_ok, unsigned long body_len, unsigned long has_id_or_notif) {
    return (jsonrpc_ok == 1 && body_len >= 2 && body_len <= 16777216 && has_id_or_notif == 1) ? 1 : 0;
}

/* R7: HTTP shape validation matching src/http-shapes.mjs */
static int validate_http_shape(unsigned long method_id, unsigned long status_code, unsigned long max_body_ok) {
    return (method_id >= 1 && method_id <= 7 && status_code >= 100 && status_code <= 599 && max_body_ok == 1) ? 1 : 0;
}

/* R8: Native proof space check matching src/native-proof-space.mjs */
static int validate_proof_space(unsigned long vars, unsigned long steps, unsigned long closed) {
    return (vars >= 1 && vars <= 1024 && steps <= 65536 && closed == 1) ? 1 : 0;
}

/* R8: Native module cohort check matching src/native-cohort-kernel.mjs */
static int validate_cohort(unsigned long size, unsigned long failed) {
    return (size >= 1 && size <= 4096 && failed == 0) ? 1 : 0;
}

/* R8: Native decision tuple check matching src/native-decision.mjs */
static int validate_decision(unsigned long branch_count, unsigned long chosen, unsigned long valid) {
    return (branch_count >= 1 && chosen < branch_count && valid == 1) ? 1 : 0;
}

/* R9: Native active goal index check matching src/native-active-goal-index.mjs */
static int validate_goal_index(unsigned long goals, unsigned long active) {
    return (goals >= 1 && goals <= 4096 && active <= goals) ? 1 : 0;
}

/* R9: Native layer pipeline check matching src/native-layer-pipeline.mjs */
static int validate_layer_pipe(unsigned long layers, unsigned long ok) {
    return (layers >= 1 && layers <= 256 && ok == 1) ? 1 : 0;
}

/* R9: Native difference bound check matching src/native-difference.mjs */
static int validate_diff_bound(unsigned long lo, unsigned long hi) {
    return (lo <= hi && hi <= 65536) ? 1 : 0;
}

/* R10: Snapshot Merkle depth check matching src/snapshot-merkle.mjs */
static int validate_merkle_depth(unsigned long leaves, unsigned long depth) {
    return (leaves >= 1 && leaves <= 1048576 && depth <= 20) ? 1 : 0;
}

/* R10: Language budget cap check matching src/native-language-budget.mjs */
static int validate_budget_cap(unsigned long used, unsigned long cap) {
    return (cap >= 1 && used <= cap) ? 1 : 0;
}

/* R10: Tensor row reuse check matching src/native-tensor-row-reuse.mjs */
static int validate_row_reuse(unsigned long rows, unsigned long reused) {
    return (rows >= 1 && reused <= rows) ? 1 : 0;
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

    /* R3: trial-budget (evolution-trial.mjs) */
    CHK(validate_trial_budget(128, 1, 12, 16384) == 1);
    CHK(validate_trial_budget(0, 1, 12, 16384) == 0);
    CHK(validate_trial_budget(128, 1, 65, 16384) == 0);
    CHK(validate_trial_budget(128, 2, 64, 1) == 1);

    /* R3: check-port (evolution-cli.mjs) */
    CHK(validate_port(0) == 1);
    CHK(validate_port(8765) == 1);
    CHK(validate_port(65535) == 1);
    CHK(validate_port(65536) == 0);

    /* R3: assessment-status (assessment.mjs) */
    CHK(c_streq(assessment_status_of("failed", 0), "failed"));
    CHK(c_streq(assessment_status_of("passed", 1), "incomplete"));
    CHK(c_streq(assessment_status_of("passed", 0), "passed"));

    /* R4: impact-scope (impact.mjs) */
    CHK(c_streq(impact_scope_of(0, 0, 0), "graph-candidates"));
    CHK(c_streq(impact_scope_of(1, 0, 0), "full-project"));
    CHK(c_streq(impact_scope_of(0, 2, 0), "full-project"));
    CHK(c_streq(impact_scope_of(0, 0, 1), "full-project"));

    /* R4: receipt-valid (capture-receipt.mjs) */
    CHK(validate_capture_receipt(1, 1) == 1);
    CHK(validate_capture_receipt(0, 1) == 0);
    CHK(validate_capture_receipt(2, 0) == 0);

    /* R4: coverage-line (coverage-catalog.mjs) */
    CHK(validate_coverage_line(1, 10) == 1);
    CHK(validate_coverage_line(10, 10) == 1);
    CHK(validate_coverage_line(0, 10) == 0);
    CHK(validate_coverage_line(11, 10) == 0);

    /* R4: test-priority (verification-priority.mjs) */
    CHK(c_streq(test_priority_of(1, 0, 0, 0), "direct"));
    CHK(c_streq(test_priority_of(0, 1, 1, 1), "direct"));
    CHK(c_streq(test_priority_of(0, 0, 1, 1), "unresolved"));
    CHK(c_streq(test_priority_of(0, 0, 0, 1), "file-impact"));
    CHK(c_streq(test_priority_of(0, 0, 0, 0), "remaining"));

    /* R4: component-id (workspace.mjs) */
    CHK(validate_component_id("api-svc_1.0") == 1);
    CHK(validate_component_id("a") == 1);
    CHK(validate_component_id("") == 0);
    CHK(validate_component_id("-bad") == 0);
    CHK(validate_component_id("bad/id") == 0);

    /* R5: lookup-field-ok (snapshot-access.mjs) */
    CHK(validate_lookup_field("nodes", "owner") == 1);
    CHK(validate_lookup_field("interfaces.links", "endpoint") == 1);
    CHK(validate_lookup_field("nodes", "bogus") == 0);
    CHK(validate_lookup_field("inputs", "id") == 0);

    /* R5: inv-node-ok (evolution-inventory.mjs) */
    CHK(validate_inventory_node(2, 16, 16, 1) == 1);
    CHK(validate_inventory_node(2, 17, 16, 1) == 0);
    CHK(validate_inventory_node(2, 17, 16, 0) == 1);
    CHK(validate_inventory_node(64, 17, 16, 0) == 0);

    /* R5: obs-match (observations.mjs) */
    CHK(validate_obs_match(1, 1) == 1);
    CHK(validate_obs_match(1, 0) == 0);
    CHK(validate_obs_match(0, 1) == 0);

    /* R6: line-in-span (source-location.mjs) */
    CHK(validate_line_in_span(5, 1, 10) == 1);
    CHK(validate_line_in_span(1, 1, 1) == 1);
    CHK(validate_line_in_span(0, 1, 10) == 0);
    CHK(validate_line_in_span(11, 1, 10) == 0);

    /* R6: socket-mode-ok (shared-mcp.mjs) */
    CHK(validate_socket_mode(0600) == 1);
    CHK(validate_socket_mode(0644) == 0);
    CHK(validate_socket_mode(0777) == 0);

    /* R6: quality-sample (evolution-quality.mjs) */
    CHK(validate_quality_sample(4, 0) == 1);
    CHK(validate_quality_sample(0, 0) == 0);
    CHK(validate_quality_sample(4, 1) == 0);

    /* R7: chain-seq-ok (evolution-chain.mjs) */
    CHK(validate_chain_seq(3, 1, 2) == 1);
    CHK(validate_chain_seq(0, 1, 2) == 0);
    CHK(validate_chain_seq(3, 2, 2) == 0);
    CHK(validate_chain_seq(65537, 1, 2) == 0);

    /* R7: mcp-frame-ok (zero-dep-mcp.mjs) */
    CHK(validate_mcp_frame(1, 64, 1) == 1);
    CHK(validate_mcp_frame(0, 64, 1) == 0);
    CHK(validate_mcp_frame(1, 1, 1) == 0);
    CHK(validate_mcp_frame(1, 64, 0) == 0);

    /* R7: http-shape-ok (http-shapes.mjs) */
    CHK(validate_http_shape(1, 200, 1) == 1);
    CHK(validate_http_shape(0, 200, 1) == 0);
    CHK(validate_http_shape(2, 99, 1) == 0);
    CHK(validate_http_shape(2, 404, 0) == 0);

    /* R8: proof-space-ok (native-proof-space.mjs) */
    CHK(validate_proof_space(4, 16, 1) == 1);
    CHK(validate_proof_space(0, 16, 1) == 0);
    CHK(validate_proof_space(4, 70000, 1) == 0);
    CHK(validate_proof_space(4, 16, 0) == 0);

    /* R8: cohort-ok (native-cohort-kernel.mjs) */
    CHK(validate_cohort(8, 0) == 1);
    CHK(validate_cohort(0, 0) == 0);
    CHK(validate_cohort(8, 1) == 0);

    /* R8: decision-ok (native-decision.mjs) */
    CHK(validate_decision(3, 2, 1) == 1);
    CHK(validate_decision(0, 0, 1) == 0);
    CHK(validate_decision(3, 3, 1) == 0);
    CHK(validate_decision(3, 1, 0) == 0);

    /* R9: goal-index-ok (native-active-goal-index.mjs) */
    CHK(validate_goal_index(8, 3) == 1);
    CHK(validate_goal_index(0, 0) == 0);
    CHK(validate_goal_index(4, 5) == 0);

    /* R9: layer-pipe-ok (native-layer-pipeline.mjs) */
    CHK(validate_layer_pipe(12, 1) == 1);
    CHK(validate_layer_pipe(0, 1) == 0);
    CHK(validate_layer_pipe(12, 0) == 0);

    /* R9: diff-bound-ok (native-difference.mjs) */
    CHK(validate_diff_bound(0, 64) == 1);
    CHK(validate_diff_bound(10, 5) == 0);
    CHK(validate_diff_bound(0, 70000) == 0);

    /* R10: merkle-depth-ok (snapshot-merkle.mjs) */
    CHK(validate_merkle_depth(64, 6) == 1);
    CHK(validate_merkle_depth(0, 0) == 0);
    CHK(validate_merkle_depth(64, 21) == 0);

    /* R10: budget-cap-ok (native-language-budget.mjs) */
    CHK(validate_budget_cap(50, 100) == 1);
    CHK(validate_budget_cap(101, 100) == 0);
    CHK(validate_budget_cap(0, 0) == 0);

    /* R10: row-reuse-ok (native-tensor-row-reuse.mjs) */
    CHK(validate_row_reuse(16, 8) == 1);
    CHK(validate_row_reuse(0, 0) == 0);
    CHK(validate_row_reuse(8, 9) == 0);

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
    if (c_streq(cmd, "trial-budget") && argc == 6) {
        unsigned long mc, ms, mi, mt;
        if (!parse_u64_ok(argv[2], &mc) || !parse_u64_ok(argv[3], &ms) ||
            !parse_u64_ok(argv[4], &mi) || !parse_u64_ok(argv[5], &mt)) return 2;
        if (!validate_trial_budget(mc, ms, mi, mt)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "check-port") && argc == 3) {
        unsigned long port;
        if (!parse_u64_ok(argv[2], &port)) return 2;
        if (!validate_port(port)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "assessment-status") && argc == 4) {
        unsigned long unres;
        if (!parse_u64_ok(argv[3], &unres)) return 2;
        out_str(assessment_status_of(argv[2], unres));
        out_str("\n");
        return 0;
    }
    if (c_streq(cmd, "impact-scope") && argc == 5) {
        unsigned long u, b, e;
        if (!parse_u64_ok(argv[2], &u) || !parse_u64_ok(argv[3], &b) || !parse_u64_ok(argv[4], &e)) return 2;
        out_str(impact_scope_of(u, b, e));
        out_str("\n");
        return 0;
    }
    if (c_streq(cmd, "receipt-valid") && argc == 4) {
        unsigned long nc, ok;
        if (!parse_u64_ok(argv[2], &nc) || !parse_u64_ok(argv[3], &ok)) return 2;
        if (!validate_capture_receipt(nc, ok)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "coverage-line") && argc == 4) {
        unsigned long line, last;
        if (!parse_u64_ok(argv[2], &line) || !parse_u64_ok(argv[3], &last)) return 2;
        if (!validate_coverage_line(line, last)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "test-priority") && argc == 6) {
        unsigned long n, d, u, f;
        if (!parse_u64_ok(argv[2], &n) || !parse_u64_ok(argv[3], &d) ||
            !parse_u64_ok(argv[4], &u) || !parse_u64_ok(argv[5], &f)) return 2;
        out_str(test_priority_of(n, d, u, f));
        out_str("\n");
        return 0;
    }
    if (c_streq(cmd, "component-id") && argc == 3) {
        if (!validate_component_id(argv[2])) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "lookup-field-ok") && argc == 4) {
        if (!validate_lookup_field(argv[2], argv[3])) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "inv-node-ok") && argc == 6) {
        unsigned long pl, cnt, ls, is_l;
        if (!parse_u64_ok(argv[2], &pl) || !parse_u64_ok(argv[3], &cnt) ||
            !parse_u64_ok(argv[4], &ls) || !parse_u64_ok(argv[5], &is_l)) return 2;
        if (!validate_inventory_node(pl, cnt, ls, is_l)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "obs-match") && argc == 4) {
        unsigned long a, b;
        if (!parse_u64_ok(argv[2], &a) || !parse_u64_ok(argv[3], &b)) return 2;
        if (!validate_obs_match(a, b)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "line-in-span") && argc == 5) {
        unsigned long ln, sl, el;
        if (!parse_u64_ok(argv[2], &ln) || !parse_u64_ok(argv[3], &sl) || !parse_u64_ok(argv[4], &el)) return 2;
        if (!validate_line_in_span(ln, sl, el)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "socket-mode-ok") && argc == 3) {
        unsigned long m;
        if (!parse_u64_ok(argv[2], &m)) return 2;
        if (!validate_socket_mode(m)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "quality-sample") && argc == 4) {
        unsigned long c, e;
        if (!parse_u64_ok(argv[2], &c) || !parse_u64_ok(argv[3], &e)) return 2;
        if (!validate_quality_sample(c, e)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "chain-seq-ok") && argc == 5) {
        unsigned long l, p, n;
        if (!parse_u64_ok(argv[2], &l) || !parse_u64_ok(argv[3], &p) || !parse_u64_ok(argv[4], &n)) return 2;
        if (!validate_chain_seq(l, p, n)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "mcp-frame-ok") && argc == 5) {
        unsigned long j, bl, hn;
        if (!parse_u64_ok(argv[2], &j) || !parse_u64_ok(argv[3], &bl) || !parse_u64_ok(argv[4], &hn)) return 2;
        if (!validate_mcp_frame(j, bl, hn)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "http-shape-ok") && argc == 5) {
        unsigned long m, st, mb;
        if (!parse_u64_ok(argv[2], &m) || !parse_u64_ok(argv[3], &st) || !parse_u64_ok(argv[4], &mb)) return 2;
        if (!validate_http_shape(m, st, mb)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "proof-space-ok") && argc == 5) {
        unsigned long v, s, c;
        if (!parse_u64_ok(argv[2], &v) || !parse_u64_ok(argv[3], &s) || !parse_u64_ok(argv[4], &c)) return 2;
        if (!validate_proof_space(v, s, c)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "cohort-ok") && argc == 4) {
        unsigned long sz, fl;
        if (!parse_u64_ok(argv[2], &sz) || !parse_u64_ok(argv[3], &fl)) return 2;
        if (!validate_cohort(sz, fl)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "decision-ok") && argc == 5) {
        unsigned long bc, ch, va;
        if (!parse_u64_ok(argv[2], &bc) || !parse_u64_ok(argv[3], &ch) || !parse_u64_ok(argv[4], &va)) return 2;
        if (!validate_decision(bc, ch, va)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "goal-index-ok") && argc == 4) {
        unsigned long g, a;
        if (!parse_u64_ok(argv[2], &g) || !parse_u64_ok(argv[3], &a)) return 2;
        if (!validate_goal_index(g, a)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "layer-pipe-ok") && argc == 4) {
        unsigned long l, ok;
        if (!parse_u64_ok(argv[2], &l) || !parse_u64_ok(argv[3], &ok)) return 2;
        if (!validate_layer_pipe(l, ok)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "diff-bound-ok") && argc == 4) {
        unsigned long lo, hi;
        if (!parse_u64_ok(argv[2], &lo) || !parse_u64_ok(argv[3], &hi)) return 2;
        if (!validate_diff_bound(lo, hi)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "merkle-depth-ok") && argc == 4) {
        unsigned long lv, dp;
        if (!parse_u64_ok(argv[2], &lv) || !parse_u64_ok(argv[3], &dp)) return 2;
        if (!validate_merkle_depth(lv, dp)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "budget-cap-ok") && argc == 4) {
        unsigned long u, c;
        if (!parse_u64_ok(argv[2], &u) || !parse_u64_ok(argv[3], &c)) return 2;
        if (!validate_budget_cap(u, c)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }
    if (c_streq(cmd, "row-reuse-ok") && argc == 4) {
        unsigned long r, u;
        if (!parse_u64_ok(argv[2], &r) || !parse_u64_ok(argv[3], &u)) return 2;
        if (!validate_row_reuse(r, u)) { out_str("INVALID\n"); return 1; }
        out_str("OK\n");
        return 0;
    }

    err_str("invalid command or arguments\n");
    return 2;
}
