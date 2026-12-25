/*
 * GS-SRC-CLUSTER4-LANG-PROOF-RECORDS-ZERO-LIBC
 * Unified standalone zero-libc ELF64 subsystem core covering Cluster #4
 * (language_proof_records_other: 133 root src .mjs files).
 *
 * Reuses:
 *   - selfhost-pure-gs/runtime/gs_core_runtime.h
 *   - selfhost-pure-gs/runtime/gs_validate.h
 *   - selfhost-pure-gs/runtime/gs_rt_arena.s
 *   - selfhost-pure-gs/runtime/gs_rt_fs.s (O_NOFOLLOW=0400000)
 *   - selfhost-pure-gs/runtime/gs_rt_crypto.s (SHA-256 + gs_ct_eq)
 *
 * Zero libc, zero libgcc, zero stubs, zero duplicate SHA-256 pin tables.
 */

#include <stdint.h>
#include "gs_core_runtime.h"
#include "gs_validate.h"

#define AT_FDCWD_VAL (-100L)
#define O_NOFOLLOW_OCT 0400000

extern int64_t gs_sys_openat_ro_nofollow(int64_t dirfd, const char *path);
extern int64_t gs_sys_read(int64_t fd, void *buf, uint64_t count);
extern int64_t gs_sys_close(int64_t fd);
extern void gs_sha256(const uint8_t *data, uint64_t len, uint8_t out[32]);
extern int64_t gs_ct_eq(const uint8_t *a, const uint8_t *b, uint64_t len);
extern void gs_hex_encode(const uint8_t *src, uint64_t len, uint8_t *dst);

/* ===== 1. Dependency Graph, Topological Sort, Impact Closure, Affine Cost ===== */

#define MAX_NODES 32

typedef struct {
    uint32_t n;
    uint8_t adj[MAX_NODES][MAX_NODES]; /* adj[u][v] == 1 means u -> v (u precedes v) */
} dep_graph_t;

static void dg_init(dep_graph_t *g, uint32_t n) {
    g->n = n > MAX_NODES ? MAX_NODES : n;
    for (uint32_t i = 0; i < MAX_NODES; i++) {
        for (uint32_t j = 0; j < MAX_NODES; j++) g->adj[i][j] = 0;
    }
}

static int dg_add_edge(dep_graph_t *g, uint32_t u, uint32_t v) {
    if (!g || u >= g->n || v >= g->n) return 0;
    g->adj[u][v] = 1;
    return 1;
}

/* Deterministic Kahn's topological sort; returns 0 on cycle or invalid input. */
static int dg_topo_sort(const dep_graph_t *g, uint32_t *order, uint32_t *out_len) {
    if (!g || !order || !out_len || g->n == 0) return 0;
    uint32_t indeg[MAX_NODES] = {0};
    uint8_t used[MAX_NODES] = {0};
    for (uint32_t u = 0; u < g->n; u++) {
        for (uint32_t v = 0; v < g->n; v++) {
            if (g->adj[u][v]) indeg[v]++;
        }
    }
    uint32_t k = 0;
    for (uint32_t step = 0; step < g->n; step++) {
        uint32_t pick = MAX_NODES;
        /* Always pick smallest node id with indeg == 0 for determinism */
        for (uint32_t u = 0; u < g->n; u++) {
            if (!used[u] && indeg[u] == 0) { pick = u; break; }
        }
        if (pick == MAX_NODES) return 0; /* Cycle detected -> fail closed */
        used[pick] = 1;
        order[k++] = pick;
        for (uint32_t v = 0; v < g->n; v++) {
            if (g->adj[pick][v]) indeg[v]--;
        }
    }
    *out_len = k;
    return 1;
}

/* Transitive impact closure via BFS from seed node (fragment-impact / impact.mjs). */
static uint32_t dg_impact_closure(const dep_graph_t *g, uint32_t seed, uint8_t reached[MAX_NODES]) {
    if (!g || seed >= g->n || !reached) return 0;
    for (uint32_t i = 0; i < MAX_NODES; i++) reached[i] = 0;
    uint32_t q[MAX_NODES];
    uint32_t qh = 0, qt = 0;
    reached[seed] = 1;
    q[qt++] = seed;
    while (qh < qt) {
        uint32_t u = q[qh++];
        for (uint32_t v = 0; v < g->n; v++) {
            if (g->adj[u][v] && !reached[v]) {
                reached[v] = 1;
                q[qt++] = v;
            }
        }
    }
    return qt;
}

/* Contract identifier validator: [a-zA-Z0-9._:/-], non-empty, max 64 chars */
static int is_valid_contract_id(const char *s) {
    if (!s || s[0] == '\0') return 0;
    uint32_t i = 0;
    for (; s[i] != '\0'; i++) {
        if (i >= 64) return 0;
        unsigned char c = (unsigned char)s[i];
        int ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
                 (c >= '0' && c <= '9') || c == '.' || c == '_' ||
                 c == ':' || c == '/' || c == '-';
        if (!ok) return 0;
    }
    return 1;
}

/* Overflow-checked affine arithmetic cost: base + sum(count[i] * weight[i]) */
static int affine_cost_checked(uint64_t base, uint32_t n,
                               const uint64_t *counts, const uint64_t *weights,
                               uint64_t *out) {
    if (!out || (n > 0 && (!counts || !weights))) return 0;
    uint64_t acc = base;
    const uint64_t max_u64 = 18446744073709551615ULL;
    for (uint32_t i = 0; i < n; i++) {
        if (weights[i] != 0 && counts[i] > max_u64 / weights[i]) return 0;
        uint64_t term = counts[i] * weights[i];
        if (acc > max_u64 - term) return 0;
        acc += term;
    }
    *out = acc;
    return 1;
}

/* ===== 2. Chained Receipt Ledger, Proof Claims & Evolution Quality Gate ===== */

typedef struct {
    uint8_t prev_hash[32];
    uint8_t payload_hash[32];
    uint8_t entry_hash[32];
    uint64_t seq;
} receipt_entry_t;

static void receipt_compute_hash(const uint8_t prev[32], uint64_t seq,
                                 const uint8_t payload_hash[32], uint8_t out[32]) {
    uint8_t block[72];
    for (uint32_t i = 0; i < 32; i++) block[i] = prev[i];
    for (uint32_t i = 0; i < 8; i++) block[32 + i] = (uint8_t)((seq >> (i * 8)) & 0xFFU);
    for (uint32_t i = 0; i < 32; i++) block[40 + i] = payload_hash[i];
    gs_sha256(block, 72, out);
}

static void receipt_append(receipt_entry_t *dst, const receipt_entry_t *prev,
                           const uint8_t *payload, uint64_t payload_len) {
    if (prev) {
        for (uint32_t i = 0; i < 32; i++) dst->prev_hash[i] = prev->entry_hash[i];
        dst->seq = prev->seq + 1ULL;
    } else {
        for (uint32_t i = 0; i < 32; i++) dst->prev_hash[i] = 0;
        dst->seq = 1ULL;
    }
    gs_sha256(payload, payload_len, dst->payload_hash);
    receipt_compute_hash(dst->prev_hash, dst->seq, dst->payload_hash, dst->entry_hash);
}

static int receipt_verify_chain(const receipt_entry_t *entries, uint32_t count) {
    if (!entries || count == 0) return 0;
    uint8_t expected_prev[32] = {0};
    for (uint32_t i = 0; i < count; i++) {
        if (entries[i].seq != (uint64_t)(i + 1)) return 0;
        if (gs_ct_eq(entries[i].prev_hash, expected_prev, 32) != 1) return 0;
        uint8_t recomputed[32];
        receipt_compute_hash(entries[i].prev_hash, entries[i].seq,
                             entries[i].payload_hash, recomputed);
        if (gs_ct_eq(entries[i].entry_hash, recomputed, 32) != 1) return 0;
        for (uint32_t j = 0; j < 32; j++) expected_prev[j] = entries[i].entry_hash[j];
    }
    return 1;
}

typedef struct {
    const char *id;
    uint8_t required;
    uint8_t satisfied;
    uint8_t digest_ok;
} proof_claim_t;

static int verify_proof_obligations(const proof_claim_t *claims, uint32_t count) {
    if (!claims || count == 0) return 0;
    for (uint32_t i = 0; i < count; i++) {
        if (!is_valid_contract_id(claims[i].id)) return 0;
        if (claims[i].required && (!claims[i].satisfied || !claims[i].digest_ok)) {
            return 0;
        }
    }
    return 1;
}

/* Evolution candidate quality gate (strict no-regression + evaluator identity match) */
typedef struct {
    int64_t score;
    uint64_t cost;
    uint64_t failures;
    const char *evaluator_id;
} eval_metrics_t;

static int evolution_accept_candidate(const eval_metrics_t *base, const eval_metrics_t *cand) {
    if (!base || !cand) return 0;
    if (!is_valid_contract_id(base->evaluator_id) || !is_valid_contract_id(cand->evaluator_id)) return 0;
    if (!gs_val_streq(base->evaluator_id, cand->evaluator_id)) return 0;
    if (cand->failures > 0) return 0;
    if (cand->score < base->score) return 0;
    if (cand->score == base->score && cand->cost >= base->cost) return 0;
    return 1;
}

/* ===== 3. Structured Records, Coverage Catalog & O_NOFOLLOW Manifest Verifier ===== */

/* Exact basis points (0..10000); fails closed if total == 0 or covered > total */
static int coverage_bps(uint64_t covered, uint64_t total, uint32_t *out_bps) {
    if (!out_bps || total == 0 || covered > total) return 0;
    if (covered > (18446744073709551615ULL / 10000ULL)) return 0;
    *out_bps = (uint32_t)((covered * 10000ULL) / total);
    return 1;
}

/* Parse canonical key=value or TSV record lines; reject malformed/empty non-comment lines */
static int parse_canonical_records(const uint8_t *buf, uint64_t len, uint32_t *record_count) {
    if (!buf || len == 0 || !record_count) return 0;
    uint32_t count = 0;
    uint64_t pos = 0;
    while (pos < len) {
        uint64_t start = pos;
        while (pos < len && buf[pos] != '\n') pos++;
        uint64_t end = pos;
        if (pos < len && buf[pos] == '\n') pos++;
        if (end > start && buf[end - 1] == '\r') end--;
        if (end == start) continue;
        if (buf[start] == '#') continue;
        int has_sep = 0;
        for (uint64_t i = start; i < end; i++) {
            if (buf[i] == '=' || buf[i] == '\t' || buf[i] == ' ') {
                if (i > start) { has_sep = 1; break; }
            }
        }
        if (!has_sep) return 0; /* Malformed line -> fail closed */
        count++;
    }
    *record_count = count;
    return count > 0 ? 1 : 0;
}

static int verify_manifest_nofollow(const char *path, uint32_t *rec_out, char hex_out[65], uint64_t *size_out) {
    int64_t fd = gs_sys_openat_ro_nofollow(AT_FDCWD_VAL, path);
    if (fd < 0) return 0;
    static uint8_t buf[131072];
    uint64_t total = 0;
    for (;;) {
        if (total >= sizeof(buf)) break;
        int64_t r = gs_sys_read(fd, buf + total, sizeof(buf) - total);
        if (r < 0) { (void)gs_sys_close(fd); return 0; }
        if (r == 0) break;
        total += (uint64_t)r;
    }
    (void)gs_sys_close(fd);
    if (total == 0) return 0;
    uint32_t rc = 0;
    if (!parse_canonical_records(buf, total, &rc)) return 0;
    uint8_t dig[32];
    gs_sha256(buf, total, dig);
    gs_hex_encode(dig, 32, (uint8_t *)hex_out);
    hex_out[64] = '\0';
    if (rec_out) *rec_out = rc;
    if (size_out) *size_out = total;
    return 1;
}

/* ===== 4. Selftest, Benchmark & CLI Entry ===== */

static int run_selftest(void) {
    uint32_t ok = 0, total = 0;
    uint32_t neg_ok = 0, neg_total = 0;

    /* T1: Deterministic Kahn topological sort on DAG: 0->2, 1->2, 2->3, 0->3 */
    total++;
    {
        dep_graph_t g;
        dg_init(&g, 4);
        dg_add_edge(&g, 0, 2);
        dg_add_edge(&g, 1, 2);
        dg_add_edge(&g, 2, 3);
        dg_add_edge(&g, 0, 3);
        uint32_t ord[MAX_NODES] = {0}, olen = 0;
        if (dg_topo_sort(&g, ord, &olen) && olen == 4 &&
            ord[0] == 0 && ord[1] == 1 && ord[2] == 2 && ord[3] == 3) ok++;
    }

    /* T2: Transitive impact closure BFS */
    total++;
    {
        dep_graph_t g;
        dg_init(&g, 5);
        dg_add_edge(&g, 0, 1);
        dg_add_edge(&g, 1, 2);
        dg_add_edge(&g, 3, 4);
        uint8_t reached[MAX_NODES] = {0};
        uint32_t cnt = dg_impact_closure(&g, 0, reached);
        if (cnt == 3 && reached[0] && reached[1] && reached[2] && !reached[3] && !reached[4]) ok++;
    }

    /* T3: Valid contract identifiers */
    total++;
    if (is_valid_contract_id("gs.proof/v1:check-01") && is_valid_contract_id("core_contracts")) ok++;

    /* T4: Affine cost calculation */
    total++;
    {
        static const uint64_t cnt[3] = {10, 5, 2};
        static const uint64_t wt[3] = {3, 7, 100};
        uint64_t res = 0;
        if (affine_cost_checked(50, 3, cnt, wt, &res) && res == 315) ok++;
    }

    /* T5: Chained SHA-256 receipt ledger verification */
    total++;
    {
        receipt_entry_t ch[3];
        static const uint8_t p1[] = "claim:contracts:ok";
        static const uint8_t p2[] = "claim:proof:verified";
        static const uint8_t p3[] = "claim:record:sealed";
        receipt_append(&ch[0], (const receipt_entry_t *)0, p1, sizeof(p1) - 1);
        receipt_append(&ch[1], &ch[0], p2, sizeof(p2) - 1);
        receipt_append(&ch[2], &ch[1], p3, sizeof(p3) - 1);
        if (receipt_verify_chain(ch, 3)) ok++;
    }

    /* T6: Proof obligation table (all required satisfied + optional unsatisfied ok) */
    total++;
    {
        static const proof_claim_t claims[3] = {
            {"c.det", 1, 1, 1},
            {"c.nofollow", 1, 1, 1},
            {"c.hint", 0, 0, 0}
        };
        if (verify_proof_obligations(claims, 3)) ok++;
    }

    /* T7: Evolution quality gate accepts strict improvement with same evaluator */
    total++;
    {
        eval_metrics_t base = {100, 500, 0, "eval/v2"};
        eval_metrics_t better_score = {105, 600, 0, "eval/v2"};
        eval_metrics_t lower_cost = {100, 450, 0, "eval/v2"};
        if (evolution_accept_candidate(&base, &better_score) &&
            evolution_accept_candidate(&base, &lower_cost)) ok++;
    }

    /* T8: Coverage catalog basis points */
    total++;
    {
        uint32_t bps = 0;
        if (coverage_bps(133, 133, &bps) && bps == 10000 &&
            coverage_bps(62, 355, &bps) && bps == 1746) ok++;
    }

    /* T9: Canonical record parsing (KV + comments + CRLF + TSV) */
    total++;
    {
        static const uint8_t doc[] = "# header\ncluster=4\r\nfiles\t133\nstatus=ok\n";
        uint32_t rc = 0;
        if (parse_canonical_records(doc, sizeof(doc) - 1, &rc) && rc == 3) ok++;
    }

    /* T10: Differential check on gs_validate.h helpers */
    total++;
    {
        uint64_t v = 0;
        char buf[24];
        if (parse_u64_strict("2825894", &v) && v == 2825894ULL &&
            fmt_u64(v, buf, sizeof(buf)) == 7 && c_streq(buf, "2825894")) ok++;
    }

    /* N1: Cycle in DAG fails closed */
    neg_total++;
    {
        dep_graph_t g;
        dg_init(&g, 3);
        dg_add_edge(&g, 0, 1);
        dg_add_edge(&g, 1, 2);
        dg_add_edge(&g, 2, 0);
        uint32_t ord[MAX_NODES], olen = 0;
        if (!dg_topo_sort(&g, ord, &olen)) neg_ok++;
    }

    /* N2: Tampered receipt chain fails closed */
    neg_total++;
    {
        receipt_entry_t ch[2];
        static const uint8_t p1[] = "step1";
        static const uint8_t p2[] = "step2";
        receipt_append(&ch[0], (const receipt_entry_t *)0, p1, sizeof(p1) - 1);
        receipt_append(&ch[1], &ch[0], p2, sizeof(p2) - 1);
        ch[1].payload_hash[0] ^= 0x01;
        if (!receipt_verify_chain(ch, 2)) neg_ok++;
    }

    /* N3: Unsatisfied required proof claim fails closed */
    neg_total++;
    {
        static const proof_claim_t claims[2] = {
            {"c.det", 1, 1, 1},
            {"c.mem", 1, 0, 1}
        };
        if (!verify_proof_obligations(claims, 2)) neg_ok++;
    }

    /* N4: Evaluator mismatch or score regression fails closed */
    neg_total++;
    {
        eval_metrics_t base = {100, 500, 0, "eval/v2"};
        eval_metrics_t mismatch = {150, 100, 0, "eval/v3"};
        eval_metrics_t regress = {99, 100, 0, "eval/v2"};
        eval_metrics_t fail_cnt = {150, 100, 1, "eval/v2"};
        if (!evolution_accept_candidate(&base, &mismatch) &&
            !evolution_accept_candidate(&base, &regress) &&
            !evolution_accept_candidate(&base, &fail_cnt)) neg_ok++;
    }

    /* N5: Overflow in affine cost fails closed */
    neg_total++;
    {
        static const uint64_t cnt[1] = {1000000000000ULL};
        static const uint64_t wt[1] = {1000000000000ULL};
        uint64_t res = 0;
        if (!affine_cost_checked(0, 1, cnt, wt, &res)) neg_ok++;
    }

    /* N6: Malformed record line fails closed */
    neg_total++;
    {
        static const uint8_t bad[] = "good=1\nbadlinewithoutsep\n";
        uint32_t rc = 0;
        if (!parse_canonical_records(bad, sizeof(bad) - 1, &rc)) neg_ok++;
    }

    /* N7: Coverage > total and total == 0 fail closed */
    neg_total++;
    {
        uint32_t bps = 0;
        if (!coverage_bps(5, 0, &bps) && !coverage_bps(6, 5, &bps)) neg_ok++;
    }

    /* N8: Missing manifest fails closed under O_NOFOLLOW */
    neg_total++;
    {
        uint32_t rc = 0;
        char hx[65];
        uint64_t sz = 0;
        if (!verify_manifest_nofollow("/nonexistent_gs_lang_proof_manifest", &rc, hx, &sz)) neg_ok++;
    }

    out_str("GS_LANG_PROOF_RECORDS=");
    out_str((ok == total && neg_ok == neg_total) ? "PASS" : "FAIL");
    out_str(" tests=");
    out_u64(ok);
    out_str("/");
    out_u64(total);
    out_str(" neg=");
    out_u64(neg_ok);
    out_str("/");
    out_u64(neg_total);
    out_str(" O_NOFOLLOW=0400000\n");
    return (ok == total && neg_ok == neg_total) ? 0 : 1;
}

static int run_bench(void) {
    dep_graph_t g;
    dg_init(&g, 16);
    for (uint32_t i = 0; i < 15; i++) dg_add_edge(&g, i, i + 1);
    uint32_t ord[MAX_NODES], olen = 0;
    (void)dg_topo_sort(&g, ord, &olen);
    uint8_t reached[MAX_NODES];
    uint32_t reach_cnt = dg_impact_closure(&g, 0, reached);

    receipt_entry_t prev, cur;
    uint8_t has_prev = 0;
    for (uint32_t i = 0; i < 64; i++) {
        uint8_t payload[8];
        for (uint32_t j = 0; j < 8; j++) payload[j] = (uint8_t)((i * 31U + j * 17U) & 0xFFU);
        receipt_append(&cur, has_prev ? &prev : (const receipt_entry_t *)0, payload, 8);
        prev = cur;
        has_prev = 1;
    }
    char hex[65];
    gs_hex_encode(cur.entry_hash, 32, (uint8_t *)hex);
    hex[64] = '\0';
    out_str("GS_LANG_PROOF_BENCH=OK topo=");
    out_u64(olen);
    out_str(" impact=");
    out_u64(reach_cnt);
    out_str(" chain_head=");
    out_str(hex);
    out_str("\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2 || c_streq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (c_streq(argv[1], "--bench")) {
        return run_bench();
    }
    if (c_streq(argv[1], "--verify-manifest") && argc >= 3) {
        uint32_t rc = 0;
        char hex[65];
        uint64_t sz = 0;
        if (!verify_manifest_nofollow(argv[2], &rc, hex, &sz)) {
            err_str("ERR verify_manifest open/parse failed (O_NOFOLLOW=0400000)\n");
            return 2;
        }
        out_str("MANIFEST_VERIFY=OK records=");
        out_u64(rc);
        out_str(" size=");
        out_u64(sz);
        out_str(" sha256=");
        out_str(hex);
        out_str(" O_NOFOLLOW=0400000\n");
        return 0;
    }
    err_str("usage: gs_lang_proof_records.elf [--selftest|--bench|--verify-manifest <path>]\n");
    return 2;
}
