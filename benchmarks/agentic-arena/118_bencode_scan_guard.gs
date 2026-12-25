import std/bencode_scan

// Canonical bencode depth + int representation positive + fail-closed negative-zero guard.
fn solve(depth:int, first_digit:int) -> int =
  let pos_d = bcs_validate_depth(depth) in
  let pos_i = bcs_validate_int_repr(false, first_digit, 2) in
  let neg = bcs_validate_int_repr(true, 48, 1) in
  (pos_d == 0 && pos_i == 0 && neg == -2) ? (depth + first_digit) : -1;
