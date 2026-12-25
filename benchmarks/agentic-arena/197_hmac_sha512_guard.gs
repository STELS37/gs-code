import std/hmac_sha512

// HMAC-SHA512 block/digest + ipad/opad RFC 4868 constants.
fn solve(bs:int, ds:int) -> int =
  let pos = std_hmac_sha512_block_len() == bs && std_hmac_sha512_digest_len() == ds in
  let pads = std_hmac_sha512_ipad() == 54 && std_hmac_sha512_opad() == 92 in
  (pos && pads) ? (bs + ds) : -1;
