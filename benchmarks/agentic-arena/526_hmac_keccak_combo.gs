import std/hmac
import std/keccak

// Crypto: HMAC-SHA256 RFC 2104 constants + Keccak-f[1600] state topology.
fn solve(bs:int, words:int) -> int =
  let pos = std_hmac_sha256_block_size() == bs && std_hmac_ipad_byte() == 54 && std_keccak_state_words() == words && std_keccak_rounds() == 24 in
  let neg = std_keccak_row_start(7) == 5 in
  (pos && neg) ? (bs + std_hmac_sha256_digest_size() + words + std_keccak_rounds()) : -1;
