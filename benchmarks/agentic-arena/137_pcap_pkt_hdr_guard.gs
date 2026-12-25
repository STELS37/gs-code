import std/pcap_pkt_hdr

// Classic Libpcap global+packet header positive + fail-closed incl>orig guard.
fn solve(incl_len:int, orig_len:int) -> int =
  let pg = pcap_validate_global(pcap_magic_usec(), 2, 4, 65535) in
  let pp = pcap_validate_pkt(incl_len, orig_len, 65535, 100, false) in
  let neg = pcap_validate_pkt(orig_len + 1, orig_len, 65535, 100, false) in
  (pg == 0 && pp == 0 && neg == -4) ? (incl_len + orig_len) : -1;
