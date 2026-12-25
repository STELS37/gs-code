import std/frame-abi
import std/sqlite_ro_btree

// Pillar 5 ABI v2: Frame ABI v1 header + SQLite3 B-tree leaf table header.
fn solve(hdr_words:int, pt:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && sqbt_page_type_ok(pt) == 1 && sqbt_layout_ok(pt, 10, 512, 4096) == 0 in
  let neg = fabi_err_bad_version() == 2 && sqbt_page_type_ok(99) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + sqbt_hdr_bytes(pt) + 4096) : -1;
