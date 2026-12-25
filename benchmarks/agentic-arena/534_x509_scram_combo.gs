import std/x509_tbs_layout
import std/scram

// Security/Auth: X.509 TBSCertificate validity + SCRAM phase FSM.
fn solve(serial_len:int, proof_ph:int) -> int =
  let pos = x509_validate_tbs(2, serial_len, 100, 200, 32, true) == 0 && std_scram_phase_proof() == proof_ph && std_scram_scratch_words() > 0 in
  let neg = x509_validate_tbs(2, serial_len, 200, 100, 32, true) == -3 in
  (pos && neg) ? (2 + serial_len + proof_ph) : -1;
