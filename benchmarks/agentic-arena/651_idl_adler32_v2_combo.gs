import std/idl_emitter
import std/adler32

// Pillar 5 Zero-MD: IDL target mask allowlist + Adler-32 RFC 1950 modulus.
fn solve(full_mask:int, mod_val:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_adler32_mod() == mod_val && std_adler32_init() == 1 in
  let neg = idl_target_mask_ok(0) == 0 in
  (pos && neg) ? (full_mask + mod_val + std_adler32_init()) : -1;
