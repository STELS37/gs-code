import std/char-class
import std/crc32_ieee
import std/ah_hdr
import std/arp_hdr

// Arena v2 expansion (852_crc32_amqp_hdr_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ck = crc32_ieee_len_ok(a) == 1 && crc32_ieee_len_ok(-1) == 0 && std_cc_is_digit(48) == 1 in
  let ak = ah_total_bytes(b) == 72 && ah_validate(b, 0, 512, 72) == 0 && arp_validate(1, 2048, 6, 4, 1, 28) == 0 in
  (ck && ak) ? (a + b + ah_total_bytes(b) + arp_pkt_len()) : -1;
