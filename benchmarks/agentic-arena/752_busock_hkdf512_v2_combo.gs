import std/bindgen_unix_sock
import std/hkdf_sha512

// Pillar 5 ABI v2 (752_busock_hkdf512_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = busock_path_len_ok(a) == 1 && std_hkdf_sha512_okm_len_ok(b) == 1 && std_hkdf_sha512_hash_len() == 64 in
  let neg = busock_path_len_ok(200) == 0 && std_hkdf_sha512_okm_len_ok(20000) == 0 in
  (pos && neg) ? (a + b + std_hkdf_sha512_blocks_needed(b) + std_hkdf_sha512_hash_len()) : -1;
