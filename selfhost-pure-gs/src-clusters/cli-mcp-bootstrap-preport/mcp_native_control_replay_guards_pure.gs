// Pure-GS W290 guard module: mcp_native_control_replay_guards_pure
// Source: src/mcp-stdio.mjs:13286-13385 (controlCandidate, reconstruct, verifyCandidate, replay)

fn tag_id() -> int = 29002;

fn control_stack_ok(allow_stack: int, stack_bytes: int) -> int =
  (allow_stack == 0 && stack_bytes > 0) ? 0 : 1;

fn reconstruct_precheck(rep_ok: int, need_stack: int, storage_auto: int, is_control: int, has_kernel: int, has_layout: int) -> int =
  rep_ok == 0 ? 1 :
  (need_stack > 0 && storage_auto == 0) ? 2 :
  (is_control == 0 && has_kernel == 0) ? 3 :
  (is_control > 0 && has_layout == 0) ? 4 : 0;

fn reconstruct_layout_ok(has_layout: int, leaf_match: int, obs_match: int) -> int =
  (has_layout > 0 && leaf_match > 0 && obs_match > 0) ? 1 : 0;

fn reconstruct_leaf_ok(observed: int, has_rewrite: int) -> int =
  (observed > 0 && has_rewrite == 0) ? 0 : 1;

fn guard_reg_for_target(target_id: int) -> int =
  target_id == 1 ? 0 :
  target_id == 2 ? 12 : 31;

fn guard_storage_ok(preserved: int, allow_stack: int) -> int =
  (preserved == 0 && allow_stack == 0) ? 0 : 1;

fn verify_candidate_ok(unused_obs: int) -> int =
  unused_obs == 0 ? 1 : 0;

fn replay_precheck(collect: int, has_replay: int, target_x64: int, optimize: int, all_auto: int, obj_latency: int) -> int =
  (collect > 0 && has_replay > 0 && target_x64 > 0 && optimize > 0 && all_auto > 0 && obj_latency > 0) ? 1 : 0;

fn replay_recipes_ok(is_array: int, count: int, mode_ok: int) -> int =
  (is_array > 0 && count >= 2 && count <= 6 && mode_ok > 0) ? 1 : 0;

fn replay_candidate_ok(has_c: int, shape_match: int, byte_len: int, has_proof: int, is_dup: int) -> int =
  (has_c > 0 && shape_match > 0 && byte_len <= 16384 && has_proof > 0 && is_dup == 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? tag_id() :
  op == 2 ? control_stack_ok(a, b) :
  op == 3 ? reconstruct_precheck(a, b, c, d, e, f) :
  op == 4 ? reconstruct_layout_ok(a, b, c) :
  op == 5 ? reconstruct_leaf_ok(a, b) :
  op == 6 ? guard_reg_for_target(a) :
  op == 7 ? guard_storage_ok(a, b) :
  op == 8 ? verify_candidate_ok(a) :
  op == 9 ? replay_precheck(a, b, c, d, e, f) :
  op == 10 ? replay_recipes_ok(a, b, c) :
  op == 11 ? replay_candidate_ok(a, b, c, d, e) :
  0;
