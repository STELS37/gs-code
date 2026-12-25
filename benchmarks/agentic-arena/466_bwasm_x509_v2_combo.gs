import std/bindgen_wasm
import std/x509_tbs_layout

// Pillar 5 ABI v2: WASM linear memory alignment + X.509 validity window.
fn solve(mem_bytes:int, serial_len:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && x509_validate_tbs(2, serial_len, 100, 200, 32, true) == 0 in
  let neg = bwasm_mem_ok(100) == 0 && x509_validate_tbs(2, serial_len, 200, 100, 32, true) == -3 in
  (pos && neg) ? (mem_bytes + 2 + serial_len) : -1;
