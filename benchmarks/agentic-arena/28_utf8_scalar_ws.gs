import std/utf8

fn solve(a:int, b:int) -> int =
  let ok = std_utf8_valid_scalar(a) in
  let w = std_utf8_workspace_words(b) in
  ok == 1 ? w : -std_utf8_status_malformed();
