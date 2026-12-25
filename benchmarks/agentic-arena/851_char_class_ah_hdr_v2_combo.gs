import std/char-class
import std/ah_hdr

// Arena v2 expansion (851_char_class_ah_hdr_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let cc = std_cc_is_key_char(a) == 1 && std_cc_is_digit(48) == 1 && std_cc_is_hex_lower(97) == 1 && std_cc_is_ctrl(10) == 1 && std_cc_is_cont_byte(128) == 1 in
  let ah = ah_total_bytes(b) == 24 && ah_validate(b, 0, 512, 24) == 0 && ah_validate(b, 1, 512, 24) == -1 in
  (cc && ah) ? (a + b + ah_total_bytes(b)) : -1;
