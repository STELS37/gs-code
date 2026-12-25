// std/dhcpv4_hdr.gs — RFC 2131 DHCPv4 Fixed Header (240-Byte) Contract (Pure-GS)
// Validates avail>=240, op in {1=BOOTREQUEST,2=BOOTREPLY}, htype==1, hlen==6, cookie==0x63825363.

fn dhcp_min_len() -> int = 240;
fn dhcp_magic_cookie() -> int = 1669485411; // 0x63825363
fn dhcp_ok() -> int = 0;
fn dhcp_err_len() -> int = -1;
fn dhcp_err_op() -> int = -2;
fn dhcp_err_hw() -> int = -3;
fn dhcp_err_cookie() -> int = -4;

fn dhcp_validate_hdr(op: int, htype: int, hlen: int, cookie: int, avail: int) -> int =
  avail < dhcp_min_len() ? dhcp_err_len() :
  (op != 1 && op != 2 ? dhcp_err_op() :
  (htype != 1 || hlen != 6 ? dhcp_err_hw() :
  (cookie != dhcp_magic_cookie() ? dhcp_err_cookie() : dhcp_ok())));
