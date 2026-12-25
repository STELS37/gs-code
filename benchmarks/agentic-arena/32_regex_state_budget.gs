import std/regex

fn solve(a:int, b:int) -> int =
  let states = std_max(0, std_min(a, std_regex_max_states())) in
  let slots = std_max(0, std_min(b, std_regex_pike_max_slots())) in
  states + slots;
