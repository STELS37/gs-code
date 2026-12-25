import std/idl_emitter
import std/tls13_record_framing

// Pillar 5 Zero-MD: IDL target mask allowlist + TLS 1.3 record framing guard.
fn solve(full_mask:int, enc_len:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && tls13rf_validate_record(23, 771, enc_len) == 0 in
  let neg = idl_target_mask_ok(0) == 0 && tls13rf_validate_record(23, 770, enc_len) == -2 in
  (pos && neg) ? (full_mask + tls13rf_inner_plaintext_len(enc_len, 16)) : -1;
