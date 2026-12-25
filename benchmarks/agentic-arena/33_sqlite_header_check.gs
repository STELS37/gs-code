import std/sqlite-ro

fn solve(a:int, b:int) -> int =
  let page_sz = std_sqlite_page_size_decode(a) in
  let ok = std_sqlite_format_ver_ok(b, b) in
  page_sz + ok * std_sqlite_hdr_bytes();
