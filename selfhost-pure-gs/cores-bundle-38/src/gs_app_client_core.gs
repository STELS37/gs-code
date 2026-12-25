// Pure-GS native app replica client policy & validation core
// Extracted from gs-code/src/native-app-client.mjs (10,368 B, 178 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: ac_is_object(is_null, is_obj, is_array)
//   1: ac_fingerprint_ok(is_str, len, all_lower_hex)
//   2: ac_identity_ok(is_obj, contract_eq, model_eq, rev_safe, rev_ge0, fp_ok)
//   3: ac_values_full_ok(is_obj, full, keys_eq_expected, all_expected_own)
//   4: ac_delta_base_ok(id_ok, status_applied, base_rev_eq, base_hash_eq, rev_is_next, delta_is_obj)
//   5: ac_seq_delta_env_ok(enabled, is_obj, keys_eq_2, state_is_obj, views_is_obj)
//   6: ac_val_delta_env_ok(enabled, is_obj, keys_eq_2, state_is_obj, views_is_obj)
//   7: ac_delta_target_ok(full_has_key, type_ok)
//   8: ac_repeat_strategy(plan_remote, resident_windows, pres_remote, is_viewport)
//   9: ac_viewport_reuse(next_undef, native_eq)
//  10: ac_binding_target_mode(is_items_slot, resident_windows, pres_remote, has_repeat)
//  11: ac_path_step_kind(has_val, is_seq, idx_ok, is_rec, field_ok, is_choice, is_value_part)
//  12: ac_request_response_mode(is_apply, has_val_delta, has_seq_delta)
//  13: ac_window_request_ok(resident_windows)
//  14: ac_wire_cache_hit(has_val, is_int, is_obj, cached)
//  15: ac_next_revision(base_rev)

fn ac_is_object(is_null: int, is_obj: int, is_array: int) -> int =
  (is_null == 0 && is_obj == 1 && is_array == 0) ? 1 : 0;

fn ac_fingerprint_ok(is_str: int, len: int, all_lower_hex: int) -> int =
  (is_str == 1 && len == 64 && all_lower_hex == 1) ? 1 : 0;

fn ac_identity_ok(is_obj: int, contract_eq: int, model_eq: int, rev_safe: int, rev_ge0: int, fp_ok: int) -> int =
  (is_obj == 1 && contract_eq == 1 && model_eq == 1 && rev_safe == 1 && rev_ge0 == 1 && fp_ok == 1) ? 1 : 0;

fn ac_values_full_ok(is_obj: int, full: int, keys_eq_expected: int, all_expected_own: int) -> int =
  (is_obj == 1 && (full == 0 || (keys_eq_expected == 1 && all_expected_own == 1))) ? 1 : 0;

fn ac_delta_base_ok(id_ok: int, status_applied: int, base_rev_eq: int, base_hash_eq: int, rev_is_next: int, delta_is_obj: int) -> int =
  (id_ok == 1 && status_applied == 1 && base_rev_eq == 1 && base_hash_eq == 1 && rev_is_next == 1 && delta_is_obj == 1) ? 1 : 0;

fn ac_env_ok(enabled: int, is_obj: int, keys_eq_2: int, state_is_obj: int, views_is_obj: int) -> int =
  (enabled == 1 && is_obj == 1 && keys_eq_2 == 1 && state_is_obj == 1 && views_is_obj == 1) ? 1 : 0;

fn ac_delta_target_ok(full_has_key: int, type_ok: int) -> int =
  (full_has_key == 0 && type_ok == 1) ? 1 : 0;

fn ac_repeat_strategy(plan_remote: int, resident_windows: int, pres_remote: int, is_viewport: int) -> int =
  (plan_remote == 1 || (resident_windows == 1 && pres_remote == 1)) ? 0 :
  ((is_viewport == 1) ? 1 : 2);

fn ac_viewport_reuse(next_undef: int, native_eq: int) -> int =
  (next_undef == 1 || native_eq == 1) ? 1 : 0;

fn ac_binding_target_mode(is_items_slot: int, resident_windows: int, pres_remote: int, has_repeat: int) -> int =
  (is_items_slot == 1 && resident_windows == 1 && pres_remote == 1) ? 0 :
  ((has_repeat == 1) ? 1 : 2);

fn ac_path_step_kind(has_val: int, is_seq: int, idx_ok: int, is_rec: int, field_ok: int, is_choice: int, part_kind: int) -> int =
  (has_val == 0) ? 0 :
  ((is_seq == 1 && idx_ok == 1) ? 1 :
  ((is_rec == 1 && field_ok == 1) ? 2 :
  ((is_choice == 1 && part_kind == 1) ? 3 :
  ((is_choice == 1 && part_kind == 2) ? 4 : 0))));

fn ac_request_response_mode(is_apply: int, has_val_delta: int, has_seq_delta: int) -> int =
  (is_apply == 0) ? 0 :
  ((has_val_delta == 1) ? 3 :
  ((has_seq_delta == 1) ? 2 : 1));

fn ac_window_request_ok(resident_windows: int) -> int =
  (resident_windows == 1) ? 1 : 0;

fn ac_wire_cache_hit(has_val: int, is_int: int, is_obj: int, cached: int) -> int =
  (has_val == 0) ? 0 :
  ((is_int == 1) ? 1 :
  ((is_obj == 0) ? 2 :
  ((cached == 1) ? 3 : 4)));

fn ac_next_revision(base_rev: int) -> int =
  base_rev + 1;

fn ac_lo(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int) -> int =
  (op == 0) ? ac_is_object(s1, s2, s3) :
  ((op == 1) ? ac_fingerprint_ok(s1, s2, s3) :
  ((op == 2) ? ac_identity_ok(s1, s2, s3, s4, s5, s6) :
  ((op == 3) ? ac_values_full_ok(s1, s2, s3, s4) :
  ((op == 4) ? ac_delta_base_ok(s1, s2, s3, s4, s5, s6) :
  ((op == 5) ? ac_env_ok(s1, s2, s3, s4, s5) :
  ((op == 6) ? ac_env_ok(s1, s2, s3, s4, s5) :
  ac_delta_target_ok(s1, s2)))))));

fn ac_hi(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 8) ? ac_repeat_strategy(s1, s2, s3, s4) :
  ((op == 9) ? ac_viewport_reuse(s1, s2) :
  ((op == 10) ? ac_binding_target_mode(s1, s2, s3, s4) :
  ((op == 11) ? ac_path_step_kind(s1, s2, s3, s4, s5, s6, s7) :
  ((op == 12) ? ac_request_response_mode(s1, s2, s3) :
  ((op == 13) ? ac_window_request_ok(s1) :
  ((op == 14) ? ac_wire_cache_hit(s1, s2, s3, s4) :
  ((op == 15) ? ac_next_revision(s1) : (0 - 99))))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op >= 0 && op <= 7) ? ac_lo(op, s1, s2, s3, s4, s5, s6) :
  ac_hi(op, s1, s2, s3, s4, s5, s6, s7);
