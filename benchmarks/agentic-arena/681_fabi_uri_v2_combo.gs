import std/frame-abi
import std/uri

// Pillar 5 ABI v2: Frame ABI v1 header + URI byte safety bound.
fn solve(hdr_words:int, max_uri:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_uri_max_len() == max_uri && std_uri_byte_safe(65) == 1 in
  let neg = fabi_err_bad_magic() == 1 && std_uri_byte_safe(92) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + max_uri) : -1;
