import std/elf64_shdr
import std/frame-envelope

// Arena v2 expansion (875_elf64_shdr_fenv_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let sk = shdr_is_pow2_or_zero(a) && !shdr_is_pow2_or_zero(6) && shdr_validate_entry(1, b, 128, 1, 16, b, a, 8) == 0 && shdr_validate_entry(1, b, 128, 1, 3, b, a, 8) == -3 in
  let fk = fenv_magic() == 1196639540 && fenv_version() == 1 in
  (sk && fk) ? (a + b + fenv_version()) : -1;
