import std/frame-abi
import std/hmac

// Pillar 5 ABI v2: Frame ABI v1 header + HMAC-SHA256 RFC 2104 constants.
fn solve(hdr_words:int, bs:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_hmac_sha256_block_size() == bs && std_hmac_ipad_byte() == 54 in
  let neg = fabi_err_bad_magic() == 1 in
  (pos && neg) ? (hdr_words * 10 + 1 + bs + std_hmac_sha256_digest_size()) : -1;
