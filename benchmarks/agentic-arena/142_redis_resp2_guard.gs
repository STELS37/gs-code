import std/redis_resp2

// Redis RESP2 wire prefix & bulk length positive + fail-closed bad-prefix guard.
fn solve(prefix:int, bulk_len:int) -> int =
  let pp = resp2_validate_prefix(prefix) in
  let pb = resp2_validate_bulk_len(bulk_len) in
  let neg = resp2_validate_prefix(63) in
  (pp == 0 && pb == 0 && neg == -1) ? (prefix + bulk_len) : -1;
