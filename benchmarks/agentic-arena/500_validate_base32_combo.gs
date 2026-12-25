import std/validate
import std/base32

// Validation/Codec (500-task milestone!): u64 head validator + RFC 4648 base32.
fn solve(len:int, n32:int) -> int =
  let pos = std_val_is_dec_digit(53) == 1 && std_val_is_u64_len_ok(len) == 1 && std_base32_pad_count_valid(3) == 1 in
  let neg = std_val_is_u64_len_ok(21) == 0 && std_base32_pad_count_valid(2) == 0 in
  (pos && neg) ? (len + 53 + std_base32_enc_len(n32)) : -1;
