import std/elf

// ELF64 ehdr+phdr layout invariant + total image size check.
fn solve(ehdr:int, phdr:int) -> int =
  let pos = std_elf64_ehdr_bytes() == ehdr && std_elf64_phdr_bytes() == phdr in
  let neg = std_elf64_total_size(0) == 120 in
  (pos && neg) ? std_elf64_header_total_bytes() : -1;
