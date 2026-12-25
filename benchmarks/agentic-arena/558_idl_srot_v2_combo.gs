import std/idl_emitter
import std/storage-rotate

// Pillar 5 Zero-MD: IDL target mask allowlist + ring rotation wraparound.
fn solve(full_mask:int, cur:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_srot_min_segments() == 2 && std_srot_next_segment(cur, 2) == 0 in
  let neg = idl_target_mask_ok(16) == 0 && std_srot_next_segment(cur, 0) == 0 in
  (pos && neg) ? (full_mask + std_srot_header_bytes()) : -1;
