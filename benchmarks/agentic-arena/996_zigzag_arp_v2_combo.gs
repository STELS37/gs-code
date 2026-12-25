import std/zigzag
import std/arp_hdr

// Arena v2 milestone (996_zigzag_arp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  zigzag_bijective_tag() + arp_pkt_len() + a + b;
