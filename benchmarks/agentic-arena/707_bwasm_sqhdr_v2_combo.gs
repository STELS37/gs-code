import std/bindgen_wasm
import std/sqlite_ro_header

// Pillar 5 ABI v2: WASM linear memory alignment + SQLite3 read-only header.
fn solve(mem_bytes:int, page_size:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && sqhdr_page_size_ok(page_size) == 1 && sqhdr_format_ok(1, 1) == 1 in
  let neg = bwasm_mem_ok(100) == 0 && sqhdr_page_size_ok(1000) == 0 in
  (pos && neg) ? (mem_bytes + page_size + sqhdr_size_bytes()) : -1;
