import std/tls13_key_schedule
import std/scram

// Cross-module: TLS 1.3 HKDF label wire bytes + SCRAM phase monotonicity guard.
fn solve(label_len:int, ctx_len:int) -> int =
  let pos = tls13ks_label_wire_bytes(label_len, ctx_len, 32) in
  let neg = tls13ks_label_wire_bytes(label_len, ctx_len, 65) in
  let fsm = std_scram_phase_proof() == 2 && std_scram_scratch_words() > 0 in
  (pos > 0 && neg == -3 && fsm) ? pos : -1;
