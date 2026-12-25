import std/idl_emitter
import std/base64

// Pillar 5 Zero-MD: IDL target mask allowlist + RFC 4648 base64 length guard.
fn solve(full_mask:int, n64:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_base64_sextet_std(65) == 0 in
  let neg = idl_target_mask_ok(16) == 0 && std_base64_dec_max_len(0) == 0 in
  (pos && neg) ? (full_mask + std_base64_enc_len(n64, 1)) : -1;
