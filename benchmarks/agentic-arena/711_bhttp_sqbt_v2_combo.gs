import std/bindgen_http_json
import std/sqlite_ro_btree

// Pillar 5 ABI v2: HTTP/JSON binding contract + SQLite3 B-tree header.
fn solve(req_len:int, pt:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && sqbt_page_type_ok(pt) == 1 && sqbt_layout_ok(pt, 10, 512, 4096) == 0 in
  let neg = bhttp_method_ok(9) == 0 && sqbt_page_type_ok(99) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + sqbt_hdr_bytes(pt) + 4096) : -1;
