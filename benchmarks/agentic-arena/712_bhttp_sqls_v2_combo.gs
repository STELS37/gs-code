import std/bindgen_http_json
import std/sqlite_ro_schema

// Pillar 5 ABI v2: HTTP/JSON binding contract + SQLite3 sqlite_schema row.
fn solve(req_len:int, ncols:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && sqls_validate_entry(ncols, 1, 12, 2, 100) == 0 in
  let neg = bhttp_method_ok(9) == 0 && sqls_validate_entry(ncols, 3, 12, 2, 100) == -3 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + ncols + 2) : -1;
