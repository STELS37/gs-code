// Pure-GS zero-libc port of src/cli.mjs isIdentStart, isIdentPart & unwrapZeroNode (W64).
// Mirrors lines 161-162 and 1337-1341.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: is_ident_start(c) -> 1 start, 0 no
//   mode=2: is_ident_part(c) -> 1 part, 0 no
//   mode=3: is_wrapper_kind(kind_code) -> 1 if paren(1)/as(2)/satisfies(3), 0 else
//   mode=4: unwrap_step(present, kind_code) -> 1 continue unwrap, 0 stop
//   mode=5: ident_char_class(c) -> 0 none, 1 start, 2 digit-part

fn is_ident_start(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95 || c == 36 || c >= 128) ? 1 : 0;

fn is_ident_part(c:int) -> int =
  (is_ident_start(c) != 0 || (c >= 48 && c <= 57)) ? 1 : 0;

fn is_wrapper_kind(k:int) -> int =
  (k == 1 || k == 2 || k == 3) ? 1 : 0;

fn unwrap_step(present:int, k:int) -> int =
  (present != 0 && is_wrapper_kind(k) != 0) ? 1 : 0;

fn ident_char_class(c:int) -> int =
  is_ident_start(c) != 0 ? 1 : ((c >= 48 && c <= 57) ? 2 : 0);

fn selftest() -> int =
  is_ident_start(65) != 1 ? 1 :
  (is_ident_start(122) != 1 ? 2 :
  (is_ident_start(95) != 1 ? 3 :
  (is_ident_start(36) != 1 ? 4 :
  (is_ident_start(128) != 1 ? 5 :
  (is_ident_start(48) != 0 ? 6 :
  (is_ident_part(48) != 1 ? 7 :
  (is_ident_part(32) != 0 ? 8 :
  (is_wrapper_kind(2) != 1 ? 9 :
  (unwrap_step(1, 3) != 1 ? 10 :
  (unwrap_step(0, 1) != 0 ? 11 :
  (ident_char_class(57) != 2 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? is_ident_start(a) :
  (mode == 2 ? is_ident_part(a) :
  (mode == 3 ? is_wrapper_kind(a) :
  (mode == 4 ? unwrap_step(a, b) :
  (mode == 5 ? ident_char_class(a) : -99)))));
