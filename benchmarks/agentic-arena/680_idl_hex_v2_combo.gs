import std/idl_emitter
import std/hex

// Pillar 5 Zero-MD: IDL target mask allowlist + hex even-length encoding.
fn solve(full_mask:int, hbytes:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_hex_is_even(hbytes) == 1 && std_hex_dec_len(hbytes) == 8 in
  let neg = idl_target_mask_ok(0) == 0 && std_hex_dec_len(3) == -1 in
  (pos && neg) ? (full_mask + std_hex_enc_len(hbytes)) : -1;
