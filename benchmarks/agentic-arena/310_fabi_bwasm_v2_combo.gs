import std/frame-abi
import std/bindgen_wasm

// Pillar 5 ABI v2: Frame ABI v1 header words + WASM linear memory page alignment.
fn solve(hdr_words:int, mem_bytes:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && bwasm_mem_ok(mem_bytes) == 1 in
  let neg = fabi_err_bad_version() == 2 && bwasm_mem_ok(100) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + mem_bytes) : -1;
