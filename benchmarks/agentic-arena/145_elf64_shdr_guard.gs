import std/elf64_shdr

// ELF64 section header positive + fail-closed non-pow2 align guard.
fn solve(sh_offset:int, sh_size:int) -> int =
  let pos = shdr_validate_entry(1, sh_offset, sh_size, 0, 8, 64, 1024, 10) in
  let neg = shdr_validate_entry(1, sh_offset, sh_size, 0, 3, 64, 1024, 10) in
  (pos == 0 && neg == -3) ? (sh_offset + sh_size) : -1;
