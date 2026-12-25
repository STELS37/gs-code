import std/hmac_tag_cmp

// Constant-time MAC tag comparison positive + fail-closed mismatch guard.
fn solve(a0:int, tag_len:int) -> int =
  let pos = hmt_ct_eq_u64_pair(a0, 7, a0, 7, tag_len) in
  let neg = hmt_ct_eq_u64_pair(a0, 7, a0, 8, tag_len) in
  (pos == 0 && neg == -2) ? (a0 + tag_len) : -1;
