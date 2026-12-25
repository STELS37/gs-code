import std/tls13_key_schedule
import std/hmac

// Protocol/Crypto: TLS 1.3 HKDF label bytes + HMAC-SHA256 RFC 2104 constants.
fn solve(label_len:int, bs:int) -> int =
  let pos = tls13ks_label_wire_bytes(label_len, 32, 32) in
  let neg = tls13ks_label_wire_bytes(label_len, 32, 65) in
  let h = std_hmac_sha256_block_size() == bs && std_hmac_ipad_byte() == 54 in
  (pos > 0 && neg == -3 && h) ? (pos + bs + std_hmac_sha256_digest_size()) : -1;
