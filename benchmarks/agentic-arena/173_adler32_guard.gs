import std/adler32

// RFC 1950 Adler-32 modulus and initial seed constant invariant.
fn solve(mod_val:int, init_val:int) -> int =
  (std_adler32_mod() == mod_val && std_adler32_init() == init_val) ? (mod_val + init_val) : -1;
