import std/math
fn app_main(amount:int, bps:int) -> int =
  let clean_amt = std_max(amount, 0) in
  let clean_bps = std_clamp(bps, 0, 1000) in
  std_clamp((clean_amt * clean_bps) / 10000, 10, 5000);
