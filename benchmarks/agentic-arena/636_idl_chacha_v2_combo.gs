import std/idl_emitter
import std/chacha20

// Pillar 5 Zero-MD: IDL target mask allowlist + RFC 8439 ChaCha20 param guard.
fn solve(full_mask:int, klen:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_chacha20_params_ok(klen, 12, 0) == 1 in
  let neg = idl_target_mask_ok(0) == 0 && std_chacha20_params_ok(16, 12, 0) == 0 in
  (pos && neg) ? (full_mask + klen + std_chacha20_rounds()) : -1;
