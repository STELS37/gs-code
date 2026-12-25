// Pure-GS native edit session validation & delta policy core
// Extracted from gs-code/src/native-edit-session.mjs (lines 29-160 of 157,926 B, 2,399 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) inside 16-scalar frame -> 1 signed i64 scalar
//
// Ops:
//   0: es_object_ok(not_null, is_obj, is_arr, missing_req, has_extra)
//   1: es_root_of_ok(section_code, has_clause, clause_safe, clause_ge0, clause_lt_len)
//   2: es_path_step_ok(is_safe_int, ge0, has_args_arr, lt_len)
//   3: es_expr_graph_ok(is_graph, roots_len)
//   4: es_ops_list_ok(is_arr, len)
//   5: es_op_kind_code(kind_id)
//   6: es_declare_ok(sec_is_decl, path_is_arr, path_len, fn_is_str, name_occupied)
//   7: es_node_fresh(node_hash_eq_expected)
//   8: es_replace_op_ok(has_args_arr, op_is_str)
//   9: es_link_component_ok(sec_is_body, args_is_arr, entry_is_str)
//  10: es_pending_dec(count)
//  11: es_draft_needs_validate(draft_changed)
//  12: es_delta_same(ref_eq, hash_eq)
//  13: es_delta_descend(both_have_args, same_len, meta_hash_eq, repeated)
//  14: es_delta_pair_repeated(old_eq_next, pair_seen)
//  15: es_target_valid(has_fn, root_ok, path_ok)

fn es_object_ok(not_null: int, is_obj: int, is_arr: int, missing_req: int, has_extra: int) -> int =
  (not_null == 1 && is_obj == 1 && is_arr == 0 && missing_req == 0 && has_extra == 0) ? 1 : 0;

fn es_root_of_ok(section_code: int, has_clause: int, clause_safe: int, clause_ge0: int, clause_lt_len: int) -> int =
  (section_code == 0) ? ((has_clause == 0) ? 1 : 0) :
  (((section_code == 1 || section_code == 2) && has_clause == 1 && clause_safe == 1 && clause_ge0 == 1 && clause_lt_len == 1) ? 1 : 0);

fn es_path_step_ok(is_safe_int: int, ge0: int, has_args_arr: int, lt_len: int) -> int =
  (is_safe_int == 1 && ge0 == 1 && has_args_arr == 1 && lt_len == 1) ? 1 : 0;

fn es_expr_graph_ok(is_graph: int, roots_len: int) -> int =
  (is_graph == 0 || roots_len == 1) ? 1 : 0;

fn es_ops_list_ok(is_arr: int, len: int) -> int =
  (is_arr == 1 && len > 0) ? 1 : 0;

fn es_op_kind_code(kind_id: int) -> int =
  (kind_id >= 0 && kind_id <= 3) ? kind_id : (0 - 1);

fn es_declare_ok(sec_is_decl: int, path_is_arr: int, path_len: int, fn_is_str: int, name_occupied: int) -> int =
  (sec_is_decl == 1 && path_is_arr == 1 && path_len == 0 && fn_is_str == 1 && name_occupied == 0) ? 1 : 0;

fn es_node_fresh(eq: int) -> int =
  (eq == 1) ? 1 : 0;

fn es_replace_op_ok(has_args_arr: int, op_is_str: int) -> int =
  (has_args_arr == 1 && op_is_str == 1) ? 1 : 0;

fn es_link_component_ok(sec_is_body: int, args_is_arr: int, entry_is_str: int) -> int =
  (sec_is_body == 1 && args_is_arr == 1 && entry_is_str == 1) ? 1 : 0;

fn es_pending_dec(count: int) -> int =
  (count > 0) ? (count - 1) : 0;

fn es_draft_needs_validate(draft_changed: int) -> int =
  (draft_changed == 1) ? 1 : 0;

fn es_delta_same(ref_eq: int, hash_eq: int) -> int =
  (ref_eq == 1 || hash_eq == 1) ? 1 : 0;

fn es_delta_descend(both_have_args: int, same_len: int, meta_hash_eq: int, repeated: int) -> int =
  (both_have_args == 1 && same_len == 1 && meta_hash_eq == 1 && repeated == 0) ? 1 : 0;

fn es_delta_pair_repeated(old_eq_next: int, pair_seen: int) -> int =
  (old_eq_next == 0 && pair_seen == 1) ? 1 : 0;

fn es_target_valid(has_fn: int, root_ok: int, path_ok: int) -> int =
  (has_fn == 1 && root_ok == 1 && path_ok == 1) ? 1 : 0;

fn es_lo(op: int, s1: int, s2: int, s3: int, s4: int, s5: int) -> int =
  (op == 0) ? es_object_ok(s1, s2, s3, s4, s5) :
  ((op == 1) ? es_root_of_ok(s1, s2, s3, s4, s5) :
  ((op == 2) ? es_path_step_ok(s1, s2, s3, s4) :
  ((op == 3) ? es_expr_graph_ok(s1, s2) :
  ((op == 4) ? es_ops_list_ok(s1, s2) :
  ((op == 5) ? es_op_kind_code(s1) :
  ((op == 6) ? es_declare_ok(s1, s2, s3, s4, s5) :
  es_node_fresh(s1)))))));

fn es_hi(op: int, s1: int, s2: int, s3: int, s4: int) -> int =
  (op == 8) ? es_replace_op_ok(s1, s2) :
  ((op == 9) ? es_link_component_ok(s1, s2, s3) :
  ((op == 10) ? es_pending_dec(s1) :
  ((op == 11) ? es_draft_needs_validate(s1) :
  ((op == 12) ? es_delta_same(s1, s2) :
  ((op == 13) ? es_delta_descend(s1, s2, s3, s4) :
  ((op == 14) ? es_delta_pair_repeated(s1, s2) :
  ((op == 15) ? es_target_valid(s1, s2, s3) : (0 - 99))))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op >= 0 && op <= 7) ? es_lo(op, s1, s2, s3, s4, s5) :
  es_hi(op, s1, s2, s3, s4);
