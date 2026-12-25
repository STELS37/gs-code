import std/sqlite_ro_header
import std/wal_frame

// Storage: SQLite3 read-only header validation + WAL1 monotonic seq/CRC.
fn solve(page_size:int, seq:int) -> int =
  let pos = sqhdr_page_size_ok(page_size) == 1 && sqhdr_format_ok(1, 1) == 1 && wal_validate_header(wal_magic(), 1, 1, 9, seq, 256, 777, 777) == 0 in
  let neg = sqhdr_page_size_ok(1000) == 0 && wal_validate_header(wal_magic(), 1, 1, seq, seq, 256, 777, 777) == -2 in
  (pos && neg) ? (page_size + sqhdr_size_bytes() + seq + 256) : -1;
