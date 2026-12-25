import std/idl_emitter
import std/validate

// Pillar 5 Zero-MD: IDL target mask allowlist + u64 decimal head validator.
fn solve(full_mask:int, len:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_val_is_dec_digit(53) == 1 && std_val_is_u64_len_ok(len) == 1 in
  let neg = idl_target_mask_ok(16) == 0 && std_val_is_u64_len_ok(21) == 0 in
  (pos && neg) ? (full_mask + len + 53) : -1;
