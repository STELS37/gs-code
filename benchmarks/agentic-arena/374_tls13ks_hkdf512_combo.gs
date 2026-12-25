import std/tls13_key_schedule
import std/hkdf_sha512

// Protocol/Crypto: TLS 1.3 HKDF label bytes + HKDF-SHA512 OKM bound check.
fn solve(label_len:int, okm:int) -> int =
  let pos = tls13ks_label_wire_bytes(label_len, 32, 32) in
  let neg = tls13ks_label_wire_bytes(label_len, 32, 65) in
  let h = std_hkdf_sha512_okm_len_ok(okm) == 1 && std_hkdf_sha512_okm_len_ok(20000) == 0 in
  (pos > 0 && neg == -3 && h) ? (pos + okm + std_hkdf_sha512_blocks_needed(okm)) : -1;
