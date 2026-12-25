import std/math
fn app_main(rssi_score:int, loss_pct:int) -> int =
  let clean_rssi = std_clamp(rssi_score, 0, 100) in
  let penalty = std_clamp(loss_pct, 0, 100) in
  std_clamp((clean_rssi * 2) - penalty + 18, 0, 200);
