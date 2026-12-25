import std/service_descriptor
import std/sqlite_ro_btree

// Pillar 5 Zero-MD: GSD4 service descriptor + SQLite3 B-tree header.
fn solve(max_bytes:int, pt:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && sqbt_page_type_ok(pt) == 1 && sqbt_layout_ok(pt, 10, 512, 4096) == 0 in
  let neg = sqbt_page_type_ok(99) == 0 in
  (pos && neg) ? (max_bytes + sqbt_hdr_bytes(pt) + 4096) : -1;
