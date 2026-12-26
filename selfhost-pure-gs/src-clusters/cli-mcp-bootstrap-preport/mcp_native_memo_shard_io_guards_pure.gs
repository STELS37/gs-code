fn memo_evict_more(resident_bytes: int, target: int, shards_size: int) -> int =
  (resident_bytes > target && shards_size != 0) ? 1 : 0;

fn memo_ensure_open(closed: int) -> int =
  closed != 0 ? 0 : 1;

fn memo_pack_header_ok(has_pack: int, schema_eq: int, rows_arr: int, rows_len: int, entry_limit: int) -> int =
  (has_pack != 0 && schema_eq != 0 && rows_arr != 0 && rows_len <= entry_limit) ? 1 : 0;

fn memo_row_tuple_ok(is_arr: int, row_len: int, slot_eq: int, ns_hash_ok: int, key_hash_ok: int, tag_hash_ok: int) -> int =
  (is_arr != 0 && row_len == 4 && slot_eq != 0 && ns_hash_ok != 0 && key_hash_ok != 0 && tag_hash_ok != 0) ? 1 : 0;

fn memo_row_size_ok(bytes: int, max_value_bytes: int, is_dup: int, total_bytes: int, byte_limit: int) -> int =
  (bytes <= max_value_bytes && is_dup == 0 && total_bytes <= byte_limit) ? 1 : 0;

fn memo_load_stamp_ok(priv_reg: int, size: int, file_limit: int) -> int =
  (priv_reg != 0 && size <= file_limit) ? 1 : 0;

fn memo_load_err_action(is_missing: int, is_eloop: int) -> int =
  is_missing != 0 ? 1 : (is_eloop != 0 ? 2 : 0);

fn memo_save_size_ok(data_bytes: int, file_limit: int) -> int =
  data_bytes > file_limit ? 0 : 1;

fn memo_stage_pid_ok(is_safe_int: int, pid: int, is_esrch: int) -> int =
  (is_safe_int != 0 && pid >= 1 && is_esrch != 0) ? 1 : 0;

fn memo_refresh_group_match(index: int, group: int) -> int =
  (index & 7) == group ? 1 : 0;

fn memo_read_status(is_invalid: int, has_row: int) -> int =
  is_invalid != 0 ? 0 : (has_row != 0 ? 2 : 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 28202 :
  (op == 2 ? memo_evict_more(a, b, c) :
  (op == 3 ? memo_ensure_open(a) :
  (op == 4 ? memo_pack_header_ok(a, b, c, d, e) :
  (op == 5 ? memo_row_tuple_ok(a, b, c, d, e, f) :
  (op == 6 ? memo_row_size_ok(a, b, c, d, e) :
  (op == 7 ? memo_load_stamp_ok(a, b, c) :
  (op == 8 ? memo_load_err_action(a, b) :
  (op == 9 ? memo_save_size_ok(a, b) :
  (op == 10 ? memo_stage_pid_ok(a, b, c) :
  (op == 11 ? memo_refresh_group_match(a, b) :
  (op == 12 ? memo_read_status(a, b) : 0)))))))))));
