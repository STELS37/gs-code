import std/math
fn app_main(velocity:int, anomaly:int) -> int =
  let v = std_clamp(velocity, 0, 100) in
  let a = std_clamp(anomaly, 0, 100) in
  std_clamp(v + (a * 2), 0, 300);
