import std/postgres
import std/redis_resp2

// Arena v2 expansion (932_pg_resp2_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_pg_status_malformed() + (resp2_max_bulk() >> 20) + a + b;
