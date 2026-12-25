// std/dhcpv4_hdr.gs — RFC 2131 DHCPv4 Fixed Header (240-Byte) Contract (Pure-GS)
// Validates avail>=240, op in {1=BOOTREQUEST,2=BOOTREPLY}, htype==1, hlen==6, cookie==0x63825363.

import std/hdr_status
fn dhcp_min_len() -> int = 240;
fn dhcp_magic_cookie() -> int = 1669485411; // 0x63825363

fn dhcp_validate_hdr(op: int, htype: int, hlen: int, cookie: int, avail: int) -> int =
  avail < dhcp_min_len() ? gs_hdr_err1() :
  (op != 1 && op != 2 ? gs_hdr_err2() :
  (htype != 1 || hlen != 6 ? gs_hdr_err3() :
  (cookie != dhcp_magic_cookie() ? gs_hdr_err4() : gs_hdr_ok())));
