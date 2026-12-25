import std/sqlite_ro_btree
import std/wal_frame

// Storage: SQLite3 B-tree leaf table header + WAL1 monotonic seq/CRC.
fn solve(pt:int, seq:int) -> int =
  let pos = sqbt_page_type_ok(pt) == 1 && sqbt_layout_ok(pt, 10, 512, 4096) == 0 && wal_validate_header(wal_magic(), 1, 1, 9, seq, 256, 777, 777) == 0 in
  let neg = sqbt_page_type_ok(99) == 0 && wal_validate_header(wal_magic(), 1, 1, seq, seq, 256, 777, 777) == -2 in
  (pos && neg) ? (sqbt_hdr_bytes(pt) + 4096 + seq + 256) : -1;
