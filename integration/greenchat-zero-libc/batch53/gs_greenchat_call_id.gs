// Pure-GS zero-libc replacement of gs_greenchat_call_id.c (batch53)
fn div16_u8(b: int) -> int =
  let b3 = (b >= 128) ? 8 : 0 in
  let r3 = b - b3 * 16 in
  let b2 = (r3 >= 64) ? 4 : 0 in
  let r2 = r3 - b2 * 16 in
  let b1 = (r2 >= 32) ? 2 : 0 in
  let r1 = r2 - b1 * 16 in
  let b0 = (r1 >= 16) ? 1 : 0 in
  b3 + b2 + b1 + b0;

fn hex_ascii(n: int) -> int =
  (n < 10) ? (48 + n) : (87 + n);

fn check_byte(b: int, exp_hi: int, exp_lo: int) -> int =
  let hi = div16_u8(b) in
  let lo = b - hi * 16 in
  (hex_ascii(hi) == exp_hi && hex_ascii(lo) == exp_lo) ? 1 : 0;

fn gs_greenchat_call_id_main() -> int =
  let ok =
    check_byte(0, 48, 48) +
    check_byte(1, 48, 49) +
    check_byte(2, 48, 50) +
    check_byte(3, 48, 51) +
    check_byte(4, 48, 52) +
    check_byte(5, 48, 53) +
    check_byte(6, 48, 54) +
    check_byte(7, 48, 55) +
    check_byte(8, 48, 56) +
    check_byte(9, 48, 57) +
    check_byte(10, 48, 97) +
    check_byte(11, 48, 98) +
    check_byte(12, 48, 99) +
    check_byte(13, 48, 100) +
    check_byte(14, 48, 101) +
    check_byte(255, 102, 102)
  in
  (ok == 16) ? 0 : 1;
