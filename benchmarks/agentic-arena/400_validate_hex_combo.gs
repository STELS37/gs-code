import std/validate
import std/hex

// Validation/Codec: decimal/u64 head validator + hex even-length encoding guard.
fn solve(len:int, hbytes:int) -> int =
  let pos = std_val_is_dec_digit(53) == 1 && std_val_is_u64_len_ok(len) == 1 && std_hex_is_even(hbytes) == 1 && std_hex_dec_len(hbytes) == 8 in
  let neg = std_val_is_u64_len_ok(21) == 0 && std_hex_dec_len(3) == -1 in
  (pos && neg) ? (len + 53 + std_hex_enc_len(hbytes)) : -1;
