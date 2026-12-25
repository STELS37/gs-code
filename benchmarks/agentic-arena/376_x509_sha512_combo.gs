import std/x509_tbs_layout
import std/sha512

// Security/Crypto: X.509 TBSCertificate validity window + SHA-512 block geometry.
fn solve(ver:int, blk:int) -> int =
  let pos = x509_validate_tbs(ver, 16, 100, 200, 32, true) == 0 && std_sha512_block_len() == blk in
  let neg = x509_validate_tbs(ver, 16, 200, 100, 32, true) == -3 && std_sha512_blocks_for_len(0 - 1) == -1 in
  (pos && neg) ? (ver + 16 + blk + std_sha512_digest_len()) : -1;
