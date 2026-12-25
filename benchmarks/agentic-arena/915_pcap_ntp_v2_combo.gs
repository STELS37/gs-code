import std/pcap_pkt_hdr
import std/ntp_packet

// Arena v2 expansion (915_pcap_ntp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  pcap_validate_global(2712847316, 2, 4, 65535) + pcap_validate_pkt(a, b, 65535, 123, false) + ntp_validate(227, 3, 64) + a + b;
