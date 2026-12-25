import std/base32

// RFC 4648 base32 encoding length + invalid padding reject witness.
fn solve(n:int, ch:int) -> int =
  let pos = std_base32_val(ch) == 0 && std_base32_pad_count_valid(3) == 1 in
  let neg = std_base32_pad_count_valid(2) == 0 in
  (pos && neg) ? std_base32_enc_len(n) : -1;
