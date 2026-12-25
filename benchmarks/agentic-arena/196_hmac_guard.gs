import std/hmac

// HMAC-SHA256 block/digest + ipad/opad RFC 2104 constants.
fn solve(bs:int, ds:int) -> int =
  let pos = std_hmac_sha256_block_size() == bs && std_hmac_sha256_digest_size() == ds in
  let pads = std_hmac_ipad_byte() == 54 && std_hmac_opad_byte() == 92 in
  (pos && pads) ? (bs + ds) : -1;
