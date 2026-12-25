import std/bindgen_wasm
import std/sqlite_ro_schema

// Pillar 5 ABI v2: WASM linear memory alignment + SQLite3 sqlite_schema row.
fn solve(mem_bytes:int, ncols:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && sqls_validate_entry(ncols, 1, 12, 2, 100) == 0 in
  let neg = bwasm_mem_ok(100) == 0 && sqls_validate_entry(ncols, 3, 12, 2, 100) == -3 in
  (pos && neg) ? (mem_bytes + ncols + 2) : -1;
