import std/bits
import std/math
fn app_main(duration_sec:int, flags:int) -> int =
  let cap = std_bit_get(flags, 0) == 1 ? 300 : 60 in
  let clamped = std_clamp(duration_sec, 0, cap) in
  std_bit_has_mask(flags, 5) == 1 ? clamped : 0;
