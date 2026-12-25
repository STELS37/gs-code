import std/service_descriptor
import std/sqlite_ro_header

// Pillar 5 Zero-MD: GSD4 service descriptor + SQLite3 read-only header.
fn solve(max_bytes:int, page_size:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && sqhdr_page_size_ok(page_size) == 1 && sqhdr_format_ok(1, 1) == 1 in
  let neg = sqhdr_page_size_ok(1000) == 0 in
  (pos && neg) ? (max_bytes + page_size + sqhdr_size_bytes()) : -1;
