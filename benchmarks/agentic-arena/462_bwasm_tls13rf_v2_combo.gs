import std/bindgen_wasm
import std/tls13_record_framing

// Pillar 5 ABI v2: WASM linear memory alignment + TLS 1.3 record framing.
fn solve(mem_bytes:int, enc_len:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && tls13rf_validate_record(23, 771, enc_len) == 0 in
  let neg = bwasm_mem_ok(100) == 0 && tls13rf_validate_record(23, 770, enc_len) == -2 in
  (pos && neg) ? (mem_bytes + tls13rf_inner_plaintext_len(enc_len, 16)) : -1;
