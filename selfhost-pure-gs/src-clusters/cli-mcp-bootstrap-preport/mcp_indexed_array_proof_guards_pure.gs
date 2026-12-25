// Pure-GS zero-libc port of src/mcp-stdio.mjs createIndexedPhysicalProofState & verifyIndexedPhysicalObservation guards (W74).
// Mirrors lines 1901-1979.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..14 fail code
//   mode=1: select_step_action(rel_kind, has_result, yes_eq_no) -> 0 keep, 1 replace, 2 row_atom
//   mode=2: select_init_ok(is_scratch, has_result) -> 1 ok, 0 uninit_fail
//   mode=3: access_allowed(has_proved, is_dyn, is_device, is_store, is_exec) -> 0 ok, 1 unproved, 2 dyn_dev, 3 self_mod
//   mode=4: access_effect_kind(cell_mode, is_load) -> 0 io_ld, 1 io_st, 2 mem_sel, 3 mem_st
//   mode=5: store_commute_swap(prev_key_gt_cur, is_disjoint) -> 1 swap, 0 stop
//   mode=6: verify_obs_lengths(writes_ok, trace_ok, keys_ok) -> 0 ok, 1 writes, 2 trace, 3 keys

fn select_step_action(rel_kind:int, has_result:int, yes_eq_no:int) -> int =
  rel_kind == 1 ? 1 :
  ((rel_kind == 2 && has_result != 0 && yes_eq_no == 0) ? 2 : 0);

fn select_init_ok(is_scratch:int, has_result:int) -> int =
  (is_scratch != 0 && has_result == 0) ? 0 : 1;

fn access_allowed(has_proved:int, is_dyn:int, is_device:int, is_store:int, is_exec:int) -> int =
  has_proved == 0 ? 1 :
  ((is_dyn != 0 && is_device != 0) ? 2 :
  ((is_store != 0 && is_exec != 0) ? 3 : 0));

fn access_effect_kind(cell_mode:int, is_load:int) -> int =
  cell_mode == 2 ? (is_load != 0 ? 0 : 1) :
  (is_load != 0 ? 2 : 3);

fn store_commute_swap(prev_key_gt_cur:int, is_disjoint:int) -> int =
  (prev_key_gt_cur != 0 && is_disjoint != 0) ? 1 : 0;

fn verify_obs_lengths(writes_ok:int, trace_ok:int, keys_ok:int) -> int =
  writes_ok == 0 ? 1 :
  (trace_ok == 0 ? 2 :
  (keys_ok == 0 ? 3 : 0));

fn selftest() -> int =
  select_step_action(1, 1, 1) != 1 ? 1 :
  (select_step_action(2, 1, 0) != 2 ? 2 :
  (select_step_action(2, 1, 1) != 0 ? 3 :
  (select_step_action(0, 1, 0) != 0 ? 4 :
  (select_init_ok(1, 0) != 0 ? 5 :
  (select_init_ok(1, 1) != 1 ? 6 :
  (access_allowed(0, 0, 0, 0, 0) != 1 ? 7 :
  (access_allowed(1, 1, 1, 0, 0) != 2 ? 8 :
  (access_allowed(1, 0, 0, 1, 1) != 3 ? 9 :
  (access_allowed(1, 0, 0, 0, 1) != 0 ? 10 :
  (access_effect_kind(2, 1) != 0 ? 11 :
  (access_effect_kind(0, 0) != 3 ? 12 :
  (store_commute_swap(1, 1) != 1 ? 13 :
  (verify_obs_lengths(1, 1, 0) != 3 ? 14 : 0)))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? select_step_action(a, b, c) :
  (mode == 2 ? select_init_ok(a, b) :
  (mode == 3 ? access_allowed(a, b, c, d, e) :
  (mode == 4 ? access_effect_kind(a, b) :
  (mode == 5 ? store_commute_swap(a, b) :
  (mode == 6 ? verify_obs_lengths(a, b, c) : -99))))));
