import std/service_descriptor
import std/scram

// Pillar 5 Zero-MD: GSD4 service descriptor + SCRAM authentication phase FSM.
fn solve(max_bytes:int, proof_ph:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_scram_phase_proof() == proof_ph && std_scram_scratch_words() > 0 in
  pos ? (max_bytes + proof_ph) : -1;
