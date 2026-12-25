// Pure-GS zero-libc port of src/mcp-stdio.mjs native-deployment DSSE receipt guards (W86).
// Mirrors lines 2589-2638. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: release_identity_ok(exact_keys, channel_nonempty, rev_nonneg) -> 1 valid, 0 invalid
//   mode=2: base64_len_ok(str_len, has_expected, expected_bytes) -> 1 valid, 0 invalid
//   mode=3: sig_bytes_for_alg(is_ed25519, der_len, header_eq) -> 64 (ed25519), 3309 (ml-dsa-65), 0 (unsupported)
//   mode=4: distinct_keys_ok(total_keys, unique_keyids) -> 1 valid, 0 invalid
//   mode=5: verify_image_mode(has_name) -> 0 frontend, 1 executable
//   mode=6: image_snapshot_ok(is_u8, byte_len) -> 1 valid, 0 invalid

fn release_identity_ok(exact_keys:int, channel_nonempty:int, rev_nonneg:int) -> int =
  (exact_keys != 0 && channel_nonempty != 0 && rev_nonneg != 0) ? 1 : 0;

fn base64_len_ok(str_len:int, has_expected:int, expected_bytes:int) -> int =
  str_len <= 0 ? 0 :
  (has_expected == 0 ? 1 :
  (str_len == 4 * ((expected_bytes + 2) / 3) ? 1 : 0));

fn sig_bytes_for_alg(is_ed25519:int, der_len:int, header_eq:int) -> int =
  is_ed25519 != 0 ? 64 :
  ((der_len == 1974 && header_eq != 0) ? 3309 : 0);

fn distinct_keys_ok(total_keys:int, unique_keyids:int) -> int =
  (total_keys > 0 && total_keys == unique_keyids) ? 1 : 0;

fn verify_image_mode(has_name:int) -> int =
  has_name == 0 ? 0 : 1;

fn image_snapshot_ok(is_u8:int, byte_len:int) -> int =
  (is_u8 != 0 && byte_len > 0) ? 1 : 0;

fn selftest() -> int =
  release_identity_ok(1, 1, 1) != 1 ? 1 :
  (release_identity_ok(0, 1, 1) != 0 ? 2 :
  (release_identity_ok(1, 0, 1) != 0 ? 3 :
  (base64_len_ok(0, 0, 0) != 0 ? 4 :
  (base64_len_ok(12, 0, 0) != 1 ? 5 :
  (base64_len_ok(88, 1, 64) != 1 ? 6 :
  (base64_len_ok(87, 1, 64) != 0 ? 7 :
  (base64_len_ok(4412, 1, 3309) != 1 ? 8 :
  (sig_bytes_for_alg(1, 0, 0) != 64 ? 9 :
  (sig_bytes_for_alg(0, 1974, 1) != 3309 ? 10 :
  (sig_bytes_for_alg(0, 1974, 0) != 0 ? 11 :
  (sig_bytes_for_alg(0, 1973, 1) != 0 ? 12 :
  (distinct_keys_ok(2, 2) != 1 ? 13 :
  (distinct_keys_ok(2, 1) != 0 ? 14 :
  (image_snapshot_ok(1, 64) != 1 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? release_identity_ok(a, b, c) :
  (mode == 2 ? base64_len_ok(a, b, c) :
  (mode == 3 ? sig_bytes_for_alg(a, b, c) :
  (mode == 4 ? distinct_keys_ok(a, b) :
  (mode == 5 ? verify_image_mode(a) :
  (mode == 6 ? image_snapshot_ok(a, b) : -99))))));
