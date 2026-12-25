import std/poly1305
import std/x509_tbs_layout

// Security/Crypto: RFC 8439 Poly1305 tag guard + X.509 validity window.
fn solve(klen:int, serial_len:int) -> int =
  let pos = std_poly1305_params_ok(klen, 16) == 1 && x509_validate_tbs(2, serial_len, 100, 200, 32, true) == 0 in
  let neg = std_poly1305_params_ok(klen, 8) == 0 && x509_validate_tbs(2, serial_len, 200, 100, 32, true) == -3 in
  (pos && neg) ? (klen + 16 + 2 + serial_len) : -1;
