import std/wal_frame
import std/frame_envelope_schema

// Storage: WAL1 monotonic seq/CRC guard + GSE4 wire envelope budget.
fn solve(seq:int, payload:int) -> int =
  let pos = wal_validate_header(wal_magic(), 1, 1, 9, seq, 256, 777, 777) == 0 && fschema_cap_mask_ok(7) == 1 in
  let neg = wal_validate_header(wal_magic(), 1, 1, seq, seq, 256, 777, 777) == -2 && fschema_cap_mask_ok(999999) == 0 in
  (pos && neg) ? (seq + 256 + fschema_wire_bytes(payload, 8)) : -1;
