import std/frame-abi
import std/validate

// Pillar 5 ABI v2: Frame ABI v1 header + u64 decimal head validator.
fn solve(hdr_words:int, len:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_val_is_dec_digit(53) == 1 && std_val_is_u64_len_ok(len) == 1 in
  let neg = fabi_err_bad_version() == 2 && std_val_is_u64_len_ok(21) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + len + 53) : -1;
