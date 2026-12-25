import std/storage

fn solve(a:int, b:int) -> int =
  let fits = std_storage_fits(a, b, 4096) in
  let rem = std_storage_remaining(4096 - a, b) in
  fits == 1 ? rem : -1;
