// gs_topology_impact_engine.gs
// Deterministic zero-libc pure-GS bidirectional topology impact, map, cycle & cutset analyzer.
// Encodes up to 6 nodes (0..5) with 6-bit adjacency rows packed into a single positive int64 (36 bits).
//   row(u) = (adj >> (u * 6)) & 63
//   bit v of row(u) == 1 iff directed edge u -> v exists.
//
// Scalar ABI (5 int64 inputs -> 1 int64 result):
//   mode:        0 = internal positive + adversarial selftest matrix (0=PASS, 3=FAIL)
//                1 = acyclic DAG check (0=valid DAG, 3=cycle or invalid mask/n)
//                2 = forward impact bitmask from node_mask (or 3 if invalid)
//                3 = reverse map dependency bitmask into node_mask (or 3 if invalid)
//                4 = cutset check: does removing node_mask disconnect node 0 from target_mask?
//                    (1=yes cutset, 0=no redundant/not separating, 3=invalid)

fn tp_all_mask(n:int) -> int
  = (1 << n) - 1;

fn tp_row(adj:int, s:int) -> int
  = (adj >> (s * 6)) & 63;

fn tp_step_fwd(adj:int, reach:int) -> int
  = reach |
    (((reach & 1) != 0) ? tp_row(adj, 0) : 0) |
    (((reach & 2) != 0) ? tp_row(adj, 1) : 0) |
    (((reach & 4) != 0) ? tp_row(adj, 2) : 0) |
    (((reach & 8) != 0) ? tp_row(adj, 3) : 0) |
    (((reach & 16) != 0) ? tp_row(adj, 4) : 0) |
    (((reach & 32) != 0) ? tp_row(adj, 5) : 0);

fn tp_step_fwd_only(adj:int, reach:int) -> int
  = (((reach & 1) != 0) ? tp_row(adj, 0) : 0) |
    (((reach & 2) != 0) ? tp_row(adj, 1) : 0) |
    (((reach & 4) != 0) ? tp_row(adj, 2) : 0) |
    (((reach & 8) != 0) ? tp_row(adj, 3) : 0) |
    (((reach & 16) != 0) ? tp_row(adj, 4) : 0) |
    (((reach & 32) != 0) ? tp_row(adj, 5) : 0);

fn tp_reach_fwd(adj:int, start_mask:int) -> int
  = tp_step_fwd(adj,
      tp_step_fwd(adj,
        tp_step_fwd(adj,
          tp_step_fwd(adj,
            tp_step_fwd(adj, start_mask)))));

fn tp_reach_fwd_strict(adj:int, start_mask:int) -> int
  = tp_step_fwd(adj,
      tp_step_fwd(adj,
        tp_step_fwd(adj,
          tp_step_fwd(adj,
            tp_step_fwd(adj, tp_step_fwd_only(adj, start_mask))))));

fn tp_step_rev(adj:int, target:int) -> int
  = target |
    (((tp_row(adj, 0) & target) != 0) ? 1 : 0) |
    (((tp_row(adj, 1) & target) != 0) ? 2 : 0) |
    (((tp_row(adj, 2) & target) != 0) ? 4 : 0) |
    (((tp_row(adj, 3) & target) != 0) ? 8 : 0) |
    (((tp_row(adj, 4) & target) != 0) ? 16 : 0) |
    (((tp_row(adj, 5) & target) != 0) ? 32 : 0);

fn tp_reach_rev(adj:int, target_mask:int) -> int
  = tp_step_rev(adj,
      tp_step_rev(adj,
        tp_step_rev(adj,
          tp_step_rev(adj,
            tp_step_rev(adj, target_mask)))));

fn tp_has_cycle(adj:int, n:int) -> int
  = ((0 < n && ((tp_reach_fwd_strict(adj, 1) & 1) != 0)) ||
     (1 < n && ((tp_reach_fwd_strict(adj, 2) & 2) != 0)) ||
     (2 < n && ((tp_reach_fwd_strict(adj, 4) & 4) != 0)) ||
     (3 < n && ((tp_reach_fwd_strict(adj, 8) & 8) != 0)) ||
     (4 < n && ((tp_reach_fwd_strict(adj, 16) & 16) != 0)) ||
     (5 < n && ((tp_reach_fwd_strict(adj, 32) & 32) != 0))) ? 1 : 0;

fn tp_step_fwd_masked(adj:int, reach:int, ban:int) -> int
  = (reach |
    (((reach & 1) != 0) ? tp_row(adj, 0) : 0) |
    (((reach & 2) != 0) ? tp_row(adj, 1) : 0) |
    (((reach & 4) != 0) ? tp_row(adj, 2) : 0) |
    (((reach & 8) != 0) ? tp_row(adj, 3) : 0) |
    (((reach & 16) != 0) ? tp_row(adj, 4) : 0) |
    (((reach & 32) != 0) ? tp_row(adj, 5) : 0)) & (ban ^ 63);

fn tp_reach_fwd_masked(adj:int, start_mask:int, ban:int) -> int
  = ((start_mask & ban) != 0) ? 0 :
    tp_step_fwd_masked(adj,
      tp_step_fwd_masked(adj,
        tp_step_fwd_masked(adj,
          tp_step_fwd_masked(adj,
            tp_step_fwd_masked(adj, start_mask, ban), ban), ban), ban), ban);

fn tp_valid_params(n:int, mask:int) -> int
  = (n >= 1 && n <= 6 && mask > 0 && mask <= tp_all_mask(n)) ? 1 : 0;

fn tp_is_cutset(adj:int, ban:int, target:int, n:int) -> int
  = (tp_valid_params(n, ban) == 0 || tp_valid_params(n, target) == 0) ? 3 :
    (((tp_reach_fwd(adj, 1) & target) == 0) ? 0 :
    (((target & ban) != 0) ? 0 :
    (((tp_reach_fwd_masked(adj, 1, ban) & target) == 0) ? 1 : 0)));

// Test graphs:
//   dag4: 0->1, 0->2, 1->3, 2->3 => row0=6, row1=8<<6=512, row2=8<<12=32768 => adj = 33286
//   chain4: 0->1, 1->2, 2->3 => row0=2, row1=4<<6=256, row2=8<<12=32768 => adj = 33026
//   cycle3: 0->1, 1->2, 2->0 => row0=2, row1=4<<6=256, row2=1<<12=4096 => adj = 4354
fn tp_selftest() -> int
  = (tp_has_cycle(33286, 4) != 0) ? 3 :
    ((tp_has_cycle(4354, 3) != 1) ? 3 :
    ((tp_reach_fwd(33286, 2) != 10) ? 3 :
    ((tp_reach_rev(33286, 8) != 15) ? 3 :
    ((tp_is_cutset(33026, 2, 8, 4) != 1) ? 3 :
    ((tp_is_cutset(33286, 2, 8, 4) != 0) ? 3 :
    ((tp_is_cutset(33286, 6, 8, 4) != 1) ? 3 :
    ((tp_valid_params(7, 1) != 0) ? 3 :
    ((tp_valid_params(4, 0) != 0) ? 3 : 0))))))));

fn gs_topology_impact_engine_eval(mode:int, adj:int, node_mask:int, target_mask:int, n:int) -> int
  = (tp_selftest() != 0) ? 3 :
    ((mode == 0) ? 0 :
    ((mode == 1) ? ((n < 1 || n > 6) ? 3 : ((tp_has_cycle(adj, n) != 0) ? 3 : 0)) :
    ((mode == 2) ? ((tp_valid_params(n, node_mask) == 0) ? 3 : tp_reach_fwd(adj, node_mask)) :
    ((mode == 3) ? ((tp_valid_params(n, node_mask) == 0) ? 3 : tp_reach_rev(adj, node_mask)) :
    ((mode == 4) ? tp_is_cutset(adj, node_mask, target_mask, n) : 3)))));
