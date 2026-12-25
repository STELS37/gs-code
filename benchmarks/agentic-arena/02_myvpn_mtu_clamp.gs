import std/math
fn app_main(link_mtu:int, overhead:int) -> int =
  let safe_oh = std_clamp(overhead, 0, 256) in
  std_clamp(link_mtu - safe_oh, 576, 1500);
