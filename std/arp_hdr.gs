// std/arp_hdr.gs — RFC 826 ARP Ethernet/IPv4 (28-Byte) Packet Contract (Pure-GS)
// Validates htype==1 (Ethernet), ptype==0x0800 (IPv4), hlen==6, plen==4, oper in {1=REQ,2=REP}.

fn arp_pkt_len() -> int = 28;
fn arp_ok() -> int = 0;
fn arp_err_htype() -> int = -1;
fn arp_err_ptype() -> int = -2;
fn arp_err_len() -> int = -3;
fn arp_err_oper() -> int = -4;

fn arp_validate(htype: int, ptype: int, hlen: int, plen: int, oper: int, avail: int) -> int =
  avail < arp_pkt_len() ? arp_err_len() :
  (htype != 1 ? arp_err_htype() :
  (ptype != 2048 ? arp_err_ptype() :
  (hlen != 6 || plen != 4 ? arp_err_len() :
  (oper != 1 && oper != 2 ? arp_err_oper() : arp_ok()))));
