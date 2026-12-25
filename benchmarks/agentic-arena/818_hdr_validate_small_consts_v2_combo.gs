import std/hdr_status

// Arena v2 expansion (818_hdr_validate_small_consts_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = gs_c_4() == a && gs_c_12() == b && gs_c_2() == 2 && gs_c_3() == 3 in
  let neg = gs_c_5() == 5 && gs_c_6() == 6 && gs_c_10() == 10 in
  (pos && neg) ? (a + b + 6) : -1;
