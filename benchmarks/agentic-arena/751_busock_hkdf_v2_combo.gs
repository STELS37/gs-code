import std/bindgen_unix_sock
import std/hkdf

// Pillar 5 ABI v2 (751_busock_hkdf_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = busock_path_len_ok(a) == 1 && busock_flags_safe(131072) == 1 && std_hkdf_okm_len_ok(b) == 1 && std_hkdf_sha256_hash_len() == 32 in
  let neg = busock_flags_safe(0) == 0 && std_hkdf_okm_len_ok(9000) == 0 in
  (pos && neg) ? (a + b + std_hkdf_blocks_needed(b) + busock_max_path_len()) : -1;
