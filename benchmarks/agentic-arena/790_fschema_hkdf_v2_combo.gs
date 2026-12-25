import std/frame_envelope_schema
import std/hkdf

// Pillar 5 ABI v2 (790_fschema_hkdf_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = fschema_req_cap() == a && std_hkdf_okm_len_ok(b) == 1 && std_hkdf_sha256_hash_len() == 32 in
  let neg = fschema_auth_cap() != 64 && std_hkdf_okm_len_ok(8161) == 0 in
  (pos && neg) ? (a + b + fschema_auth_cap() + std_hkdf_blocks_needed(b)) : -1;
