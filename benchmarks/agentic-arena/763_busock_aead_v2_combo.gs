import std/bindgen_unix_sock
import std/chacha20_poly1305

// Pillar 5 ABI v2 (763_busock_aead_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = busock_path_len_ok(a) == 1 && std_aead_key_len() == a && std_aead_tag_len() == b in
  let neg = busock_flags_safe(0) == 0 && std_aead_nonce_len() != 16 in
  (pos && neg) ? (a + b + std_aead_nonce_len() + busock_max_path_len()) : -1;
