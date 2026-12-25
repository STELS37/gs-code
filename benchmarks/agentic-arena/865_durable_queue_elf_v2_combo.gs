import std/durable-queue
import std/elf

// Arena v2 expansion (865_durable_queue_elf_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = std_dq_table_words() == 1536 && std_dq_max_slots() == a && std_dq_slot_words() == 12 && std_elf64_total_size(b) == 2168 in
  ok ? (std_dq_table_words() + std_elf64_total_size(b)) : -1;
