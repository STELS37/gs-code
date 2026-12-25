import std/json
import std/pem

// Arena v2 expansion (931_json_pem_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_json_ws(a) + std_pem_max_label_len() + std_pem_label_len_ok(b) + a + b;
