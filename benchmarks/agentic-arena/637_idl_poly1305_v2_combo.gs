import std/idl_emitter
import std/poly1305

// Pillar 5 Zero-MD: IDL target mask allowlist + RFC 8439 Poly1305 tag guard.
fn solve(full_mask:int, klen:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_poly1305_params_ok(klen, 16) == 1 in
  let neg = idl_target_mask_ok(16) == 0 && std_poly1305_params_ok(klen, 8) == 0 in
  (pos && neg) ? (full_mask + klen + 16) : -1;
