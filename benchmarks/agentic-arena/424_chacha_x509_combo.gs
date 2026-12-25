import std/chacha20
import std/x509_tbs_layout

// Security/Crypto: RFC 8439 ChaCha20 param guard + X.509 validity window.
fn solve(klen:int, serial_len:int) -> int =
  let pos = std_chacha20_params_ok(klen, 12, 0) == 1 && x509_validate_tbs(2, serial_len, 100, 200, 32, true) == 0 in
  let neg = std_chacha20_params_ok(16, 12, 0) == 0 && x509_validate_tbs(2, serial_len, 200, 100, 32, true) == -3 in
  (pos && neg) ? (klen + 12 + std_chacha20_rounds() + 2 + serial_len) : -1;
