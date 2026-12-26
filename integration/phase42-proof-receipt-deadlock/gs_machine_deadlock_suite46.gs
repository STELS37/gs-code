// gs_machine_deadlock_suite46.gs
// Expanded 4-, 5-, and 6-state FSM topology verification suite covering:
//   - Linear and diamond DAGs with absorbing terminal(s)
//   - Multi-terminal absorbing topologies (e.g., {2,3}, {3,4}, {4,5})
//   - Cyclic livelocks (2-cycle and 3-cycle traps unreachable from any terminal)
//   - Unreachable islands and deadlocks
//   - Absorbing-terminal mutation (adding outgoing edge from any terminal -> 15)
//
// Packed 18-bit adjacency words (row(s) occupies bits [6*(s%3) .. 6*(s%3)+5]):
//   adj_lo: rows 0..2, adj_hi: rows 3..5

fn s46_all_mask(n:int) -> int
  = (1 << n) - 1;

fn s46_row(adj_lo:int, adj_hi:int, s:int) -> int
  = (s < 3) ? ((adj_lo >> (s * 6)) & 63) : ((adj_hi >> ((s - 3) * 6)) & 63);

fn s46_diff(a:int, b:int) -> int
  = a & (b ^ 63);

fn s46_step_fwd(adj_lo:int, adj_hi:int, reach:int) -> int
  = reach |
    (((reach & 1) != 0) ? s46_row(adj_lo, adj_hi, 0) : 0) |
    (((reach & 2) != 0) ? s46_row(adj_lo, adj_hi, 1) : 0) |
    (((reach & 4) != 0) ? s46_row(adj_lo, adj_hi, 2) : 0) |
    (((reach & 8) != 0) ? s46_row(adj_lo, adj_hi, 3) : 0) |
    (((reach & 16) != 0) ? s46_row(adj_lo, adj_hi, 4) : 0) |
    (((reach & 32) != 0) ? s46_row(adj_lo, adj_hi, 5) : 0);

fn s46_reach_fwd(adj_lo:int, adj_hi:int, init_m:int) -> int
  = s46_step_fwd(adj_lo, adj_hi,
      s46_step_fwd(adj_lo, adj_hi,
        s46_step_fwd(adj_lo, adj_hi,
          s46_step_fwd(adj_lo, adj_hi,
            s46_step_fwd(adj_lo, adj_hi, init_m)))));

fn s46_step_rev(adj_lo:int, adj_hi:int, target:int) -> int
  = target |
    (((s46_row(adj_lo, adj_hi, 0) & target) != 0) ? 1 : 0) |
    (((s46_row(adj_lo, adj_hi, 1) & target) != 0) ? 2 : 0) |
    (((s46_row(adj_lo, adj_hi, 2) & target) != 0) ? 4 : 0) |
    (((s46_row(adj_lo, adj_hi, 3) & target) != 0) ? 8 : 0) |
    (((s46_row(adj_lo, adj_hi, 4) & target) != 0) ? 16 : 0) |
    (((s46_row(adj_lo, adj_hi, 5) & target) != 0) ? 32 : 0);

fn s46_reach_rev(adj_lo:int, adj_hi:int, term_m:int) -> int
  = s46_step_rev(adj_lo, adj_hi,
      s46_step_rev(adj_lo, adj_hi,
        s46_step_rev(adj_lo, adj_hi,
          s46_step_rev(adj_lo, adj_hi,
            s46_step_rev(adj_lo, adj_hi, term_m)))));

fn s46_term_has_out(adj_lo:int, adj_hi:int, term_m:int, n:int) -> int
  = ((0 < n && ((term_m & 1) != 0) && s46_row(adj_lo, adj_hi, 0) != 0) ||
     (1 < n && ((term_m & 2) != 0) && s46_row(adj_lo, adj_hi, 1) != 0) ||
     (2 < n && ((term_m & 4) != 0) && s46_row(adj_lo, adj_hi, 2) != 0) ||
     (3 < n && ((term_m & 8) != 0) && s46_row(adj_lo, adj_hi, 3) != 0) ||
     (4 < n && ((term_m & 16) != 0) && s46_row(adj_lo, adj_hi, 4) != 0) ||
     (5 < n && ((term_m & 32) != 0) && s46_row(adj_lo, adj_hi, 5) != 0)) ? 1 : 0;

fn s46_deadlock_mask(adj_lo:int, adj_hi:int, reach:int, term_m:int, n:int) -> int
  = ((0 < n && ((reach & 1) != 0) && ((term_m & 1) == 0) && s46_row(adj_lo, adj_hi, 0) == 0) ? 1 : 0) |
    ((1 < n && ((reach & 2) != 0) && ((term_m & 2) == 0) && s46_row(adj_lo, adj_hi, 1) == 0) ? 2 : 0) |
    ((2 < n && ((reach & 4) != 0) && ((term_m & 4) == 0) && s46_row(adj_lo, adj_hi, 2) == 0) ? 4 : 0) |
    ((3 < n && ((reach & 8) != 0) && ((term_m & 8) == 0) && s46_row(adj_lo, adj_hi, 3) == 0) ? 8 : 0) |
    ((4 < n && ((reach & 16) != 0) && ((term_m & 16) == 0) && s46_row(adj_lo, adj_hi, 4) == 0) ? 16 : 0) |
    ((5 < n && ((reach & 32) != 0) && ((term_m & 32) == 0) && s46_row(adj_lo, adj_hi, 5) == 0) ? 32 : 0);

fn s46_check(adj_lo:int, adj_hi:int, init_m:int, term_m:int, n:int) -> int
  = (n < 4 || n > 6 || init_m <= 0 || term_m <= 0 || adj_lo < 0 || adj_hi < 0 ||
     (init_m & (s46_all_mask(n) ^ 63)) != 0 || (term_m & (s46_all_mask(n) ^ 63)) != 0) ? 11 :
    ((s46_term_has_out(adj_lo, adj_hi, term_m, n) != 0) ? 15 :
    ((s46_diff(s46_all_mask(n), s46_reach_fwd(adj_lo, adj_hi, init_m) & s46_all_mask(n)) != 0) ? 12 :
    ((s46_deadlock_mask(adj_lo, adj_hi, s46_reach_fwd(adj_lo, adj_hi, init_m) & s46_all_mask(n), term_m, n) != 0) ? 13 :
    ((s46_diff(s46_diff(s46_reach_fwd(adj_lo, adj_hi, init_m) & s46_all_mask(n),
                        s46_reach_rev(adj_lo, adj_hi, term_m)),
               s46_deadlock_mask(adj_lo, adj_hi, s46_reach_fwd(adj_lo, adj_hi, init_m) & s46_all_mask(n), term_m, n)) != 0) ? 14 : 0))));

fn gs_machine_deadlock_suite46_selftest() -> int
  // 4-state diamond DAG: 0->{1,2}, 1->3, 2->3, term={3} => adj_lo=6|(8<<6)|(8<<12)=33286
  = (s46_check(33286, 0, 1, 8, 4) != 0) ? 10 :
    // 4-state multi-terminal absorbing: 0->{1,2}, 1->3, term={2,3} => adj_lo=6|(8<<6)=518
    ((s46_check(518, 0, 1, 12, 4) != 0) ? 10 :
    // 4-state cyclic 2-livelock: 0->{1,3}, 1->2, 2->1, term={3} => adj_lo=10|(4<<6)|(2<<12)=8458
    ((s46_check(8458, 0, 1, 8, 4) != 14) ? 10 :
    // 5-state multi-terminal: 0->{1,2}, 1->3, 2->4, term={3,4} => adj_lo=6|(8<<6)|(16<<12)=66054
    ((s46_check(66054, 0, 1, 24, 5) != 0) ? 10 :
    // 5-state cyclic 2-livelock: 0->{1,4}, 1->2, 2->3, 3->1, term={4}
    ((s46_check(18 | (4 << 6) | (8 << 12), 2, 1, 16, 5) != 14) ? 10 :
    // 6-state multi-terminal DAG: 0->{1,2}, 1->3, 2->4, 3->5, term={4,5}
    ((s46_check(6 | (8 << 6) | (16 << 12), 32, 1, 48, 6) != 0) ? 10 :
    // 6-state cyclic 3-livelock: 0->{1,5}, 1->2, 2->3, 3->1, 5->none, 4 unreachable => 12
    ((s46_check(34 | (4 << 6) | (8 << 12), 2, 1, 32, 6) != 12) ? 10 :
    // 6-state cyclic 3-livelock (all reachable): 0->{1,4,5}, 1->2, 2->3, 3->1, term={4,5} => 14
    ((s46_check(50 | (4 << 6) | (8 << 12), 2, 1, 48, 6) != 14) ? 10 :
    // 6-state terminal outgoing mutation: add 4->0 to valid 6-state multi-terminal => 15
    ((s46_check(6 | (8 << 6) | (16 << 12), 32 | (1 << 6), 1, 48, 6) != 15) ? 10 : 0))))))));
