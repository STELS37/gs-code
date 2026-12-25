import std/policy-eval

fn solve(a:int, b:int) -> int =
  let ok = std_quorum_ok(a, b) in
  let grace = std_within_grace(a, b, 2) in
  ok * 100 + grace * 10;
