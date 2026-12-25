// Pure-GS zero-libc port of src/mcp-stdio.mjs deployment-store & envelope guards (W88).
// Mirrors lines 2726-2840. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: envelope_shape_ok(exact_keys, payload_type_ok, is_array, sig_count) -> 1 ok, 0 fail
//   mode=2: sig_entry_ok(exact_keys, keyid_hex64, is_duplicate) -> 1 ok, 0 fail
//   mode=3: statement_release_ok(exact_keys, schema_ok, channel_match, revision, min_revision) -> 1 ok, 0 fail
//   mode=4: artifact_bytes_match(payload_equals_stmt) -> 1 ok, 0 fail
//   mode=5: store_context_ok(channel_text_ok, min_rev_ok, keys_is_array) -> 1 ok, 0 fail
//   mode=6: genesis_ok(exact_keys, schema_ok, channel_match) -> 1 ok, 0 fail
//   mode=7: replay_activate_ok(exact_keys, rel_exact, channel_match, rev_ok, prog_ref_ok, img_ref_ok, name_ok) -> 1 ok, 0 fail
//   mode=8: replay_recover_ok(exact_keys, has_release) -> 1 ok, 0 fail
//   mode=9: require_gen_ok(rev_ok, expected_gen, head_gen) -> 1 ok, 0 conflict
//   mode=10: object_read_ok(offset, ref_size, checksum_match) -> 1 ok, 0 fail
//   mode=11: checked_reuse_ok(same_item, rel_rev_match, channel_match) -> 1 reuse, 2 verify_ok, 0 fail

fn envelope_shape_ok(exact_keys:int, payload_type_ok:int, is_array:int, sig_count:int) -> int =
  (exact_keys != 0 && payload_type_ok != 0 && is_array != 0 && sig_count > 0) ? 1 : 0;

fn sig_entry_ok(exact_keys:int, keyid_hex64:int, is_duplicate:int) -> int =
  (exact_keys != 0 && keyid_hex64 != 0 && is_duplicate == 0) ? 1 : 0;

fn statement_release_ok(exact_keys:int, schema_ok:int, channel_match:int, revision:int, min_revision:int) -> int =
  (exact_keys != 0 && schema_ok != 0 && channel_match != 0 && revision >= min_revision) ? 1 : 0;

fn artifact_bytes_match(payload_equals_stmt:int) -> int =
  payload_equals_stmt != 0 ? 1 : 0;

fn store_context_ok(channel_text_ok:int, min_rev_ok:int, keys_is_array:int) -> int =
  (channel_text_ok != 0 && min_rev_ok != 0 && keys_is_array != 0) ? 1 : 0;

fn genesis_ok(exact_keys:int, schema_ok:int, channel_match:int) -> int =
  (exact_keys != 0 && schema_ok != 0 && channel_match != 0) ? 1 : 0;

fn replay_activate_ok(exact_keys:int, rel_exact:int, channel_match:int, rev_ok:int, prog_ref_ok:int, img_ref_ok:int, name_ok:int) -> int =
  (exact_keys != 0 && rel_exact != 0 && channel_match != 0 && rev_ok != 0 && prog_ref_ok != 0 && img_ref_ok != 0 && name_ok != 0) ? 1 : 0;

fn replay_recover_ok(exact_keys:int, has_release:int) -> int =
  (exact_keys != 0 && has_release != 0) ? 1 : 0;

fn require_gen_ok(rev_ok:int, expected_gen:int, head_gen:int) -> int =
  (rev_ok != 0 && expected_gen == head_gen) ? 1 : 0;

fn object_read_ok(offset:int, ref_size:int, checksum_match:int) -> int =
  (offset == ref_size && checksum_match != 0) ? 1 : 0;

fn checked_reuse_ok(same_item:int, rel_rev_match:int, channel_match:int) -> int =
  same_item != 0 ? 1 : ((rel_rev_match != 0 && channel_match != 0) ? 2 : 0);

fn selftest() -> int =
  envelope_shape_ok(1, 1, 1, 2) != 1 ? 1 :
  (envelope_shape_ok(1, 1, 1, 0) != 0 ? 2 :
  (sig_entry_ok(1, 1, 0) != 1 ? 3 :
  (sig_entry_ok(1, 1, 1) != 0 ? 4 :
  (statement_release_ok(1, 1, 1, 5, 5) != 1 ? 5 :
  (statement_release_ok(1, 1, 1, 4, 5) != 0 ? 6 :
  (artifact_bytes_match(1) != 1 ? 7 :
  (store_context_ok(1, 1, 1) != 1 ? 8 :
  (genesis_ok(1, 1, 0) != 0 ? 9 :
  (replay_activate_ok(1, 1, 1, 1, 1, 1, 1) != 1 ? 10 :
  (replay_activate_ok(1, 1, 1, 1, 0, 1, 1) != 0 ? 11 :
  (replay_recover_ok(1, 1) != 1 ? 12 :
  (require_gen_ok(1, 7, 7) != 1 ? 13 :
  (object_read_ok(128, 128, 1) != 1 ? 14 :
  (checked_reuse_ok(0, 1, 0) != 0 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? envelope_shape_ok(a, b, c, d) :
  (mode == 2 ? sig_entry_ok(a, b, c) :
  (mode == 3 ? statement_release_ok(a, b, c, d, e) :
  (mode == 4 ? artifact_bytes_match(a) :
  (mode == 5 ? store_context_ok(a, b, c) :
  (mode == 6 ? genesis_ok(a, b, c) :
  (mode == 7 ? replay_activate_ok(a, b, c, d, e, f, g) :
  (mode == 8 ? replay_recover_ok(a, b) :
  (mode == 9 ? require_gen_ok(a, b, c) :
  (mode == 10 ? object_read_ok(a, b, c) :
  (mode == 11 ? checked_reuse_ok(a, b, c) : -99)))))))))));
