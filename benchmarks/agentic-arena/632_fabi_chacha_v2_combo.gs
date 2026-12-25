import std/frame-abi
import std/chacha20

// Pillar 5 ABI v2: Frame ABI v1 header + RFC 8439 ChaCha20 param guard.
fn solve(hdr_words:int, klen:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_chacha20_params_ok(klen, 12, 0) == 1 in
  let neg = fabi_err_bad_magic() == 1 && std_chacha20_params_ok(16, 12, 0) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + klen + std_chacha20_rounds()) : -1;
