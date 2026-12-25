import std/bindgen_unix_sock
import std/hmac_sha512

// Pillar 5 ABI v2 (753_busock_hmac512_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = busock_path_len_ok(a) == 1 && std_hmac_sha512_block_len() == b && std_hmac_sha512_digest_len() == 64 in
  let neg = busock_flags_safe(0) == 0 && std_hmac_sha512_ipad() != 92 in
  (pos && neg) ? (a + b + std_hmac_sha512_ipad() + std_hmac_sha512_opad()) : -1;
