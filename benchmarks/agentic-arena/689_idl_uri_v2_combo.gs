import std/idl_emitter
import std/uri

// Pillar 5 Zero-MD: IDL target mask allowlist + URI byte safety bound.
fn solve(full_mask:int, max_uri:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_uri_max_len() == max_uri && std_uri_byte_safe(65) == 1 in
  let neg = idl_target_mask_ok(0) == 0 && std_uri_byte_safe(92) == 0 in
  (pos && neg) ? (full_mask + max_uri) : -1;
