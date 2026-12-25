import std/tls13_record_framing
import std/scram

// Protocol FSM: TLS 1.3 record framing + SCRAM authentication phase invariant.
fn solve(enc_len:int, pad_len:int) -> int =
  let pos = tls13rf_validate_record(23, 771, enc_len) == 0 && std_scram_phase_proof() == 2 && std_scram_scratch_words() > 0 in
  let neg = tls13rf_validate_record(23, 770, enc_len) == -2 in
  (pos && neg) ? (tls13rf_inner_plaintext_len(enc_len, pad_len) + std_scram_phase_proof()) : -1;
