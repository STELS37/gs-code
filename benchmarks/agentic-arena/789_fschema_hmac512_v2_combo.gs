import std/frame_envelope_schema
import std/hmac_sha512

// Pillar 5 ABI v2 (789_fschema_hmac512_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = fschema_resp_cap() == a && std_hmac_sha512_block_len() == b && std_hmac_sha512_digest_len() == 64 in
  let neg = fschema_region_count() != 0 && std_hmac_sha512_ipad() != 92 in
  (pos && neg) ? (a + b + fschema_hdr_cap() + std_hmac_sha512_ipad()) : -1;
