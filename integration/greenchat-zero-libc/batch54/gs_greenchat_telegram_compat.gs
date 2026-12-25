// Pure-GS zero-libc replacement of gs_greenchat_telegram_compat.c (batch54)
// Mirrors telegram_identity_parse() safe-int boundary (1..9007199254740991)
fn step_digit(acc: int, ch: int, is_first: int) -> int =
  let d = ch - 48 in
  (is_first == 1)
    ? ((ch >= 49 && ch <= 57) ? d : -1)
    : ((acc >= 0 && ch >= 48 && ch <= 57 &&
        (acc < 900719925474099 || (acc == 900719925474099 && d <= 1)))
        ? (acc * 10 + d) : -1);

fn parse1(c0: int) -> int =
  let a = step_digit(0, c0, 1) in
  (a > 0) ? a : 0;

fn parse2(c0: int, c1: int) -> int =
  let a = step_digit(0, c0, 1) in
  let b = step_digit(a, c1, 0) in
  (b > 0) ? b : 0;

fn parse3(c0: int, c1: int, c2: int) -> int =
  let a = step_digit(0, c0, 1) in
  let b = step_digit(a, c1, 0) in
  let c = step_digit(b, c2, 0) in
  (c > 0) ? c : 0;

fn parse4(c0: int, c1: int, c2: int, c3: int) -> int =
  let a = step_digit(0, c0, 1) in
  let b = step_digit(a, c1, 0) in
  let c = step_digit(b, c2, 0) in
  let d = step_digit(c, c3, 0) in
  (d > 0) ? d : 0;

fn parse_max16(last_digit_ch: int) -> int =
  let a = step_digit(900719925474099, last_digit_ch, 0) in
  (a > 0) ? a : 0;

fn gs_greenchat_telegram_compat_main() -> int =
  let ok =
    ((parse1(49) == 1) ? 1 : 0) +
    ((parse_max16(49) == 9007199254740991) ? 1 : 0) +
    ((parse_max16(50) == 0) ? 1 : 0) +
    ((parse1(48) == 0) ? 1 : 0) +
    ((parse4(48, 49, 50, 51) == 0) ? 1 : 0) +
    ((parse4(43, 49, 50, 51) == 0) ? 1 : 0) +
    ((parse4(49, 50, 51, 32) == 0) ? 1 : 0) +
    ((parse3(49, 101, 53) == 0) ? 1 : 0) +
    ((parse4(48, 120, 49, 48) == 0) ? 1 : 0)
  in
  (ok == 9) ? 0 : 1;
