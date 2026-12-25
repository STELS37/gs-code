import std/esp_hdr
import std/eth_hdr

// Arena v2 expansion (857_esp_eth_hdr_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ek = esp_validate(512, a, a, 40) == 0 && esp_validate(100, a, a, 40) == -1 in
  let tk = eth_validate_hdr(2048, b, false) == 0 && eth_validate_hdr(1520, b, false) == -2 && eth_validate_hdr(2048, b, true) == -3 in
  (ek && tk) ? (a + b + eth_hdr_len()) : -1;
