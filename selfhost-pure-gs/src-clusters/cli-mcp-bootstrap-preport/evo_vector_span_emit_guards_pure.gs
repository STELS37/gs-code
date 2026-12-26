// Pure-GS port of src/evolution.mjs:19746-19845 (W253)
// Vector span admission, dependence checks, width selection & emitLoop register guards

fn span_extent_mode(is_static: int, stride_eq0: int) -> int =
  is_static != 0 ? 1 :
  stride_eq0 != 0 ? 2 :
  3;

fn independent_mode(same_ab: int, equal_ok: int, is_disjoint: int, a_stride0: int, phases_len: int, has_rec: int) -> int =
  same_ab != 0 ? (equal_ok != 0 ? 1 : 9201) :
  is_disjoint != 0 ? 2 :
  a_stride0 != 0 ? 3 :
  (equal_ok != 0 && phases_len == 1 && has_rec == 0) ? 4 :
  5;

fn vector_width_select(has_narrow: int, has_wide: int, auto_mode: int, count_is_const: int, count_val: int) -> int =
  (auto_mode != 0 && (count_is_const == 0 || count_val >= 16) && has_wide != 0) ? (
    has_narrow != 0 ? 3 : 2
  ) : (
    has_narrow != 0 ? 1 : 9301
  );

fn algorithm_identity_code(has_rec: int, phases_len: int) -> int =
  has_rec != 0 ? 1 :
  phases_len > 1 ? 2 :
  3;

fn global_pinned_ok(op_class: int, stride: int) -> int =
  op_class == 1 ? 0 :
  op_class == 2 ? 0 :
  op_class == 3 ? (stride == 0 ? 1 : 0) :
  1;

fn consume_release_action(rem_after: int, is_pinned: int, r_eq_keep: int) -> int =
  (rem_after == 0 && is_pinned == 0) ? (r_eq_keep != 0 ? 1 : 2) : 0;

fn emit_node_class(op_code: int) -> int =
  (op_code >= 1 && op_code <= 7) ? op_code : 9701;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? span_extent_mode(a1, a2) :
  op == 2 ? independent_mode(a1, a2, a3, a4, a5, a6) :
  op == 3 ? vector_width_select(a1, a2, a3, a4, a5) :
  op == 4 ? algorithm_identity_code(a1, a2) :
  op == 5 ? global_pinned_ok(a1, a2) :
  op == 6 ? consume_release_action(a1, a2, a3) :
  op == 7 ? emit_node_class(a1) :
  9999;
