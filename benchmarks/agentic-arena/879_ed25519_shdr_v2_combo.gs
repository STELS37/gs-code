import std/ed25519_sig_layout
import std/elf64_shdr

// Arena v2 expansion (879_ed25519_shdr_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = ed25519_validate_layout(a, b, 16, false) == 0 && shdr_validate_entry(8, 0, 1024, 0, 16, 0, 512, 4) == 0 in
  ok ? (a + b + ed25519_max_top_byte()) : -1;
