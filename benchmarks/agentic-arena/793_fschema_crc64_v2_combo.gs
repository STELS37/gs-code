import std/frame_envelope_schema
import std/crc64

// Pillar 5 ABI v2 (793_fschema_crc64_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = fschema_resp_cap() == a && std_crc64_width_bits() == 64 && std_crc64_len_ok(b) == 1 in
  let neg = std_crc64_len_ok(-1) == 0 && fschema_region_count() != 1 in
  (pos && neg) ? (a + b + std_crc64_width_bits() + fschema_region_count()) : -1;
