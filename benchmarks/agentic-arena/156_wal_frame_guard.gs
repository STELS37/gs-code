import std/wal_frame

// Zero-MD Pillar 5: WAL1 strict monotonic seq/epoch + CRC match witness pair.
fn solve(seq:int, payload_len:int) -> int =
  let pos = wal_validate_header(wal_magic(), 1, 1, 9, seq, payload_len, 777, 777) in
  let neg = wal_validate_header(wal_magic(), 1, 1, seq, seq, payload_len, 777, 777) in
  (pos == 0 && neg == -2) ? (seq + payload_len) : -1;
