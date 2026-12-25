import std/frame_envelope_schema
import std/adler32

// Pillar 5 ABI v2 (794_fschema_adler32_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = fschema_resp_cap() == a && fschema_auth_cap() == b && std_adler32_mod() == 65521 in
  let neg = std_adler32_init() != 0 && fschema_region_count() != 3 in
  (pos && neg) ? (a + b + std_adler32_mod() + std_adler32_init()) : -1;
