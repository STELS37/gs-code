import std/idl_emitter
import std/crc32c

// Pillar 5 Zero-MD: IDL target mask allowlist + CRC-32C Castagnoli KAT.
fn solve(full_mask:int, crc:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_crc32c_kat_123456789() == 3808858755 in
  let neg = idl_target_mask_ok(16) == 0 in
  (pos && neg) ? (full_mask + std_crc32c_step_bit(crc) + 1) : -1;
