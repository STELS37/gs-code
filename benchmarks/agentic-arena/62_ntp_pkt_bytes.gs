import std/math

// RFC 5905 NTPv4 packet bytes: base(48) + ext_fields*28 + optional MAC bytes.
fn solve(ext_fields:int, mac_bytes:int) -> int =
  48 + std_clamp(ext_fields, 0, 16) * 28 + std_max(0, mac_bytes);
