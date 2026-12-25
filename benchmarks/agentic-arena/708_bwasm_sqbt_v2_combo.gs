import std/bindgen_wasm
import std/sqlite_ro_btree

// Pillar 5 ABI v2: WASM linear memory alignment + SQLite3 B-tree header.
fn solve(mem_bytes:int, pt:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && sqbt_page_type_ok(pt) == 1 && sqbt_layout_ok(pt, 10, 512, 4096) == 0 in
  let neg = bwasm_mem_ok(100) == 0 && sqbt_page_type_ok(99) == 0 in
  (pos && neg) ? (mem_bytes + sqbt_hdr_bytes(pt) + 4096) : -1;
