// Pure-GS extraction: src/cli.mjs:17626-17725 (runNativeTerminal dispatch, validateNativeCollectionWindow, checkedNativeDemandWindows, createNativeViewportIndex)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn terminal_rerender_after_invoke(is_apply: int, status_applied: int) -> int =
  (is_apply != 0 && status_applied != 0) ? 1 : 0;

fn window_bounds_ok(length_ok: int, start_ok: int, start_le_len: int, keys_len: int, max_keys: int) -> int =
  (length_ok != 0 && start_ok != 0 && start_le_len != 0 && keys_len <= max_keys) ? 1 : 0;

fn window_key_ok(valid_key: int, already_seen: int) -> int =
  (valid_key != 0 && already_seen == 0) ? 1 : 0;

fn tracked_entry_ok(is_array: int, len_eq_2: int) -> int =
  (is_array != 0 && len_eq_2 != 0) ? 1 : 0;

fn tracked_pos_ok(is_null: int, is_int: int, idx: int, length: int) -> int =
  is_null != 0 ? 1 :
  (is_int != 0 && idx < length) ? 1 : 0;

fn demand_snapshot_header_ok(schema_ok: int, contract_hash_eq: int, model_hash_eq: int, windows_is_array: int) -> int =
  (schema_ok != 0 && contract_hash_eq != 0 && model_hash_eq != 0 && windows_is_array != 0) ? 1 : 0;

fn demand_collection_ok(in_remote: int, in_expected: int, already_seen: int) -> int =
  (in_remote != 0 && in_expected != 0 && already_seen == 0) ? 1 : 0;

fn viewport_geometry_ok(est_ok: int, est_nonzero: int, gap_ok: int, meas_ok: int) -> int =
  (est_ok != 0 && est_nonzero != 0 && gap_ok != 0 && meas_ok != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? terminal_rerender_after_invoke(a, b) :
  op == 1 ? window_bounds_ok(a, b, c, d, e) :
  op == 2 ? window_key_ok(a, b) :
  op == 3 ? tracked_entry_ok(a, b) :
  op == 4 ? tracked_pos_ok(a, b, c, d) :
  op == 5 ? demand_snapshot_header_ok(a, b, c, d) :
  op == 6 ? demand_collection_ok(a, b, c) :
  op == 7 ? viewport_geometry_ok(a, b, c, d) : 0;
