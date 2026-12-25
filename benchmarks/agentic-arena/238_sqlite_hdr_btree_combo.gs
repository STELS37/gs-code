import std/sqlite_ro_header
import std/sqlite_ro_btree

// Cross-module: SQLite3 header page_size + B-tree leaf layout invariant.
fn solve(ps:int, pt:int) -> int =
  let pos = sqhdr_page_size_ok(ps) == 1 && sqbt_layout_ok(pt, 10, 512, ps) == 0 in
  let neg = sqbt_page_type_ok(99) == 0 in
  (pos && neg) ? (ps + sqbt_hdr_bytes(pt)) : -1;
