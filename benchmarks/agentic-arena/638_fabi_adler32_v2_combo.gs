import std/frame-abi
import std/adler32

// Pillar 5 ABI v2: Frame ABI v1 header + Adler-32 RFC 1950 modulus.
fn solve(hdr_words:int, mod_val:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_adler32_mod() == mod_val && std_adler32_init() == 1 in
  let neg = fabi_err_bad_magic() == 1 in
  (pos && neg) ? (hdr_words * 10 + 1 + mod_val + std_adler32_init()) : -1;
