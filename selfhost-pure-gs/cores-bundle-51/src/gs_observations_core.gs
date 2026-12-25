fn obs_fingerprint_kind(is_undef: int, is_buf: int, is_str: int) -> int =
  (is_undef == 1) ? 0 :
  (is_buf == 1) ? 1 :
  (is_str == 1) ? 2 : 3;

fn obs_epoch_sample_ok(closed: int, has_entry: int) -> int =
  (closed == 1) ? 0 :
  (has_entry == 1) ? 1 : 2;

fn obs_epoch_verify_entry(closed: int, uses: int, threw: int, hash_eq: int) -> int =
  (closed == 1) ? 0 :
  (uses <= 1) ? 1 :
  (threw == 1) ? 3 :
  (hash_eq == 1) ? 2 : 3;

fn obs_epoch_stats_valid(logical: int, physical: int, reused: int, verification: int) -> int =
  (logical == (physical + reused)) ?
    ((physical <= logical) ?
      ((verification <= (physical + reused)) ? 1 : 0)
    : 0)
  : 0;

fn obs_observe_stable_next(prev_stable: int, encode_ok: int, has_prior: int, hash_eq: int) -> int =
  (encode_ok == 0) ? 0 :
  ((has_prior == 1) ? ((hash_eq == 1) ? prev_stable : 0) : prev_stable);

fn obs_inherit_admit_entry(has_prior_list: int, is_except: int, threw: int, hash_eq: int, has_existing: int, existing_hash_eq: int) -> int =
  (has_prior_list == 0) ? 0 :
  (is_except == 1) ? 1 :
  (threw == 1) ? 0 :
  (hash_eq == 0) ? 0 :
  ((has_existing == 1) ? ((existing_hash_eq == 1) ? 2 : 0) : 2);

fn obs_inherit_should_add(has_entry: int) -> int =
  (has_entry == 0) ? 1 : 0;

fn obs_record_finish_ok(stable: int, size: int) -> int =
  (stable == 1) ? ((size >= 1) ? 1 : 0) : 0;

fn obs_matches_entry(has_entries: int, is_except: int, threw: int, hash_eq: int) -> int =
  (has_entries == 0) ? 0 :
  (is_except == 1) ? 1 :
  (threw == 1) ? 0 :
  (hash_eq == 1) ? 1 : 0;

fn obs_encode_arg_kind(is_undef: int, is_neg_zero: int, is_null: int, is_str: int, is_bool: int, is_finite_num: int, is_arr: int) -> int =
  (is_undef == 1) ? 0 :
  (is_neg_zero == 1) ? 1 :
  (is_null == 1) ? 2 :
  (is_str == 1) ? 2 :
  (is_bool == 1) ? 2 :
  (is_finite_num == 1) ? 2 :
  (is_arr == 1) ? 3 : 4;

fn obs_encode_dense_array_ok(is_arr: int, keys_len: int, arr_len: int, missing_holes: int) -> int =
  (is_arr == 1) ?
    ((keys_len == arr_len) ?
      ((missing_holes == 0) ? 1 : 0)
    : 0)
  : 0;

fn obs_encode_plain_object_ok(truthy: int, is_obj: int, is_proto_object: int) -> int =
  (truthy == 1) ?
    ((is_obj == 1) ?
      ((is_proto_object == 1) ? 1 : 0)
    : 0)
  : 0;

fn obs_decode_arg_ok(is_arr: int, kind: int, enc_len: int, payload_ok: int, dup_fields: int) -> int =
  (is_arr == 0) ? 0 :
  (kind == 0) ? ((enc_len == 1) ? 1 : 0) :
  (kind == 1) ? ((enc_len == 1) ? 1 : 0) :
  (kind == 2) ? ((enc_len == 2) ? ((payload_ok == 1) ? 1 : 0) : 0) :
  (kind == 3) ? ((enc_len == 2) ? ((payload_ok == 1) ? 1 : 0) : 0) :
  (kind == 4) ? ((enc_len == 2) ? ((payload_ok == 1) ? ((dup_fields == 0) ? 1 : 0) : 0) : 0) :
  0;

fn obs_hash_valid(is_str: int, is_undef_lit: int, prefix_ok: int, hex_len: int, bad_hex: int) -> int =
  (is_str == 0) ? 0 :
  (is_undef_lit == 1) ? 1 :
  (prefix_ok == 1) ?
    ((hex_len == 64) ?
      ((bad_hex == 0) ? 1 : 0)
    : 0)
  : 0;

fn obs_portable_entry_ok(entries_len: int, has_own_reader: int, is_fn: int, same_read: int, encode_ok: int) -> int =
  (entries_len >= 1) ?
    ((has_own_reader == 1) ?
      ((is_fn == 1) ?
        ((same_read == 1) ?
          ((encode_ok == 1) ? 1 : 0)
        : 0)
      : 0)
    : 0)
  : 0;

fn obs_restore_entry_ok(is_arr: int, len: int, has_own_reader: int, is_fn: int, hash_ok: int, decode_is_arr: int) -> int =
  (is_arr == 1) ?
    ((len >= 1) ?
      ((has_own_reader == 1) ?
        ((is_fn == 1) ?
          ((hash_ok == 1) ?
            ((decode_is_arr == 1) ? 1 : 0)
          : 0)
        : 0)
      : 0)
    : 0)
  : 0;

fn obs_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? obs_fingerprint_kind(a, b, c) :
  (op == 1) ? obs_epoch_sample_ok(a, b) :
  (op == 2) ? obs_epoch_verify_entry(a, b, c, d) :
  (op == 3) ? obs_epoch_stats_valid(a, b, c, d) :
  (op == 4) ? obs_observe_stable_next(a, b, c, d) :
  (op == 5) ? obs_inherit_admit_entry(a, b, c, d, e, f) :
  (op == 6) ? obs_inherit_should_add(a) :
  (op == 7) ? obs_record_finish_ok(a, b) :
  (0 - 1);

fn obs_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? obs_matches_entry(a, b, c, d) :
  (op == 9) ? obs_encode_arg_kind(a, b, c, d, e, f, g) :
  (op == 10) ? obs_encode_dense_array_ok(a, b, c, d) :
  (op == 11) ? obs_encode_plain_object_ok(a, b, c) :
  (op == 12) ? obs_decode_arg_ok(a, b, c, d, e) :
  (op == 13) ? obs_hash_valid(a, b, c, d, e) :
  (op == 14) ? obs_portable_entry_ok(a, b, c, d, e) :
  (op == 15) ? obs_restore_entry_ok(a, b, c, d, e, f) :
  (0 - 1);

fn obs_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? obs_dispatch_lo(op, a, b, c, d, e, f, g) :
    obs_dispatch_hi(op, a, b, c, d, e, f, g);
