// gs_fsm_reachability_engine.gs
// Deterministic zero-libc pure-GS compile-time FSM reachability, deadlock, and livelock analyzer.
// Encodes up to 6 states (0..5) with 6-bit adjacency rows packed into a single positive int64 (36 bits).
//   row(s) = (adj >> (s * 6)) & 63
//   bit v of row(s) == 1 iff directed edge s -> v exists.
//
// Scalar ABI (5 int64 inputs -> 1 int64 result):
//   mode:        0 = internal selftest matrix
//                1 = full reachability / deadlock / livelock / terminal-invariant analysis
//                2 = return forward reachability bitmask from start_mask
//                3 = return reverse reachability bitmask to term_mask
//
// Return codes (mode 0 / mode 1):
//   0  = PASS (all states reachable, no deadlock, no livelock, terminals absorbing)
//   10 = ERR_SELFTEST_FAIL
//   11 = ERR_INVALID_MASK (invalid state_count, start_mask, term_mask, or mode)
//   12 = ERR_UNREACHABLE (at least one state in 0..state_count-1 unreachable from start_mask)
//   13 = ERR_DEADLOCK (reachable non-terminal state has out-degree 0)
//   14 = ERR_LIVELOCK (reachable state cannot reach any terminal state)
//   15 = ERR_TERM_HAS_OUT (terminal state has outgoing transition)

fn fsm_all_mask(n:int) -> int
  = (1 << n) - 1;

fn fsm_row(adj:int, s:int) -> int
  = (adj >> (s * 6)) & 63;

fn fsm_diff6(a:int, b:int) -> int
  = a & (b ^ 63);

fn fsm_step_fwd(adj:int, reach:int) -> int
  = reach |
    (((reach & 1) != 0) ? fsm_row(adj, 0) : 0) |
    (((reach & 2) != 0) ? fsm_row(adj, 1) : 0) |
    (((reach & 4) != 0) ? fsm_row(adj, 2) : 0) |
    (((reach & 8) != 0) ? fsm_row(adj, 3) : 0) |
    (((reach & 16) != 0) ? fsm_row(adj, 4) : 0) |
    (((reach & 32) != 0) ? fsm_row(adj, 5) : 0);

fn fsm_reach_fwd(adj:int, start_mask:int) -> int
  = fsm_step_fwd(adj,
      fsm_step_fwd(adj,
        fsm_step_fwd(adj,
          fsm_step_fwd(adj,
            fsm_step_fwd(adj, start_mask)))));

fn fsm_step_rev(adj:int, target:int) -> int
  = target |
    (((fsm_row(adj, 0) & target) != 0) ? 1 : 0) |
    (((fsm_row(adj, 1) & target) != 0) ? 2 : 0) |
    (((fsm_row(adj, 2) & target) != 0) ? 4 : 0) |
    (((fsm_row(adj, 3) & target) != 0) ? 8 : 0) |
    (((fsm_row(adj, 4) & target) != 0) ? 16 : 0) |
    (((fsm_row(adj, 5) & target) != 0) ? 32 : 0);

fn fsm_reach_rev(adj:int, term_mask:int) -> int
  = fsm_step_rev(adj,
      fsm_step_rev(adj,
        fsm_step_rev(adj,
          fsm_step_rev(adj,
            fsm_step_rev(adj, term_mask)))));

fn fsm_has_deadlock(adj:int, reach:int, term_mask:int, n:int) -> int
  = ((0 < n && ((reach & 1) != 0) && ((term_mask & 1) == 0) && fsm_row(adj, 0) == 0) ||
     (1 < n && ((reach & 2) != 0) && ((term_mask & 2) == 0) && fsm_row(adj, 1) == 0) ||
     (2 < n && ((reach & 4) != 0) && ((term_mask & 4) == 0) && fsm_row(adj, 2) == 0) ||
     (3 < n && ((reach & 8) != 0) && ((term_mask & 8) == 0) && fsm_row(adj, 3) == 0) ||
     (4 < n && ((reach & 16) != 0) && ((term_mask & 16) == 0) && fsm_row(adj, 4) == 0) ||
     (5 < n && ((reach & 32) != 0) && ((term_mask & 32) == 0) && fsm_row(adj, 5) == 0)) ? 1 : 0;

fn fsm_term_has_out(adj:int, term_mask:int, n:int) -> int
  = ((0 < n && ((term_mask & 1) != 0) && fsm_row(adj, 0) != 0) ||
     (1 < n && ((term_mask & 2) != 0) && fsm_row(adj, 1) != 0) ||
     (2 < n && ((term_mask & 4) != 0) && fsm_row(adj, 2) != 0) ||
     (3 < n && ((term_mask & 8) != 0) && fsm_row(adj, 3) != 0) ||
     (4 < n && ((term_mask & 16) != 0) && fsm_row(adj, 4) != 0) ||
     (5 < n && ((term_mask & 32) != 0) && fsm_row(adj, 5) != 0)) ? 1 : 0;

fn fsm_analyze(adj:int, start_mask:int, term_mask:int, n:int) -> int
  = (n < 1 || n > 6 || start_mask <= 0 || term_mask <= 0 ||
     start_mask > fsm_all_mask(n) || term_mask > fsm_all_mask(n)) ? 11 :
    ((fsm_term_has_out(adj, term_mask, n) != 0) ? 15 :
    ((fsm_diff6(fsm_all_mask(n), fsm_reach_fwd(adj, start_mask)) != 0) ? 12 :
    ((fsm_has_deadlock(adj, fsm_reach_fwd(adj, start_mask), term_mask, n) != 0) ? 13 :
    ((fsm_diff6(fsm_reach_fwd(adj, start_mask), fsm_reach_rev(adj, term_mask)) != 0) ? 14 : 0))));

// Test graph encodings:
//   good4: 0->1, 0->2, 1->3, 2->3, term={3}
//     row0=6 (0b0110), row1=8 (<<6=512), row2=8 (<<12=32768), row3=0 => adj = 33286
//   unreach4: 0->1, 1->3 (state 2 orphan), term={3}
//     row0=2, row1=8 (<<6=512) => adj = 514
//   deadlock4: 0->1, 0->2, 1->3 (state 2 dead-end), term={3}
//     row0=6, row1=8 (<<6=512) => adj = 518
//   livelock4: 0->1, 0->2, 1->3, 2->2 (trap self-loop), term={3}
//     row0=6, row1=8 (<<6=512), row2=4 (<<12=16384) => adj = 16902
//   termout4: good4 + 3->0 (row3=1 << 18 = 262144) => adj = 295430
fn fsm_selftest() -> int
  = (fsm_analyze(33286, 1, 8, 4) != 0) ? 10 :
    ((fsm_analyze(514, 1, 8, 4) != 12) ? 10 :
    ((fsm_analyze(518, 1, 8, 4) != 13) ? 10 :
    ((fsm_analyze(16902, 1, 8, 4) != 14) ? 10 :
    ((fsm_analyze(295430, 1, 8, 4) != 15) ? 10 :
    ((fsm_analyze(33286, 0, 8, 4) != 11) ? 10 :
    ((fsm_analyze(33286, 1, 0, 4) != 11) ? 10 :
    ((fsm_analyze(33286, 1, 8, 7) != 11) ? 10 :
    ((fsm_reach_fwd(33286, 1) != 15) ? 10 :
    ((fsm_reach_rev(33286, 8) != 15) ? 10 : 0)))))))));

fn gs_fsm_reachability_engine_eval(mode:int, adj:int, start_mask:int, term_mask:int, n:int) -> int
  = (fsm_selftest() != 0) ? 10 :
    ((mode == 0) ? 0 :
    ((mode == 1) ? fsm_analyze(adj, start_mask, term_mask, n) :
    ((mode == 2) ? fsm_reach_fwd(adj, start_mask) :
    ((mode == 3) ? fsm_reach_rev(adj, term_mask) : 11))));
