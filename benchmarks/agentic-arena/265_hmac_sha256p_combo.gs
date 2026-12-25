import std/hmac
import std/sha256-protocol

// Cross-module: HMAC-SHA256 RFC 2104 constants + SHA-256 protocol status layout.
fn solve(bs:int, ds:int) -> int =
  let pos = std_hmac_sha256_block_size() == bs && std_hmac_sha256_digest_size() == ds && std_sha256p_status_word() == 188 in
  let pads = std_hmac_ipad_byte() == 54 && std_hmac_opad_byte() == 92 in
  (pos && pads) ? (bs + ds + std_sha256p_status_word()) : -1;
