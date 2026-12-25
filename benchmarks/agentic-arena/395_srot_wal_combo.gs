import std/storage-rotate
import std/wal_frame

// Storage: ring rotation wraparound invariant + WAL1 monotonic seq/CRC.
fn solve(cur:int, seq:int) -> int =
  let pos = std_srot_min_segments() == 2 && std_srot_next_segment(cur, 2) == 0 && wal_validate_header(wal_magic(), 1, 1, 9, seq, 256, 777, 777) == 0 in
  let neg = std_srot_next_segment(cur, 0) == 0 && wal_validate_header(wal_magic(), 1, 1, seq, seq, 256, 777, 777) == -2 in
  (pos && neg) ? (std_srot_header_bytes() + seq + 256) : -1;
