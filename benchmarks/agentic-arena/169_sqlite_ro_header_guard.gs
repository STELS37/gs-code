import std/sqlite_ro_header

// SQLite3 read-only header page_size/format/encoding positive + reject guard.
fn solve(page_size:int, encoding:int) -> int =
  let pos = sqhdr_page_size_ok(page_size) == 1 && sqhdr_format_ok(1, 1) == 1 && sqhdr_encoding_ok(encoding) == 1 in
  let neg = sqhdr_page_size_ok(1000) == 0 && sqhdr_encoding_ok(9) == 0 in
  (pos && neg) ? (page_size + sqhdr_size_bytes()) : -1;
