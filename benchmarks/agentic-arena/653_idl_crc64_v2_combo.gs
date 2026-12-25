import std/idl_emitter
import std/crc64

// Pillar 5 Zero-MD: IDL target mask allowlist + CRC-64 width/len guard.
fn solve(full_mask:int, msg_len:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_crc64_width_bits() == 64 && std_crc64_len_ok(msg_len) == 1 in
  let neg = idl_target_mask_ok(0) == 0 && std_crc64_len_ok(0 - 1) == 0 in
  (pos && neg) ? (full_mask + 64 + msg_len) : -1;
