import std/elf64_ehdr_check

// ELF64 64-byte header positive + fail-closed class guard.
fn solve(data:int, avail:int) -> int =
  let pos = elf64_ehdr_validate(2135247942, 2, data, 64, avail) in
  let neg = elf64_ehdr_validate(2135247942, 1, data, 64, avail) in
  (pos == 0 && neg == -3) ? (avail + data) : -1;
