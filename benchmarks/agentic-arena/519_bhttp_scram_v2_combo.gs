import std/bindgen_http_json
import std/scram

// Pillar 5 ABI v2: HTTP/JSON binding contract + SCRAM phase FSM.
fn solve(req_len:int, proof_ph:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && std_scram_phase_proof() == proof_ph && std_scram_scratch_words() > 0 in
  let neg = bhttp_method_ok(9) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + proof_ph) : -1;
