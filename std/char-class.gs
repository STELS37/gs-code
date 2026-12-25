// Canonical GS Standard Library: std/char-class (ABI v1)
// Shared pure-integer ASCII character-class and byte predicates (zero-libc).

fn std_cc_is_ctrl(b:int) -> int =
  (b < 32 && b != 9) || b == 127 ? 1 : 0;

fn std_cc_is_key_char(b:int) -> int =
  ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45) ? 1 : 0;

fn std_cc_is_digit(c:int) -> int =
  c >= 48 && c <= 57 ? 1 : 0;

fn std_cc_is_hex_lower(c:int) -> int =
  (c >= 48 && c <= 57) || (c >= 97 && c <= 102) ? 1 : 0;

fn std_cc_is_cont_byte(b:int) -> int =
  (b >= 128 && b <= 191) ? 1 : 0;

fn std_cc_is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;

fn std_cc_is_bad_ctrl(b:int) -> int =
  (b == 0 || (b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;
