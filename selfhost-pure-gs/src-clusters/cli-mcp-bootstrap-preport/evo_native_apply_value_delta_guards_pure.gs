fn plan_final_ok(has_res: int, has_val: int, cost: int, after_size: int, journal: int, before_size: int) -> int =
  (has_res != 0 && has_val == 0 && (after_size + (journal != 0 ? before_size : 0)) > cost) ? 1 : 0;

fn admit_wire_ok(valid: int) -> int =
  valid != 0 ? 1 : 0;

fn splice_net_len(a_len: int, ins_len: int, rem_len: int) -> int =
  (a_len + ins_len) >= rem_len ? (a_len + ins_len - rem_len) : 0;

fn apply_replace_ok(exact_val: int, valid_val: int, equal_prev: int) -> int =
  (exact_val != 0 && valid_val != 0 && equal_prev == 0) ? 1 : 0;

fn apply_ctor_kind(has_elem: int, exact_splice: int, exact_items: int, has_fields: int, exact_fields: int, has_choice: int, exact_case: int) -> int =
  (has_elem != 0 && exact_splice != 0) ? 1 :
  ((has_elem != 0 && exact_items != 0) ? 2 :
  ((has_fields != 0 && exact_fields != 0) ? 3 :
  ((has_choice != 0 && exact_case != 0) ? 4 : 0)));

fn items_base_ok(exact_ok: int, len_match: int, is_arr: int, edits_len: int) -> int =
  (exact_ok != 0 && len_match != 0 && is_arr != 0 && edits_len > 0) ? 1 : 0;

fn items_coord_ok(is_arr: int, edit_len: int, is_int: int, coord: int, prev_coord_plus1: int, storage_len: int) -> int =
  (is_arr != 0 && edit_len == 2 && is_int != 0 && coord >= prev_coord_plus1 && coord < storage_len) ? 1 : 0;

fn fields_edit_ok(is_obj: int, keys_len: int, field_in_types: int) -> int =
  (is_obj != 0 && keys_len > 0 && field_in_types != 0) ? 1 : 0;

fn choice_tag_ok(exact_ok: int, has_selected: int, tag_match: int) -> int =
  (exact_ok != 0 && has_selected != 0 && tag_match != 0) ? 1 : 0;

fn evo_apply_value_delta(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? plan_final_ok(a, b, c, d, e, f) :
  (op == 1 ? admit_wire_ok(a) :
  (op == 2 ? splice_net_len(a, b, c) :
  (op == 3 ? apply_replace_ok(a, b, c) :
  (op == 4 ? apply_ctor_kind(a, b, c, d, e, f, g) :
  (op == 5 ? items_base_ok(a, b, c, d) :
  (op == 6 ? items_coord_ok(a, b, c, d, e, f) :
  (op == 7 ? fields_edit_ok(a, b, c) :
  choice_tag_ok(a, b, c)))))))));
