// Pillar 5 Machine/Protocol FSM Compile-Time Verifier (Pure-GS Zero-Libc)
// Supports up to 7 states (0..6) packed into two 31-bit sign-safe int words:
//   adj_lo: rows 0..3 (bits 0..27, < 2^28)
//   adj_hi: rows 4..6 (bits 0..20, < 2^21)
//   row(s) = s < 4 ? (adj_lo >> (s * 7)) & 127 : (adj_hi >> ((s - 4) * 7)) & 127
// Exact error codes (per docs/PILLAR5_ZERO_MD_SPEC.md):
//   0  = PASS / ALLOWED
//   10 = ERR_SELFTEST_FAIL
//   11 = ERR_INVALID_MASK
//   12 = ERR_UNREACHABLE
//   13 = ERR_DEADLOCK
//   14 = ERR_LIVELOCK
//   15 = ERR_TERM_HAS_OUT
//   16 = ERR_ILLEGAL_TRANSITION (VIOLATION machine edge=<from>-><to>)
//   17 = ERR_UNKNOWN_STATE
// Scalar ABI (8 uint32/int64): (mode, adj_lo, adj_hi, init_m, term_m, n, from_s, to_s)
//   mode=0: exhaustive selftest (0 = PASS)
//   mode=1: full compile-time FSM check (0, 11..15)
//   mode=2: single transition step check, guard_ok=1 (0, 11, 16, 17)
//   mode=3: forward reachability bitmask from init_m
//   mode=4: reverse reachability bitmask to term_m
//   mode=5: non-terminal deadlock state bitmask
//   mode=6: single transition step check, guard_ok=0 (11, 16, 17)

/// Returns bitmask with the lowest n state bits set.
fn full_mask(n:int) -> int = (1 << n) - 1;

/// Reads outgoing transition bitmask for state s from packed adjacency halves.
fn row_of(adj_lo:int, adj_hi:int, s:int) -> int =
  s == 0 ? (adj_lo & 127) :
  (s == 1 ? ((adj_lo >> 7) & 127) :
  (s == 2 ? ((adj_lo >> 14) & 127) :
  (s == 3 ? ((adj_lo >> 21) & 127) :
  (s == 4 ? (adj_hi & 127) :
  (s == 5 ? ((adj_hi >> 7) & 127) :
  (s == 6 ? ((adj_hi >> 14) & 127) : 0))))));

/// Checks whether a directed transition edge exists from state u to state v.
fn has_edge(adj_lo:int, adj_hi:int, u:int, v:int) -> int =
  ((row_of(adj_lo, adj_hi, u) >> v) & 1) != 0 ? 1 : 0;

/// Computes one-step forward reachable state mask from mask r.
fn fwd_step(adj_lo:int, adj_hi:int, r:int) -> int =
  r
  | ((r & 1) != 0 ? row_of(adj_lo, adj_hi, 0) : 0)
  | ((r & 2) != 0 ? row_of(adj_lo, adj_hi, 1) : 0)
  | ((r & 4) != 0 ? row_of(adj_lo, adj_hi, 2) : 0)
  | ((r & 8) != 0 ? row_of(adj_lo, adj_hi, 3) : 0)
  | ((r & 16) != 0 ? row_of(adj_lo, adj_hi, 4) : 0)
  | ((r & 32) != 0 ? row_of(adj_lo, adj_hi, 5) : 0)
  | ((r & 64) != 0 ? row_of(adj_lo, adj_hi, 6) : 0);

/// Computes fixed-point forward reachable state mask from initial mask init_m.
fn fwd_reach(adj_lo:int, adj_hi:int, init_m:int) -> int =
  let r1 = fwd_step(adj_lo, adj_hi, init_m),
      r2 = fwd_step(adj_lo, adj_hi, r1),
      r3 = fwd_step(adj_lo, adj_hi, r2),
      r4 = fwd_step(adj_lo, adj_hi, r3),
      r5 = fwd_step(adj_lo, adj_hi, r4),
      r6 = fwd_step(adj_lo, adj_hi, r5) in
  fwd_step(adj_lo, adj_hi, r6);

/// Computes one-step backward co-reachable state mask targeting mask t.
fn rev_step(adj_lo:int, adj_hi:int, t:int) -> int =
  t
  | ((row_of(adj_lo, adj_hi, 0) & t) != 0 ? 1 : 0)
  | ((row_of(adj_lo, adj_hi, 1) & t) != 0 ? 2 : 0)
  | ((row_of(adj_lo, adj_hi, 2) & t) != 0 ? 4 : 0)
  | ((row_of(adj_lo, adj_hi, 3) & t) != 0 ? 8 : 0)
  | ((row_of(adj_lo, adj_hi, 4) & t) != 0 ? 16 : 0)
  | ((row_of(adj_lo, adj_hi, 5) & t) != 0 ? 32 : 0)
  | ((row_of(adj_lo, adj_hi, 6) & t) != 0 ? 64 : 0);

/// Computes fixed-point backward co-reachable state mask from terminal mask term_m.
fn rev_reach(adj_lo:int, adj_hi:int, term_m:int) -> int =
  let t1 = rev_step(adj_lo, adj_hi, term_m),
      t2 = rev_step(adj_lo, adj_hi, t1),
      t3 = rev_step(adj_lo, adj_hi, t2),
      t4 = rev_step(adj_lo, adj_hi, t3),
      t5 = rev_step(adj_lo, adj_hi, t4),
      t6 = rev_step(adj_lo, adj_hi, t5) in
  rev_step(adj_lo, adj_hi, t6);

/// Returns bitmask of reachable non-terminal states lacking outgoing transitions.
fn deadlock_mask(adj_lo:int, adj_hi:int, term_m:int, n:int) -> int =
  let all = full_mask(n),
      nt = all & (127 - (term_m & 127)) in
  ((nt & 1) != 0 && row_of(adj_lo, adj_hi, 0) == 0 ? 1 : 0)
  | ((nt & 2) != 0 && row_of(adj_lo, adj_hi, 1) == 0 ? 2 : 0)
  | ((nt & 4) != 0 && row_of(adj_lo, adj_hi, 2) == 0 ? 4 : 0)
  | ((nt & 8) != 0 && row_of(adj_lo, adj_hi, 3) == 0 ? 8 : 0)
  | ((nt & 16) != 0 && row_of(adj_lo, adj_hi, 4) == 0 ? 16 : 0)
  | ((nt & 32) != 0 && row_of(adj_lo, adj_hi, 5) == 0 ? 32 : 0)
  | ((nt & 64) != 0 && row_of(adj_lo, adj_hi, 6) == 0 ? 64 : 0);

/// Checks whether any terminal state has an outgoing transition.
fn term_has_out(adj_lo:int, adj_hi:int, term_m:int) -> int =
  (((term_m & 1) != 0 && row_of(adj_lo, adj_hi, 0) != 0)
  || ((term_m & 2) != 0 && row_of(adj_lo, adj_hi, 1) != 0)
  || ((term_m & 4) != 0 && row_of(adj_lo, adj_hi, 2) != 0)
  || ((term_m & 8) != 0 && row_of(adj_lo, adj_hi, 3) != 0)
  || ((term_m & 16) != 0 && row_of(adj_lo, adj_hi, 4) != 0)
  || ((term_m & 32) != 0 && row_of(adj_lo, adj_hi, 5) != 0)
  || ((term_m & 64) != 0 && row_of(adj_lo, adj_hi, 6) != 0)) ? 1 : 0;

/// Verifies all packed transition edges target valid states within range 0..n-1.
fn edges_in_bounds(adj_lo:int, adj_hi:int, n:int) -> int =
  let all = full_mask(n),
      bad = 127 - all in
  ((row_of(adj_lo, adj_hi, 0) & bad) == 0
  && (row_of(adj_lo, adj_hi, 1) & bad) == 0
  && (row_of(adj_lo, adj_hi, 2) & bad) == 0
  && (row_of(adj_lo, adj_hi, 3) & bad) == 0
  && (row_of(adj_lo, adj_hi, 4) & bad) == 0
  && (row_of(adj_lo, adj_hi, 5) & bad) == 0
  && (row_of(adj_lo, adj_hi, 6) & bad) == 0
  && (n >= 7 || row_of(adj_lo, adj_hi, 6) == 0)
  && (n >= 6 || row_of(adj_lo, adj_hi, 5) == 0)
  && (n >= 5 || row_of(adj_lo, adj_hi, 4) == 0)
  && (n >= 4 || row_of(adj_lo, adj_hi, 3) == 0)
  && (n >= 3 || row_of(adj_lo, adj_hi, 2) == 0)
  && (n >= 2 || row_of(adj_lo, adj_hi, 1) == 0)) ? 1 : 0;

/// Verifies FSM bounds, reachability, deadlock freedom, and terminal absorbing invariants.
fn check_fsm(adj_lo:int, adj_hi:int, init_m:int, term_m:int, n:int) -> int =
  (n < 1 || n > 7 || adj_lo < 0 || adj_lo >= 268435456 || adj_hi < 0 || adj_hi >= 2097152
   || init_m <= 0 || term_m < 0
   || (init_m & full_mask(n)) != init_m
   || (term_m & full_mask(n)) != term_m
   || edges_in_bounds(adj_lo, adj_hi, n) == 0) ? 11 :
  (term_has_out(adj_lo, adj_hi, term_m) != 0 ? 15 :
  (fwd_reach(adj_lo, adj_hi, init_m) != full_mask(n) ? 12 :
  (deadlock_mask(adj_lo, adj_hi, term_m, n) != 0 ? 13 :
  ((term_m != 0 && rev_reach(adj_lo, adj_hi, term_m) != full_mask(n)) ? 14 : 0))));

/// Validates a guarded single transition step against the verified FSM invariant (step: from_s | (to_s << 8) | (guard_ok << 16)).
fn check_step(adj_lo:int, adj_hi:int, init_m:int, term_m:int, n:int, step:int) -> int =
  let from_s = step & 255,
      to_s = (step >> 8) & 255,
      guard_ok = (step >> 16) & 1 in
  (n < 1 || n > 7 || adj_lo < 0 || adj_lo >= 268435456 || adj_hi < 0 || adj_hi >= 2097152
   || init_m <= 0 || term_m < 0
   || (init_m & full_mask(n)) != init_m
   || (term_m & full_mask(n)) != term_m) ? 11 :
  ((from_s < 0 || from_s >= n || to_s < 0 || to_s >= n) ? 17 :
  ((guard_ok != 0 && has_edge(adj_lo, adj_hi, from_s, to_s) != 0) ? 0 : 16));

/// Runs built-in self-tests covering valid and invalid FSM protocol cases.
fn w23_machine_protocol_fsm_verifier_523bfb_selftest() -> int =
  // 1. LinkLifecycle (n=4: 0->1, 1->2, 1->3, 2->0; init={0}, term={3})
  let link_lo = (1 << 1) | (1 << 9) | (1 << 10) | (1 << 14),
  // 2. Unreachable orphan state 2 (0->1, 1->3, 2->0)
      unreach_lo = (1 << 1) | (1 << 10) | (1 << 14),
  // 3. Deadlock at non-terminal state 1 (n=3, init={0}, term={2}, 0->1, 0->2)
      dead_lo = (1 << 1) | (1 << 2),
  // 4. Livelock trap {1,2} cannot reach terminal 3 (n=4, init={0}, term={3}, 0->1, 0->3, 1->2, 2->1)
      live_lo = (1 << 1) | (1 << 3) | (1 << 9) | (1 << 15),
  // 5. Terminal state 1 has outgoing edge 1->0 (n=2, init={0}, term={1})
      term_out_lo = (1 << 1) | (1 << 7),
  // 6. 7-state MyVpnSessionFsm-class protocol (0->1, 1->2, 2->3, 3->1, 3->4, 4->5, 5->6)
      vpn7_lo = (1 << 1) | (1 << 9) | (1 << 17) | (1 << 22) | (1 << 25),
      vpn7_hi = (1 << 5) | (1 << 13),
  // 7. 5-state AuthSession (0->1, 1->2, 1->4, 2->3, 3->4)
      auth5_lo = (1 << 1) | (1 << 9) | (1 << 11) | (1 << 17) | (1 << 25),
  // 8. 6-state ConsensusNode cyclic daemon (term=0, 0->1->2->3->4->5->0)
      cons6_lo = (1 << 1) | (1 << 9) | (1 << 17) | (1 << 25),
      cons6_hi = (1 << 5) | (1 << 7) in
  (check_fsm(link_lo, 0, 1, 8, 4) != 0 ? 10 :
  (check_fsm(unreach_lo, 0, 1, 8, 4) != 12 ? 10 :
  (check_fsm(dead_lo, 0, 1, 4, 3) != 13 ? 10 :
  (check_fsm(live_lo, 0, 1, 8, 4) != 14 ? 10 :
  (check_fsm(term_out_lo, 0, 1, 2, 2) != 15 ? 10 :
  (check_fsm(0, 0, 0, 1, 2) != 11 ? 10 :
  (check_fsm(0, 0, 1, 1, 8) != 11 ? 10 :
  (check_fsm(vpn7_lo, vpn7_hi, 1, 64, 7) != 0 ? 10 :
  (check_fsm(auth5_lo, 0, 1, 16, 5) != 0 ? 10 :
  (check_fsm(cons6_lo, cons6_hi, 1, 0, 6) != 0 ? 10 :
  (check_step(link_lo, 0, 1, 8, 4, 65792) != 0 ? 10 :
  (check_step(link_lo, 0, 1, 8, 4, 66048) != 16 ? 10 :
  (check_step(link_lo, 0, 1, 8, 4, 256) != 16 ? 10 :
  (check_step(link_lo, 0, 1, 8, 4, 66560) != 17 ? 10 :
  (check_step(link_lo, 0, 1, 8, 4, 65539) != 16 ? 10 :
  (fwd_reach(unreach_lo, 0, 1) != 11 ? 10 :
  (rev_reach(live_lo, 0, 8) != 9 ? 10 :
  (deadlock_mask(dead_lo, 0, 4, 3) != 2 ? 10 : 0))))))))))))))))));

/// CLI entry point dispatching FSM self-test, verification, or step-check modes (meta: low8=n, bits8..15=from_s, bits16..23=to_s).
effect(pure) fn main(mode:int, adj_lo:int, adj_hi:int, init_m:int, term_m:int, meta:int) -> int =
  let n = meta & 255,
      from_s = (meta >> 8) & 255,
      to_s = (meta >> 16) & 255 in
  mode == 0 ? w23_machine_protocol_fsm_verifier_523bfb_selftest() :
  (mode == 1 ? check_fsm(adj_lo, adj_hi, init_m, term_m, n) :
  (mode == 2 ? check_step(adj_lo, adj_hi, init_m, term_m, n, from_s | (to_s << 8) | 65536) :
  (mode == 3 ? fwd_reach(adj_lo, adj_hi, init_m) :
  (mode == 4 ? rev_reach(adj_lo, adj_hi, term_m) :
  (mode == 5 ? deadlock_mask(adj_lo, adj_hi, term_m, n) :
  (mode == 6 ? check_step(adj_lo, adj_hi, init_m, term_m, n, from_s | (to_s << 8)) : 11))))));
