import std/postgres

fn solve(a:int, b:int) -> int =
  let w = std_pg_arena_words(a) in
  w <= b ? w : -std_pg_status_malformed();
