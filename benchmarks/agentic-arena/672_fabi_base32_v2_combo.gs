import std/frame-abi
import std/base32

// Pillar 5 ABI v2: Frame ABI v1 header + RFC 4648 base32 length guard.
fn solve(hdr_words:int, n32:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_base32_pad_count_valid(3) == 1 in
  let neg = fabi_err_bad_magic() == 1 && std_base32_pad_count_valid(2) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + std_base32_enc_len(n32)) : -1;
