// Pure-GS W292 guard module: evo_native_relations_join_constraints_memo_guards_pure
// Source: src/evolution.mjs:23646-23745 (ordered bucket patch, lookup mode, join/select/agg eval, assertions/FK, memo invalidation)

fn tag_id() -> int = 29201;

fn lookup_mode(is_primary: int, is_ordered: int, is_after: int) -> int =
  is_primary > 0 ? 1 :
  (is_ordered > 0 && is_after > 0) ? 2 :
  is_after > 0 ? 3 : 4;

fn bucket_emit_existing(patch_val: int) -> int =
  patch_val == 0 ? 0 : 1;

fn bucket_emit_added(present: int, already_in_existing: int) -> int =
  (present > 0 && already_in_existing == 0) ? 1 : 0;

fn join_pair_match(has_left: int, has_right: int, key_left: int, key_right: int) -> int =
  (has_left > 0 && has_right > 0 && key_left == key_right) ? 1 : 0;

fn view_eval_kind(node_kind: int, same_read_set: int) -> int =
  same_read_set > 0 ? 0 :
  node_kind == 1 ? 1 :
  node_kind == 2 ? 2 : 3;

fn assertion_violated(has_entry: int) -> int =
  has_entry > 0 ? 1 : 0;

fn fk_child_violation(has_after: int, has_parent: int) -> int =
  (has_after > 0 && has_parent == 0) ? 1 : 0;

fn fk_parent_delete_violation(has_after: int, has_live_child: int) -> int =
  (has_after == 0 && has_live_child > 0) ? 1 : 0;

fn memo_stage_delta_needed(commit: int, base_changed: int, has_managed: int) -> int =
  (commit > 0 && base_changed > 0 && has_managed > 0) ? 1 : 0;

fn memo_invalidate_node(commit: int, base_changed: int, watches: int) -> int =
  (commit > 0 && base_changed > 0 && watches > 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? tag_id() :
  op == 2 ? lookup_mode(a, b, c) :
  op == 3 ? bucket_emit_existing(a) :
  op == 4 ? bucket_emit_added(a, b) :
  op == 5 ? join_pair_match(a, b, c, d) :
  op == 6 ? view_eval_kind(a, b) :
  op == 7 ? assertion_violated(a) :
  op == 8 ? fk_child_violation(a, b) :
  op == 9 ? fk_parent_delete_violation(a, b) :
  op == 10 ? memo_stage_delta_needed(a, b, c) :
  op == 11 ? memo_invalidate_node(a, b, c) :
  0;
