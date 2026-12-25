import std/frame-abi
import std/http2_frame

// Pillar 5 ABI v2: Frame ABI v1 header + HTTP/2 9-byte frame header guard.
fn solve(hdr_words:int, h2_len:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && h2f_validate_header(h2_len, 0, 0, 1, 16384) == 0 in
  let neg = fabi_err_bad_magic() == 1 && h2f_validate_header(20000, 0, 0, 1, 16384) == -1 in
  (pos && neg) ? (hdr_words * 10 + 1 + h2_len + h2f_header_len()) : -1;
