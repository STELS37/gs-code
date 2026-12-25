// Pure-GS zero-libc port of src/mcp-stdio.mjs planNativePhysical guards (W73).
// Mirrors lines 1832-1890 (Memory SSA effect optimizer classification & dead-code guards).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..14 fail code
//   mode=1: is_exclusive_mode(cell_mode) -> 1 excl, 0 observable (cell_mode==2)
//   mode=2: is_scratch_mode(cell_mode) -> 1 scratch (cell_mode==1), 0 other
//   mode=3: load_action(optimize, is_excl, has_known) -> 0 passthrough, 1 emit_load, 2 forward_let
//   mode=4: store_invalidate_kind(is_excl, is_dynamic, is_disjoint) -> 0 none, 1 del_key, 2 keep_disjoint, 3 del_alias
//   mode=5: dead_store_decision(is_excl, is_scratch, has_needed_alias, is_covered) -> 0 keep, 1 dead_store
//   mode=6: backward_load_decision(is_live, is_excl) -> 0 keep, 1 unused_load
//   mode=7: backward_let_decision(is_live) -> 0 keep, 1 dead_value

fn is_exclusive_mode(cell_mode:int) -> int =
  cell_mode != 2 ? 1 : 0;

fn is_scratch_mode(cell_mode:int) -> int =
  cell_mode == 1 ? 1 : 0;

fn load_action(optimize:int, is_excl:int, has_known:int) -> int =
  optimize == 0 ? 0 :
  (is_excl == 0 ? 1 :
  (has_known != 0 ? 2 : 1));

fn store_invalidate_kind(is_excl:int, is_dynamic:int, is_disjoint:int) -> int =
  is_excl == 0 ? 0 :
  (is_dynamic == 0 ? 1 :
  (is_disjoint != 0 ? 2 : 3));

fn dead_store_decision(is_excl:int, is_scratch:int, has_needed_alias:int, is_covered:int) -> int =
  is_excl == 0 ? 0 :
  (is_scratch != 0 ? (has_needed_alias != 0 ? 0 : 1) :
  (is_covered != 0 ? 1 : 0));

fn backward_load_decision(is_live:int, is_excl:int) -> int =
  (is_excl != 0 && is_live == 0) ? 1 : 0;

fn backward_let_decision(is_live:int) -> int =
  is_live == 0 ? 1 : 0;

fn selftest() -> int =
  is_exclusive_mode(0) != 1 ? 1 :
  (is_exclusive_mode(1) != 1 ? 2 :
  (is_exclusive_mode(2) != 0 ? 3 :
  (is_scratch_mode(1) != 1 ? 4 :
  (is_scratch_mode(0) != 0 ? 5 :
  (load_action(0, 1, 1) != 0 ? 6 :
  (load_action(1, 1, 1) != 2 ? 7 :
  (load_action(1, 1, 0) != 1 ? 8 :
  (store_invalidate_kind(1, 1, 1) != 2 ? 9 :
  (store_invalidate_kind(1, 1, 0) != 3 ? 10 :
  (dead_store_decision(1, 1, 0, 0) != 1 ? 11 :
  (dead_store_decision(1, 0, 0, 1) != 1 ? 12 :
  (backward_load_decision(0, 1) != 1 ? 13 :
  (backward_let_decision(0) != 1 ? 14 : 0)))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? is_exclusive_mode(a) :
  (mode == 2 ? is_scratch_mode(a) :
  (mode == 3 ? load_action(a, b, c) :
  (mode == 4 ? store_invalidate_kind(a, b, c) :
  (mode == 5 ? dead_store_decision(a, b, c, d) :
  (mode == 6 ? backward_load_decision(a, b) :
  (mode == 7 ? backward_let_decision(a) : -99)))))));
