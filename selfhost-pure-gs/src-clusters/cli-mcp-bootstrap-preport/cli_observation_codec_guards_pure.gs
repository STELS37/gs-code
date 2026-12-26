// Pure-GS zero-libc port of src/cli.mjs observation epoch & durable arg codec guards (W93).
// Mirrors lines 14081-14198. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (op, a0, a1, a2, a3, a4, a5, a6)

fn epoch_verify_guard(closed:int, uses_gt_1:int, hash_eq:int, threw:int) -> int =
  closed != 0 ? 101 :
  (threw != 0 ? 102 :
  ((uses_gt_1 != 0 && hash_eq == 0) ? 102 : 0));

fn observe_step_guard(key_ok:int, has_prior:int, prior_hash_eq:int, stable_in:int) -> int =
  key_ok == 0 ? 0 :
  ((stable_in != 0 && (has_prior == 0 || prior_hash_eq != 0)) ? 3 : 1);

fn inherit_row_guard(has_prior:int, except_hit:int, threw:int, hash_eq:int, has_existing:int, existing_hash_eq:int) -> int =
  has_prior == 0 ? 201 :
  (except_hit != 0 ? 1 :
  ((threw != 0 || hash_eq == 0) ? 202 :
  ((has_existing != 0 && existing_hash_eq == 0) ? 203 : 0)));

fn observations_match_guard(has_entries:int, threw:int, except_hit:int, hash_eq:int) -> int =
  has_entries == 0 ? 301 :
  (except_hit != 0 ? 1 :
  ((threw != 0 || hash_eq == 0) ? 302 : 0));

fn encode_arg_guard(kind_tag:int, keys_len:int, arr_len:int, all_own:int) -> int =
  kind_tag == 0 ? 0 :
  (kind_tag == 1 ? 1 :
  (kind_tag == 2 ? 2 :
  (kind_tag == 3 ? ((keys_len != arr_len || all_own == 0) ? 401 : 3) :
  (kind_tag == 4 ? 4 : 402))));

fn decode_arg_guard(is_array:int, kind_tag:int, enc_len:int, val_ok:int, pair_ok:int, unique_keys:int) -> int =
  is_array == 0 ? 501 :
  ((kind_tag == 0 || kind_tag == 1) ? (enc_len == 1 ? 0 : 502) :
  ((kind_tag == 2 || kind_tag == 3) ? ((enc_len == 2 && val_ok != 0) ? 0 : 502) :
  (kind_tag == 4 ? ((enc_len != 2 || val_ok == 0) ? 502 : (pair_ok == 0 ? 503 : (unique_keys == 0 ? 504 : 0))) : 502)));

fn finish_guard(stable:int, entries_size:int) -> int =
  (stable != 0 && entries_size > 0) ? 1 : 0;

fn main(op:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int) -> int =
  op == 1 ? epoch_verify_guard(a0, a1, a2, a3) :
  (op == 2 ? observe_step_guard(a0, a1, a2, a3) :
  (op == 3 ? inherit_row_guard(a0, a1, a2, a3, a4, a5) :
  (op == 4 ? observations_match_guard(a0, a1, a2, a3) :
  (op == 5 ? encode_arg_guard(a0, a1, a2, a3) :
  (op == 6 ? decode_arg_guard(a0, a1, a2, a3, a4, a5) :
  (op == 7 ? finish_guard(a0, a1) : 999))))));
