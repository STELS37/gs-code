import std/service_descriptor
import std/adler32

// Pillar 5 Zero-MD: GSD4 service descriptor + Adler-32 RFC 1950 modulus.
fn solve(max_bytes:int, mod_val:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_adler32_mod() == mod_val && std_adler32_init() == 1 in
  pos ? (max_bytes + mod_val + std_adler32_init()) : -1;
