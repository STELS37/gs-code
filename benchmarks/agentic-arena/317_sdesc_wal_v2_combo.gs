import std/service_descriptor
import std/wal_frame

// Pillar 5 Zero-MD: GSD4 service descriptor + WAL1 strict monotonic seq/CRC.
fn solve(seq:int, payload_len:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, 1000, 255) == 0 && wal_validate_header(wal_magic(), 1, 1, 9, seq, payload_len, 777, 777) == 0 in
  let neg = wal_validate_header(wal_magic(), 1, 1, seq, seq, payload_len, 777, 777) == -2 in
  (pos && neg) ? (1000 + seq + payload_len) : -1;
