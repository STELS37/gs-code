import std/bindgen_http_json
import std/sqlite_ro_header

// Pillar 5 ABI v2: HTTP/JSON binding contract + SQLite3 read-only header.
fn solve(req_len:int, page_size:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && sqhdr_page_size_ok(page_size) == 1 && sqhdr_format_ok(1, 1) == 1 in
  let neg = bhttp_method_ok(9) == 0 && sqhdr_page_size_ok(1000) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + page_size + sqhdr_size_bytes()) : -1;
