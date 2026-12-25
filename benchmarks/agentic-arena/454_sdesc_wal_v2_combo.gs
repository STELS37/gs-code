import std/service_descriptor
import std/wal_frame

// Pillar 5 Zero-MD: GSD4 service descriptor + WAL1 monotonic seq/CRC guard.
fn solve(max_bytes:int, seq:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && wal_validate_header(wal_magic(), 1, 1, 9, seq, 256, 777, 777) == 0 in
  let neg = wal_validate_header(wal_magic(), 1, 1, seq, seq, 256, 777, 777) == -2 in
  (pos && neg) ? (max_bytes + seq + 256) : -1;
