import std/frame-abi
import std/hex

// Pillar 5 ABI v2: Frame ABI v1 header + hex even-length encoding guard.
fn solve(hdr_words:int, hbytes:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_hex_is_even(hbytes) == 1 && std_hex_dec_len(hbytes) == 8 in
  let neg = fabi_err_bad_magic() == 1 && std_hex_dec_len(3) == -1 in
  (pos && neg) ? (hdr_words * 10 + 1 + std_hex_enc_len(hbytes)) : -1;
