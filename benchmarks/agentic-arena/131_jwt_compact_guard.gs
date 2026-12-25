import std/jwt_compact

// RFC 7519 JWT compact layout positive + fail-closed alg=none guard.
fn solve(hdr_len:int, pay_len:int) -> int =
  let pos = jwt_validate_layout(2, hdr_len, pay_len, 32, jwt_alg_eddsa()) in
  let neg = jwt_validate_layout(2, hdr_len, pay_len, 32, jwt_alg_none()) in
  (pos == 0 && neg == -4) ? (hdr_len + pay_len) : -1;
