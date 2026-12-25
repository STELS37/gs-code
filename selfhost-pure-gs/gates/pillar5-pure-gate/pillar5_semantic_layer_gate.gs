// Pure-GS Pillar 5 "Zero-MD Semantic Layer" Engines & Gate (Suites 15..19)
// Zero-libc ELF64 built with: scripts/gs-build.sh --ordinal -1 --regions 0 --scalars 8 --scalar-result
// mode=0: full deterministic selftest across Suites 15..19 (22 embedded assertions, returns 0 iff ALL pass)
// mode=15: enum + exhaustive match lowering verifier (+0 B int contract)
// mode=16: law + witness proof/invariant checker
// mode=17: topology + gs map + bidirectional gs impact graph engine (forward/reverse closure + cycle detect)
// mode=18: machine/protocol multi-step FSM trace verifier
// mode=19: deterministic gs replay hash-chained step log verifier (expected=-1 returns computed hash)

fn sem_bit(mask:int, p:int) -> int =
    ((mask / p) % 2) == 1 ? 1 : 0;

fn sem_pow2(n:int) -> int =
    n == 0 ? 1 : n == 1 ? 2 : n == 2 ? 4 : n == 3 ? 8 :
    n == 4 ? 16 : n == 5 ? 32 : n == 6 ? 64 : n == 7 ? 128 : 256;

fn sem_bitor4(a:int, b:int) -> int =
    ((sem_bit(a, 1) + sem_bit(b, 1)) > 0 ? 1 : 0) +
    ((sem_bit(a, 2) + sem_bit(b, 2)) > 0 ? 2 : 0) +
    ((sem_bit(a, 4) + sem_bit(b, 4)) > 0 ? 4 : 0) +
    ((sem_bit(a, 8) + sem_bit(b, 8)) > 0 ? 8 : 0);

// Suite 15: enum + exhaustive match lowering verifier (+0 B int contract)
fn sem_enum_match(n_variants:int, covered_mask:int, dup_count:int, default_arm:int) -> int =
    let full = sem_pow2(n_variants) - 1 in
    (n_variants < 1 || n_variants > 8) ? -1501 :
    dup_count != 0 ? -1502 :
    (covered_mask < 0 || covered_mask > full) ? -1504 :
    (default_arm == 0 && covered_mask != full) ? -1503 :
    0;

// Suite 16: law + witness proof/invariant checker
fn sem_law_witness(law_id:int, lhs:int, rhs:int, witness_tag:int, negated:int) -> int =
    (law_id < 0 || law_id > 3) ? -1601 :
    witness_tag <= 0 ? -1602 :
    negated != 0 ? -1604 :
    law_id == 0 ? (lhs == rhs ? 0 : -1603) :
    law_id == 1 ? (lhs <= rhs ? 0 : -1603) :
    law_id == 2 ? ((lhs >= 0 && rhs >= 0) ? 0 : -1603) :
    ((lhs == rhs && witness_tag > 0) ? 0 : -1603);

// Suite 17: topology + gs map + bidirectional gs impact graph engine (4 nodes, 3 packed edges u*16+v, 255=empty)
fn sem_edge_step(mask:int, edge:int, dir:int) -> int =
    let u = edge / 16 in
    let v = edge % 16 in
    let src = dir == 0 ? u : v in
    let dst = dir == 0 ? v : u in
    edge == 255 ? 0 :
    sem_bit(mask, sem_pow2(src)) == 1 ? sem_pow2(dst) : 0;

fn sem_edge_bad(n:int, edge:int) -> int =
    edge == 255 ? 0 :
    ((edge / 16) >= n || (edge % 16) >= n || (edge / 16) < 0 || (edge % 16) < 0) ? 1 : 0;

fn sem_topo_expand(m:int, e0:int, e1:int, e2:int, dir:int) -> int =
    let t1 = sem_bitor4(m, sem_edge_step(m, e0, dir)) in
    let t2 = sem_bitor4(t1, sem_edge_step(m, e1, dir)) in
    sem_bitor4(t2, sem_edge_step(m, e2, dir));

fn sem_node_cycles(q:int, e0:int, e1:int, e2:int) -> int =
    let s = sem_pow2(q) in
    let t1 = sem_bitor4(sem_edge_step(s, e0, 0), sem_edge_step(s, e1, 0)) in
    let m0 = sem_bitor4(t1, sem_edge_step(s, e2, 0)) in
    let m1 = sem_topo_expand(m0, e0, e1, e2, 0) in
    let m2 = sem_topo_expand(m1, e0, e1, e2, 0) in
    sem_bit(m2, s);

fn sem_topo_impact(n_nodes:int, e0:int, e1:int, e2:int, q:int, dir:int) -> int =
    let m0 = sem_pow2(q) in
    let m1 = sem_topo_expand(m0, e0, e1, e2, dir) in
    let m2 = sem_topo_expand(m1, e0, e1, e2, dir) in
    let m3 = sem_topo_expand(m2, e0, e1, e2, dir) in
    let cyc = sem_node_cycles(0, e0, e1, e2) + sem_node_cycles(1, e0, e1, e2) + sem_node_cycles(2, e0, e1, e2) + sem_node_cycles(3, e0, e1, e2) in
    (n_nodes < 1 || n_nodes > 4 || q < 0 || q >= n_nodes || (dir != 0 && dir != 1)) ? -1703 :
    (sem_edge_bad(n_nodes, e0) != 0 || sem_edge_bad(n_nodes, e1) != 0 || sem_edge_bad(n_nodes, e2) != 0) ? -1701 :
    cyc != 0 ? -1702 :
    m3;

// Suite 18: machine/protocol FSM transition verifier
// m=0: MyVpnSession (0=Idle,1=Connecting,2=Connected,3=Closed[term])
// m=1: BillingOrder (0=Draft,1=Pending,2=Paid,3=Refunded[term],4=Cancelled[term])
fn sem_fsm_step(m:int, st:int, ev:int) -> int =
    m == 0 ? (
        (st == 0 && ev == 0) ? 1 :
        (st == 0 && ev == 3) ? 3 :
        (st == 1 && ev == 1) ? 2 :
        (st == 1 && ev == 2) ? 0 :
        (st == 1 && ev == 3) ? 3 :
        (st == 1 && ev == 4) ? 0 :
        (st == 2 && ev == 2) ? 1 :
        (st == 2 && ev == 3) ? 3 :
        (st == 2 && ev == 4) ? 1 : -1
    ) :
    m == 1 ? (
        (st == 0 && ev == 0) ? 1 :
        (st == 0 && ev == 4) ? 4 :
        (st == 1 && ev == 1) ? 2 :
        (st == 1 && ev == 2) ? 0 :
        (st == 1 && ev == 4) ? 4 :
        (st == 2 && ev == 3) ? 3 : -1
    ) : -1;

fn sem_fsm_trace(m:int, s0:int, e0:int, e1:int, e2:int, term_mask:int) -> int =
    let s1 = sem_fsm_step(m, s0, e0) in
    let s2 = s1 < 0 ? -1 : sem_fsm_step(m, s1, e1) in
    let s3 = s2 < 0 ? -1 : sem_fsm_step(m, s2, e2) in
    s1 < 0 ? -1801 :
    s2 < 0 ? -1802 :
    s3 < 0 ? -1803 :
    sem_bit(term_mask, sem_pow2(s3)) == 0 ? -1804 :
    s3;

// Suite 19: deterministic gs replay hash-chained step log verifier (expected=-1 returns computed hash)
fn sem_replay_hash(prev_hash:int, step_idx:int, state_id:int, event_id:int, expected_hash:int) -> int =
    let h = ((prev_hash * 131) + (step_idx * 17) + (state_id * 31) + (event_id * 7) + 19) % 1000000007 in
    expected_hash == -1 ? h :
    h == expected_hash ? 0 : -1901;

fn sem_selftest() -> int =
    // 15. enum + exhaustive match
    sem_enum_match(4, 15, 0, 0) != 0 ? -1501 :
    sem_enum_match(4, 7, 0, 1) != 0 ? -1502 :
    sem_enum_match(4, 7, 0, 0) != -1503 ? -1503 :
    sem_enum_match(4, 15, 1, 0) != -1502 ? -1504 :
    sem_enum_match(4, 16, 0, 0) != -1504 ? -1505 :
    // 16. law + witness
    sem_law_witness(0, 42, 42, 1, 0) != 0 ? -1601 :
    sem_law_witness(1, 10, 20, 1, 0) != 0 ? -1602 :
    sem_law_witness(0, 42, 41, 1, 0) != -1603 ? -1603 :
    sem_law_witness(0, 42, 42, 0, 0) != -1602 ? -1604 :
    sem_law_witness(0, 42, 42, 1, 1) != -1604 ? -1605 :
    // 17. topology + bidirectional gs impact + cycle detection
    sem_topo_impact(4, 1, 18, 35, 0, 0) != 15 ? -1701 :
    sem_topo_impact(4, 1, 18, 35, 3, 1) != 15 ? -1702 :
    sem_topo_impact(4, 1, 18, 35, 2, 0) != 12 ? -1703 :
    sem_topo_impact(4, 4, 255, 255, 0, 0) != -1701 ? -1704 :
    sem_topo_impact(4, 1, 18, 32, 0, 0) != -1702 ? -1705 :
    // 18. machine/protocol FSM trace verifier
    sem_fsm_trace(0, 0, 0, 1, 3, 8) != 3 ? -1801 :
    sem_fsm_trace(1, 0, 0, 1, 3, 24) != 3 ? -1802 :
    sem_fsm_trace(0, 0, 0, 1, 0, 8) != -1803 ? -1803 :
    sem_fsm_trace(0, 0, 0, 1, 2, 8) != -1804 ? -1804 :
    // 19. deterministic gs replay hash-chained step log verifier
    sem_replay_hash(0, 1, 1, 0, 67) != 0 ? -1901 :
    sem_replay_hash(67, 2, 2, 1, 8899) != 0 ? -1902 :
    sem_replay_hash(67, 2, 2, 1, 8900) != -1901 ? -1903 :
    0;

fn main(mode:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> int =
    mode == 0 ? sem_selftest() :
    mode == 15 ? sem_enum_match(a1, a2, a3, a4) :
    mode == 16 ? sem_law_witness(a1, a2, a3, a4, a5) :
    mode == 17 ? sem_topo_impact(a1, a2, a3, a4, a5, a6) :
    mode == 18 ? sem_fsm_trace(a1, a2, a3, a4, a5, a6) :
    mode == 19 ? sem_replay_hash(a1, a2, a3, a4, a5) :
    -999;
