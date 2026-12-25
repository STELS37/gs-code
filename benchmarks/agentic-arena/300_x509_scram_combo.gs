import std/x509_tbs_layout
import std/scram

// Cross-module: X.509 TBSCertificate validity window + SCRAM phase FSM invariant.
fn solve(ver:int, serial_len:int) -> int =
  let pos = x509_validate_tbs(ver, serial_len, 100, 200, 32, true) == 0 && std_scram_phase_proof() == 2 && std_scram_scratch_words() > 0 in
  let neg = x509_validate_tbs(ver, serial_len, 200, 100, 32, true) == -3 in
  (pos && neg) ? (ver + serial_len + std_scram_phase_proof()) : -1;
