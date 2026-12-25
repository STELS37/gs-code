import std/frame-abi
import std/tls13_record_framing

// Pillar 5 ABI v2: Frame ABI v1 header + TLS 1.3 record framing guard.
fn solve(hdr_words:int, enc_len:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && tls13rf_validate_record(23, 771, enc_len) == 0 in
  let neg = fabi_err_bad_magic() == 1 && tls13rf_validate_record(23, 770, enc_len) == -2 in
  (pos && neg) ? (hdr_words * 10 + 1 + tls13rf_inner_plaintext_len(enc_len, 16)) : -1;
