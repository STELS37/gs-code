import std/sqlite_ro_btree

// SQLite3 B-tree leaf table header positive + invalid page_type guard.
fn solve(pt:int, page_size:int) -> int =
  let pos = sqbt_page_type_ok(pt) == 1 && sqbt_hdr_bytes(pt) == 8 && sqbt_layout_ok(pt, 10, 512, page_size) == 0 in
  let neg = sqbt_page_type_ok(99) == 0 in
  (pos && neg) ? (sqbt_hdr_bytes(pt) + page_size) : -1;
