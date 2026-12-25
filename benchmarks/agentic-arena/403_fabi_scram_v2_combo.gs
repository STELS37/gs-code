import std/frame-abi
import std/scram

// Pillar 5 ABI v2: Frame ABI v1 header + SCRAM authentication phase FSM.
fn solve(hdr_words:int, proof_ph:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_scram_phase_proof() == proof_ph && std_scram_scratch_words() > 0 in
  let neg = fabi_err_bad_magic() == 1 in
  (pos && neg) ? (hdr_words * 10 + 1 + proof_ph) : -1;
