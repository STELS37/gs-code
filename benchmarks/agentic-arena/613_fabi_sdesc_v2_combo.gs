import std/frame-abi
import std/service_descriptor

// Pillar 5 Zero-MD: Frame ABI v1 header + GSD4 service descriptor validation.
fn solve(hdr_words:int, max_bytes:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 in
  let neg = fabi_err_bad_magic() == 1 in
  (pos && neg) ? (hdr_words * 10 + 1 + max_bytes) : -1;
