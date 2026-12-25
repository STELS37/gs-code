import std/json-integer

// JSON i64 digit-length boundary + overflow enum witness.
fn solve(digits:int, ok_st:int) -> int =
  let pos = std_jint_fits_i64(digits) == 1 && std_jint_status_ok() == ok_st in
  let neg = std_jint_fits_i64(20) == 0 && std_jint_status_overflow() == 2 in
  (pos && neg) ? (digits + ok_st) : -1;
