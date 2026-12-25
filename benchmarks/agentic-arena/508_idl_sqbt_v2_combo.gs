import std/idl_emitter
import std/sqlite_ro_btree

// Pillar 5 Zero-MD: IDL target mask allowlist + SQLite3 B-tree header.
fn solve(full_mask:int, pt:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && sqbt_page_type_ok(pt) == 1 && sqbt_layout_ok(pt, 10, 512, 4096) == 0 in
  let neg = idl_target_mask_ok(16) == 0 && sqbt_page_type_ok(99) == 0 in
  (pos && neg) ? (full_mask + sqbt_hdr_bytes(pt) + 4096) : -1;
