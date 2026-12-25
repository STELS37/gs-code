import std/frame-abi
import std/base64

// Pillar 5 ABI v2: Frame ABI v1 header + RFC 4648 base64 length guard.
fn solve(hdr_words:int, n64:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_base64_sextet_std(65) == 0 in
  let neg = fabi_err_bad_version() == 2 && std_base64_dec_max_len(0) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + std_base64_enc_len(n64, 1)) : -1;
