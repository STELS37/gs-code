import std/murmur3
import std/pcap_pkt_hdr

// Arena v2 expansion (919_murmur3_pcap_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  murmur3_len_ok(a) + pcap_max_snaplen() + pcap_validate_pkt(a, b, 65535, 500, true) + a;
