import std/storage-ownership
import std/wal_frame

// Storage: ownership refcount release guard + WAL1 monotonic seq/CRC.
fn solve(refc:int, seq:int) -> int =
  let pos = std_owner_can_release(refc) == 1 && wal_validate_header(wal_magic(), 1, 1, 9, seq, 256, 777, 777) == 0 in
  let neg = std_owner_can_release(0) == 0 && wal_validate_header(wal_magic(), 1, 1, seq, seq, 256, 777, 777) == -2 in
  (pos && neg) ? (refc + seq + 256) : -1;
