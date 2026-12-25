import std/math
fn app_main(net_amount:int, vat_pct:int) -> int =
  let clean_net = std_max(net_amount, 0) in
  let clean_vat = std_clamp(vat_pct, 0, 30) in
  clean_net + ((clean_net * clean_vat) / 100);
