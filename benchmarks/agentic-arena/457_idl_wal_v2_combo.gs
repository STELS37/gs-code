import std/idl_emitter
import std/wal_frame

// Pillar 5 Zero-MD: IDL target mask allowlist + WAL1 monotonic seq/CRC guard.
fn solve(full_mask:int, seq:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && wal_validate_header(wal_magic(), 1, 1, 9, seq, 256, 777, 777) == 0 in
  let neg = idl_target_mask_ok(0) == 0 && wal_validate_header(wal_magic(), 1, 1, seq, seq, 256, 777, 777) == -2 in
  (pos && neg) ? (full_mask + seq + 256) : -1;
