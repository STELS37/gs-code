import std/idl_emitter
import std/hmac

// Pillar 5 Zero-MD: IDL target mask allowlist + HMAC-SHA256 RFC 2104 constants.
fn solve(full_mask:int, bs:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_hmac_sha256_block_size() == bs && std_hmac_ipad_byte() == 54 in
  let neg = idl_target_mask_ok(0) == 0 in
  (pos && neg) ? (full_mask + bs + std_hmac_sha256_digest_size()) : -1;
