import std/frame_envelope_schema
import std/crc32c

// Pillar 5 ABI v2 (792_fschema_crc32c_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = fschema_req_cap() == a && std_crc32c_step_bit(b) == 50 && std_crc32c_kat_123456789() == 3808858755 in
  let neg = fschema_hdr_cap() != 64 && std_crc32c_init() != 0 in
  (pos && neg) ? (a + std_crc32c_step_bit(b) + fschema_auth_cap() + fschema_region_count()) : -1;
