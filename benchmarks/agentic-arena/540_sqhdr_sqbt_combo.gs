import std/sqlite_ro_header
import std/sqlite_ro_btree

// Storage: SQLite3 read-only header + B-tree leaf table header guard.
fn solve(page_size:int, pt:int) -> int =
  let pos = sqhdr_page_size_ok(page_size) == 1 && sqhdr_format_ok(1, 1) == 1 && sqbt_page_type_ok(pt) == 1 && sqbt_layout_ok(pt, 10, 512, 4096) == 0 in
  let neg = sqhdr_page_size_ok(1000) == 0 && sqbt_page_type_ok(99) == 0 in
  (pos && neg) ? (page_size + sqhdr_size_bytes() + sqbt_hdr_bytes(pt) + 4096) : -1;
