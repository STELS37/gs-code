import std/durable-queue

fn solve(a:int, b:int) -> int =
  let free = std_max(0, std_dq_max_slots() - std_max(0, a)) in
  let admit = std_min(free, std_max(0, b)) in
  admit * std_dq_slot_words() + (std_dq_table_words() - free * std_dq_slot_words());
