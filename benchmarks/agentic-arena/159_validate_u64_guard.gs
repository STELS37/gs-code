import std/validate

// Zero-MD Pillar 5: strict decimal/u64 length validation + negative boundary witness.
fn solve(len:int, ch:int) -> int =
  let pos = std_val_is_dec_digit(ch) == 1 && std_val_is_u64_len_ok(len) == 1 && std_val_is_pos_int_head(ch, len) == 1 in
  let neg = std_val_is_u64_len_ok(21) == 0 && std_val_is_sha256_len(32) == 0 in
  (pos && neg) ? (len + ch) : -1;
