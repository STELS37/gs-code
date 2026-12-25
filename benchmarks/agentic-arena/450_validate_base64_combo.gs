import std/validate
import std/base64

// Validation/Codec: decimal/u64 head validator + RFC 4648 base64 length guard.
fn solve(len:int, n64:int) -> int =
  let pos = std_val_is_dec_digit(53) == 1 && std_val_is_u64_len_ok(len) == 1 && std_base64_sextet_std(65) == 0 in
  let neg = std_val_is_u64_len_ok(21) == 0 && std_base64_dec_max_len(0) == 0 in
  (pos && neg) ? (len + 53 + std_base64_enc_len(n64, 1)) : -1;
