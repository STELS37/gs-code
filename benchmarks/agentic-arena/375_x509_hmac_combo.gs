import std/x509_tbs_layout
import std/hmac

// Security/Crypto: X.509 TBSCertificate validity window + HMAC-SHA256 constants.
fn solve(ver:int, bs:int) -> int =
  let pos = x509_validate_tbs(ver, 16, 100, 200, 32, true) == 0 && std_hmac_sha256_block_size() == bs && std_hmac_opad_byte() == 92 in
  let neg = x509_validate_tbs(ver, 16, 200, 100, 32, true) == -3 in
  (pos && neg) ? (ver + 16 + bs + std_hmac_sha256_digest_size()) : -1;
