// Pure-GS zero-libc port of src/cli.mjs portable/restore obs, ordered-records & snapshot-merkle guards (W95).
// Mirrors lines 14199-14304. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (op, a0, a1, a2, a3, a4, a5, a6)

fn portable_obs_guard(entries_len:int, has_reader:int, reader_is_fn:int, reader_eq:int) -> int =
  entries_len == 0 ? 101 :
  ((has_reader == 0 || reader_is_fn == 0 || reader_eq == 0) ? 102 : 0);

fn restore_obs_guard(is_array:int, entries_len:int, has_reader:int, reader_is_fn:int, hash_ok:int, decoded_is_array:int) -> int =
  (is_array == 0 || entries_len == 0) ? 201 :
  ((has_reader == 0 || reader_is_fn == 0 || hash_ok == 0) ? 202 :
  (decoded_is_array == 0 ? 203 : 0));

fn heap_before(a_key:int, b_key:int, a_order:int, b_order:int) -> int =
  (a_key < b_key || (a_key == b_key && a_order < b_order)) ? 1 : 0;

fn merge_dup_guard(has_result:int, same_key:int, has_combine:int) -> int =
  (has_result != 0 && same_key != 0) ? (has_combine == 0 ? 401 : 2) : 1;

fn run_order_guard(next_key:int, curr_key:int) -> int =
  next_key < curr_key ? 501 : 0;

fn checked_ref_guard(is_obj:int, hash_ok:int, is_safe_int:int, count:int) -> int =
  (is_obj == 0 || hash_ok == 0 || is_safe_int == 0 || count < 1 || count > 512) ? 601 : 0;

fn merkle_identity_guard(header_ok:int, has_snap_hash:int, colls_obj:int, id_ok:int, unknown_coll:int, missing_req:int, flow_bad:int) -> int =
  (header_ok == 0 || has_snap_hash != 0 || colls_obj == 0) ? 701 :
  (id_ok == 0 ? 702 :
  (unknown_coll != 0 ? 703 :
  (missing_req != 0 ? 704 :
  (flow_bad != 0 ? 705 : 0))));

fn main(op:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int) -> int =
  op == 1 ? portable_obs_guard(a0, a1, a2, a3) :
  (op == 2 ? restore_obs_guard(a0, a1, a2, a3, a4, a5) :
  (op == 3 ? heap_before(a0, a1, a2, a3) :
  (op == 4 ? merge_dup_guard(a0, a1, a2) :
  (op == 5 ? run_order_guard(a0, a1) :
  (op == 6 ? checked_ref_guard(a0, a1, a2, a3) :
  (op == 7 ? merkle_identity_guard(a0, a1, a2, a3, a4, a5, a6) : 999))))));
