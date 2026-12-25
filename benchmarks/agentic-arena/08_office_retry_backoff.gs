import std/math
fn app_main(attempt:int, base_ms:int) -> int =
  let n = std_clamp(attempt, 0, 6) in
  let mul = n == 0 ? 1 : (n == 1 ? 2 : (n == 2 ? 4 : (n == 3 ? 8 : (n == 4 ? 16 : (n == 5 ? 32 : 64)))) ) in
  std_clamp(base_ms * mul, 50, 30000);
