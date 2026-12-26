fn helper_resolve_needed(in_names: int, in_by_name: int) -> int =
  in_names == 1 ? 0 : (in_by_name == 1 ? 1 : 2);

fn shared_field_decl_ok(valid_name: int, is_array: int, members_len: int) -> int =
  valid_name == 1 ? (is_array == 1 ? (members_len >= 2 ? 1 : 0) : 0) : 0;

fn shared_member_ok(has_field: int, in_aliases: int, type_unset: int, same_type: int) -> int =
  has_field == 1 ? (in_aliases == 0 ? (type_unset == 1 ? 1 : (same_type == 1 ? 1 : 0)) : 0) : 0;

fn reserve_name_ok(valid_name: int, already_exists: int) -> int =
  valid_name == 1 ? (already_exists == 0 ? 1 : 0) : 0;

fn initial_override_ok(has_field: int, already_overridden: int) -> int =
  has_field == 1 ? (already_overridden == 0 ? 1 : 0) : 0;

fn component_view_ok(valid_name: int, is_native_type: int, already_exists: int) -> int =
  valid_name == 1 ? (is_native_type == 1 ? (already_exists == 0 ? 1 : 0) : 0) : 0;

fn scope_kind_code(scope_id: int) -> int =
  scope_id == 0 ? 1 : (scope_id == 1 ? 1 : (scope_id == 2 ? 2 : (scope_id == 3 ? 3 : (scope_id == 4 ? 3 : (scope_id == 5 ? 3 : 0)))));

fn shared_update_conflict(has_prior: int, same_hash: int) -> int =
  has_prior == 1 ? (same_hash == 0 ? 1 : 0) : 0;

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? helper_resolve_needed(a1, a2) :
  (op == 2 ? shared_field_decl_ok(a1, a2, a3) :
  (op == 3 ? shared_member_ok(a1, a2, a3, a4) :
  (op == 4 ? reserve_name_ok(a1, a2) :
  (op == 5 ? initial_override_ok(a1, a2) :
  (op == 6 ? component_view_ok(a1, a2, a3) :
  (op == 7 ? scope_kind_code(a1) :
  (op == 8 ? shared_update_conflict(a1, a2) : (0 - 1))))))));

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op < 1 ? (0 - 1) :
  (op > 8 ? (0 - 1) :
  (a1 < 0 ? (0 - 1) :
  (a2 < 0 ? (0 - 1) :
  (a3 < 0 ? (0 - 1) :
  (a4 < 0 ? (0 - 1) :
  (a5 < 0 ? (0 - 1) :
  (a6 < 0 ? (0 - 1) :
  (a7 < 0 ? (0 - 1) : dispatch(op, a1, a2, a3, a4, a5, a6, a7)))))))));
