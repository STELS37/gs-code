import std/hmac_sha512
import std/keccak

// Crypto: HMAC-SHA512 RFC 4868 constants + Keccak-f[1600] state topology.
fn solve(bs:int, words:int) -> int =
  let pos = std_hmac_sha512_block_len() == bs && std_hmac_sha512_ipad() == 54 && std_keccak_state_words() == words && std_keccak_rounds() == 24 in
  let neg = std_keccak_row_start(7) == 5 in
  (pos && neg) ? (bs + std_hmac_sha512_digest_len() + words + std_keccak_rounds()) : -1;
