import std/bindgen_unix_sock
import std/hmac

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + HMAC-SHA256 constants.
fn solve(path_len:int, bs:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && std_hmac_sha256_block_size() == bs && std_hmac_ipad_byte() == 54 in
  let neg = busock_flags_safe(0) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len() + bs + std_hmac_sha256_digest_size()) : -1;
