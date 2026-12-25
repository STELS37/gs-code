import std/coap_hdr
import std/crc16_ccitt

// Arena v2 expansion (959_coap_crc16_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  coap_hdr_min_len() + crc16_ccitt_poly() + a + b;
