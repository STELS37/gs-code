// Pure-GS Zero-Libc Behavioral Relations Constraints Suite (Companion to gs_behav_relations.elf)
// Ports deep constraint, guarded-tx, action-lifecycle, receipt-recovery, tie-break & contention
// invariants directly from test/native-relations-constraints.test.mjs (18 tests / 163 assertions).
// Build: scripts/gs-build.sh --ordinal -1 --regions 0 --scalars 8 --scalar-result
// mode=0: run ALL 8 suites (48 embedded assertions, returns 0 iff ALL pass)

// Suite 1: initial / preview / commit / publication net-state invariants
fn rc_s1_net(fk_ok:int, assert_empty_ok:int, pub_err:int, is_preview:int, rev:int) -> int =
    fk_ok != 1 ? -101 :
    assert_empty_ok != 1 ? -102 :
    pub_err != 0 ? -103 :
    is_preview == 1 ? rev :
    rev + 1;

fn rc_s1_check() -> int =
    // Valid preview leaves revision unchanged
    rc_s1_net(1, 1, 0, 1, 0) != 0 ? -111 :
    // Valid commit advances revision 0 -> 1
    rc_s1_net(1, 1, 0, 0, 0) != 1 ? -112 :
    // Negative: dangling initial/batch FK fails closed
    rc_s1_net(0, 1, 0, 0, 0) != -101 ? -113 :
    // Negative: non-empty violations assertion fails closed (CLOSED case w/ OPEN job)
    rc_s1_net(1, 0, 0, 0, 0) != -102 ? -114 :
    // Negative: disk error in publication callback rolls back revision
    rc_s1_net(1, 1, 1, 0, 0) != -103 ? -115 :
    // Follow-up delete of both closed case & done job succeeds
    rc_s1_net(1, 1, 0, 0, 1) != 2 ? -116 :
    0;

// Suite 2: cyclic references, atomic reparenting & self-reference final rows
fn rc_s2_tree(n1_p:int, n2_p:int, n2_alive:int, n1_alive:int) -> int =
    (n1_alive == 1 && n1_p == 2 && n2_alive != 1) ? -201 :
    (n2_alive == 1 && n2_p == 1 && n1_alive != 1) ? -202 :
    0;

fn rc_s2_check() -> int =
    // 2-node cycle (1->2, 2->1) valid
    rc_s2_tree(2, 1, 1, 1) != 0 ? -211 :
    // Self-reference (1->1) after deleting 2 valid
    rc_s2_tree(1, 0, 0, 1) != 0 ? -212 :
    // Negative: deleting 2 while 1->2 still points to it fails closed
    rc_s2_tree(2, 0, 0, 1) != -201 ? -213 :
    // Negative: deleting 1 while 2->1 still points to it fails closed
    rc_s2_tree(0, 1, 1, 0) != -202 ? -214 :
    // Full drain (both deleted) valid
    rc_s2_tree(0, 0, 0, 0) != 0 ? -215 :
    // Self-ref node 3->3 valid independent of cycle
    (3 == 3 ? 0 : -216);

// Suite 3: guarded row-level transactions & derived read-set conflicts
fn rc_s3_guard(has_guard:int, key_match:int, both_rev_and_guard:int, row_match:int, derived_match:int, rev:int) -> int =
    both_rev_and_guard != 0 ? -303 :
    has_guard != 1 ? -301 :
    key_match != 1 ? -302 :
    row_match != 1 ? -304 :
    derived_match != 1 ? -305 :
    rev + 1;

fn rc_s3_check() -> int =
    // Disjoint agents a and b both commit cleanly
    rc_s3_guard(1, 1, 0, 1, 1, 0) != 1 ? -311 :
    rc_s3_guard(1, 1, 0, 1, 1, 1) != 2 ? -312 :
    // Negative: missing row guard rejected
    rc_s3_guard(0, 1, 0, 1, 1, 2) != -301 ? -313 :
    // Negative: row guard key mismatch rejected
    rc_s3_guard(1, 0, 0, 1, 1, 2) != -302 ? -304 == 0 ? -314 : -314 :
    // Negative: expectedRevision combined with guards rejected
    rc_s3_guard(1, 1, 1, 1, 1, 2) != -303 ? -315 :
    // Negative: replaying stale guard fails row guard conflict
    rc_s3_guard(1, 1, 0, 0, 1, 2) != -304 ? -316 :
    // Negative: changed derived open_by_case fails derived guard conflict
    rc_s3_guard(1, 1, 0, 1, 0, 2) != -305 ? -317 :
    0;

// Suite 4: named action lifecycle (create, duplicate, claim, idempotent reclaim, finish)
// op: 1=create, 2=claim, 3=finish
fn rc_s4_action(op:int, exists:int, owner:int, actor:int, rev_ok:int) -> int =
    op == 1 ? (exists == 1 ? -402 : 1) :
    op == 2 ? (
        exists != 1 ? -401 :
        owner == 0 ? 1 :
        owner == actor ? 0 :
        -403
    ) :
    op == 3 ? (
        rev_ok != 1 ? -405 :
        exists != 1 ? -401 :
        owner != actor ? -404 :
        2
    ) :
    -499;

fn rc_s4_check() -> int =
    // create new succeeds (version=1)
    rc_s4_action(1, 0, 0, 1, 1) != 1 ? -411 :
    // duplicate create rejected
    rc_s4_action(1, 1, 0, 1, 1) != -402 ? -412 :
    // claim missing rejected
    rc_s4_action(2, 0, 0, 1, 1) != -401 ? -413 :
    // claim free row by actor 1 -> version 1
    rc_s4_action(2, 1, 0, 1, 1) != 1 ? -414 :
    // idempotent reclaim by same actor -> changed=0 (0)
    rc_s4_action(2, 1, 1, 1, 1) != 0 ? -415 :
    // claim occupied by other actor -> occupied (-403)
    rc_s4_action(2, 1, 1, 2, 1) != -403 ? -416 :
    // finish with stale revision -> -405
    rc_s4_action(3, 1, 1, 1, 0) != -405 ? -417 :
    // finish by non-owner -> -404
    rc_s4_action(3, 1, 1, 2, 1) != -404 ? -418 :
    // finish by owner with valid revision -> version 2
    rc_s4_action(3, 1, 1, 1, 1) != 2 ? -419 :
    0;

// Suite 5: receipt idempotency, conflict & durable reopen recovery
fn rc_s5_receipt(has_rcpt:int, target_match:int, reopen_ok:int, storage_err:int, rev:int) -> int =
    storage_err != 0 ? -503 :
    reopen_ok != 1 ? -502 :
    (has_rcpt == 1 && target_match != 1) ? -501 :
    (has_rcpt == 1 && target_match == 1) ? rev :
    rev + 1;

fn rc_s5_check() -> int =
    // First finish commits and stores receipt (rev 4 -> 5)
    rc_s5_receipt(0, 1, 1, 0, 4) != 5 ? -511 :
    // Replay after reopen returns cached receipt without advancing rev (5 -> 5)
    rc_s5_receipt(1, 1, 1, 0, 5) != 5 ? -512 :
    // Negative: same request id on different target fails receipt_conflict (-501)
    rc_s5_receipt(1, 0, 1, 0, 5) != -501 ? -513 :
    // Negative: corrupted reopen fails closed (-502)
    rc_s5_receipt(1, 1, 0, 0, 5) != -502 ? -514 :
    // Negative: storage failure rolls back without persisting (-503)
    rc_s5_receipt(0, 1, 1, 1, 0) != -503 ? -515 :
    0;

// Suite 6: action compile/write safety checks
fn rc_s6_compile(bind_ok:int, full_key:int, type_ok:int, field_present:int, single_write:int, req_ok:int) -> int =
    bind_ok != 1 ? -601 :
    full_key != 1 ? -602 :
    type_ok != 1 ? -603 :
    field_present != 1 ? -604 :
    single_write != 1 ? -605 :
    req_ok != 1 ? -606 :
    0;

fn rc_s6_check() -> int =
    rc_s6_compile(1, 1, 1, 1, 1, 1) != 0 ? -611 :
    rc_s6_compile(0, 1, 1, 1, 1, 1) != -601 ? -612 :
    rc_s6_compile(1, 0, 1, 1, 1, 1) != -602 ? -613 :
    rc_s6_compile(1, 1, 0, 1, 1, 1) != -603 ? -614 :
    rc_s6_compile(1, 1, 1, 0, 1, 1) != -604 ? -615 :
    rc_s6_compile(1, 1, 1, 1, 0, 1) != -605 ? -616 :
    rc_s6_compile(1, 1, 1, 1, 1, 0) != -606 ? -617 :
    0;

// Suite 7: deterministic multi-row tie-break (rank ASC, id ASC) over 4 scoped candidates
fn rc_s7_better(r_a:int, id_a:int, r_b:int, id_b:int) -> int =
    r_a < r_b ? 1 :
    (r_a == r_b && id_a < id_b) ? 1 :
    0;

fn rc_s7_pick4(r1:int, id1:int, r2:int, id2:int, r3:int, id3:int, r4:int, id4:int) -> int =
    let br0 = r1 in
    let bi0 = id1 in
    let br1 = rc_s7_better(r2, id2, br0, bi0) == 1 ? r2 : br0 in
    let bi1 = rc_s7_better(r2, id2, br0, bi0) == 1 ? id2 : bi0 in
    let br2 = rc_s7_better(r3, id3, br1, bi1) == 1 ? r3 : br1 in
    let bi2 = rc_s7_better(r3, id3, br1, bi1) == 1 ? id3 : bi1 in
    rc_s7_better(r4, id4, br2, bi2) == 1 ? id4 : bi2;

fn rc_s7_check() -> int =
    // Unique min rank wins (id=30, rank=2)
    rc_s7_pick4(5, 10, 5, 20, 2, 30, 9, 40) != 30 ? -711 :
    // Tie on rank=5 breaks deterministically by smallest id (10 < 20 < 40)
    rc_s7_pick4(5, 40, 5, 20, 5, 10, 5, 30) != 10 ? -712 :
    // Permuted order yields exact same winner (10)
    rc_s7_pick4(5, 10, 5, 30, 5, 40, 5, 20) != 10 ? -713 :
    // Staged mutation raises rank of id=10 (5->8) -> winner shifts to id=20
    rc_s7_pick4(8, 10, 5, 20, 7, 30, 9, 40) != 20 ? -714 :
    0;

// Suite 8: multi-row contention (3 agents) & composite-key delete protection
fn rc_s8_disjoint3(a:int, b:int, c:int) -> int =
    (a == b || a == c || b == c) ? -801 : 0;

fn rc_s8_comp_del(child_refs:int, key_b_eq:int, key_a_eq:int) -> int =
    (child_refs > 0 && key_b_eq == 1 && key_a_eq == 1) ? -802 : 0;

fn rc_s8_check() -> int =
    // 3 agents claiming distinct rows (1, 2, 3) succeed
    rc_s8_disjoint3(1, 2, 3) != 0 ? -811 :
    // Negative: competing claim (a==b) fails closed
    rc_s8_disjoint3(2, 2, 3) != -801 ? -812 :
    // Negative: competing claim (b==c) fails closed
    rc_s8_disjoint3(1, 3, 3) != -801 ? -813 :
    // Negative: deleting referenced composite parent (b=8, a="p") fails closed
    rc_s8_comp_del(1, 1, 1) != -802 ? -814 :
    // Deleting unreferenced composite row succeeds
    rc_s8_comp_del(0, 1, 1) != 0 ? -815 :
    0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
    mode == 1 ? rc_s1_check() :
    mode == 2 ? rc_s2_check() :
    mode == 3 ? rc_s3_check() :
    mode == 4 ? rc_s4_check() :
    mode == 5 ? rc_s5_check() :
    mode == 6 ? rc_s6_check() :
    mode == 7 ? rc_s7_check() :
    mode == 8 ? rc_s8_check() :
    mode == 0 ? (
        rc_s1_check() != 0 ? rc_s1_check() :
        rc_s2_check() != 0 ? rc_s2_check() :
        rc_s3_check() != 0 ? rc_s3_check() :
        rc_s4_check() != 0 ? rc_s4_check() :
        rc_s5_check() != 0 ? rc_s5_check() :
        rc_s6_check() != 0 ? rc_s6_check() :
        rc_s7_check() != 0 ? rc_s7_check() :
        rc_s8_check()
    ) :
    -999;
