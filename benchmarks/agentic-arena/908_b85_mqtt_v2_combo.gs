import std/base85
import std/mqtt_fixed_hdr

// Arena v2 expansion (908_b85_mqtt_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  b85_char_ok(a) + b85_len_ok(b) + mqtt_validate(b, 8, b) + a + b;
