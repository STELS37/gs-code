import std/sqlite_ro_schema
import std/wal_frame

// Storage: SQLite3 sqlite_schema 5-column row guard + WAL1 monotonic seq/CRC.
fn solve(ncols:int, seq:int) -> int =
  let pos = sqls_validate_entry(ncols, 1, 12, 2, 100) == 0 && wal_validate_header(wal_magic(), 1, 1, 9, seq, 256, 777, 777) == 0 in
  let neg = sqls_validate_entry(ncols, 3, 12, 2, 100) == -3 && wal_validate_header(wal_magic(), 1, 1, seq, seq, 256, 777, 777) == -2 in
  (pos && neg) ? (ncols + 2 + seq + 256) : -1;
