import std/idl_emitter
import std/base32

// Pillar 5 Zero-MD: IDL target mask allowlist + RFC 4648 base32 length guard.
fn solve(full_mask:int, n32:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_base32_pad_count_valid(3) == 1 in
  let neg = idl_target_mask_ok(0) == 0 && std_base32_pad_count_valid(2) == 0 in
  (pos && neg) ? (full_mask + std_base32_enc_len(n32)) : -1;
