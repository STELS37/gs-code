import std/wire

fn solve(a:int, b:int) -> int =
  let w = std_wire_padded_words(a) in
  w <= b ? w : -std_wire_status_oom();
