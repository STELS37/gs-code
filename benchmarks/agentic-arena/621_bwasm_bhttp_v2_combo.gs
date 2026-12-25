import std/bindgen_wasm
import std/bindgen_http_json

// Pillar 5 ABI v2: WASM linear memory alignment + HTTP/JSON binding contract.
fn solve(mem_bytes:int, req_len:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && bhttp_method_ok(1) == 1 in
  let neg = bwasm_mem_ok(100) == 0 && bhttp_method_ok(9) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (mem_bytes + wb) : -1;
