import std/idl_emitter
import std/sqlite_ro_header

// Pillar 5 Zero-MD: IDL target mask allowlist + SQLite3 read-only header.
fn solve(full_mask:int, page_size:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && sqhdr_page_size_ok(page_size) == 1 && sqhdr_format_ok(1, 1) == 1 in
  let neg = idl_target_mask_ok(0) == 0 && sqhdr_page_size_ok(1000) == 0 in
  (pos && neg) ? (full_mask + page_size + sqhdr_size_bytes()) : -1;
