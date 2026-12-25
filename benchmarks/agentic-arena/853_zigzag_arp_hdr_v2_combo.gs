import std/zigzag
import std/arp_hdr

// Arena v2 expansion (853_zigzag_arp_hdr_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let zk = zigzag32_encode(a) == 10 && zigzag32_encode(b) == 6 && zigzag64_encode(b) == 6 && zigzag_bijective_tag() == 1 in
  let ak = arp_validate(1, 2048, 6, 4, 1, 28) == 0 && arp_validate(1, 2048, 6, 4, 9, 28) == -4 in
  (zk && ak) ? (zigzag32_encode(a) + zigzag32_encode(b) + arp_pkt_len()) : -1;
