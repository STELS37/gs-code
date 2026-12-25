import std/tls13_record_framing
import std/http2_hpack_static

// Protocol: TLS 1.3 record framing + HPACK static index & entry size guard.
fn solve(enc_len:int, name_len:int) -> int =
  let pos = tls13rf_validate_record(23, 771, enc_len) == 0 && hpack_validate_static_index(2) == 0 && hpack_fits_table(name_len, 20, 4096) in
  let neg = tls13rf_validate_record(23, 770, enc_len) == -2 && hpack_validate_static_index(62) == -1 in
  (pos && neg) ? (tls13rf_inner_plaintext_len(enc_len, 16) + hpack_entry_size(name_len, 20, 4096)) : -1;
