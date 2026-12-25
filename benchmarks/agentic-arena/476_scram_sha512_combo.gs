import std/scram
import std/sha512

// Auth/Crypto: SCRAM phase monotonicity FSM + SHA-512 block/digest geometry.
fn solve(proof_ph:int, blk:int) -> int =
  let pos = std_scram_phase_proof() == proof_ph && std_scram_scratch_words() > 0 && std_sha512_block_len() == blk in
  let neg = std_sha512_blocks_for_len(0 - 1) == -1 in
  (pos && neg) ? (proof_ph + blk + std_sha512_digest_len()) : -1;
