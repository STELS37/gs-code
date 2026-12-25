import std/bindgen_unix_sock
import std/pbkdf2

// Pillar 5 ABI v2 (754_busock_pbkdf2_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = busock_path_len_ok(64) == 1 && std_pbkdf2_params_ok(a, b) == 1 && std_pbkdf2_sha256_hash_len() == 32 in
  let neg = busock_path_len_ok(108) == 0 && std_pbkdf2_params_ok(0, b) == 0 in
  (pos && neg) ? (a + b + std_pbkdf2_blocks_needed(b) + std_pbkdf2_header_words()) : -1;
