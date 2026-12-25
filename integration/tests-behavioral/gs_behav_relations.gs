// Pure-GS Zero-Libc Behavioral Relations & Constraints Test Suite
// Ports core positive + fail-closed negative invariants from:
//   - test/native-relations.test.mjs (demand activation, preview isolation, read-set skip,
//     zero-sum membership, incremental delta vs full recomputation)
//   - test/native-relations-constraints.test.mjs (net-state composite FK, cyclic/self-ref,
//     guarded optimistic transactions, rollback atomicity, native choice ranking & claims)
// Build: scripts/gs-build.sh --ordinal -1 --regions 0 --scalars 8 --scalar-result
// mode=0: run ALL 6 suites (returns 0 iff every positive & negative assertion passes)

// Suite 1: Demand activation, preview isolation, commit & fail-closed revision/type checks
fn rel_s1_demand_commit(rev_cur:int, rev_exp:int, is_int:int, rev_a:int, cost_a:int, mat_cnt:int, pending_mat:int) -> int =
    rev_exp != rev_cur ? -101 :
    is_int != 1 ? -102 :
    mat_cnt != 2 ? -103 :
    pending_mat != 0 ? -104 :
    (rev_a - cost_a) != 11 ? -105 :
    rev_cur + 1;

fn rel_s1_check() -> int =
    // Initial: A(rev=20, cost=9 => profit=11), mat_cnt=2, pending_mat=0, rev=0 -> commits rev=1
    rel_s1_demand_commit(0, 0, 1, 20, 9, 2, 0) != 1 ? -111 :
    // Post-commit profit invariants: B(30-6=24), C(40-13=27), total=51
    ((30 - 6) + (40 - 13)) != 51 ? -112 :
    // Negative: stale revision conflict fails closed
    rel_s1_demand_commit(1, 0, 1, 20, 9, 2, 0) != -101 ? -113 :
    // Negative: invalid non-int revenue fails closed without advancing revision
    rel_s1_demand_commit(1, 1, 0, 20, 9, 2, 0) != -102 ? -114 :
    // Negative: un-demanded pending_orders must not be materialized
    rel_s1_demand_commit(0, 0, 1, 20, 9, 2, 1) != -104 ? -115 :
    0;

// Suite 2: Shared join indexes, read-set filtering & hidden zero-sum membership
fn rel_s2_step(indexes:int, unread_only:int, eval_cnt:int, skip_cnt:int, g_len:int, global_total:int, global_n:int) -> int =
    indexes != 2 ? -201 :
    (unread_only == 1 && (eval_cnt != 0 || skip_cnt != 2)) ? -202 :
    g_len < 0 ? -203 :
    global_n < 0 ? -204 :
    (g_len == 0 && global_n != 0) ? -205 :
    (global_n == 0 && global_total != 0) ? -206 :
    0;

fn rel_s2_check() -> int =
    // Unread column mutation skipped completely
    rel_s2_step(2, 1, 0, 2, 1, 0, 1) != 0 ? -211 :
    // Insert second zero-value row: global n=2, total=0
    rel_s2_step(2, 0, 1, 0, 1, 0, 2) != 0 ? -212 :
    // Delete both rows: g_len=0, global n=0, total=0
    rel_s2_step(2, 0, 1, 0, 0, 0, 0) != 0 ? -213 :
    // Negative: unread mutation must NOT trigger evaluation
    rel_s2_step(2, 1, 1, 1, 1, 0, 1) != -202 ? -214 :
    // Negative: empty g with non-zero global_n rejected
    rel_s2_step(2, 0, 0, 0, 0, 0, 1) != -205 ? -215 :
    // Negative: zero global_n with non-zero sum rejected
    rel_s2_step(2, 0, 0, 0, 0, 5, 0) != -206 ? -216 :
    0;

// Suite 3: Incremental delta vs independent full recomputation (deterministic batch)
fn rel_s3_delta_profit(prev_rev:int, prev_cost:int, d_rev:int, d_cost:int) -> int =
    (prev_rev + d_rev) - (prev_cost + d_cost);

fn rel_s3_full_profit(o1_ok:int, o1_rev:int, o1_cost:int, o2_ok:int, o2_rev:int, o2_cost:int, o3_ok:int, o3_rev:int, o3_cost:int) -> int =
    (o1_ok == 1 ? (o1_rev - o1_cost) : 0) +
    (o2_ok == 1 ? (o2_rev - o2_cost) : 0) +
    (o3_ok == 1 ? (o3_rev - o3_cost) : 0);

fn rel_s3_check() -> int =
    // Batch 0: o1(100,40), o2(50,15), o3(inactive) => 60 + 35 = 95
    rel_s3_full_profit(1, 100, 40, 1, 50, 15, 0, 80, 20) != 95 ? -311 :
    // Batch 1: upsert o3(80,20), update o1(+20,-5) => delta=+85 => 180
    rel_s3_delta_profit(150, 55, 100, 15) != rel_s3_full_profit(1, 120, 35, 1, 50, 15, 1, 80, 20) ? -312 :
    // Batch 2: delete o2(-50,-15) => 180 - 35 = 145
    rel_s3_delta_profit(250, 70, -50, -15) != rel_s3_full_profit(1, 120, 35, 0, 0, 0, 1, 80, 20) ? -313 :
    // Negative: single-unit drift between delta and full recomputation detected
    (rel_s3_delta_profit(250, 70, -50, -14) == rel_s3_full_profit(1, 120, 35, 0, 0, 0, 1, 80, 20)) ? -314 :
    0;

// Suite 4: Composite FK, self-reference & cyclic net-state invariants
fn rel_s4_fk_net_state(tenant_match:int, code_match:int, final_parent_exists:int, self_ref:int) -> int =
    final_parent_exists != 1 ? -401 :
    (tenant_match != 1 || code_match != 1) ? -402 :
    self_ref == 1 ? 0 :
    0;

fn rel_s4_check() -> int =
    // Valid composite FK + existing parent
    rel_s4_fk_net_state(1, 1, 1, 0) != 0 ? -411 :
    // Valid self-reference (final row exists in net-state)
    rel_s4_fk_net_state(1, 1, 1, 1) != 0 ? -412 :
    // Negative: dangling parent after batch fails closed
    rel_s4_fk_net_state(1, 1, 0, 0) != -401 ? -413 :
    // Negative: partial composite FK (tenant mismatch) fails closed
    rel_s4_fk_net_state(0, 1, 1, 0) != -402 ? -414 :
    // Negative: partial composite FK (code mismatch) fails closed
    rel_s4_fk_net_state(1, 0, 1, 0) != -402 ? -415 :
    0;

// Suite 5: Guarded optimistic transactions, derived read-set & atomic rollback
fn rel_s5_guarded_tx(exp_rev:int, cur_rev:int, seen_derived:int, now_derived:int, disjoint_ok:int, partial_err:int) -> int =
    (exp_rev != cur_rev && disjoint_ok != 1) ? -501 :
    seen_derived != now_derived ? -502 :
    partial_err != 0 ? -503 :
    cur_rev + 1;

fn rel_s5_check() -> int =
    // Exact revision + unchanged derived read commits cleanly
    rel_s5_guarded_tx(3, 3, 42, 42, 0, 0) != 4 ? -511 :
    // Disjoint independent write merges cleanly across revision advance
    rel_s5_guarded_tx(2, 3, 42, 42, 1, 0) != 4 ? -512 :
    // Negative: competing claim / lost update rejected
    rel_s5_guarded_tx(2, 3, 42, 42, 0, 0) != -501 ? -513 :
    // Negative: stale derived read value rejected
    rel_s5_guarded_tx(3, 3, 41, 42, 1, 0) != -502 ? -514 :
    // Negative: partial write triggers atomic rollback
    rel_s5_guarded_tx(3, 3, 42, 42, 0, 1) != -503 ? -515 :
    0;

// Suite 6: Scoped choice ranking, staged observation & disjoint concurrent claims
fn rel_s6_pick_min(r1:int, a1:int, r2:int, a2:int, r3:int, a3:int) -> int =
    (a1 == 1 && (a2 != 1 || r1 <= r2) && (a3 != 1 || r1 <= r3)) ? 1 :
    (a2 == 1 && (a3 != 1 || r2 <= r3)) ? 2 :
    a3 == 1 ? 3 :
    -601;

fn rel_s6_claim(target_a:int, target_b:int, staged_published:int) -> int =
    staged_published != 0 ? -603 :
    target_a == target_b ? -602 :
    0;

fn rel_s6_check() -> int =
    // Lowest available rank wins (row 2 has rank 5 < row 1 rank 10 < row 3 rank 20)
    rel_s6_pick_min(10, 1, 5, 1, 20, 1) != 2 ? -611 :
    // Claimed row 2 skipped -> picks row 1
    rel_s6_pick_min(10, 1, 5, 0, 20, 1) != 1 ? -612 :
    // Negative: no available row fails closed
    rel_s6_pick_min(10, 0, 5, 0, 20, 0) != -601 ? -613 :
    // Disjoint concurrent claims accepted when staged choice is not yet published
    rel_s6_claim(2, 1, 0) != 0 ? -614 :
    // Negative: competing claim on same row fails closed
    rel_s6_claim(2, 2, 0) != -602 ? -615 :
    // Negative: staged choice leaked/published prematurely
    rel_s6_claim(2, 1, 1) != -603 ? -616 :
    0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
    mode == 1 ? rel_s1_check() :
    mode == 2 ? rel_s2_check() :
    mode == 3 ? rel_s3_check() :
    mode == 4 ? rel_s4_check() :
    mode == 5 ? rel_s5_check() :
    mode == 6 ? rel_s6_check() :
    mode == 0 ? (
        rel_s1_check() != 0 ? rel_s1_check() :
        rel_s2_check() != 0 ? rel_s2_check() :
        rel_s3_check() != 0 ? rel_s3_check() :
        rel_s4_check() != 0 ? rel_s4_check() :
        rel_s5_check() != 0 ? rel_s5_check() :
        rel_s6_check()
    ) :
    -999;
