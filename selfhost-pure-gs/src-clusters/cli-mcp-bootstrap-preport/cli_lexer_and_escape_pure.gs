// Pure-GS zero-libc port of src/cli.mjs ZeroTS lexer char classification & escape decoder (W53).
// Mirrors isIdentStart (line 161), isIdentPart (line 162), and unescapeStr (lines 164-182).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..14 fail code
//   mode=1: is_ident_start(c) -> 1 yes, 0 no, -1 invalid (<0)
//   mode=2: is_ident_part(c) -> 1 yes, 0 no, -1 invalid (<0)
//   mode=3: escape_byte(c) -> decoded byte for n/r/t/b/f/v/0, identity otherwise, -1 invalid (<0)
//   mode=4: hex_val(c) -> 0..15 or -1
//   mode=5: hex_pair_byte(hi, lo) -> 0..255 or -1

fn is_ident_start(c:int) -> int =
  c < 0 ? -1 :
  (((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95 || c == 36 || c >= 128) ? 1 : 0);

fn is_ident_part(c:int) -> int =
  c < 0 ? -1 :
  ((is_ident_start(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0);

fn escape_byte(c:int) -> int =
  c < 0 ? -1 :
  (c == 110 ? 10 :
  (c == 114 ? 13 :
  (c == 116 ? 9 :
  (c == 98 ? 8 :
  (c == 102 ? 12 :
  (c == 118 ? 11 :
  (c == 48 ? 0 : c)))))));

fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 65 && c <= 70) ? (c - 55) :
  ((c >= 97 && c <= 102) ? (c - 87) : -1));

fn hex_pair_byte(hi:int, lo:int) -> int =
  let h = hex_val(hi), l = hex_val(lo) in
  ((h < 0 || l < 0) ? -1 : (h * 16 + l));

fn selftest() -> int =
  is_ident_start(65) != 1 ? 1 :
  (is_ident_start(97) != 1 ? 2 :
  (is_ident_start(95) != 1 ? 3 :
  (is_ident_start(36) != 1 ? 4 :
  (is_ident_start(48) != 0 ? 5 :
  (is_ident_start(128) != 1 ? 6 :
  (is_ident_part(48) != 1 ? 7 :
  (is_ident_part(45) != 0 ? 8 :
  (escape_byte(110) != 10 ? 9 :
  (escape_byte(116) != 9 ? 10 :
  (escape_byte(48) != 0 ? 11 :
  (escape_byte(92) != 92 ? 12 :
  (hex_pair_byte(52, 65) != 74 ? 13 :
  (hex_pair_byte(102, 102) != 255 ? 14 :
  (hex_pair_byte(103, 48) != -1 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? is_ident_start(a) :
  (mode == 2 ? is_ident_part(a) :
  (mode == 3 ? escape_byte(a) :
  (mode == 4 ? hex_val(a) :
  (mode == 5 ? hex_pair_byte(a, b) : -99)))));
