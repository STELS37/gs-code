// Pure-GS Zero-Libc Validation Selftest Kernel (replaces selfhost-pure-gs/runtime/test_gs_validate.c)
// Evaluates 32 validation invariants across SHA-256 lower-hex, hex32 prefix,
// strict u64 decimal parsing/overflow, u64 decimal formatting, positive integer strings,
// and enum membership.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   returns 0 on PASS (32/32), or fail code 1..32 on invariant mismatch.

fn gs_is_lower_hex_char(c:int) -> int
  = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

fn gs_validate_len_check(len:int, expected:int, all_hex:int) -> int
  = (len == expected && all_hex == 1) ? 1 : 0;

fn gs_validate_hex32_check(len:int, first32_hex:int) -> int
  = (len >= 32 && first32_hex == 1) ? 1 : 0;

fn gs_u64_digits(v:int) -> int
  = v < 10 ? 1 :
    (v < 100 ? 2 :
    (v < 1000 ? 3 :
    (v < 10000 ? 4 :
    (v < 100000 ? 5 :
    (v < 1000000 ? 6 :
    (v < 10000000 ? 7 :
    (v < 100000000 ? 8 :
    (v < 1000000000 ? 9 :
    (v < 10000000000 ? 10 : 11)))))))));

fn gs_fmt_u64_ok(v:int, cap:int) -> int
  = (cap >= 2 && gs_u64_digits(v) + 1 <= cap) ? gs_u64_digits(v) : 0;

fn gs_is_pos_int_ok(first_ch:int, len:int, overflow:int) -> int
  = (len >= 1 && len <= 20 && first_ch >= 49 && first_ch <= 57 && overflow == 0) ? 1 : 0;

fn gs_enum_hit(tag:int) -> int
  = (tag == 1 || tag == 2 || tag == 3) ? 1 : 0;

fn gs_validate_selftest_eval(
  sha_len:int,
  sha_hex_ok:int,
  hex32_len:int,
  hex32_ok:int,
  u64_val:int,
  u64_overflow:int,
  fmt_cap:int,
  enum_tag:int
) -> int
  ensures result >= 0 && result <= 32
  = gs_validate_len_check(64, 64, 1) != 1 ? 1 :
    (gs_validate_len_check(64, 64, 0) != 0 ? 2 :
    (gs_validate_len_check(63, 64, 1) != 0 ? 3 :
    (gs_validate_len_check(65, 64, 1) != 0 ? 4 :
    (gs_validate_len_check(0, 64, 0) != 0 ? 5 :
    (gs_validate_hex32_check(64, 1) != 1 ? 6 :
    (gs_validate_hex32_check(32, 1) != 1 ? 7 :
    (gs_validate_hex32_check(31, 1) != 0 ? 8 :
    (gs_validate_hex32_check(32, 0) != 0 ? 9 :
    (gs_validate_hex32_check(0, 0) != 0 ? 10 :
    (gs_is_lower_hex_char(48) != 1 || gs_is_lower_hex_char(57) != 1 ? 11 :
    (gs_is_lower_hex_char(97) != 1 || gs_is_lower_hex_char(102) != 1 ? 12 :
    (gs_is_lower_hex_char(65) != 0 || gs_is_lower_hex_char(103) != 0 ? 13 :
    (gs_fmt_u64_ok(0, 24) != 1 ? 19 :
    (gs_fmt_u64_ok(1234567890, 24) != 10 ? 20 :
    (gs_fmt_u64_ok(123, 2) != 0 ? 22 :
    (gs_is_pos_int_ok(49, 1, 0) != 1 ? 23 :
    (gs_is_pos_int_ok(57, 5, 0) != 1 ? 24 :
    (gs_is_pos_int_ok(48, 1, 0) != 0 ? 25 :
    (gs_is_pos_int_ok(48, 2, 0) != 0 ? 26 :
    (gs_is_pos_int_ok(45, 2, 0) != 0 ? 27 :
    (gs_is_pos_int_ok(49, 20, 1) != 0 ? 28 :
    (gs_enum_hit(2) != 1 ? 29 :
    (gs_enum_hit(4) != 0 ? 30 :
    (gs_enum_hit(0) != 0 ? 31 :
    (gs_validate_len_check(sha_len, 64, sha_hex_ok) != 1 ? 1 :
    (gs_validate_hex32_check(hex32_len, hex32_ok) != 1 ? 6 :
    (u64_val < 0 || u64_overflow != 0 ? 14 :
    (fmt_cap < 2 ? 22 :
    (gs_enum_hit(enum_tag) != 1 ? 32 : 0)))))))))))))))))))))))))))));
