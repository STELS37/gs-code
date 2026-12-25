import std/aes-gcm
import std/arp_hdr

// Arena v2 milestone (981_aesgcm_arp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_gcm_header_words() + arp_pkt_len() + a + b;
