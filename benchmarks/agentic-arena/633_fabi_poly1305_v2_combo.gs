import std/frame-abi
import std/poly1305

// Pillar 5 ABI v2: Frame ABI v1 header + RFC 8439 Poly1305 tag guard.
fn solve(hdr_words:int, klen:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_poly1305_params_ok(klen, 16) == 1 in
  let neg = fabi_err_bad_version() == 2 && std_poly1305_params_ok(klen, 8) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + klen + 16) : -1;
