import std/scram
import std/hmac

// Auth/Crypto: SCRAM phase monotonicity FSM + HMAC-SHA256 RFC 2104 constants.
fn solve(proof_ph:int, bs:int) -> int =
  let pos = std_scram_phase_proof() == proof_ph && std_scram_scratch_words() > 0 && std_hmac_sha256_block_size() == bs && std_hmac_ipad_byte() == 54 in
  pos ? (proof_ph + bs + std_hmac_sha256_digest_size()) : -1;
