import std/scram
import std/keccak

// Auth/Crypto: SCRAM phase monotonicity FSM + Keccak-f[1600] state topology.
fn solve(proof_ph:int, words:int) -> int =
  let pos = std_scram_phase_proof() == proof_ph && std_scram_scratch_words() > 0 && std_keccak_state_words() == words && std_keccak_rounds() == 24 in
  let neg = std_keccak_row_start(7) == 5 in
  (pos && neg) ? (proof_ph + words + std_keccak_rounds()) : -1;
