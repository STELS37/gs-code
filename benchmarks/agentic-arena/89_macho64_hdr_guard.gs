import std/macho64_hdr

// Mach-O 64-bit 32-byte header positive + fail-closed filetype guard.
fn solve(ftype:int, szcmds:int) -> int =
  let pos = macho64_validate(4277009103, 16777223, ftype, szcmds, 32 + szcmds) in
  let neg = macho64_validate(4277009103, 16777223, 0, szcmds, 32 + szcmds) in
  (pos == 0 && neg == -4) ? (32 + szcmds + ftype) : -1;
