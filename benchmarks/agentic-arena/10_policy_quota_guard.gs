import std/math
fn app_main(used:int, limit:int) -> int =
  let rem = limit - used in
  rem >= 0 ? rem : 0;
