import std/mqtt_fixed_hdr
import std/msgpack

// Arena v2 expansion (904_mqtt_msgpack_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  mqtt_validate(a, 10, 64) + std_msgpack_is_fixstr(b) + std_msgpack_is_pos_fixint(a) + a + b;
