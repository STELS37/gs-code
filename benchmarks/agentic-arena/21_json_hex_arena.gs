import std/json

fn solve(a:int, b:int) -> int =
  let hv = std_json_hex(b) in
  let w = std_json_arena_words(a) in
  hv >= 0 ? w * 16 + hv : -1;
