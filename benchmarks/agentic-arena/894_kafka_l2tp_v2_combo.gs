import std/kafka_api_hdr
import std/l2tp_hdr

// Arena v2 expansion (894_kafka_l2tp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  kafka_validate(a, 3, 1, 64) + l2tp_min_len(b) + l2tp_validate(b, a) + a;
