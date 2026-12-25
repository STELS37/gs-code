// std/arp_hdr.gs — RFC 826 ARP Ethernet/IPv4 (28-Byte) Packet Contract (Pure-GS)
// Validates htype==1 (Ethernet), ptype==0x0800 (IPv4), hlen==6, plen==4, oper in {1=REQ,2=REP}.

import std/hdr_status
fn arp_pkt_len() -> int = 28;

fn arp_validate(htype: int, ptype: int, hlen: int, plen: int, oper: int, avail: int) -> int =
  avail < arp_pkt_len() ? gs_hdr_err3() :
  (htype != 1 ? gs_hdr_err1() :
  (ptype != 2048 ? gs_hdr_err2() :
  (hlen != 6 || plen != 4 ? gs_hdr_err3() :
  (oper != 1 && oper != 2 ? gs_hdr_err4() : gs_hdr_ok()))));
