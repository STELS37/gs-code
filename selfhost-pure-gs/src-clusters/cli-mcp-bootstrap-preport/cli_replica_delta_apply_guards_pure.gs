fn change_keys_mode_guard(is_remote: int, is_viewport: int, next_undef_or_eq: int) -> int =
  is_remote == 1 ? 1
  : is_viewport == 1 ? (next_undef_or_eq == 1 ? 2 : 3)
  : 4;

fn update_emit_kind_guard(is_equal: int, is_remote_items: int, has_repeat: int) -> int =
  is_equal == 1 ? 0
  : is_remote_items == 1 ? 1
  : has_repeat == 1 ? 2
  : 3;

fn delta_base_guard(is_applied: int, base_rev_eq: int, base_hash_eq: int, rev: int, head_rev: int, is_delta_obj: int) -> int =
  (is_applied == 1 && base_rev_eq == 1 && base_hash_eq == 1 && rev == (head_rev + 1) && is_delta_obj == 1) ? 1 : 0;

fn delta_envelope_guard(contract_enabled: int, is_obj: int, keys_len: int, state_is_obj: int, views_is_obj: int, full_has_key: int, type_ok: int) -> int =
  (contract_enabled == 1 && is_obj == 1 && keys_len == 2 && state_is_obj == 1 && views_is_obj == 1 && full_has_key == 0 && type_ok == 1) ? 1 : 0;

fn request_response_mode_guard(is_apply: int, has_value_delta: int, has_seq_delta: int) -> int =
  is_apply == 0 ? 0
  : has_value_delta == 1 ? 3
  : has_seq_delta == 1 ? 2
  : 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27302
  : op == 1 ? change_keys_mode_guard(a, b, c)
  : op == 2 ? update_emit_kind_guard(a, b, c)
  : op == 3 ? delta_base_guard(a, b, c, d, e, f)
  : op == 4 ? delta_envelope_guard(a, b, c, d, e, f, g)
  : op == 5 ? request_response_mode_guard(a, b, c)
  : -1;
