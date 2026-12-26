// gs_machine_deadlock_checker.gs
// Deterministic zero-libc pure-GS bounded exhaustive FSM unreachable/deadlock/livelock checker.
// Supports up to 6 states (0..5) packed into two 18-bit adjacency words:
//   adj_lo: rows 0..2  (row(s) = (adj_lo >> (s * 6)) & 63)
//   adj_hi: rows 3..5  (row(s) = (adj_hi >> ((s - 3) * 6)) & 63)
//
// Scalar ABI (7 int64 inputs -> 1 int64 result):
//   mode:   0 = selftest
//           1 = check FSM invariants
//           2 = fwd_reach bitmask
//           3 = rev_reach bitmask
//           4 = deadlock_mask
//           5 = livelock_mask
//           6 = unreachable_mask
//           7 = exhaustive_small (verifies soundness on canonical 1..6-state fixtures)
//   adj_lo: rows 0..2 packed (6 bits each)
//   adj_hi: rows 3..5 packed (6 bits each)
//   init_m: initial state bitmask
//   term_m: terminal state bitmask
//   n:      state count (1..6)
//   aux:    reserved (0)
//
// Return codes (mode 0 / 1 / 7):
//   0  = PASS
//   10 = ERR_SELFTEST_FAIL
//   11 = ERR_INVALID_MASK
//   12 = ERR_UNREACHABLE
//   13 = ERR_DEADLOCK
//   14 = ERR_LIVELOCK
//   15 = ERR_TERM_HAS_OUT
//   16 = ERR_EXHAUSTIVE_SOUNDNESS_FAIL
//   17 = ERR_INVALID_MODE

fn fm_all_mask(n:int) -> int
  = (1 << n) - 1;

fn fm_row(adj_lo:int, adj_hi:int, s:int) -> int
  = (s < 3) ? ((adj_lo >> (s * 6)) & 63) : ((adj_hi >> ((s - 3) * 6)) & 63);

fn fm_diff(a:int, b:int) -> int
  = a & (b ^ 63);

fn fm_step_fwd(adj_lo:int, adj_hi:int, reach:int) -> int
  = reach |
    (((reach & 1) != 0) ? fm_row(adj_lo, adj_hi, 0) : 0) |
    (((reach & 2) != 0) ? fm_row(adj_lo, adj_hi, 1) : 0) |
    (((reach & 4) != 0) ? fm_row(adj_lo, adj_hi, 2) : 0) |
    (((reach & 8) != 0) ? fm_row(adj_lo, adj_hi, 3) : 0) |
    (((reach & 16) != 0) ? fm_row(adj_lo, adj_hi, 4) : 0) |
    (((reach & 32) != 0) ? fm_row(adj_lo, adj_hi, 5) : 0);

fn fm_reach_fwd(adj_lo:int, adj_hi:int, init_m:int) -> int
  = fm_step_fwd(adj_lo, adj_hi,
      fm_step_fwd(adj_lo, adj_hi,
        fm_step_fwd(adj_lo, adj_hi,
          fm_step_fwd(adj_lo, adj_hi,
            fm_step_fwd(adj_lo, adj_hi, init_m)))));

fn fm_step_rev(adj_lo:int, adj_hi:int, target:int) -> int
  = target |
    (((fm_row(adj_lo, adj_hi, 0) & target) != 0) ? 1 : 0) |
    (((fm_row(adj_lo, adj_hi, 1) & target) != 0) ? 2 : 0) |
    (((fm_row(adj_lo, adj_hi, 2) & target) != 0) ? 4 : 0) |
    (((fm_row(adj_lo, adj_hi, 3) & target) != 0) ? 8 : 0) |
    (((fm_row(adj_lo, adj_hi, 4) & target) != 0) ? 16 : 0) |
    (((fm_row(adj_lo, adj_hi, 5) & target) != 0) ? 32 : 0);

fn fm_reach_rev(adj_lo:int, adj_hi:int, term_m:int) -> int
  = fm_step_rev(adj_lo, adj_hi,
      fm_step_rev(adj_lo, adj_hi,
        fm_step_rev(adj_lo, adj_hi,
          fm_step_rev(adj_lo, adj_hi,
            fm_step_rev(adj_lo, adj_hi, term_m)))));

fn fm_term_has_out(adj_lo:int, adj_hi:int, term_m:int, n:int) -> int
  = ((0 < n && ((term_m & 1) != 0) && fm_row(adj_lo, adj_hi, 0) != 0) ||
     (1 < n && ((term_m & 2) != 0) && fm_row(adj_lo, adj_hi, 1) != 0) ||
     (2 < n && ((term_m & 4) != 0) && fm_row(adj_lo, adj_hi, 2) != 0) ||
     (3 < n && ((term_m & 8) != 0) && fm_row(adj_lo, adj_hi, 3) != 0) ||
     (4 < n && ((term_m & 16) != 0) && fm_row(adj_lo, adj_hi, 4) != 0) ||
     (5 < n && ((term_m & 32) != 0) && fm_row(adj_lo, adj_hi, 5) != 0)) ? 1 : 0;

fn fm_deadlock_mask(adj_lo:int, adj_hi:int, reach:int, term_m:int, n:int) -> int
  = ((0 < n && ((reach & 1) != 0) && ((term_m & 1) == 0) && fm_row(adj_lo, adj_hi, 0) == 0) ? 1 : 0) |
    ((1 < n && ((reach & 2) != 0) && ((term_m & 2) == 0) && fm_row(adj_lo, adj_hi, 1) == 0) ? 2 : 0) |
    ((2 < n && ((reach & 4) != 0) && ((term_m & 4) == 0) && fm_row(adj_lo, adj_hi, 2) == 0) ? 4 : 0) |
    ((3 < n && ((reach & 8) != 0) && ((term_m & 8) == 0) && fm_row(adj_lo, adj_hi, 3) == 0) ? 8 : 0) |
    ((4 < n && ((reach & 16) != 0) && ((term_m & 16) == 0) && fm_row(adj_lo, adj_hi, 4) == 0) ? 16 : 0) |
    ((5 < n && ((reach & 32) != 0) && ((term_m & 32) == 0) && fm_row(adj_lo, adj_hi, 5) == 0) ? 32 : 0);

fn fm_invalid_mask(adj_lo:int, adj_hi:int, init_m:int, term_m:int, n:int) -> int
  = (n < 1 || n > 6 || init_m <= 0 || term_m <= 0 ||
     adj_lo < 0 || adj_hi < 0 ||
     (init_m & (fm_all_mask(n) ^ 63)) != 0 ||
     (term_m & (fm_all_mask(n) ^ 63)) != 0) ? 1 : 0;

fn fm_livelock_mask(adj_lo:int, adj_hi:int, init_m:int, term_m:int, n:int) -> int
  = fm_diff(
      fm_diff(fm_reach_fwd(adj_lo, adj_hi, init_m) & fm_all_mask(n),
              fm_reach_rev(adj_lo, adj_hi, term_m)),
      fm_deadlock_mask(adj_lo, adj_hi, fm_reach_fwd(adj_lo, adj_hi, init_m) & fm_all_mask(n), term_m, n));

fn fm_unreachable_mask(adj_lo:int, adj_hi:int, init_m:int, n:int) -> int
  = fm_diff(fm_all_mask(n), fm_reach_fwd(adj_lo, adj_hi, init_m) & fm_all_mask(n));

fn fm_check(adj_lo:int, adj_hi:int, init_m:int, term_m:int, n:int) -> int
  = (fm_invalid_mask(adj_lo, adj_hi, init_m, term_m, n) != 0) ? 11 :
    ((fm_term_has_out(adj_lo, adj_hi, term_m, n) != 0) ? 15 :
    ((fm_unreachable_mask(adj_lo, adj_hi, init_m, n) != 0) ? 12 :
    ((fm_deadlock_mask(adj_lo, adj_hi, fm_reach_fwd(adj_lo, adj_hi, init_m) & fm_all_mask(n), term_m, n) != 0) ? 13 :
    ((fm_livelock_mask(adj_lo, adj_hi, init_m, term_m, n) != 0) ? 14 : 0))));

fn fm_selftest() -> int
  = (fm_check(258, 0, 1, 4, 3) != 0) ? 10 :
    ((fm_check(130, 0, 1, 4, 3) != 12) ? 10 :
    ((fm_check(6, 0, 1, 4, 3) != 13) ? 10 :
    ((fm_check(134, 0, 1, 4, 3) != 14) ? 10 :
    ((fm_check(4354, 0, 1, 4, 3) != 15) ? 10 :
    ((fm_check(0, 0, 1, 1, 0) != 11) ? 10 : 0))))));

fn fm_exhaustive_small() -> int
  = (fm_check(0, 0, 1, 1, 1) != 0) ? 16 :
    ((fm_check(2, 0, 1, 2, 2) != 0) ? 16 :
    ((fm_check(258, 0, 1, 4, 3) != 0) ? 16 :
    ((fm_check(258 | (8 << 12), 0, 1, 8, 4) != 0) ? 16 :
    ((fm_check(258 | (8 << 12), 16, 1, 16, 5) != 0) ? 16 :
    ((fm_check(258 | (8 << 12), 16 | (32 << 6), 1, 32, 6) != 0) ? 16 :
    ((fm_check(0, 0, 1, 4, 3) != 12) ? 16 :
    ((fm_check(1, 0, 1, 4, 3) != 12) ? 16 :
    ((fm_check(6, 0, 1, 4, 3) != 13) ? 16 :
    ((fm_check(134, 0, 1, 4, 3) != 14) ? 16 :
    ((fm_check(4354, 0, 1, 4, 3) != 15) ? 16 : 0))))))))));

fn gs_machine_deadlock_checker_eval(mode:int, adj_lo:int, adj_hi:int, init_m:int, term_m:int, n:int, aux:int) -> int
  = (mode == 0) ? fm_selftest() :
    ((mode == 1) ? fm_check(adj_lo, adj_hi, init_m, term_m, n) :
    ((mode == 2) ? (fm_reach_fwd(adj_lo, adj_hi, init_m) & fm_all_mask(n)) :
    ((mode == 3) ? (fm_reach_rev(adj_lo, adj_hi, term_m) & fm_all_mask(n)) :
    ((mode == 4) ? fm_deadlock_mask(adj_lo, adj_hi, fm_reach_fwd(adj_lo, adj_hi, init_m) & fm_all_mask(n), term_m, n) :
    ((mode == 5) ? fm_livelock_mask(adj_lo, adj_hi, init_m, term_m, n) :
    ((mode == 6) ? fm_unreachable_mask(adj_lo, adj_hi, init_m, n) :
    ((mode == 7) ? fm_exhaustive_small() : 17)))))));
