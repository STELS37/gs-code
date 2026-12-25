import std/bindgen_http_json
import std/keccak

// Pillar 5 ABI v2: HTTP/JSON binding contract + Keccak-f[1600] state.
fn solve(req_len:int, words:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && std_keccak_state_words() == words && std_keccak_rounds() == 24 in
  let neg = bhttp_method_ok(9) == 0 && std_keccak_row_start(7) == 5 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + words + std_keccak_rounds()) : -1;
